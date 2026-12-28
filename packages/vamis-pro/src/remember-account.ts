/**
 * `rememberAccount` 记住账号纯逻辑（零 Vue 依赖）：
 * - 只持久化显式或自动识别出的账号字段（默认 username / phone / email / account / mobile），绝不读写密码字段；
 * - 回填通过 `SchemaRenderer.extraData` 数据链初值下发，持久化通过表单 `onEvent.submit`（成功后才触发）
 *   调用实例级 `actionHandlers` 完成，全程不做任何 `document.querySelector` DOM 读取；
 * - 存储后端可经 `ProExtensionOptions.rememberAccount` 适配器整体替换（如 Cookie、宿主加密存储）。
 */

import type { SchemaObject } from '@maxid-open/vamis-core'

export interface RememberAccountConfig {
  /** 需要记忆的账号字段名白名单；缺省自动识别表单内出现的 username / phone / email / account / mobile。 */
  fields?: string[]
  /** 勾选框内部字段名；缺省依次取 `remember.name`、`formFieldNames.remember`、`'rememberMe'`。 */
  checkbox?: string
  /** 存储键名；缺省 `'vamis-pro-remember-account'`（有 `basePath` 时自动追加隔离后缀）。 */
  storageKey?: string
  /** 表单内没有对应勾选框时是否自动补一个（默认 true；设 false 则只读已有勾选框，找不到勾选框时登录即记忆）。 */
  autoCheckbox?: boolean
  /** 浏览器存储介质，默认 `'localStorage'`（可用 `'sessionStorage'`）。 */
  storage?: 'localStorage' | 'sessionStorage'
}

/** JS 侧存储适配器（经 `registerProRenderers({ rememberAccount })` 或 `provideProExtensions` 注入）。 */
export interface RememberAccountStorageAdapter {
  load?: (storageKey: string) => Record<string, unknown> | null | undefined
  save?: (storageKey: string, values: Record<string, unknown> | null) => void
}

export interface NormalizedRememberAccountConfig {
  fields?: string[]
  checkboxName: string
  storageKey: string
  autoCheckbox: boolean
  storage: 'localStorage' | 'sessionStorage'
}

const CANDIDATE_FIELDS = ['username', 'phone', 'email', 'account', 'mobile'] as const

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function cleanStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const out = value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map((v) => v.trim())
  return out.length ? [...new Set(out)] : undefined
}

/** 解析 `rememberAccount` Schema 字段（`false`/缺省关闭，`true` 或对象开启）。 */
export function normalizeRememberAccountConfig(
  input: unknown,
  opts: { basePath?: string; checkboxName?: string } = {},
): NormalizedRememberAccountConfig | null {
  if (input !== true && !isPlainObject(input)) return null
  const raw = isPlainObject(input) ? input : {}
  const base = (opts.basePath || '').replace(/\/+$/, '')
  const defaultKey = base ? `vamis-pro-remember-account:${base}` : 'vamis-pro-remember-account'
  return {
    ...(cleanStringArray(raw.fields) ? { fields: cleanStringArray(raw.fields) } : {}),
    checkboxName: typeof raw.checkbox === 'string' && raw.checkbox.trim()
      ? raw.checkbox.trim()
      : (opts.checkboxName || 'rememberMe'),
    storageKey: typeof raw.storageKey === 'string' && raw.storageKey.trim() ? raw.storageKey.trim() : defaultKey,
    autoCheckbox: raw.autoCheckbox !== false,
    storage: raw.storage === 'sessionStorage' ? 'sessionStorage' : 'localStorage',
  }
}

/** 默认浏览器 storage 读写适配器（读写异常静默降级，不阻断登录流程）。 */
export function createBrowserRememberAccountAdapter(
  kind: 'localStorage' | 'sessionStorage' = 'localStorage',
): Required<RememberAccountStorageAdapter> {
  function storage(): Storage | null {
    try {
      if (typeof window === 'undefined') return null
      return kind === 'sessionStorage' ? window.sessionStorage : window.localStorage
    } catch {
      return null
    }
  }
  return {
    load(storageKey: string) {
      try {
        const raw = storage()?.getItem(storageKey)
        if (!raw) return null
        const parsed = JSON.parse(raw) as unknown
        return isPlainObject(parsed) ? parsed : null
      } catch {
        return null
      }
    },
    save(storageKey: string, values: Record<string, unknown> | null) {
      try {
        const s = storage()
        if (!s) return
        if (!values || !Object.keys(values).length) s.removeItem(storageKey)
        else s.setItem(storageKey, JSON.stringify(values))
      } catch {
        /* 隐私模式 / 配额不足时不影响登录 */
      }
    },
  }
}

function collectItemNames(nodes: unknown, into: Set<string>): void {
  if (Array.isArray(nodes)) {
    for (const item of nodes) collectItemNames(item, into)
    return
  }
  if (!isPlainObject(nodes)) return
  if (typeof nodes.name === 'string' && nodes.name) into.add(nodes.name)
  if ('body' in nodes) collectItemNames(nodes.body, into)
  if ('controls' in nodes) collectItemNames(nodes.controls, into)
}

function formItemCount(body: unknown): number {
  if (Array.isArray(body)) return body.reduce<number>((sum, item) => sum + 1 + formItemCount(isPlainObject(item) ? item.body : undefined), 0)
  return isPlainObject(body) ? formItemCount(body.body) : 0
}

export interface RememberFormPlan {
  fields: string[]
  checkboxName: string
  hasCheckbox: boolean
  handlerName: string
}

function apiEndpointOf(form: Record<string, unknown>): string {
  const api = form.api
  const fromApi = isPlainObject(api)
    ? String(api.operation || api.url || '')
    : typeof api === 'string'
      ? api
      : ''
  const raw = String(form.operation || fromApi || '')
  return raw.split('?')[0]
}

function isLoginSubmitForm(form: Record<string, unknown>, loginEndpoints?: readonly string[]): boolean {
  const ep = apiEndpointOf(form)
  if (!ep) return false
  return !loginEndpoints || loginEndpoints.length === 0 || loginEndpoints.includes(ep)
}

/**
 * 在编译后的登录 Schema 上挂载记住账号能力（原地修改本次新编译出的 `compiled`）：
 * - 为每个含账号字段的 `form` 注入 `onEvent.submit` 动作（只映射账号字段与勾选框，密码字段绝不进 `input`）；
 * - 找不到勾选框且 `autoCheckbox` 时自动在提交按钮前插入标准 checkbox（文案走词包键 `Pro.login.remember`）。
 */
export function enhanceLoginFormsForRememberAccount(
  compiled: SchemaObject,
  options: {
    fields?: string[]
    checkboxName: string
    autoCheckbox: boolean
    /** 已存账号回填初值（直接写入各表单 `form.data`，不走跨层 extraData，避免中间 Scope 覆盖）。 */
    prefill?: Record<string, unknown>
    /** 登录接口白名单：只有打到这些接口的表单才执行持久化与自动补勾选框（防多步表单本地切步误存）。 */
    loginEndpoints?: readonly string[]
    handlerKeyFor: (formIndex: number) => string
  },
): RememberFormPlan[] {
  const plans: RememberFormPlan[] = []

  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item)
      return
    }
    if (!isPlainObject(node)) return
    if (node.type === 'form' && isLoginSubmitForm(node, options.loginEndpoints)) {
      const names = new Set<string>()
      collectItemNames(node.body ?? node.controls, names)
      const totalItems = formItemCount(node.body ?? node.controls)
      const fields = options.fields
        ? options.fields.filter((f) => totalItems === 0 || names.has(f))
        : CANDIDATE_FIELDS.filter((f) => names.has(f))
      if (fields.length) {
        let hasCheckbox = names.has(options.checkboxName)
        if (!hasCheckbox && options.autoCheckbox) {
          const box: SchemaObject = {
            type: 'checkbox',
            name: options.checkboxName,
            label: false,
            option: 'Pro.login.remember',
          }
          const body = Array.isArray(node.body) ? (node.body as SchemaObject[]) : []
          const submitIdx = body.findIndex((item) => isPlainObject(item) && (item.type === 'submit' || item.primary === true))
          if (submitIdx >= 0) body.splice(submitIdx, 0, box)
          else body.push(box)
          node.body = body
          hasCheckbox = true
        }
        const formIndex = plans.length
        const handlerName = options.handlerKeyFor(formIndex)
        const input: Record<string, unknown> = { remember: `\${${options.checkboxName}}` }
        fields.forEach((f, idx) => {
          input[`f${idx}`] = `\${${f}}`
        })
        const invokeAction = { actionType: 'invoke', handler: handlerName, input, outputVar: '__proRememberAccount' }
        const prevOnEvent = isPlainObject(node.onEvent) ? node.onEvent : {}
        const prevSubmit: unknown = prevOnEvent.submit
        const prevActions = Array.isArray(prevSubmit)
          ? prevSubmit
          : isPlainObject(prevSubmit) && Array.isArray(prevSubmit.actions)
            ? prevSubmit.actions
            : isPlainObject(prevSubmit)
              ? [prevSubmit]
              : []
        node.onEvent = {
          ...prevOnEvent,
          submit: {
            ...(isPlainObject(prevSubmit) && !Array.isArray(prevSubmit) ? prevSubmit : {}),
            actions: [...prevActions, invokeAction],
          },
        }
        if (options.prefill && Object.keys(options.prefill).length) {
          const localPrefill = pickRememberedPrefill(
            options.prefill,
            fields,
            options.checkboxName,
          )
          if (Object.keys(localPrefill).length) {
            const prevData = isPlainObject(node.data) ? node.data : {}
            node.data = { ...prevData, ...localPrefill }
          }
        }
        plans.push({ fields, checkboxName: options.checkboxName, hasCheckbox, handlerName })
      }
    }
    for (const key of Object.keys(node)) {
      if (key === 'onEvent' || key === 'api') continue
      visit(node[key])
    }
  }
  visit(compiled)
  return plans
}

/** 从已存记录挑出可回填的非空账号字段；有有效回填值时同步勾选 checkbox。 */
export function pickRememberedPrefill(
  saved: Record<string, unknown> | null | undefined,
  fields: string[],
  checkboxName: string,
): Record<string, unknown> {
  if (!isPlainObject(saved)) return {}
  const out: Record<string, unknown> = {}
  let any = false
  for (const f of fields) {
    const v = saved[f]
    if (typeof v === 'string' && v.trim()) {
      out[f] = v
      any = true
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      out[f] = String(v)
      any = true
    }
  }
  return any ? { ...out, [checkboxName]: true } : {}
}

/** 构造要写入存储的账号值对象（只保留非空字符串/数值字段）。 */
export function buildRememberedPayload(fields: string[], values: unknown[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  fields.forEach((f, i) => {
    const v = values[i]
    if (typeof v === 'string' && v.trim()) out[f] = v
    else if (typeof v === 'number' && Number.isFinite(v)) out[f] = v
  })
  return out
}
