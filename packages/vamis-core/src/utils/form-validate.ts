/** FormItem `validate` / Form `onValidate`：对齐 Amis wrapControl promisify + Form.tsx addHook。 */

import type { PlainObject } from '../types'

export type SchemaValidateFn = (
  values: PlainObject,
  value: unknown,
  name: string,
) => unknown | Promise<unknown>

export type FormOnValidateFn = (
  values: PlainObject,
  form: unknown,
) => unknown | Promise<unknown>

const AsyncFunction = Object.getPrototypeOf(async function schemaValidate() {}).constructor as new (
  ...args: string[]
) => (...args: unknown[]) => Promise<unknown>

function compileTrustedAsync(
  raw: string,
  args: string[],
): ((...fnArgs: unknown[]) => Promise<unknown>) | null {
  try {
    return new AsyncFunction(...args, raw)
  } catch {
    return null
  }
}

/** 函数直接用；字符串只在 `env.trusted` 编译，参数 `values, value, name`。 */
export function compileSchemaValidate(raw: unknown, trusted: boolean): SchemaValidateFn | null {
  if (typeof raw === 'function') return raw as SchemaValidateFn
  if (typeof raw !== 'string' || !raw.trim() || !trusted) return null
  const fn = compileTrustedAsync(raw, ['values', 'value', 'name'])
  return fn ? (values, value, name) => fn(values, value, name) : null
}

/** Amis Form `onValidate(values, store)`。字符串参数 `values, form`。 */
export function compileFormOnValidate(raw: unknown, trusted: boolean): FormOnValidateFn | null {
  if (typeof raw === 'function') return raw as FormOnValidateFn
  if (typeof raw !== 'string' || !raw.trim() || !trusted) return null
  const fn = compileTrustedAsync(raw, ['values', 'form'])
  return fn ? (values, form) => fn(values, form) : null
}

/**
 * Amis wrapControl：只有 string / 非空 array 才当错误。
 * `true` / `false` / `undefined` 都不写错误（false 不是失败）。
 */
export function schemaValidateMessage(ret: unknown): string | null {
  if (typeof ret === 'string' && ret) return ret
  if (Array.isArray(ret) && ret.length) {
    const parts = ret.map((item) => (item == null || item === '' ? '' : String(item))).filter(Boolean)
    return parts.length ? parts.join(', ') : null
  }
  return null
}

export async function runSchemaValidate(
  fn: SchemaValidateFn,
  values: PlainObject,
  value: unknown,
  name: string,
): Promise<string | null> {
  return schemaValidateMessage(await fn(values, value, name))
}

function fieldMessage(raw: unknown): string | null {
  if (raw == null || raw === false || raw === '') return null
  if (Array.isArray(raw)) {
    const parts = raw.map((item) => (item == null || item === '' ? '' : String(item))).filter(Boolean)
    return parts.length ? parts.join(', ') : null
  }
  if (typeof raw === 'object') return null
  return String(raw)
}

/**
 * Amis `onValidate` 返回 `{ [name]: string | string[] }`。
 * 命中字段写该项错误；空串清掉该项；对不上字段名的文案进 `__form`。
 */
export function applyFormOnValidateResult(
  result: unknown,
  knownNames: Iterable<string>,
): Record<string, string> {
  const errors: Record<string, string> = {}
  if (result === false) {
    errors.__form = ''
    return errors
  }
  if (typeof result === 'string' && result) {
    errors.__form = result
    return errors
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) return errors
  const known = new Set(Array.from(knownNames, String).filter(Boolean))
  const rest: string[] = []
  for (const [key, raw] of Object.entries(result as Record<string, unknown>)) {
    const message = fieldMessage(raw)
    if (!known.has(key)) {
      if (message) rest.push(message)
      continue
    }
    if (message) errors[key] = message
  }
  if (rest.length) errors.__form = rest.join(', ')
  return errors
}

export async function runFormOnValidate(
  fn: FormOnValidateFn,
  values: PlainObject,
  form: unknown,
  knownNames: Iterable<string>,
): Promise<Record<string, string>> {
  return applyFormOnValidateResult(await fn(values, form), knownNames)
}
