/**
 * 共享 autoFill 执行设施：Form / NestedFormScope / FormItem 参照录入复用，
 * 不在各渲染器里各写一套 API、映射和事件。
 */

import {
  autoFillConfig,
  autoFillMapping,
  autoFillRow,
  createObject,
  dataMapping,
  isEffectiveApi,
  requestApi,
  type PlainObject,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'

export interface AutoFillRequestHost {
  schema: SchemaObject
  name: string
  value: unknown
  env: RendererEnv
  buildRequestData: (extra: PlainObject) => PlainObject
  buildResultContext: (requestCtx: PlainObject, row: PlainObject) => PlainObject
  applyValues: (values: PlainObject) => void
}

function autoFillConfigFor(schema: SchemaObject) {
  return autoFillConfig(schema)
}

/**
 * 非参照录入：改值 250ms 后（或调用方立即）请求 autoFill.api，只接受
 * rows/items 恰好一项或直接对象。`autoFill.silent` / `api.silent` 控制
 * 格式错误提示（Amis `FormItem.autoFillLoadFailed`）。
 */
export async function runAutoFillRequest(host: AutoFillRequestHost): Promise<void> {
  const { schema, name, value, env } = host
  const config = autoFillConfigFor(schema)
  const mapping = autoFillMapping(schema)
  if (!config || !mapping || config.showSuggestion || !name) return
  const api = config.api
  if ((schema.options || schema.source || schema.autoComplete) && !api) return
  let ctx = host.buildRequestData({ [name]: value, __term: value })
  if (api && isEffectiveApi(api, ctx)) {
    const result = await requestApi(api, { env, data: ctx, reason: 'reload' })
    if (result.skipped) return
    if (!result.ok) {
      if (!config.silent) env.notify('info', env.translate('FormItem.autoFillLoadFailed'))
      return
    }
    const row = autoFillRow(result.data)
    if (!row) {
      if (!config.silent) env.notify('info', env.translate('FormItem.autoFillLoadFailed'))
      return
    }
    ctx = host.buildResultContext(ctx, row)
  }
  const filled = dataMapping(mapping, ctx)
  if (!filled || typeof filled !== 'object' || Array.isArray(filled)) return
  host.applyValues(filled as PlainObject)
}

/** Amis `Item.updateAutoFillData`：数组 → `{ items }`；单对象 → 链上带 `items` 与字段。 */
export function autoFillSelectionContext(
  data: PlainObject,
  selection: unknown,
): PlainObject {
  if (Array.isArray(selection)) {
    return createObject(data, { items: selection })
  }
  if (selection && typeof selection === 'object') {
    const item = selection as PlainObject
    return Object.assign(Object.create(data) as PlainObject, { items: [item] }, item)
  }
  return createObject(data, { items: [selection], value: selection })
}

/** 参照录入确认后：按 autoFill.fillMapping（缺省不映射）生成批量写值。 */
export function autoFillSuggestionValues(
  schema: SchemaObject,
  data: PlainObject,
  selection: unknown,
): PlainObject {
  const config = autoFillConfigFor(schema)
  const mapping = config?.fillMapping || {}
  const ctx = autoFillSelectionContext(data, selection)
  const filled = dataMapping(mapping, ctx)
  if (!filled || typeof filled !== 'object' || Array.isArray(filled)) return {}
  const out: PlainObject = {}
  for (const [key, value] of Object.entries(filled as PlainObject)) {
    if (!key || key.startsWith('__')) continue
    out[key] = value
  }
  return out
}

/** 把 mapping 结果批量写入数据对象，返回是否有变化。 */
export function applyAutoFillValuesTo(
  values: PlainObject,
  setValue: (name: string, value: unknown) => void,
): boolean {
  let changed = false
  for (const [key, value] of Object.entries(values || {})) {
    if (!key || key.startsWith('__')) continue
    setValue(key, value)
    changed = true
  }
  return changed
}
