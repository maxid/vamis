import type { PlainObject } from '../types'
import type { ApiResult } from '../utils/api'

/** 标准失败上下文（不含请求原文与凭据），供 sequence、Form.submitFail 与分支表达式读取。 */
export interface ActionErrorInfo {
  message: string
  status?: number
  httpStatus?: number
  businessCode?: string | number
  errorCategory?: string
  data?: unknown
}

function pickFiniteNumber(obj: PlainObject, key: string): number | undefined {
  const value = obj[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function pickNonEmptyString(obj: PlainObject, key: string): string | undefined {
  const value = obj[key]
  return typeof value === 'string' && value ? value : undefined
}

function pickCode(obj: PlainObject, key: string): string | number | undefined {
  const value = obj[key]
  if (typeof value === 'string') return value
  return pickFiniteNumber(obj, key)
}

function copyDataValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.slice()
  if (value && typeof value === 'object') return { ...(value as PlainObject) }
  return value
}

/** 响应 data 副本：缺省（null/undefined）返回 {}，对象/数组返回浅拷贝。 */
export function copyResponseDataOrEmpty(value: unknown): unknown {
  if (value == null) return {}
  return copyDataValue(value)
}

/** 从 requestApi 失败结果提取标准 errorInfo：只读响应信封，不附带任何请求原文。 */
export function apiResultErrorInfo(result: ApiResult, message: string): ActionErrorInfo {
  const payloadObj = (result.payload && typeof result.payload === 'object' ? result.payload : {}) as PlainObject
  const dataObj = result.data && typeof result.data === 'object' && !Array.isArray(result.data) ? (result.data as PlainObject) : {}
  const info: ActionErrorInfo = { message }
  const status = pickFiniteNumber(payloadObj, 'status')
  const httpStatus = pickFiniteNumber(dataObj, 'httpStatus') ?? pickFiniteNumber(payloadObj, 'httpStatus')
  const businessCode =
    pickCode(dataObj, 'businessCode') ?? pickCode(payloadObj, 'businessCode') ?? status
  const errorCategory = pickNonEmptyString(dataObj, 'errorCategory') ?? pickNonEmptyString(payloadObj, 'errorCategory')
  if (status !== undefined) info.status = status
  if (httpStatus !== undefined) info.httpStatus = httpStatus
  if (businessCode !== undefined) info.businessCode = businessCode
  if (errorCategory !== undefined) info.errorCategory = errorCategory
  if (result.data !== undefined) info.data = copyDataValue(result.data)
  return info
}

/** 从抛出的异常提取标准 errorInfo（只读异常自身字段，不读取调用方 input）。 */
export function exceptionErrorInfo(error: unknown, fallbackMessage: string): ActionErrorInfo {
  const errObj = error && typeof error === 'object' ? (error as PlainObject) : {}
  const rawMessage =
    error instanceof Error && error.message
      ? error.message
      : typeof error === 'string' && error
        ? error
        : ''
  const info: ActionErrorInfo = { message: rawMessage || fallbackMessage }
  const status = pickFiniteNumber(errObj, 'status')
  const httpStatus = pickFiniteNumber(errObj, 'httpStatus')
  const businessCode = pickCode(errObj, 'businessCode')
  const errorCategory = pickNonEmptyString(errObj, 'errorCategory')
  if (status !== undefined) info.status = status
  if (httpStatus !== undefined) info.httpStatus = httpStatus
  if (businessCode !== undefined) info.businessCode = businessCode
  if (errorCategory !== undefined) info.errorCategory = errorCategory
  if (Object.prototype.hasOwnProperty.call(errObj, 'data')) {
    info.data = copyDataValue(errObj.data)
  }
  return info
}
