/** 对齐 Amis `statusStore`：动作 `static` / `nonstatic` 按 id / name 覆盖 schema。 */

import { reactive } from 'vue'
import { filterTpl } from './formula'
import type { PlainObject } from './types'

const state = reactive({
  staticState: {} as Record<string, boolean>,
  disabledState: {} as Record<string, boolean>,
  visibleState: {} as Record<string, boolean>,
})

function keyOf(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value)
}

/** Amis SchemaRenderer 用 `filter(schema.id, data)` 查 statusStore：行内 `id: "x_${index}"` 先求值。 */
function resolvedKey(value: unknown, data?: PlainObject): string {
  const raw = keyOf(value)
  if (!data || !raw || !raw.includes('$')) return raw
  return filterTpl(raw, data)
}

export function setStatusStatic(key: unknown, value: boolean): void {
  const id = keyOf(key)
  if (!id) return
  state.staticState[id] = value
}

export function statusStaticOf(
  schema: { id?: unknown; name?: unknown } | null | undefined,
  data?: PlainObject,
): boolean | undefined {
  if (!schema) return undefined
  const id = resolvedKey(schema.id, data)
  const name = resolvedKey(schema.name, data)
  // 必须直接读 `staticState[key]`：hasOwnProperty 不会建立 Vue 依赖，
  // 动作后才写入的 key 否则不会让 FormItem computed 重跑。
  if (id) {
    const value = state.staticState[id]
    if (typeof value === 'boolean') return value
  }
  if (name) {
    const value = state.staticState[name]
    if (typeof value === 'boolean') return value
  }
  return undefined
}

export function setStatusDisabled(key: unknown, value: boolean): void {
  const id = keyOf(key)
  if (id) state.disabledState[id] = value
}

export function setStatusVisible(key: unknown, value: boolean): void {
  const id = keyOf(key)
  if (id) state.visibleState[id] = value
}

function readStatus(
  stateMap: Record<string, boolean>,
  schema: { id?: unknown; name?: unknown } | null | undefined,
  data?: PlainObject,
): boolean | undefined {
  if (!schema) return undefined
  for (const key of [resolvedKey(schema.id, data), resolvedKey(schema.name, data)]) {
    if (!key) continue
    const value = stateMap[key]
    if (typeof value === 'boolean') return value
  }
  return undefined
}

export function statusDisabledOf(
  schema: { id?: unknown; name?: unknown } | null | undefined,
  data?: PlainObject,
): boolean | undefined {
  return readStatus(state.disabledState, schema, data)
}

export function statusVisibleOf(
  schema: { id?: unknown; name?: unknown } | null | undefined,
  data?: PlainObject,
): boolean | undefined {
  return readStatus(state.visibleState, schema, data)
}

export function resetStatusStore(): void {
  state.staticState = {}
  state.disabledState = {}
  state.visibleState = {}
}
