/** Form `initAsyncApi` / `asyncApi` 轮询字段。对齐 Amis Form defaultProps。 */

import type { PlainObject } from '../types'

export type FormAsyncKind = 'init' | 'submit'

/** init 走 `initFinishedField`，提交走 `finishedField`，默认 `finished`。 */
export function formFinishedField(schema: PlainObject = {}, kind: FormAsyncKind): string {
  const raw = kind === 'init' ? schema.initFinishedField : schema.finishedField
  return typeof raw === 'string' && raw ? raw : 'finished'
}

/**
 * Amis `until()` 默认 5000。文档写 3000，源码没写进 defaultProps。
 * 跟 Toast 一样跟源码，作者显式 `checkInterval` / `initCheckInterval` 才覆盖。
 */
export function formCheckInterval(schema: PlainObject = {}, kind: FormAsyncKind): number {
  const raw = kind === 'init' ? schema.initCheckInterval : schema.checkInterval
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : Number.NaN
  return Number.isFinite(n) && n > 0 ? n : 5000
}

export function formAsyncFinished(data: PlainObject | undefined, field: string): boolean {
  if (!data || !field) return false
  return !!data[field]
}
