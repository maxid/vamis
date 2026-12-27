import type { SchemaObject } from '@maxid-open/vamis-core'
import { optionalDisplay, putDisplay, type ProDisplayText } from '../locale'
import { createPasswordChangeLogoutSequence, type PasswordChangeLogoutOptions } from './auth-multistep'
import {
  IDENT_RE,
  assertSafeUrl,
  fail,
  nonEmptyText,
  optionalString,
  requireObject,
} from './shared'

const BODY_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/

export interface SocialSsoButtonItem {
  label: ProDisplayText
  icon?: string
  url: string
}

export interface SocialSsoButtonListOptions {
  level?: string
  block?: boolean
}

export type ProfileFieldInputType = 'input-text' | 'input-email' | 'input-password' | 'textarea'

export interface ProfileFieldSpec {
  /** 表单内部字段名（initApi 回填与该 name 对应）。 */
  name: string
  label: ProDisplayText
  inputType?: ProfileFieldInputType
  required?: boolean
  disabled?: boolean
  placeholder?: string
}

export interface ProfileSectionOptions {
  /** 保存资料接口 URL。 */
  url: string
  /** 可选资料回显 GET 接口 URL（回填表单内部 name 字段）。 */
  initUrl?: string
  method?: 'post' | 'put'
  /** 内部字段名 -> 保存请求体目标字段名（未列出的内部字段不进提交白名单）。 */
  fieldMapping?: Readonly<Record<string, string>>
  fields?: readonly ProfileFieldSpec[]
  labels?: { title?: ProDisplayText; submit?: ProDisplayText }
}

export interface PasswordChangeFieldNames {
  oldPassword?: string
  newPassword?: string
  confirmPassword?: string
}

export interface PasswordChangeSectionOptions {
  url: string
  method?: 'post' | 'put'
  fieldNames?: PasswordChangeFieldNames
  fieldMapping?: PasswordChangeFieldNames
  labels?: {
    title?: ProDisplayText
    oldPassword?: ProDisplayText
    newPassword?: ProDisplayText
    confirmPassword?: ProDisplayText
    submit?: ProDisplayText
  }
  /** 可选：改密成功后执行的登出重登序列参数（复用 createPasswordChangeLogoutSequence）。 */
  onSuccessRelogin?: PasswordChangeLogoutOptions
}

export interface ProfilePageOptions {
  profile: ProfileSectionOptions
  password: PasswordChangeSectionOptions
  className?: string
}

export type ExceptionKind = '403' | '404' | '500'

export interface ExceptionPageOptions {
  kind: ExceptionKind
  title?: ProDisplayText
  description?: ProDisplayText
  homeUrl?: string
  homeLabel?: ProDisplayText
  backLabel?: ProDisplayText
  showBack?: boolean
}

export type ResultPageKind = 'success' | 'error' | 'warning' | 'info'

export interface ResultActionItem {
  label: ProDisplayText
  url: string
  primary?: boolean
}

export interface ResultPageOptions {
  kind?: ResultPageKind
  title?: ProDisplayText
  description?: ProDisplayText
  actions?: readonly ResultActionItem[]
}

function optionalBoolean(value: unknown, path: string): boolean | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'boolean') fail(path)
  return value
}

function bodyKey(raw: unknown, fallback: string, path: string): string {
  if (raw === undefined) return fallback
  if (typeof raw !== 'string' || !BODY_KEY_RE.test(raw)) fail(path)
  return raw
}

/** 社交/SSO 跳转按钮片段：只生成标准 button + url 跳转动作节点列表，不内嵌外部授权页。 */
export function createSocialSsoButtonFragment(
  items: readonly SocialSsoButtonItem[],
  options?: SocialSsoButtonListOptions,
): SchemaObject[] {
  if (!Array.isArray(items)) fail('items')
  const opt = options === undefined ? undefined : requireObject(options, 'options')
  const level = opt ? optionalString(opt.level, 'options.level') : undefined
  if (level !== undefined && !nonEmptyText(level)) fail('options.level')
  const block = opt ? optionalBoolean(opt.block, 'options.block') : undefined

  return items.map((rawItem, index) => {
    const item = requireObject(rawItem, `items[${index}]`)
    const label = optionalDisplay(item.label, `items[${index}].label`)
    if (label === undefined) fail(`items[${index}].label`)
    if (typeof label === 'string' && !nonEmptyText(label)) fail(`items[${index}].label`)
    const url = assertSafeUrl(item.url, `items[${index}].url`)
    const icon = optionalString(item.icon, `items[${index}].icon`)
    if (icon !== undefined && !nonEmptyText(icon)) fail(`items[${index}].icon`)
    return putDisplay({
      type: 'button',
      actionType: 'url',
      url,
      ...(icon !== undefined ? { icon } : {}),
      ...(level !== undefined ? { level } : {}),
      ...(block === true ? { block: true } : {}),
    }, 'label', label) as SchemaObject
  })
}

const PROFILE_INPUT_TYPES: readonly string[] = ['input-text', 'input-email', 'input-password', 'textarea']

function textHeading(text: unknown, fallbackKey: string | undefined, bodyClassName: string): SchemaObject {
  return {
    type: 'container',
    bodyClassName,
    body: [putDisplay({ type: 'tpl' }, 'tpl', text, fallbackKey)],
  }
}

function sectionBox(extraClass: string, title: unknown, fallbackKey: string, form: SchemaObject): SchemaObject {
  return {
    type: 'container',
    className: extraClass,
    bodyClassName: 'bg-card text-card-foreground w-full rounded-lg border p-6',
    body: [textHeading(title, title === undefined ? fallbackKey : undefined, 'mb-4 text-base font-semibold'), form],
  }
}

/** Profile 资料 + 修改密码组合页模板（纯函数组装普通 Schema JSON）。 */
export function createProfilePageTemplate(options: ProfilePageOptions): SchemaObject {
  const raw = requireObject(options, 'options')
  const pRaw = requireObject(raw.profile, 'profile')
  const pUrl = assertSafeUrl(pRaw.url, 'profile.url')
  const pInitUrl = pRaw.initUrl === undefined ? undefined : assertSafeUrl(pRaw.initUrl, 'profile.initUrl')
  const pMethod = pRaw.method === undefined ? 'post' : pRaw.method
  if (pMethod !== 'post' && pMethod !== 'put') fail('profile.method')

  const pLabelsRaw = pRaw.labels === undefined ? {} : requireObject(pRaw.labels, 'profile.labels')
  const pTitle = optionalDisplay(pLabelsRaw.title, 'profile.labels.title')
  const pSubmit = optionalDisplay(pLabelsRaw.submit, 'profile.labels.submit')

  const rawFields = pRaw.fields === undefined
    ? [
        { name: 'displayName' },
        { name: 'email', inputType: 'input-email' },
      ]
    : pRaw.fields
  if (!Array.isArray(rawFields) || rawFields.length === 0) fail('profile.fields')

  const pMappingRaw = pRaw.fieldMapping === undefined ? {} : requireObject(pRaw.fieldMapping, 'profile.fieldMapping')
  const pBodyData: Record<string, unknown> = {}
  const seenFieldNames = new Set<string>()
  const profileItems: SchemaObject[] = []

  for (let i = 0; i < rawFields.length; i++) {
    const f = requireObject(rawFields[i], `profile.fields[${i}]`)
    if (typeof f.name !== 'string' || !IDENT_RE.test(f.name)) fail(`profile.fields[${i}].name`)
    if (seenFieldNames.has(f.name)) fail(`profile.fields[${i}].name`)
    seenFieldNames.add(f.name)
    const fieldLabel = f.label === undefined && pRaw.fields === undefined
      ? undefined
      : optionalDisplay(f.label, `profile.fields[${i}].label`)
    if (pRaw.fields !== undefined && fieldLabel === undefined) fail(`profile.fields[${i}].label`)
    if (typeof fieldLabel === 'string' && !nonEmptyText(fieldLabel)) fail(`profile.fields[${i}].label`)
    const fieldFallback = f.name === 'displayName' ? 'profile.displayName' : f.name === 'email' ? 'profile.email' : undefined

    const inputType = f.inputType === undefined ? 'input-text' : f.inputType
    if (typeof inputType !== 'string' || !PROFILE_INPUT_TYPES.includes(inputType)) {
      fail(`profile.fields[${i}].inputType`)
    }
    const req = optionalBoolean(f.required, `profile.fields[${i}].required`)
    const disabled = optionalBoolean(f.disabled, `profile.fields[${i}].disabled`)
    const placeholder = optionalString(f.placeholder, `profile.fields[${i}].placeholder`)

    const targetKey = bodyKey(pMappingRaw[f.name], f.name, `profile.fieldMapping.${f.name}`)
    pBodyData[targetKey] = '${' + f.name + '}'

    profileItems.push(putDisplay({
      type: inputType,
      name: f.name,
      ...(req === true ? { required: true } : {}),
      ...(disabled === true ? { disabled: true } : {}),
      ...(placeholder !== undefined ? { placeholder } : {}),
    }, 'label', fieldLabel, fieldLabel === undefined ? fieldFallback : undefined))
  }
  profileItems.push(putDisplay({ type: 'submit', level: 'primary', primary: true, block: true }, 'label', pSubmit, pSubmit === undefined ? 'profile.submit' : undefined))

  const profileForm: SchemaObject = {
    type: 'form',
    mode: 'normal',
    wrapWithPanel: false,
    className: 'vamis-profile-page__profile-form',
    ...(pInitUrl !== undefined ? { initApi: { method: 'get', url: pInitUrl } } : {}),
    api: { method: pMethod, url: pUrl, dataType: 'json', data: pBodyData },
    body: profileItems,
  }

  const wRaw = requireObject(raw.password, 'password')
  const wUrl = assertSafeUrl(wRaw.url, 'password.url')
  const wMethod = wRaw.method === undefined ? 'post' : wRaw.method
  if (wMethod !== 'post' && wMethod !== 'put') fail('password.method')

  const fnRaw = wRaw.fieldNames === undefined ? {} : requireObject(wRaw.fieldNames, 'password.fieldNames')
  const localName = (v: unknown, fallback: string, path: string): string => {
    const out = v === undefined ? fallback : v
    if (typeof out !== 'string' || !IDENT_RE.test(out)) fail(path)
    return out
  }
  const fnOld = localName(fnRaw.oldPassword, 'oldPassword', 'password.fieldNames.oldPassword')
  const fnNew = localName(fnRaw.newPassword, 'newPassword', 'password.fieldNames.newPassword')
  const fnConfirm = localName(fnRaw.confirmPassword, 'confirmPassword', 'password.fieldNames.confirmPassword')
  if (new Set([fnOld, fnNew, fnConfirm]).size !== 3) fail('password.fieldNames')

  const wmRaw = wRaw.fieldMapping === undefined ? {} : requireObject(wRaw.fieldMapping, 'password.fieldMapping')
  const wtOld = bodyKey(wmRaw.oldPassword, fnOld, 'password.fieldMapping.oldPassword')
  const wtNew = bodyKey(wmRaw.newPassword, fnNew, 'password.fieldMapping.newPassword')
  const wtConfirm = bodyKey(wmRaw.confirmPassword, fnConfirm, 'password.fieldMapping.confirmPassword')

  const wLabelsRaw = wRaw.labels === undefined ? {} : requireObject(wRaw.labels, 'password.labels')
  const wTitle = optionalDisplay(wLabelsRaw.title, 'password.labels.title')
  const wOldLabel = optionalDisplay(wLabelsRaw.oldPassword, 'password.labels.oldPassword')
  const wNewLabel = optionalDisplay(wLabelsRaw.newPassword, 'password.labels.newPassword')
  const wConfirmLabel = optionalDisplay(wLabelsRaw.confirmPassword, 'password.labels.confirmPassword')
  const wSubmit = optionalDisplay(wLabelsRaw.submit, 'password.labels.submit')

  const passwordForm: SchemaObject = {
    type: 'form',
    mode: 'normal',
    wrapWithPanel: false,
    className: 'vamis-profile-page__password-form',
    api: {
      method: wMethod,
      url: wUrl,
      dataType: 'json',
      data: {
        [wtOld]: '${' + fnOld + '}',
        [wtNew]: '${' + fnNew + '}',
        [wtConfirm]: '${' + fnConfirm + '}',
      },
    },
    body: [
      putDisplay({ type: 'input-password', name: fnOld, required: true }, 'label', wOldLabel, wOldLabel === undefined ? 'profile.oldPassword' : undefined),
      putDisplay({ type: 'input-password', name: fnNew, required: true }, 'label', wNewLabel, wNewLabel === undefined ? 'profile.newPassword' : undefined),
      putDisplay({ type: 'input-password', name: fnConfirm, required: true }, 'label', wConfirmLabel, wConfirmLabel === undefined ? 'profile.confirmPassword' : undefined),
      putDisplay({ type: 'submit', level: 'primary', primary: true, block: true }, 'label', wSubmit, wSubmit === undefined ? 'profile.passwordSubmit' : undefined),
    ],
  }

  if (wRaw.onSuccessRelogin !== undefined) {
    const seq = createPasswordChangeLogoutSequence(wRaw.onSuccessRelogin as PasswordChangeLogoutOptions)
    passwordForm.onEvent = { submitSucc: { actions: [seq] } }
  }

  const extraClass = optionalString(raw.className, 'className') ?? ''
  return {
    type: 'page',
    className: `vamis-profile-page${extraClass ? ` ${extraClass}` : ''}`,
    bodyClassName: 'mx-auto flex w-full max-w-2xl flex-col gap-6 p-6',
    body: [
      sectionBox('vamis-profile-page__profile', pTitle, 'profile.title', profileForm),
      sectionBox('vamis-profile-page__password', wTitle, 'profile.passwordTitle', passwordForm),
    ],
  }
}

/** 403/404/500 异常页模板：文案可覆写，支持回上一页与回首页按钮。 */
export function createExceptionPageTemplate(options: ExceptionPageOptions): SchemaObject {
  const raw = requireObject(options, 'options')
  const kind = raw.kind
  if (kind !== '403' && kind !== '404' && kind !== '500') fail('kind')

  const title = optionalDisplay(raw.title, 'title')
  const description = optionalDisplay(raw.description, 'description')
  const homeUrl = raw.homeUrl === undefined ? undefined : assertSafeUrl(raw.homeUrl, 'homeUrl')
  const homeLabel = optionalDisplay(raw.homeLabel, 'homeLabel')
  const backLabel = optionalDisplay(raw.backLabel, 'backLabel')
  const showBack = raw.showBack === undefined ? true : optionalBoolean(raw.showBack, 'showBack')

  if ((typeof homeLabel === 'string' && homeLabel.trim() === '') || (typeof backLabel === 'string' && backLabel.trim() === '')) fail('label')

  const buttons: SchemaObject[] = []
  if (showBack !== false) {
    buttons.push(putDisplay({ type: 'button', actionType: 'goBack' }, 'label', backLabel, backLabel === undefined ? 'exception.back' : undefined))
  }
  if (homeUrl !== undefined) {
    buttons.push(putDisplay({ type: 'button', actionType: 'url', url: homeUrl, level: 'primary' }, 'label', homeLabel, homeLabel === undefined ? 'exception.home' : undefined))
  }

  return {
    type: 'page',
    className: `vamis-exception-page vamis-exception-page--${kind}`,
    bodyClassName: 'flex flex-col items-center justify-center py-16 text-center',
    body: [
      { type: 'tpl', tpl: kind, className: 'mb-4 text-3xl font-semibold text-primary' },
      putDisplay({ type: 'tpl', className: 'mb-2 text-lg font-semibold text-foreground' }, 'tpl', title, title === undefined ? `exception.${kind}.title` : undefined),
      putDisplay({ type: 'tpl', className: 'mb-4 text-sm text-muted-foreground' }, 'tpl', description, description === undefined ? `exception.${kind}.description` : undefined),
      ...(buttons.length ? [{ type: 'container', bodyClassName: 'flex items-center justify-center gap-3', body: buttons }] : []),
    ],
  }
}

const DEFAULT_RESULT_COPY: Record<ResultPageKind, { colorClass: string }> = {
  success: { colorClass: 'text-success' },
  error: { colorClass: 'text-destructive' },
  warning: { colorClass: 'text-warning' },
  info: { colorClass: 'text-primary' },
}

/** 通用结果页模板（success/error/warning/info），动作按钮只走参数化 URL 跳转。 */
export function createResultTemplate(options: ResultPageOptions): SchemaObject {
  const raw = requireObject(options, 'options')
  const kind = raw.kind === undefined ? 'success' : raw.kind
  if (kind !== 'success' && kind !== 'error' && kind !== 'warning' && kind !== 'info') fail('kind')
  const defaults = DEFAULT_RESULT_COPY[kind]
  const title = optionalDisplay(raw.title, 'title')
  const description = optionalDisplay(raw.description, 'description')

  let actions: SchemaObject[] = []
  if (raw.actions !== undefined) {
    if (!Array.isArray(raw.actions)) fail('actions')
    actions = raw.actions.map((item, index) => {
      const rec = requireObject(item, `actions[${index}]`)
      const label = optionalDisplay(rec.label, `actions[${index}].label`)
      if (label === undefined) fail(`actions[${index}].label`)
      if (typeof label === 'string' && !nonEmptyText(label)) fail(`actions[${index}].label`)
      const url = assertSafeUrl(rec.url, `actions[${index}].url`)
      const primary = optionalBoolean(rec.primary, `actions[${index}].primary`)
      return putDisplay({
        type: 'button',
        actionType: 'url',
        url,
        ...(primary === true ? { level: 'primary' } : {}),
      }, 'label', label) as SchemaObject
    })
  }

  return {
    type: 'page',
    className: `vamis-result-page vamis-result-page--${kind}`,
    bodyClassName: 'flex flex-col items-center justify-center py-16 text-center',
    body: [
      putDisplay({ type: 'tpl', className: `mb-2 text-lg font-semibold ${defaults.colorClass}` }, 'tpl', title, title === undefined ? `result.${kind}` : undefined),
      ...(description !== undefined
        ? [putDisplay({ type: 'tpl', className: 'mb-4 text-sm text-muted-foreground' }, 'tpl', description)]
        : []),
      ...(actions.length
        ? [{ type: 'container', bodyClassName: 'mt-4 flex items-center justify-center gap-3', body: actions } as SchemaObject]
        : []),
    ],
  }
}
