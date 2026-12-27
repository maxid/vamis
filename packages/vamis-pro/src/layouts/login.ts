import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  createCredentialForm,
  createLoginShellTemplate,
  type CredentialSmsPanelOptions,
  type LoginQuickAccountItem,
  type LoginShellOptions,
} from '../presets/auth-login'
import { createMultiStepPanelTemplate, createStepTransitionAction } from '../presets/auth-multistep'
import { createSocialSsoButtonFragment, type SocialSsoButtonItem } from '../presets/profile-status'
import { optionalDisplay, putDisplay, type ProDisplayText } from '../locale'
import { IDENT_RE, assertPlainJson, assertSafeUrl, fail, optionalString, requireObject } from '../presets/shared'

type LoginShell = Omit<LoginShellOptions, 'panel' | 'panelOptions'> & {
  type?: never
  layout?: 'login'
  /** 指向其他登录路由，使用宿主可识别的地址。 */
  navigation?: readonly SocialSsoButtonItem[]
}
type CredentialOptions = Pick<CredentialSmsPanelOptions, 'fieldMapping' | 'formFieldNames' | 'labels' | 'agreement' | 'fields' | 'remember' | 'forgot'>
type LoginRequest = { api: string; operation?: never } | { operation: string; api?: never }
type LoginSlider = {
  challengeApi: string | LoginRequest
  verifyApi: string | LoginRequest
  valueField?: string
  challengeParamMapping?: Record<string, unknown>
  label?: ProDisplayText
}
type LoginSubmit = LoginRequest & { slider?: LoginSlider }
type VerifyOptions = LoginSubmit & {
  mode: 'verify'
  labels?: { account?: ProDisplayText; otpCode?: ProDisplayText; next?: ProDisplayText; back?: ProDisplayText; submit?: ProDisplayText }
}

export type LoginPageConfig = LoginShell & (
  | (CredentialOptions & LoginSubmit & { mode: 'password'; quickAccounts?: readonly LoginQuickAccountItem[] })
  | (CredentialOptions & LoginSubmit & { mode: 'sms'; sendCode: LoginRequest & { countDownVar?: string } })
  | { mode: 'sso'; links: readonly SocialSsoButtonItem[]; api?: never; operation?: never; slider?: never }
  | VerifyOptions
)

function endpoint(input: LoginRequest, path = 'login') {
  const { api, operation, url } = requireObject(input, path)
  if (url !== undefined) fail(`${path}.url`)
  if (operation === undefined) return { url: assertSafeUrl(api, `${path}.api`) }
  if (api !== undefined || typeof operation !== 'string' || !operation.split('.').every(key => IDENT_RE.test(key))) {
    fail(`${path}.operation`)
  }
  return { operation }
}

/** 只处理提交表单，不改第一步或短信发码请求。票据由本次验证写入，不能从上层数据域继承。 */
function withSlider(form: SchemaObject, slider?: LoginSlider): SchemaObject {
  if (slider === undefined) return form
  requireObject(slider, 'slider')
  const api = requireObject(form.api, 'api')
  const data = requireObject(api.data, 'api.data')
  if ('sliderTicket' in data || Object.values(data).includes('${sliderTicket}')) fail('sliderTicket')
  if (!Array.isArray(form.body)) fail('body')
  const submit = form.body.findIndex(item => typeof item === 'object' && item.type === 'submit')
  if (submit < 0 || form.body.some(item => typeof item === 'object' && item.name === 'sliderTicket')) fail('sliderTicket')
  const binding = (key: 'challengeApi' | 'verifyApi') => {
    const input = slider[key]
    return endpoint(typeof input === 'string' ? { api: input } : input, `slider.${key}`)
  }
  const field: SchemaObject = putDisplay({
    type: 'slider-verify',
    name: 'sliderTicket',
    required: true,
    challengeApi: { method: 'get', ...binding('challengeApi') },
    verifyApi: { method: 'post', ...binding('verifyApi') },
    resetOnFail: true,
  }, 'label', optionalDisplay(slider.label, 'slider.label'), 'login.slider')
  if (slider.valueField !== undefined) field.valueField = optionalString(slider.valueField, 'slider.valueField')
  if (slider.challengeParamMapping !== undefined) {
    field.challengeParamMapping = requireObject(slider.challengeParamMapping, 'slider.challengeParamMapping')
  }
  form.body.splice(submit, 0, field)
  form.data = { sliderTicket: '' }
  data.sliderTicket = '${sliderTicket}'
  return form
}

function verifyPanel(config: VerifyOptions): SchemaObject {
  const hostName = 'loginVerifyHost'
  const stateField = 'verifyStep'
  const transition = (step: string) => createStepTransitionAction({ stateField, step, target: hostName })
  const labels = config.labels === undefined ? {} : requireObject(config.labels, 'labels')
  const label = (name: string) => optionalDisplay(labels[name], `labels.${name}`)
  return createMultiStepPanelTemplate({
    hostName,
    stateField,
    initialData: { account: '' },
    steps: [
      {
        value: 'account',
        panel: {
          type: 'form',
          wrapWithPanel: false,
          // 本地提交先刷新延迟写入并校验，target 将账号合并到 Page 内存域，再切步。
          target: hostName,
          onEvent: { submit: { actions: [transition('otp')] } },
          body: [
            putDisplay({ type: 'input-text', name: 'account', required: true, trimContents: true }, 'label', label('account'), 'login.verify.account'),
            putDisplay({ type: 'submit', level: 'primary', block: true }, 'label', label('next'), 'login.verify.next'),
          ],
        },
      },
      {
        value: 'otp',
        panel: withSlider({
          type: 'form',
          wrapWithPanel: false,
          api: {
            ...endpoint(config),
            method: 'post',
            dataType: 'json',
            data: { username: '${account}', otpCode: '${otpInput}' },
          },
          body: [
            { type: 'hidden', name: 'account', required: true },
            putDisplay({ type: 'input-text', name: 'otpInput', required: true }, 'label', label('otpCode'), 'login.verify.otp'),
            putDisplay({ type: 'submit', level: 'primary', block: true }, 'label', label('submit'), 'login.verify.submit'),
            putDisplay({ type: 'button', level: 'link', ...transition('account') }, 'label', label('back'), 'login.verify.back'),
          ],
        }, config.slider),
      },
    ],
  })
}

function loginPanel(config: LoginPageConfig): SchemaObject {
  if (config.mode !== 'password' && (config as { quickAccounts?: unknown }).quickAccounts !== undefined) {
    fail('quickAccounts')
  }
  switch (config.mode) {
    case 'password':
      return withSlider(createCredentialForm(config, { mode: 'password', submit: endpoint(config) }), config.slider)
    case 'sms':
      return withSlider(createCredentialForm(config, {
        mode: 'sms',
        submit: endpoint(config),
        sendCode: endpoint(config.sendCode, 'sendCode'),
        requirePhone: true,
        countDownVar: config.sendCode.countDownVar ?? 'cooldown',
      }), config.slider)
    case 'sso':
      if (config.slider !== undefined) fail('slider')
      if (!Array.isArray(config.links) || !config.links.length) fail('links')
      return {
        type: 'container',
        className: 'vamis-auth-panel__sso',
        bodyClassName: 'flex flex-col gap-2',
        body: createSocialSsoButtonFragment(config.links, { block: true }),
      }
    case 'verify':
      return verifyPanel(config)
    default:
      return fail('mode')
  }
}

/** 只编译当前路由的登录方式，切换外观不改变认证逻辑。 */
export function compileLoginPage(config: LoginPageConfig): SchemaObject {
  const raw = requireObject(config, 'login')
  assertPlainJson(raw, 'login')
  if (raw.type !== undefined) fail('type')
  if (raw.layout !== undefined && raw.layout !== 'login') fail('layout')
  if (raw.mode === 'sso' && (raw.api !== undefined || raw.operation !== undefined || raw.url !== undefined)) fail('links')
  const body = [loginPanel(config)]
  if (config.navigation !== undefined) {
    const buttons = createSocialSsoButtonFragment(config.navigation, { level: 'link' })
    if (buttons.length) body.push({
      type: 'container',
      className: 'vamis-login-shell__navigation',
      bodyClassName: 'mt-4 flex flex-wrap items-center justify-center',
      body: buttons,
    })
  }
  return createLoginShellTemplate({ ...config, panel: { type: 'container', className: 'vamis-auth-panel', body } })
}
