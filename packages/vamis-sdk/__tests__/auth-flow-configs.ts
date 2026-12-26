import type { SchemaObject } from '@maxid-open/vamis-core'
import { createCredentialSmsPanelTemplate, createLoginShellTemplate } from '../../vamis-pro/src/presets/auth-login'
import {
  createMultiStepPanelTemplate,
  createPasswordChangeLogoutSequence,
  createStepTransitionAction,
} from '../../vamis-pro/src/presets/auth-multistep'

type Rec = Record<string, unknown>

function obj(v: unknown): Rec {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {}
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}
function findNodes(root: unknown, pred: (n: Rec) => boolean): Rec[] {
  const out: Rec[] = []
  const stack: unknown[] = [root]
  while (stack.length) {
    const cur = stack.pop()
    if (Array.isArray(cur)) {
      stack.push(...cur)
      continue
    }
    if (!cur || typeof cur !== 'object') continue
    const rec = cur as Rec
    if (pred(rec)) out.push(rec)
    for (const v of Object.values(rec)) stack.push(v)
  }
  return out
}
function tpl(expr: string): string {
  return '${' + expr + '}'
}

export interface FlowFeatureSubset {
  /** 是否挂载「预检后进入短信/2FA 验证步骤」分支与对应步骤面板。 */
  secondStep: boolean
  /** 是否挂载「首次/过期改密」步骤与分支（关闭时统一进入完成态）。 */
  passwordChange: boolean
  /** 是否挂载「多端冲突确认踢出」分支。 */
  deviceConfirm: boolean
}

export interface ProtocolFlowParams {
  label: string
  variant: 'center' | 'split' | 'background'
  stateField: string
  hostName: string
  stepIds: { credential: string; verify: string; rotate: string; done: string }
  features: FlowFeatureSubset
  urls: {
    precheck: string
    sendCode: string
    verifySecond: string
    tokenIssue?: string
    buildSession: string
    rotatePwd: string
    logout: string
    kickPeer: string
  }
  /** 内部表单控件 name（映射与提交目标键分离）。 */
  fieldNames: { account: string; secret: string; otp: string; newPwd: string }
  /** 后端请求体目标字段名映射。 */
  bodyKeys: {
    account: string
    secret: string
    smsKey: string
    otp: string
    tokenKey: string
    formKey: string
    token: string
    sessionSeed: string
    pwdTicket: string
    newPwd: string
  }
  /** token/issue 换证步骤响应字段路径（仅使用 tokenIssue 的协议需要）。 */
  exchangeResp: { formKey: string; token: string }
  /** 跨交互保存在外层 Scope 的会话票据字段名（写外层 Scope 用）。 */
  sessionScopeKey: string
  expr: {
    smsBranch: string
    multiBranch: string
    postSessionNeedPwd: string
    /** 外层 Scope 保存预检票据表达式（来自 submitSucc 的 result）。 */
    precheckTicketFromPrecheck: string
    /** 外层 Scope 保存会话票据表达式（来自 sessionOut）。 */
    sessionTicketFromSession: string
    /** 直接进入分支 session 输入的票据表达式。 */
    directSessionInput: string
  }
  countDownVar: string
  countDownTpl: string
  loginUrl: string
  labels: {
    account: string
    password: string
    submitPassword: string
    otp: string
    sendCode: string
    submitOtp: string
    newPwd: string
    submitNewPwd: string
    doneText: string
    confirmPeerText: string
  }
}

function buildSessionChain(params: ProtocolFlowParams, inputExpr: string): SchemaObject[] {
  const actions: SchemaObject[] = []
  if (params.urls.tokenIssue) {
    actions.push({
      actionType: 'ajax',
      api: {
        method: 'post',
        url: params.urls.tokenIssue,
        dataType: 'json',
        data: { [params.bodyKeys.tokenKey]: inputExpr },
      },
      outputVar: 'tokenOut',
    } as SchemaObject)
    actions.push({
      actionType: 'ajax',
      api: {
        method: 'post',
        url: params.urls.buildSession,
        dataType: 'json',
        data: {
          [params.bodyKeys.formKey]: tpl(`tokenOut.responseData.${params.exchangeResp.formKey}`),
          [params.bodyKeys.token]: tpl(`tokenOut.responseData.${params.exchangeResp.token}`),
        },
      },
      outputVar: 'sessionOut',
    } as SchemaObject)
  } else {
    actions.push({
      actionType: 'ajax',
      api: {
        method: 'post',
        url: params.urls.buildSession,
        dataType: 'json',
        data: { [params.bodyKeys.sessionSeed]: inputExpr },
      },
      outputVar: 'sessionOut',
    } as SchemaObject)
  }
  return actions
}

function buildPostSessionBranch(params: ProtocolFlowParams): SchemaObject[] {
  const transitionToDone = createStepTransitionAction({
    stateField: params.stateField,
    step: params.stepIds.done,
    target: params.hostName,
  }) as SchemaObject

  if (!params.features.passwordChange) {
    return [transitionToDone]
  }
  return [
    {
      actionType: 'sequence',
      expression: params.expr.postSessionNeedPwd,
      children: [
        {
          actionType: 'setValue',
          target: params.hostName,
          args: { value: { [params.sessionScopeKey]: params.expr.sessionTicketFromSession } },
        } as SchemaObject,
        createStepTransitionAction({
          stateField: params.stateField,
          step: params.stepIds.rotate,
          target: params.hostName,
        }) as SchemaObject,
      ],
    } as SchemaObject,
    {
      actionType: 'sequence',
      expression: `!(${params.expr.postSessionNeedPwd})`,
      children: [transitionToDone],
    } as SchemaObject,
  ]
}

/**
 * 消费方测试侧纯函数：只通过公开预置模板函数与通用动作 Schema 组装「外壳 + 多步骤内存状态 + 多 API 链」。
 * 模板源码本身不含下面任何一个协议字段或接口路径。
 */
export function buildAuthFlowSchema(params: ProtocolFlowParams): SchemaObject {
  const stateField = params.stateField
  const hostName = params.hostName

  // 凭据预检面板直接复用预置账号密码/短信模板（密码表单 api.url 指向预检接口、字段映射到预检目标字段）
  const credentialPanel = createCredentialSmsPanelTemplate({
    urls: {
      password: params.urls.precheck,
      sms: params.urls.verifySecond,
      sendCode: params.urls.sendCode,
    },
    formFieldNames: { username: params.fieldNames.account, password: params.fieldNames.secret },
    fieldMapping: { username: params.bodyKeys.account, password: params.bodyKeys.secret },
    labels: {
      username: params.labels.account,
      password: params.labels.password,
      submitPassword: params.labels.submitPassword,
    },
    initialMode: 'password',
    modeStateField: `${stateField}InnerMode`,
    countDownVar: 'unusedInnerCd',
  })

  // 定位密码表单（api.data 含密码映射目标键的那个 form），追加消费方事件动作链
  const pwdForms = findNodes(credentialPanel, (n) => n.type === 'form' && params.bodyKeys.secret in obj(obj(n.api).data))
  if (pwdForms.length !== 1) throw new Error('expected unique credential password form')
  pwdForms[0]!.onEvent = {
    submitSucc: { actions: [{ actionType: 'sequence', children: buildPrecheckRootChildren(params) }] },
  }

  const steps: Array<{ value: string; panel: SchemaObject }> = [
    { value: params.stepIds.credential, panel: credentialPanel },
  ]
  if (params.features.secondStep) {
    steps.push({ value: params.stepIds.verify, panel: buildSecondStepForm(params) })
  }
  if (params.features.passwordChange) {
    steps.push({ value: params.stepIds.rotate, panel: buildRotatePasswordForm(params) })
  }
  steps.push({
    value: params.stepIds.done,
    panel: {
      type: 'container',
      body: [{ type: 'tpl', tpl: params.labels.doneText, className: 'text-base font-semibold' }],
    } as SchemaObject,
  })

  const multiStep = createMultiStepPanelTemplate({
    stateField,
    hostName,
    initialStep: params.stepIds.credential,
    steps,
  })

  return createLoginShellTemplate({ variant: params.variant, panel: multiStep })
}

function buildPrecheckRootChildren(params: ProtocolFlowParams): SchemaObject[] {
  const hostName = params.hostName
  const children: SchemaObject[] = []
  const guardTerms: string[] = []

  if (params.features.deviceConfirm) {
    children.push({
      actionType: 'sequence',
      expression: params.expr.multiBranch,
      confirmText: params.labels.confirmPeerText,
      children: [
        {
          actionType: 'ajax',
          api: {
            method: 'post',
            url: params.urls.kickPeer,
            dataType: 'json',
            data: { [params.bodyKeys.tokenKey]: params.expr.precheckTicketFromPrecheck },
          },
        } as SchemaObject,
        ...buildSessionChain(params, params.expr.directSessionInput),
        ...buildPostSessionBranch(params),
      ],
    } as SchemaObject)
    guardTerms.push(`!(${params.expr.multiBranch})`)
  }

  if (params.features.secondStep) {
    children.push({
      actionType: 'sequence',
      expression: params.expr.smsBranch,
      children: [
        {
          actionType: 'setValue',
          target: hostName,
          args: {
            value: { [params.bodyKeys.smsKey]: params.expr.precheckTicketFromPrecheck },
          },
        } as SchemaObject,
        createStepTransitionAction({
          stateField: params.stateField,
          step: params.stepIds.verify,
          target: hostName,
        }) as SchemaObject,
      ],
    } as SchemaObject)
    guardTerms.push(`!(${params.expr.smsBranch})`)
  }

  const directExpr = guardTerms.length ? guardTerms.join(' && ') : 'true'
  children.push({
    actionType: 'sequence',
    expression: directExpr,
    children: [
      ...buildSessionChain(params, params.expr.directSessionInput),
      ...buildPostSessionBranch(params),
    ],
  } as SchemaObject)

  return children
}

function buildSecondStepForm(params: ProtocolFlowParams): SchemaObject {
  const keyField = params.bodyKeys.smsKey
  return {
    type: 'form',
    wrapWithPanel: false,
    api: {
      method: 'post',
      url: params.urls.verifySecond,
      dataType: 'json',
      data: {
        [params.bodyKeys.smsKey]: tpl(keyField),
        [params.bodyKeys.otp]: tpl(params.fieldNames.otp),
      },
    },
    body: [
      { type: 'hidden', name: keyField },
      {
        type: 'input-text',
        name: params.fieldNames.otp,
        label: params.labels.otp,
        required: true,
      },
      {
        type: 'button',
        actionType: 'ajax',
        label: params.labels.sendCode,
        api: {
          method: 'post',
          url: params.urls.sendCode,
          dataType: 'json',
          data: { [keyField]: tpl(keyField) },
        },
        countDown: tpl(params.countDownVar),
        countDownTpl: params.countDownTpl,
      },
      {
        type: 'submit',
        label: params.labels.submitOtp,
        level: 'primary',
        primary: true,
        block: true,
      },
    ],
    onEvent: {
      submitSucc: {
        actions: [
          {
            actionType: 'sequence',
            children: [
              ...buildSessionChain(params, tpl(keyField)),
              ...buildPostSessionBranch(params),
            ],
          },
        ],
      },
    },
  } as SchemaObject
}

function buildRotatePasswordForm(params: ProtocolFlowParams): SchemaObject {
  return {
    type: 'form',
    wrapWithPanel: false,
    api: {
      method: 'post',
      url: params.urls.rotatePwd,
      dataType: 'json',
      data: {
        [params.bodyKeys.pwdTicket]: tpl(params.sessionScopeKey),
        [params.bodyKeys.newPwd]: tpl(params.fieldNames.newPwd),
      },
    },
    body: [
      { type: 'hidden', name: params.sessionScopeKey },
      {
        type: 'input-password',
        name: params.fieldNames.newPwd,
        label: params.labels.newPwd,
        required: true,
      },
      {
        type: 'submit',
        label: params.labels.submitNewPwd,
        level: 'primary',
        primary: true,
        block: true,
      },
    ],
    onEvent: {
      submitSucc: {
        actions: [
          createPasswordChangeLogoutSequence({
            logoutUrl: params.urls.logout,
            loginUrl: params.loginUrl,
            continueOnLogoutError: true,
          }) as SchemaObject,
        ],
      },
    },
  } as SchemaObject
}

/** 参数化外层多步骤容器包装节点数量（用于子集开关纯结构断言）。 */
export function stepWrapperValues(schema: SchemaObject): string[] {
  const innerPage = findNodes(schema, (n) => n.type === 'page' && Array.isArray(n.body) && n.body.every((x) => obj(x).type === 'container' && typeof obj(x).visibleOn === 'string'))
  const target = innerPage[0]
  return target ? arr(target.body).map((n) => String(obj(obj(n).visibleOn).toString())) : []
}

export function makePassportRefFlowParams(partial?: Partial<FlowFeatureSubset>): ProtocolFlowParams {
  return {
    label: 'passport-ref',
    variant: 'center',
    stateField: 'passportStage',
    hostName: 'passportFlowHost',
    stepIds: { credential: 'credIn', verify: 'smsStep', rotate: 'firstPwdStep', done: 'portalDone' },
    features: { secondStep: true, passwordChange: true, deviceConfirm: false, ...(partial || {}) },
    urls: {
      precheck: '/identity-portal/pre-check',
      sendCode: '/identity-portal/sms/resend',
      verifySecond: '/identity-portal/sms/verify',
      tokenIssue: '/identity-portal/token/issue',
      buildSession: '/identity-portal/session/form',
      rotatePwd: '/identity-portal/password/rotate',
      logout: '/identity-portal/session/end',
      kickPeer: '/identity-portal/session/kick',
    },
    fieldNames: { account: 'portalAcctInput', secret: 'portalSecretInput', otp: 'portalOtpInput', newPwd: 'portalNewPwdInput' },
    bodyKeys: {
      account: 'userAcct',
      secret: 'userSecret',
      smsKey: 'flowKey',
      otp: 'otpCode',
      tokenKey: 'flowKey',
      formKey: 'formKey',
      token: 'token',
      sessionSeed: 'flowKey',
      pwdTicket: 'sessionId',
      newPwd: 'newSecret',
    },
    exchangeResp: { formKey: 'formKey', token: 'token' },
    sessionScopeKey: 'sessionTicketMem',
    expr: {
      smsBranch: 'result.needSms === true',
      multiBranch: 'result.otherSession === true',
      postSessionNeedPwd: 'sessionOut.responseData.firstFlag === 1',
      precheckTicketFromPrecheck: '${result.flowKey}',
      sessionTicketFromSession: '${sessionOut.responseData.sessionId}',
      directSessionInput: '${result.flowKey}',
    },
    countDownVar: 'cooldown_left',
    countDownTpl: '${timeLeft}秒后可重发',
    loginUrl: '/index.html#/portal-login',
    labels: {
      account: '门户账号标签',
      password: '门户口令标签',
      submitPassword: '门户预检按钮',
      otp: '门户短信验证码标签',
      sendCode: '门户发码按钮',
      submitOtp: '门户校验短信码按钮',
      newPwd: '门户首次新口令标签',
      submitNewPwd: '门户确认改密按钮',
      doneText: '门户登录已完成面板',
      confirmPeerText: '检测到其他在线端，确认踢出并继续？',
    },
  }
}

export function makeHeteroFlowParams(partial?: Partial<FlowFeatureSubset>): ProtocolFlowParams {
  return {
    label: 'hetero-gw',
    variant: 'split',
    stateField: 'gatewayStep',
    hostName: 'gatewayFlowHost',
    stepIds: { credential: 'gwCred', verify: 'otp2faStage', rotate: 'rotateExpired', done: 'gwSignedIn' },
    features: { secondStep: true, passwordChange: true, deviceConfirm: false, ...(partial || {}) },
    urls: {
      precheck: '/v2-gateway/entry-inspect',
      sendCode: '/v2-gateway/otp-push',
      verifySecond: '/v2-gateway/otp-verify',
      tokenIssue: undefined,
      buildSession: '/v2-gateway/session-mint',
      rotatePwd: '/v2-gateway/secret-reset',
      logout: '/v2-gateway/session-close',
      kickPeer: '/v2-gateway/peer-revoke',
    },
    fieldNames: { account: 'gwMobileInput', secret: 'gwSecretInput', otp: 'gwOtpDigitsInput', newPwd: 'gwResetInput' },
    bodyKeys: {
      account: 'mobileAccount',
      secret: 'secretCode',
      smsKey: 'challengeId',
      otp: 'otpDigits',
      tokenKey: 'challengeId',
      formKey: 'formKey',
      token: 'token',
      sessionSeed: 'challengeId',
      pwdTicket: 'authId',
      newPwd: 'plainNext',
    },
    exchangeResp: { formKey: '', token: '' },
    sessionScopeKey: 'gwAuthIdMem',
    expr: {
      smsBranch: "result.flowMode === 'OTP'",
      multiBranch: "result.flowMode === 'CONFLICT'",
      postSessionNeedPwd: "sessionOut.responseData.stageCode === 'MUST_ROTATE'",
      precheckTicketFromPrecheck: '${result.challengeId}',
      sessionTicketFromSession: '${sessionOut.responseData.authId}',
      directSessionInput: '${result.challengeId}',
    },
    countDownVar: 'cooldownSeconds',
    countDownTpl: '${timeLeft}秒后重发',
    loginUrl: '/v2/sign-in',
    labels: {
      account: '异构手机号标签',
      password: '异构密钥标签',
      submitPassword: '异构预检提交钮',
      otp: '异构 OTP 标签',
      sendCode: '异构推送动态码钮',
      submitOtp: '异构验证 OTP 钮',
      newPwd: '异构过期重置口令标签',
      submitNewPwd: '异构确认重置钮',
      doneText: '异构会话已签发完成页',
      confirmPeerText: '异构网关：确认撤销其它设备会话？',
    },
  }
}
