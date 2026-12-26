import type { PlainObject } from '../types'
import { publicScopeData } from '../scope'
import { dataMapping } from './data-mapping'
import { getPathValue } from './path-value'

function isPlainRecord(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export type SliderVerifyExtractResult =
  | { ok: true; value: unknown }
  | { ok: false; reason: 'missing-field' | 'unconfigured-value-field' }

/**
 * 从 verifyApi 成功响应的业务 data 提取值表单项 value：
 * - 声明了非空 `valueField`：按点路径提取，取不到（undefined/null/空串）返回 missing-field，不瞎猜其它字段；
 * - 未声明 `valueField`：仅当 `data` 为非空字符串时取整个字符串，否则返回 unconfigured-value-field 由调用方报配置诊断。
 */
export function extractSliderVerifyValue(businessData: unknown, valueField?: unknown): SliderVerifyExtractResult {
  const field = typeof valueField === 'string' ? valueField.trim() : ''
  if (field) {
    const value = getPathValue(businessData, field)
    if (value === undefined || value === null || value === '') {
      return { ok: false, reason: 'missing-field' }
    }
    return { ok: true, value }
  }
  if (typeof businessData === 'string' && businessData.length > 0) {
    return { ok: true, value: businessData }
  }
  return { ok: false, reason: 'unconfigured-value-field' }
}

/**
 * 构造 verifyApi 的附加提交参数：
 * - `challengeParamMapping` 为对象时经 `dataMapping` 对映射域求值（合并公开数据域副本、挑战响应 data 顶层字段、`challenge` 嵌套引用与 `offsetX` 当前偏移）；
 * - 未声明 mapping 时默认提交 `{ offsetX }`。
 */
export function buildSliderChallengeMapping(
  mapping: unknown,
  scope: { data: PlainObject; challengeData: unknown; offsetX: number },
): PlainObject {
  const mappingScope: PlainObject = {
    ...publicScopeData(scope.data || {}),
    ...(isPlainRecord(scope.challengeData) ? scope.challengeData : {}),
    challenge: scope.challengeData,
    offsetX: scope.offsetX,
  }
  if (isPlainRecord(mapping)) {
    const mapped = dataMapping(mapping, mappingScope)
    return isPlainRecord(mapped) ? mapped : {}
  }
  return { offsetX: scope.offsetX }
}
