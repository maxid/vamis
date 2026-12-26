/**
 * D8 可视化调试脱敏层。
 *
 * 调试面板只看公开、可序列化、已脱敏的数据：
 * - `__*`（`__env` / `__scoped` / `__super` 等）整键移除，不把内部运行时对象送进 UI；
 * - 密码 / token / Authorization / cookie / apiKey 等键值统一替换为 `[已脱敏]`；
 * - URL query 中的敏感参数、文本里的 Bearer / 密码串同样打码；
 * - 函数、DOM、Vue 实例、循环引用与非普通对象只显示占位摘要，避免泄露宿主对象图；
 * - 深度 / 条目 / 字符串长度设上限，防止大对象拖垮面板。
 *
 * 这里处理的是「展示给人看 / 对外投递」的脱敏副本，绝不修改原始数据。
 * 默认 `env.onDiagnostic` 与诊断 `console.debug` 也输出这里的脱敏副本；仅当宿主显式设置
 * `env.rawDiagnosticDetail === true` 时才在诊断出口恢复未脱敏原文（受控内网审计场景）。
 */
import type { PlainObject } from './types'

export const DEBUG_REDACTED = '[已脱敏]'

const MAX_DEBUG_DEPTH = 8
const MAX_DEBUG_ITEMS = 100
const MAX_DEBUG_STRING = 600

/**
 * 采用分隔符 / 驼峰边界匹配，而不是 `includes('token')`：
 * `tokenizer` 这类普通字段名不误伤，`accessToken` / `X-Api-Key` / `password_confirm` 会命中。
 */
const SENSITIVE_KEY =
  /(?:^|[_\-.])(?:password|passwd|pwd|pass|passphrase|passcode|secret|token|authorization|auth|cookie|session|credential|signature|api[_-]?key|apikey|access[_-]?key|secret[_-]?key|private[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|id[_-]?token)(?:s)?(?:$|[_\-.]|\d)/i
const SENSITIVE_CJK = /(?:密码|口令|令牌|密钥|签名|凭证)/
const SENSITIVE_PII_CJK = /(?:手机号|身份证|证件号|银行卡)/

/** 内置通用个人敏感信息精确键（规范化后为下划线小写形式；另兼容无分隔全小写写法）。 */
const BUILTIN_PII_KEYS = new Set([
  'mobile',
  'phone',
  'phone_number',
  'phone_no',
  'mobile_number',
  'mobile_no',
  'id_card',
  'id_number',
  'idcard',
  'idnumber',
  'bank_card',
  'bankcard',
])

/** 动态注册的敏感键引用计数表：多次注册同名键需全部注销后才恢复非敏感。 */
const customSensitiveKeys = new Map<string, number>()

function normalizeSensitiveDebugKey(key: string): string {
  return key
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[-.\s]/g, '_')
    .toLowerCase()
}

/**
 * 动态注册业务自定义敏感字段名（如手机号字段名、证件号字段名），返回注销函数。
 * 注销函数幂等；同名键被多次注册时按引用计数保护，直到全部注销才移除。
 */
export function registerSensitiveDebugKeys(keys: readonly string[]): () => void {
  const list = Array.isArray(keys) ? (keys as readonly string[]) : []
  const normalized = Array.from(
    new Set(
      list
        .filter((k): k is string => typeof k === 'string')
        .map(normalizeSensitiveDebugKey)
        .filter(Boolean),
    ),
  )
  for (const key of normalized) {
    customSensitiveKeys.set(key, (customSensitiveKeys.get(key) || 0) + 1)
  }
  let active = true
  return () => {
    if (!active) return
    active = false
    for (const key of normalized) {
      const next = (customSensitiveKeys.get(key) || 0) - 1
      if (next > 0) customSensitiveKeys.set(key, next)
      else customSensitiveKeys.delete(key)
    }
  }
}

export function isSensitiveDebugKey(key: string): boolean {
  if (typeof key !== 'string' || !key) return false
  const lower = key.trim().toLowerCase()
  const normalized = normalizeSensitiveDebugKey(key)
  if (customSensitiveKeys.has(normalized) || customSensitiveKeys.has(lower)) return true
  if (BUILTIN_PII_KEYS.has(normalized) || BUILTIN_PII_KEYS.has(lower)) return true
  const camelBoundary = key.replace(/([a-z0-9])([A-Z])/g, '$1_$2')
  return (
    SENSITIVE_CJK.test(camelBoundary) ||
    SENSITIVE_PII_CJK.test(key) ||
    SENSITIVE_KEY.test(camelBoundary)
  )
}

function redactQueryParams(text: string): string {
  return text.replace(/([?&])([^=&#\s]+)=([^&#\s]*)/g, (all, sep: string, rawKey: string) => {
    let key = rawKey
    try {
      key = decodeURIComponent(rawKey)
    } catch {
      /* 保留原始 key 再判断 */
    }
    return isSensitiveDebugKey(key) ? `${sep}${rawKey}=***` : all
  })
}

/** 消息 / URL / 异常的文本脱敏；用于日志标题、错误摘要与普通字符串。 */
export function sanitizeDebugText(value: string): string {
  let out = value
  // URL userinfo 密码：https://user:pass@host -> https://user:***@host
  out = out.replace(/([a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:)([^@\s/]+)(@)/gi, '$1***$3')
  out = redactQueryParams(out)
  // Authorization / Cookie 头值通常直到行尾，整段打码而不是只打第一个词。
  out = out.replace(/\b(authorization|cookie|set-cookie)\b(\s*[:=]\s*)([^\n]+)/gi, '$1$2***')
  out = out.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer ***')
  out = out.replace(
    /(^|[\s,;({["'])((?:password|passwd|pwd|pass|passphrase|passcode|secret|token|access[_-]?token|refresh[_-]?token|id[_-]?token|api[_-]?key|apikey|access[_-]?key|secret[_-]?key|private[_-]?key|client[_-]?secret|credential|session[_-]?id)\s*[:=]\s*["']?)([^\s,;)}\]]+)/gi,
    '$1$2***',
  )
  return out
}

function summarizeString(value: string): string {
  const text = sanitizeDebugText(value)
  return text.length > MAX_DEBUG_STRING ? `${text.slice(0, MAX_DEBUG_STRING)}…` : text
}

function safeEntriesOf(value: unknown): string[] {
  try {
    return Object.keys(value as object)
  } catch {
    return []
  }
}

function readSafely(source: unknown, key: string): { ok: boolean; value?: unknown } {
  try {
    return { ok: true, value: (source as PlainObject)[key] }
  } catch {
    return { ok: false }
  }
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value)
  if (proto === null) return true
  return proto === Object.prototype || proto?.constructor?.name === 'Object'
}

function walk(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value == null) return value
  const kind = typeof value
  if (kind === 'string') return summarizeString(value as string)
  if (kind === 'number' || kind === 'boolean') return value
  if (kind === 'bigint') return String(value)
  if (kind === 'undefined') return '[undefined]'
  if (kind === 'function') return '[Function]'
  if (kind === 'symbol') return String(value)
  if (kind !== 'object') return String(value)

  const object = value as object
  if (seen.has(object)) return '[循环引用]'
  if (depth > MAX_DEBUG_DEPTH) return '[嵌套过深]'

  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString()
  if (value instanceof RegExp) return String(value)
  if (value instanceof Error) {
    return { name: value.name, message: sanitizeDebugText(value.message || value.name) }
  }
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return { name: 'name' in value ? String((value as File).name || '') : '', size: value.size, type: value.type }
  }
  if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(value)) {
    return `[二进制 ${value.byteLength} 字节]`
  }
  if (typeof ArrayBuffer !== 'undefined' && value instanceof ArrayBuffer) {
    return `[二进制 ${value.byteLength} 字节]`
  }
  if (typeof Node !== 'undefined' && value instanceof Node) {
    return `[DOM ${value.nodeName}]`
  }
  if (typeof Window !== 'undefined' && value instanceof Window) return '[Window]'
  if (value instanceof Promise) return '[Promise]'

  seen.add(object)
  try {
    if (Array.isArray(value)) {
      const out: unknown[] = []
      const limit = Math.min(value.length, MAX_DEBUG_ITEMS)
      for (let i = 0; i < limit; i++) out.push(walk(value[i], depth + 1, seen))
      if (value.length > limit) out.push(`… 其余 ${value.length - limit} 项`)
      return out
    }
    if (value instanceof Map) {
      const out: unknown[] = []
      let i = 0
      for (const [key, item] of value.entries()) {
        if (i++ >= MAX_DEBUG_ITEMS) {
          out.push(`… 其余 ${value.size - MAX_DEBUG_ITEMS} 项`)
          break
        }
        if (typeof key === 'string' && isSensitiveDebugKey(key)) {
          out.push([key, DEBUG_REDACTED])
          continue
        }
        out.push([
          typeof key === 'string' ? key : walk(key, depth + 1, seen),
          walk(item, depth + 1, seen),
        ])
      }
      return out
    }
    if (value instanceof Set) {
      const out: unknown[] = []
      for (const item of value) {
        if (out.length >= MAX_DEBUG_ITEMS) {
          out.push(`… 其余 ${value.size - MAX_DEBUG_ITEMS} 项`)
          break
        }
        out.push(walk(item, depth + 1, seen))
      }
      return out
    }
    if (!isPlainObject(object)) {
      const name = object.constructor?.name
      return name && name !== 'Object' ? `[对象 ${name}]` : '[对象]'
    }

    const entries = safeEntriesOf(value)
    const out: PlainObject = {}
    let count = 0
    for (const key of entries) {
      if (key.startsWith('__')) continue
      if (count >= MAX_DEBUG_ITEMS) {
        out['…'] = `其余 ${entries.length - count} 项`
        break
      }
      count += 1
      if (isSensitiveDebugKey(key)) {
        out[key] = DEBUG_REDACTED
        continue
      }
      const read = readSafely(value, key)
      if (!read.ok) {
        out[key] = '[无法读取]'
        continue
      }
      out[key] = walk(read.value, depth + 1, seen)
    }
    return out
  } finally {
    seen.delete(object)
  }
}

/**
 * 返回可安全展示 / 可 JSON 序列化的副本。
 * 不使用 `JSON.stringify` 做第一层，因为会触发 `toJSON` 并可能把 `__*` / 循环对象带进来。
 */
export function sanitizeDebugValue(value: unknown): unknown {
  return walk(value, 0, new WeakSet<object>())
}
