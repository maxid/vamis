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
export type LoginBrandPosition = 'top-start' | 'center'
export type LoginBrandStyle = 'plain' | 'accent'
export type LoginCardChrome = 'card' | 'plain'
export type CredentialSmsMode = 'password' | 'sms'

export interface LoginFieldChrome {
  placeholder?: ProDisplayText
  prefix?: ProDisplayText
  className?: string
  /** 为 true 时不画字段标签，占位文案承担提示。 */
  hideLabel?: boolean
}

export interface LoginFieldsChrome {
  username?: LoginFieldChrome
  password?: LoginFieldChrome
  phone?: LoginFieldChrome
  smsCode?: LoginFieldChrome
}

export interface CredentialRememberOptions {
  show?: boolean
  label?: ProDisplayText
  name?: string
  defaultChecked?: boolean
}

export interface CredentialForgotOptions {
  show?: boolean
  label?: ProDisplayText
  url: string
}

export interface LoginBrandFeature {
  title: ProDisplayText
  description?: ProDisplayText
  mark?: ProDisplayText
}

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
  remember?: string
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

/** 密码登录快捷填入账号：在描述行位置渲染「前缀 + 账号分段切换」，点击将账号与密码合并写入当前表单（不自动提交、不清空其它勾选）。 */
export interface LoginQuickAccountItem {
  username: string
  password: string
  /** 选项文案，缺省只显示账号 username（不展示密码）；可传词包 key。 */
  label?: ProDisplayText
  /** 悬停提示文案，缺省走词包 Pro.login.quickAccountFill。 */
  hint?: ProDisplayText
}

export interface CredentialSmsPanelOptions {
  urls: CredentialSmsUrls
  /** 仅密码表单渲染的快捷填入账号卡；短信表单忽略以便双面板共享参数。 */
  quickAccounts?: readonly LoginQuickAccountItem[]
  fieldMapping?: CredentialSmsFieldMapping
  formFieldNames?: CredentialSmsFormFieldNames
  labels?: Partial<CredentialSmsLabels>
  agreement?: CredentialSmsAgreementOptions
  fields?: LoginFieldsChrome
  remember?: CredentialRememberOptions
  forgot?: CredentialForgotOptions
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
  /** 分栏左上角系统名；缺省回退 brandTitle 再回退 title。 */
  systemName?: ProDisplayText
  /** 左右分栏时左侧占比，整数 20–80，默认 50。 */
  splitRatio?: number
  /** 分栏品牌位置，默认 top-start。 */
  brandPosition?: LoginBrandPosition
  /** 分栏左侧视觉，accent 用主色底和装饰层，具体皮肤由样式覆盖。 */
  brandStyle?: LoginBrandStyle
  brandClassName?: string
  brandFeatures?: readonly LoginBrandFeature[]
  brandFooter?: ProDisplayText
  /** 登录卡片外观。split 默认 plain 无边框，其它外观默认 card。 */
  cardChrome?: LoginCardChrome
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
  'fieldMapping' | 'formFieldNames' | 'labels' | 'agreement' | 'fields' | 'remember' | 'forgot'
  | 'passwordMethod' | 'smsMethod' | 'sendCodeMethod' | 'quickAccounts'
>

/** 编译快捷填入分段行：与原 description 同位置的单行「前缀 + 分段槽」，选中态随表单账号字段实时联动。 */
function quickAccountsBlock(raw: unknown, principalName: string, secretName: string): SchemaObject {
  if (!Array.isArray(raw) || raw.length === 0) fail('quickAccounts')
  const buttons = raw.map((item, index) => {
    const entry = requireObject(item, `quickAccounts.${index}`)
    if (typeof entry.username !== 'string' || !entry.username) fail(`quickAccounts.${index}.username`)
    if (typeof entry.password !== 'string' || !entry.password) fail(`quickAccounts.${index}.password`)
    const label = entry.label === undefined
      ? entry.username
      : optionalDisplay(entry.label, `quickAccounts.${index}.label`)!
    const button = putDisplay({
      type: 'button',
      actionType: 'setValue',
      size: 'xs',
      className: {
        'vamis-auth-quick-account': true,
        'is-active': `${principalName} === ${JSON.stringify(entry.username)}`,
      },
      args: { value: { [principalName]: entry.username, [secretName]: entry.password } },
    }, 'label', label)
    if (entry.hint !== undefined) {
      putDisplay(button, 'title', optionalDisplay(entry.hint, `quickAccounts.${index}.hint`))
    } else {
      putDisplay(button, 'title', undefined, 'login.quickAccountFill')
    }
    return button
  })
  return {
    type: 'container',
    className: 'vamis-auth-quick-accounts',
    bodyClassName: 'vamis-auth-quick-accounts__row',
    body: [
      putDisplay({ type: 'tpl', className: 'vamis-auth-quick-accounts__hint' }, 'tpl', undefined, 'login.quickAccountsHint'),
      {
        type: 'container',
        className: 'vamis-auth-quick-accounts__seg',
        bodyClassName: 'vamis-auth-quick-accounts__seg-body',
        body: buttons,
      },
    ],
  }
}

function logoSrc(logo: string): string {
  return /^data:image\/svg\+xml;charset=utf-8,[\w%!.~*'()-]+$/i.test(logo) ? logo : assertSafeUrl(logo, 'logo')
}

function applyFieldChrome(node: SchemaObject, raw: unknown, path: string): SchemaObject {
  if (raw === undefined) return node
  const chrome = requireObject(raw, path)
  const placeholder = optionalDisplay(chrome.placeholder, `${path}.placeholder`)
  if (placeholder !== undefined) putDisplay(node, 'placeholder', placeholder)
  const prefix = optionalDisplay(chrome.prefix, `${path}.prefix`)
  if (prefix !== undefined) putDisplay(node, 'prefix', prefix)
  const className = optionalString(chrome.className, `${path}.className`)
  if (className) node.className = className
  if (chrome.hideLabel !== undefined && typeof chrome.hideLabel !== 'boolean') fail(`${path}.hideLabel`)
  if (chrome.hideLabel === true) node.label = false
  return node
}

function splitLeftPercent(value: unknown): number {
  if (value === undefined) return 50
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 20 || value > 80) fail('splitRatio')
  return value
}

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
  const fnRemember = formName(
    (fnRaw as Record<string, unknown>).remember,
    'rememberMe',
    'formFieldNames.remember',
  )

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
  const fieldsRaw = options.fields === undefined ? {} : requireObject(options.fields, 'fields')
  const principalValue = '${' + principalName + '}'
  const secretInput: SchemaObject = applyFieldChrome(labeled({
    type: request.mode === 'password' ? 'input-password' : 'input-text',
    name: secretName,
    required: true,
  }, 'label', labels[secret], PANEL_LABEL_KEYS[secret]), fieldsRaw[secret], `fields.${secret}`)
  const body: SchemaObject[] = [
    applyFieldChrome(
      labeled({ type: 'input-text', name: principalName, required: true }, 'label', labels[principal], PANEL_LABEL_KEYS[principal]),
      fieldsRaw[principal],
      `fields.${principal}`,
    ),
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
  const rememberRaw = options.remember === undefined ? undefined : requireObject(options.remember, 'remember')
  const forgotRaw = options.forgot === undefined ? undefined : requireObject(options.forgot, 'forgot')
  const showRemember = rememberRaw?.show === true
  const showForgot = forgotRaw?.show === true
  if (rememberRaw && rememberRaw.defaultChecked !== undefined && typeof rememberRaw.defaultChecked !== 'boolean') {
    fail('remember.defaultChecked')
  }
  const rememberName = rememberRaw?.name === undefined ? fnRemember : formName(rememberRaw.name, fnRemember, 'remember.name')
  const rememberItem = showRemember
    ? labeled({
      type: 'checkbox',
      name: rememberName,
      label: false,
      ...(rememberRaw?.defaultChecked === true ? { value: true } : {}),
    }, 'option', rememberRaw?.label !== undefined ? optionalDisplay(rememberRaw.label, 'remember.label') : undefined, 'login.remember')
    : undefined
  const forgotItem = showForgot
    ? labeled({
      type: 'button',
      level: 'link',
      actionType: 'url',
      url: assertSafeUrl(forgotRaw?.url, 'forgot.url'),
    }, 'label', forgotRaw?.label !== undefined ? optionalDisplay(forgotRaw.label, 'forgot.label') : undefined, 'login.forgot')
    : undefined
  if (rememberItem || forgotItem) {
    body.push({
      type: 'container',
      className: 'vamis-auth-panel__meta',
      bodyClassName: 'mb-3 flex items-center justify-between gap-2',
      body: [...(rememberItem ? [rememberItem] : []), ...(forgotItem ? [forgotItem] : [])],
    })
  }
  if (showAgreement) body.push(agreementItem())
  if (request.mode === 'password' && options.quickAccounts !== undefined) {
    body.unshift(quickAccountsBlock(options.quickAccounts, principalName, secretName))
  }
  body.push(labeled({
    type: 'submit',
    level: 'primary',
    primary: true,
    block: true,
    className: 'vamis-auth-panel__submit',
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

function panelCard(slot: SchemaObject, options: LoginShellOptions & { showLogo?: boolean; cardChrome?: LoginCardChrome }): SchemaObject {
  const { title, description, logo } = options
  const header: SchemaObject[] = []
  const showLogo = options.showLogo !== false && logo !== undefined
  if (showLogo) {
    // 演示工程使用内联 SVG；只作为图片 src 交给 Image，不拼进 HTML。
    const src = logoSrc(logo!)
    header.push({
      type: 'container',
      className: 'vamis-login-shell__heading',
      bodyClassName: 'mb-3 flex items-center gap-3',
      body: [
        { type: 'image', src, width: 36, height: 36, thumbMode: 'contain', innerClassName: 'no-border', alt: '' },
        ...(hasDisplay(title) ? [textBlock(title, 'text-lg font-semibold')] : []),
      ],
    })
  } else if (hasDisplay(title)) header.push(textBlock(title, 'mb-2 text-base font-semibold'))
  if (hasDisplay(description)) header.push(textBlock(description, 'mb-4 text-sm text-muted-foreground'))
  const plain = options.cardChrome === 'plain'
  const extraClass = !plain && options.variant === 'background' ? ' shadow-lg' : ''
  return {
    type: 'container',
    className: `vamis-login-shell__card${plain ? ' is-plain' : ''}`,
    bodyClassName: plain
      ? 'vamis-login-shell__card-body is-plain w-full'
      : `bg-card text-card-foreground w-full max-w-md rounded-lg border p-6 shadow-xs${extraClass}`,
    body: [...header, slot],
  }
}

function readBrandFeatures(raw: unknown): LoginBrandFeature[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) fail('brandFeatures')
  return raw.map((item, index) => {
    const feature = requireObject(item, `brandFeatures.${index}`)
    const title = optionalDisplay(feature.title, `brandFeatures.${index}.title`)
    if (!hasDisplay(title)) fail(`brandFeatures.${index}.title`)
    return {
      title: title!,
      ...(feature.description !== undefined
        ? { description: optionalDisplay(feature.description, `brandFeatures.${index}.description`) }
        : {}),
      ...(feature.mark !== undefined ? { mark: optionalDisplay(feature.mark, `brandFeatures.${index}.mark`) } : {}),
    }
  })
}

function brandPane(options: {
  logo?: string
  systemName?: ProDisplayText
  brandTitle?: ProDisplayText
  brandDescription?: ProDisplayText
  title?: ProDisplayText
  description?: ProDisplayText
  brandPosition: LoginBrandPosition
  brandClassName?: string
  brandFeatures: LoginBrandFeature[]
  brandFooter?: ProDisplayText
}): SchemaObject {
  const top = options.brandPosition !== 'center'
  const name = hasDisplay(options.systemName)
    ? options.systemName
    : hasDisplay(options.brandTitle)
      ? options.brandTitle
      : options.title
  const identity: SchemaObject[] = []
  if (options.logo) {
    identity.push({
      type: 'image',
      src: logoSrc(options.logo),
      width: top ? 40 : 48,
      height: top ? 40 : 48,
      thumbMode: 'contain',
      innerClassName: 'no-border',
      alt: '',
    })
  }
  if (hasDisplay(name)) identity.push(textBlock(name, 'vamis-login-shell__system-name'))
  const hero: SchemaObject[] = []
  if (hasDisplay(options.brandTitle) && options.brandTitle !== name) {
    hero.push(textBlock(options.brandTitle, 'vamis-login-shell__brand-title'))
  }
  const leftDesc = hasDisplay(options.brandDescription) ? options.brandDescription : options.description
  if (hasDisplay(leftDesc)) hero.push(textBlock(leftDesc, 'vamis-login-shell__brand-desc'))
  for (const feature of options.brandFeatures) {
    hero.push({
      type: 'container',
      className: 'vamis-login-shell__feature',
      bodyClassName: 'vamis-login-shell__feature-body',
      body: [
        ...(hasDisplay(feature.mark) ? [textBlock(feature.mark, 'vamis-login-shell__feature-mark')] : []),
        {
          type: 'container',
          className: 'vamis-login-shell__feature-copy',
          bodyClassName: 'vamis-login-shell__feature-copy-body',
          body: [
            textBlock(feature.title, 'vamis-login-shell__feature-title'),
            ...(hasDisplay(feature.description) ? [textBlock(feature.description, 'vamis-login-shell__feature-desc')] : []),
          ],
        },
      ],
    })
  }
  const body: SchemaObject[] = []
  if (identity.length) {
    body.push({
      type: 'container',
      className: top ? 'vamis-login-shell__brand-top' : 'vamis-login-shell__brand-hero',
      bodyClassName: top ? 'vamis-login-shell__brand-top-body' : 'vamis-login-shell__brand-identity',
      body: identity,
    })
  }
  if (hero.length) {
    body.push({
      type: 'container',
      className: 'vamis-login-shell__brand-hero',
      bodyClassName: 'vamis-login-shell__brand-hero-body',
      body: hero,
    })
  }
  if (hasDisplay(options.brandFooter)) {
    body.push(textBlock(options.brandFooter, 'vamis-login-shell__brand-foot'))
  }
  return {
    type: 'container',
    className: `vamis-login-shell__brand${options.brandClassName ? ` ${options.brandClassName}` : ''}`,
    bodyClassName: `vamis-login-shell__brand-body ${top ? 'is-top' : 'is-center'} hidden lg:flex`,
    body,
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
  const systemName = optionalDisplay(raw.systemName, 'systemName')
  const brandFooter = optionalDisplay(raw.brandFooter, 'brandFooter')
  const extraClassName = optionalString(raw.className, 'className') ?? ''
  const logo = optionalString(raw.logo, 'logo')
  const brandClassName = optionalString(raw.brandClassName, 'brandClassName')
  const brandFeatures = readBrandFeatures(raw.brandFeatures)
  const brandPosition = raw.brandPosition === undefined
    ? (variant === 'split' ? 'top-start' : 'center')
    : raw.brandPosition
  if (brandPosition !== 'top-start' && brandPosition !== 'center') fail('brandPosition')
  const brandStyle = raw.brandStyle === undefined ? 'plain' : raw.brandStyle
  if (brandStyle !== 'plain' && brandStyle !== 'accent') fail('brandStyle')
  const cardChrome = raw.cardChrome === undefined
    ? (variant === 'split' ? 'plain' : 'card')
    : raw.cardChrome
  if (cardChrome !== 'card' && cardChrome !== 'plain') fail('cardChrome')
  const splitRatio = variant === 'split' ? splitLeftPercent(raw.splitRatio) : undefined

  // 固定 name 的插槽容器在不同外观下结构完全一致，body[0] 即认证方式面板子树。
  const slot: SchemaObject = {
    type: 'container',
    name: 'authPanelSlot',
    className: 'vamis-login-shell__panel-slot',
    body: [panelSchema],
  }
  const card = panelCard(slot, {
    title,
    description,
    variant,
    logo,
    cardChrome,
    showLogo: variant !== 'split',
  })

  let bodyClassName = ''
  let children: SchemaObject[] = []

  if (variant === 'center') {
    bodyClassName = 'vamis-login-shell__body bg-background text-foreground flex w-full items-center justify-center p-6'
    children = [card]
  } else if (variant === 'split') {
    bodyClassName = 'vamis-login-shell__body bg-background text-foreground grid w-full grid-cols-1'
    children = [
      brandPane({
        logo,
        systemName,
        brandTitle,
        brandDescription,
        title,
        description,
        brandPosition,
        brandClassName,
        brandFeatures,
        brandFooter,
      }),
      {
        type: 'container',
        className: 'vamis-login-shell__main',
        bodyClassName: 'vamis-login-shell__main-body flex w-full items-center justify-center p-6',
        body: [card],
      },
    ]
  } else {
    bodyClassName = 'vamis-login-shell__body bg-muted text-foreground flex w-full items-center justify-center bg-cover bg-center p-6'
    children = [card]
  }

  const className = [
    'vamis-login-shell',
    `vamis-login-shell--${variant}`,
    variant === 'split' && brandPosition === 'top-start' ? 'vamis-login-shell--brand-top' : '',
    variant === 'split' && brandStyle === 'accent' ? 'vamis-login-shell--brand-accent' : '',
    extraClassName,
  ].filter(Boolean).join(' ')

  return {
    type: 'container',
    className,
    bodyClassName,
    ...(splitRatio !== undefined ? { style: { '--login-split-left': `${splitRatio}%` } } : {}),
    body: children,
  }
}
