import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  hasDisplay,
  optionalDisplay,
  putDisplay,
  type ProDisplayText,
} from '../locale'
import {
  IDENT_RE,
  assertSafeUrl,
  clonePanelSchema,
  fail,
  isPlainObject,
  optionalString,
  requireObject,
} from './shared'

export type LoginShellVariant = 'center' | 'split' | 'background'
export type CredentialSmsMode = 'password' | 'sms'

/** 请求体目标字段名映射：键为逻辑输入槽位，值为后端 body 字段名。 */
export interface CredentialSmsFieldMapping {
  username?: string
  password?: string
  phone?: string
  smsCode?: string
}

/** 面板内部表单项 name（与提交目标键分离，便于经 api.data 做字段重命名）。 */
export interface CredentialSmsFormFieldNames {
  username?: string
  password?: string
  phone?: string
  smsCode?: string
  agreement?: string
}

export interface CredentialSmsAgreementOptions {
  /** 是否展示协议勾选框（默认 false）。 */
  show?: boolean
  /** 展示时是否必须勾选（默认 true，同时要求值为 true）。 */
  required?: boolean
  /** 勾选框旁文案；缺省回退 labels.agreement。 */
  label?: ProDisplayText
  /** 若声明，则把勾选值映射到该请求体字段名；未声明只参与本地校验不进请求体。 */
  targetField?: string
}

export interface CredentialSmsUrls {
  password: string
  sms: string
  sendCode: string
}

export interface CredentialSmsLabels {
  modePassword: ProDisplayText
  modeSms: ProDisplayText
  username: ProDisplayText
  password: ProDisplayText
  phone: ProDisplayText
  smsCode: ProDisplayText
  sendCode: ProDisplayText
  submitPassword: ProDisplayText
  submitSms: ProDisplayText
  agreement: ProDisplayText
}

export interface CredentialSmsPanelOptions {
  urls: CredentialSmsUrls
  fieldMapping?: CredentialSmsFieldMapping
  formFieldNames?: CredentialSmsFormFieldNames
  labels?: Partial<CredentialSmsLabels>
  agreement?: CredentialSmsAgreementOptions
  /** 外层容器内存 Scope 中保存当前登录方式的字段名（默认 'authMode'）。 */
  modeStateField?: string
  initialMode?: CredentialSmsMode
  /** 发码响应写回外层表单/Scope 数据域的倒计时秒数键（支持点路径），按钮 countDown 读取 '${...countDownVar}'。 */
  countDownVar: string
  countDownTpl?: string
  passwordMethod?: 'post' | 'put'
  smsMethod?: 'post' | 'put'
  sendCodeMethod?: 'post' | 'get'
}

export interface LoginShellOptions {
  variant?: LoginShellVariant
  logo?: string
  /** 单面板 Schema 片段（纯 JSON，深拷贝嵌入认证方式面板区）。 */
  panel?: SchemaObject
  /** 模板内置账号密码+短信双面板组合参数（与 panel 二选一）。 */
  panelOptions?: CredentialSmsPanelOptions
  title?: ProDisplayText
  description?: ProDisplayText
  brandTitle?: ProDisplayText
  brandDescription?: ProDisplayText
  className?: string
}

const DOT_PATH_RE = /^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)*$/
const BODY_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/

const PANEL_LABEL_KEYS = {
  modePassword: 'login.modePassword',
  modeSms: 'login.modeSms',
  username: 'login.username',
  password: 'login.password',
  phone: 'login.phone',
  smsCode: 'login.smsCode',
  sendCode: 'login.sendCode',
  submitPassword: 'login.submit',
  submitSms: 'login.submit',
  agreement: 'login.agreement',
} as const

function matchMethod(value: unknown, allowed: readonly string[], fallback: string, path: string): string {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !allowed.includes(value)) fail(path)
  return value
}

function credentialOverrides(raw: unknown): Partial<Record<keyof CredentialSmsLabels, ProDisplayText>> {
  const overrides = raw === undefined ? {} : requireObject(raw, 'labels')
  const labels: Partial<Record<keyof CredentialSmsLabels, ProDisplayText>> = {}
  for (const key of Object.keys(PANEL_LABEL_KEYS) as Array<keyof CredentialSmsLabels>) {
    const value = optionalDisplay(overrides[key], `labels.${key}`)
    if (value !== undefined) labels[key] = value
  }
  return labels
}

function labeled(base: SchemaObject, field: string, raw: unknown, fallbackKey: string): SchemaObject {
  return putDisplay(base, field, raw, fallbackKey)
}

type CredentialFormOptions = Pick<CredentialSmsPanelOptions,
  'fieldMapping' | 'formFieldNames' | 'labels' | 'agreement' | 'passwordMethod' | 'smsMethod' | 'sendCodeMethod'
>

type CredentialEndpoint = { url: string } | { operation: string }
type CredentialRequest =
  | { mode: 'password'; submit: CredentialEndpoint }
  | {
      mode: 'sms'
      submit: CredentialEndpoint
      sendCode: CredentialEndpoint
      requirePhone?: boolean
      countDownVar: string
      countDownTpl?: string
    }

/** 独立登录页和兼容双面板共用；调用方只传当前方式已经校验的接口。 */
export function createCredentialForm(options: CredentialFormOptions, request: CredentialRequest): SchemaObject {
  const labels = credentialOverrides(options.labels)
  const fmRaw = options.fieldMapping === undefined ? {} : requireObject(options.fieldMapping, 'fieldMapping')
  const fnRaw = options.formFieldNames === undefined ? {} : requireObject(options.formFieldNames, 'formFieldNames')

  const targetKey = (raw: unknown, fallback: string, path: string): string => {
    if (raw === undefined) return fallback
    if (typeof raw !== 'string' || !BODY_KEY_RE.test(raw)) fail(path)
    return raw
  }
  const formName = (raw: unknown, fallback: string, path: string): string => {
    if (raw === undefined) return fallback
    if (typeof raw !== 'string' || !IDENT_RE.test(raw)) fail(path)
    return raw
  }

  const principal = request.mode === 'password' ? 'username' : 'phone'
  const secret = request.mode === 'password' ? 'password' : 'smsCode'
  const principalKey = targetKey(fmRaw[principal], principal, `fieldMapping.${principal}`)
  const secretKey = targetKey(fmRaw[secret], secret, `fieldMapping.${secret}`)
  const principalName = formName(fnRaw[principal], principal, `formFieldNames.${principal}`)
  const secretName = formName(fnRaw[secret], secret, `formFieldNames.${secret}`)
  const fnAgree = formName(fnRaw.agreement, 'agreement', 'formFieldNames.agreement')

  const ag = options.agreement === undefined ? undefined : requireObject(options.agreement, 'agreement')
  const showAgreement = ag?.show === true
  if (ag && ag.required !== undefined && typeof ag.required !== 'boolean') fail('agreement.required')
  const agreementRequired = ag?.required !== false
  const agreementLabel = ag?.label !== undefined
    ? optionalDisplay(ag.label, 'agreement.label')
    : labels.agreement
  const agreementTarget = showAgreement
    ? ag?.targetField === undefined
      ? undefined
      : targetKey(ag.targetField, '', 'agreement.targetField')
    : undefined

  const agreementItem = (): SchemaObject => labeled({
    type: 'checkbox',
    name: fnAgree,
    label: false,
    required: agreementRequired,
    ...(agreementRequired ? { validations: { equals: true } } : {}),
  }, 'option', agreementLabel, PANEL_LABEL_KEYS.agreement)
  const principalValue = '${' + principalName + '}'
  const secretInput: SchemaObject = labeled({
    type: request.mode === 'password' ? 'input-password' : 'input-text',
    name: secretName,
    required: true,
  }, 'label', labels[secret], PANEL_LABEL_KEYS[secret])
  const body: SchemaObject[] = [
    labeled({ type: 'input-text', name: principalName, required: true }, 'label', labels[principal], PANEL_LABEL_KEYS[principal]),
  ]
  if (request.mode === 'sms') {
    if (typeof request.countDownVar !== 'string' || !DOT_PATH_RE.test(request.countDownVar)) fail('countDownVar')
    const sendButton: SchemaObject = labeled({
      type: 'button',
      actionType: 'ajax',
      ...(request.requirePhone ? { disabledOn: `!${principalName}` } : {}),
      api: {
        method: matchMethod(options.sendCodeMethod, ['post', 'get'], 'post', 'sendCodeMethod'),
        ...request.sendCode,
        dataType: 'json',
        data: { [principalKey]: principalValue },
      },
      countDown: '${' + request.countDownVar + '}',
      ...(request.countDownTpl !== undefined ? { countDownTpl: request.countDownTpl } : {}),
    }, 'label', labels.sendCode, PANEL_LABEL_KEYS.sendCode)
    body.push({ type: 'container', bodyClassName: 'flex items-center gap-2', body: [secretInput, sendButton] })
  } else {
    body.push(secretInput)
  }
  if (showAgreement) body.push(agreementItem())
  body.push(labeled({
    type: 'submit',
    level: 'primary',
    primary: true,
    block: true,
  }, 'label', request.mode === 'password' ? labels.submitPassword : labels.submitSms, PANEL_LABEL_KEYS.submitPassword))
  const methodKey = request.mode === 'password' ? 'passwordMethod' : 'smsMethod'
  return {
    type: 'form',
    mode: 'normal',
    wrapWithPanel: false,
    className: `vamis-auth-panel__form vamis-auth-panel__form--${request.mode}`,
    api: {
      method: matchMethod(options[methodKey], ['post', 'put'], 'post', methodKey),
      ...request.submit,
      dataType: 'json',
      data: {
        [principalKey]: principalValue,
        [secretKey]: '${' + secretName + '}',
        ...(agreementTarget ? { [agreementTarget]: '${' + fnAgree + '}' } : {}),
      },
    },
    body,
  }
}

/** 通用账号密码 + 短信登录双面板：接口、字段映射、词包、协议开关与倒计时变量全部来自参数。 */
export function createCredentialSmsPanelTemplate(options: CredentialSmsPanelOptions): SchemaObject {
  const raw = requireObject(options, 'options')
  if (!isPlainObject(raw.urls)) fail('urls')
  const urls = {
    password: assertSafeUrl(raw.urls.password, 'urls.password'),
    sms: assertSafeUrl(raw.urls.sms, 'urls.sms'),
    sendCode: assertSafeUrl(raw.urls.sendCode, 'urls.sendCode'),
  }

  const labels = credentialOverrides(raw.labels)

  const modeField = raw.modeStateField === undefined ? 'authMode' : raw.modeStateField
  if (typeof modeField !== 'string' || !IDENT_RE.test(modeField)) fail('modeStateField')

  const initialMode = raw.initialMode === undefined ? 'password' : raw.initialMode
  if (initialMode !== 'password' && initialMode !== 'sms') fail('initialMode')

  const passwordForm = createCredentialForm(options, { mode: 'password', submit: { url: urls.password } })
  const smsForm = createCredentialForm(options, {
    mode: 'sms',
    submit: { url: urls.sms },
    sendCode: { url: urls.sendCode },
    countDownVar: options.countDownVar,
    countDownTpl: options.countDownTpl,
  })

  return {
    type: 'page',
    className: 'vamis-auth-panel',
    bodyClassName: 'p-0',
    data: { [modeField]: initialMode },
    body: [
      {
        type: 'container',
        className: 'vamis-auth-panel__switcher',
        bodyClassName: 'mb-4 flex items-center gap-2',
        body: [
          labeled({
            type: 'button',
            actionType: 'setValue',
            args: { value: { [modeField]: 'password' } },
            className: 'flex-1',
          }, 'label', labels.modePassword, PANEL_LABEL_KEYS.modePassword),
          labeled({
            type: 'button',
            actionType: 'setValue',
            args: { value: { [modeField]: 'sms' } },
            className: 'flex-1',
          }, 'label', labels.modeSms, PANEL_LABEL_KEYS.modeSms),
        ],
      },
      {
        type: 'container',
        visibleOn: `${modeField} === 'password'`,
        body: [passwordForm],
      },
      {
        type: 'container',
        visibleOn: `${modeField} === 'sms'`,
        body: [smsForm],
      },
    ],
  }
}

function textBlock(text: unknown, bodyClassName: string): SchemaObject {
  return {
    type: 'container',
    bodyClassName,
    body: [putDisplay({ type: 'tpl' }, 'tpl', text)],
  }
}

function panelCard(slot: SchemaObject, options: LoginShellOptions): SchemaObject {
  const { title, description, logo } = options
  const header: SchemaObject[] = []
  if (logo !== undefined) {
    // 演示工程使用内联 SVG；只作为图片 src 交给 Image，不拼进 HTML。
    const src = /^data:image\/svg\+xml;charset=utf-8,[\w%!.~*'()-]+$/i.test(logo) ? logo : assertSafeUrl(logo, 'logo')
    header.push({
      type: 'container',
      className: 'vamis-login-shell__heading',
      bodyClassName: 'mb-3 flex items-center gap-3',
      body: [
        { type: 'image', src, width: 36, height: 36, thumbMode: 'contain', alt: '' },
        ...(hasDisplay(title) ? [textBlock(title, 'text-lg font-semibold')] : []),
      ],
    })
  } else if (hasDisplay(title)) header.push(textBlock(title, 'mb-2 text-base font-semibold'))
  if (hasDisplay(description)) header.push(textBlock(description, 'mb-4 text-sm text-muted-foreground'))
  const extraClass = options.variant === 'background' ? 'shadow-lg' : ''
  return {
    type: 'container',
    className: 'vamis-login-shell__card',
    bodyClassName: `bg-card text-card-foreground w-full max-w-md rounded-lg border p-6 shadow-xs ${extraClass}`.trim(),
    body: [...header, slot],
  }
}

/** 多套统一外观登录骨架：center / split / background 仅外层布局容器与 class 不同，共享同一认证面板区子树。 */
export function createLoginShellTemplate(options: LoginShellOptions): SchemaObject {
  const raw = requireObject(options, 'options')
  const variant = raw.variant === undefined ? 'center' : raw.variant
  if (variant !== 'center' && variant !== 'split' && variant !== 'background') fail('variant')

  const hasPanel = raw.panel !== undefined
  const hasPanelOptions = raw.panelOptions !== undefined
  if (hasPanel === hasPanelOptions) fail('panel')

  const panelSchema = hasPanel
    ? clonePanelSchema(raw.panel, 'panel')
    : createCredentialSmsPanelTemplate(raw.panelOptions as CredentialSmsPanelOptions)

  const title = optionalDisplay(raw.title, 'title')
  const description = optionalDisplay(raw.description, 'description')
  const brandTitle = optionalDisplay(raw.brandTitle, 'brandTitle')
  const brandDescription = optionalDisplay(raw.brandDescription, 'brandDescription')
  const extraClassName = optionalString(raw.className, 'className') ?? ''
  const logo = optionalString(raw.logo, 'logo')

  // 固定 name 的插槽容器在不同外观下结构完全一致，body[0] 即认证方式面板子树。
  const slot: SchemaObject = {
    type: 'container',
    name: 'authPanelSlot',
    className: 'vamis-login-shell__panel-slot',
    body: [panelSchema],
  }
  const card = panelCard(slot, { title, description, variant, logo })

  let bodyClassName = ''
  let children: SchemaObject[] = []

  if (variant === 'center') {
    bodyClassName = 'vamis-login-shell__body bg-background text-foreground flex w-full items-center justify-center p-6'
    children = [card]
  } else if (variant === 'split') {
    bodyClassName = 'vamis-login-shell__body bg-background text-foreground grid w-full grid-cols-1 lg:grid-cols-2'
    const heroBody: SchemaObject[] = []
    const leftTitle = hasDisplay(brandTitle) ? brandTitle : title
    const leftDesc = hasDisplay(brandDescription) ? brandDescription : description
    if (logo !== undefined) {
      const src = /^data:image\/svg\+xml;charset=utf-8,[\w%!.~*'()-]+$/i.test(logo) ? logo : assertSafeUrl(logo, 'logo')
      heroBody.push({ type: 'image', src, width: 48, height: 48, thumbMode: 'contain', alt: '' })
    }
    if (hasDisplay(leftTitle)) heroBody.push(textBlock(leftTitle, 'mb-4 text-lg font-semibold text-foreground'))
    if (hasDisplay(leftDesc)) heroBody.push(textBlock(leftDesc, 'text-sm text-muted-foreground'))
    children = [
      {
        type: 'container',
        className: 'vamis-login-shell__brand',
        bodyClassName: 'bg-muted text-muted-foreground hidden flex-col justify-center p-12 lg:flex',
        body: heroBody,
      },
      {
        type: 'container',
        className: 'vamis-login-shell__main',
        bodyClassName: 'flex w-full items-center justify-center p-6',
        body: [card],
      },
    ]
  } else {
    bodyClassName = 'vamis-login-shell__body bg-muted text-foreground flex w-full items-center justify-center bg-cover bg-center p-6'
    children = [card]
  }

  return {
    type: 'container',
    className: `vamis-login-shell vamis-login-shell--${variant}${extraClassName ? ` ${extraClassName}` : ''}`,
    bodyClassName,
    body: children,
  }
}
