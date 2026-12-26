import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'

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
  label?: string
  /** 若声明，则把勾选值映射到该请求体字段名；未声明只参与本地校验不进请求体。 */
  targetField?: string
}

export interface CredentialSmsUrls {
  password: string
  sms: string
  sendCode: string
}

export interface CredentialSmsLabels {
  modePassword: string
  modeSms: string
  username: string
  password: string
  phone: string
  smsCode: string
  sendCode: string
  submitPassword: string
  submitSms: string
  agreement: string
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
  /** 单面板 Schema 片段（纯 JSON，深拷贝嵌入认证方式面板区）。 */
  panel?: SchemaObject
  /** 模板内置账号密码+短信双面板组合参数（与 panel 二选一）。 */
  panelOptions?: CredentialSmsPanelOptions
  title?: string
  description?: string
  brandTitle?: string
  brandDescription?: string
  className?: string
}

const IDENT_RE = /^[a-zA-Z][a-zA-Z0-9_]*$/
const DOT_PATH_RE = /^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)*$/
const BODY_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/

const DEFAULT_PANEL_LABELS: CredentialSmsLabels = {
  modePassword: '账号密码',
  modeSms: '短信验证',
  username: '账号',
  password: '密码',
  phone: '手机号',
  smsCode: '验证码',
  sendCode: '获取验证码',
  submitPassword: '登录',
  submitSms: '登录',
  agreement: '我已阅读并同意协议',
}

function fail(path: string): never {
  throw new ProCompileError('INVALID_FIELDS', path)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function requireObject(value: unknown, path: string): Record<string, unknown> {
  if (!isPlainObject(value)) fail(path)
  return value
}

function optionalString(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string') fail(path)
  return value
}

function nonEmptyText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function assertSafeUrl(raw: unknown, path: string): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw !== raw.trim()) fail(path)
  if (/[\x00-\x20\x7f]/.test(raw)) fail(path)
  for (const ch of ['\\', "'", '"', '`', '<', '>']) {
    if (raw.includes(ch)) fail(path)
  }
  const stripped = raw
    .replace(/\$\{[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)*\}/g, 'tpl')
    .replace(/\{[a-zA-Z][a-zA-Z0-9_]*\}/g, 'p')
  if (stripped.includes('${') || stripped.includes('{') || stripped.includes('}')) fail(path)

  if (stripped.startsWith('/')) {
    if (stripped.startsWith('//') || stripped.includes('://')) fail(path)
    return raw
  }
  if (/^https?:\/\//i.test(stripped)) {
    let parsed: URL
    try {
      parsed = new URL(stripped)
    } catch {
      fail(path)
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') fail(path)
    if (!parsed.hostname || parsed.username || parsed.password) fail(path)
    return raw
  }
  fail(path)
}

function assertPlainJson(value: unknown, path: string, seen = new WeakSet<object>()): void {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail(path)
    return
  }
  if (typeof value !== 'object') fail(path)
  if (seen.has(value)) fail(path)
  seen.add(value)
  if (Array.isArray(value)) {
    for (const item of value) assertPlainJson(item, path, seen)
  } else {
    if (!isPlainObject(value)) fail(path)
    for (const item of Object.values(value)) assertPlainJson(item, path, seen)
  }
  seen.delete(value)
}

function clonePanelSchema(value: unknown, path: string): SchemaObject {
  if (!isPlainObject(value) || typeof value.type !== 'string' || value.type.trim() === '') fail(path)
  assertPlainJson(value, path)
  return JSON.parse(JSON.stringify(value)) as SchemaObject
}

function matchMethod(value: unknown, allowed: readonly string[], fallback: string, path: string): string {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !allowed.includes(value)) fail(path)
  return value
}

function buildMapping(
  options: CredentialSmsPanelOptions,
  labels: CredentialSmsLabels,
): {
  passwordForm: SchemaObject
  smsForm: SchemaObject
} {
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

  const fmUser = targetKey(fmRaw.username, 'username', 'fieldMapping.username')
  const fmPass = targetKey(fmRaw.password, 'password', 'fieldMapping.password')
  const fmPhone = targetKey(fmRaw.phone, 'phone', 'fieldMapping.phone')
  const fmSms = targetKey(fmRaw.smsCode, 'smsCode', 'fieldMapping.smsCode')

  const fnUser = formName(fnRaw.username, 'username', 'formFieldNames.username')
  const fnPass = formName(fnRaw.password, 'password', 'formFieldNames.password')
  const fnPhone = formName(fnRaw.phone, 'phone', 'formFieldNames.phone')
  const fnSms = formName(fnRaw.smsCode, 'smsCode', 'formFieldNames.smsCode')
  const fnAgree = formName(fnRaw.agreement, 'agreement', 'formFieldNames.agreement')

  const ag = options.agreement === undefined ? undefined : requireObject(options.agreement, 'agreement')
  const showAgreement = ag?.show === true
  if (ag && ag.required !== undefined && typeof ag.required !== 'boolean') fail('agreement.required')
  const agreementRequired = ag?.required !== false
  const agreementLabel =
    optionalString(ag?.label, 'agreement.label') ?? labels.agreement
  const agreementTarget = showAgreement
    ? ag?.targetField === undefined
      ? undefined
      : targetKey(ag.targetField, '', 'agreement.targetField')
    : undefined

  const agreementItem = (): SchemaObject => ({
    type: 'checkbox',
    name: fnAgree,
    label: false,
    option: agreementLabel,
    required: agreementRequired,
    ...(agreementRequired ? { validations: { equals: true } } : {}),
  })
  const appendAgreementData = (data: Record<string, unknown>) => {
    if (showAgreement && agreementTarget) data[agreementTarget] = '${' + fnAgree + '}'
  }

  const pwdBodyData: Record<string, unknown> = {
    [fmUser]: '${' + fnUser + '}',
    [fmPass]: '${' + fnPass + '}',
  }
  appendAgreementData(pwdBodyData)

  const smsBodyData: Record<string, unknown> = {
    [fmPhone]: '${' + fnPhone + '}',
    [fmSms]: '${' + fnSms + '}',
  }
  appendAgreementData(smsBodyData)

  const sendBodyData: Record<string, unknown> = {
    [fmPhone]: '${' + fnPhone + '}',
  }

  const passwordForm: SchemaObject = {
    type: 'form',
    mode: 'normal',
    wrapWithPanel: false,
    className: 'vamis-auth-panel__form vamis-auth-panel__form--password',
    api: {
      method: matchMethod(options.passwordMethod, ['post', 'put'], 'post', 'passwordMethod'),
      url: options.urls.password,
      dataType: 'json',
      data: pwdBodyData,
    },
    body: [
      {
        type: 'input-text',
        name: fnUser,
        label: labels.username,
        required: true,
      },
      {
        type: 'input-password',
        name: fnPass,
        label: labels.password,
        required: true,
      },
      ...(showAgreement ? [agreementItem()] : []),
      {
        type: 'submit',
        label: labels.submitPassword,
        level: 'primary',
        primary: true,
        block: true,
      },
    ],
  }

  const sendButton: SchemaObject = {
    type: 'button',
    actionType: 'ajax',
    label: labels.sendCode,
    api: {
      method: matchMethod(options.sendCodeMethod, ['post', 'get'], 'post', 'sendCodeMethod'),
      url: options.urls.sendCode,
      dataType: 'json',
      data: sendBodyData,
    },
    countDown: '${' + options.countDownVar + '}',
    ...(options.countDownTpl !== undefined ? { countDownTpl: options.countDownTpl } : {}),
  }

  const smsForm: SchemaObject = {
    type: 'form',
    mode: 'normal',
    wrapWithPanel: false,
    className: 'vamis-auth-panel__form vamis-auth-panel__form--sms',
    api: {
      method: matchMethod(options.smsMethod, ['post', 'put'], 'post', 'smsMethod'),
      url: options.urls.sms,
      dataType: 'json',
      data: smsBodyData,
    },
    body: [
      {
        type: 'input-text',
        name: fnPhone,
        label: labels.phone,
        required: true,
      },
      {
        type: 'container',
        bodyClassName: 'flex items-center gap-2',
        body: [
          {
            type: 'input-text',
            name: fnSms,
            label: labels.smsCode,
            required: true,
          },
          sendButton,
        ],
      },
      ...(showAgreement ? [agreementItem()] : []),
      {
        type: 'submit',
        label: labels.submitSms,
        level: 'primary',
        primary: true,
        block: true,
      },
    ],
  }

  return { passwordForm, smsForm }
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

  const labelsRaw = raw.labels === undefined ? {} : requireObject(raw.labels, 'labels')
  const labels = { ...DEFAULT_PANEL_LABELS }
  for (const key of Object.keys(DEFAULT_PANEL_LABELS) as Array<keyof CredentialSmsLabels>) {
    const v = optionalString(labelsRaw[key], `labels.${key}`)
    if (v !== undefined) labels[key] = v
  }

  const countDownVar = raw.countDownVar
  if (typeof countDownVar !== 'string' || !DOT_PATH_RE.test(countDownVar)) fail('countDownVar')

  const modeField = raw.modeStateField === undefined ? 'authMode' : raw.modeStateField
  if (typeof modeField !== 'string' || !IDENT_RE.test(modeField)) fail('modeStateField')

  const initialMode = raw.initialMode === undefined ? 'password' : raw.initialMode
  if (initialMode !== 'password' && initialMode !== 'sms') fail('initialMode')

  const normalizedOptions: CredentialSmsPanelOptions = {
    ...options,
    urls,
    countDownVar,
  }
  const { passwordForm, smsForm } = buildMapping(normalizedOptions, labels)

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
          {
            type: 'button',
            label: labels.modePassword,
            actionType: 'setValue',
            args: { value: { [modeField]: 'password' } },
            className: 'flex-1',
          },
          {
            type: 'button',
            label: labels.modeSms,
            actionType: 'setValue',
            args: { value: { [modeField]: 'sms' } },
            className: 'flex-1',
          },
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

function textBlock(text: string, bodyClassName: string): SchemaObject {
  return {
    type: 'container',
    bodyClassName,
    body: [{ type: 'tpl', tpl: text }],
  }
}

function panelCard(slot: SchemaObject, title: string | undefined, description: string | undefined, extraClass: string): SchemaObject {
  const header: SchemaObject[] = []
  if (nonEmptyText(title)) header.push(textBlock(title, 'mb-2 text-base font-semibold'))
  if (nonEmptyText(description)) header.push(textBlock(description, 'mb-4 text-sm text-muted-foreground'))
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

  const title = optionalString(raw.title, 'title')
  const description = optionalString(raw.description, 'description')
  const brandTitle = optionalString(raw.brandTitle, 'brandTitle')
  const brandDescription = optionalString(raw.brandDescription, 'brandDescription')
  const extraClassName = optionalString(raw.className, 'className') ?? ''

  // 固定 name 的插槽容器在不同外观下结构完全一致，body[0] 即认证方式面板子树。
  const slot: SchemaObject = {
    type: 'container',
    name: 'authPanelSlot',
    className: 'vamis-login-shell__panel-slot',
    body: [panelSchema],
  }

  let bodyClassName = ''
  let children: SchemaObject[] = []

  if (variant === 'center') {
    bodyClassName = 'bg-background text-foreground flex min-h-screen w-full items-center justify-center p-6'
    children = [panelCard(slot, title, description, '')]
  } else if (variant === 'split') {
    bodyClassName = 'bg-background text-foreground grid min-h-screen w-full grid-cols-1 lg:grid-cols-2'
    const heroBody: SchemaObject[] = []
    const leftTitle = nonEmptyText(brandTitle) ? brandTitle : title
    const leftDesc = nonEmptyText(brandDescription) ? brandDescription : description
    if (nonEmptyText(leftTitle)) heroBody.push(textBlock(leftTitle, 'mb-4 text-lg font-semibold text-foreground'))
    if (nonEmptyText(leftDesc)) heroBody.push(textBlock(leftDesc, 'text-sm text-muted-foreground'))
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
        body: [panelCard(slot, title, description, '')],
      },
    ]
  } else {
    bodyClassName = 'bg-muted text-foreground flex min-h-screen w-full items-center justify-center bg-cover bg-center p-6'
    children = [panelCard(slot, title, description, 'shadow-lg')]
  }

  return {
    type: 'container',
    className: `vamis-login-shell vamis-login-shell--${variant}${extraClassName ? ` ${extraClassName}` : ''}`,
    bodyClassName,
    body: children,
  }
}
