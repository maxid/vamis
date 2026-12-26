/** 需要精确 HTTP 状态码 / 非 JSON 内容类型（如 401/403/500 HTML）时的 Mock 传输载荷。独立文件，避免循环依赖。 */

export interface MockRaw {
  __raw: true
  httpStatus: number
  contentType: string
  body: string
}

export function isMockRaw(payload: unknown): payload is MockRaw {
  return Boolean(payload && typeof payload === 'object' && (payload as MockRaw).__raw === true)
}

export function jsonRaw(httpStatus: number, payload: unknown): MockRaw {
  return {
    __raw: true,
    httpStatus,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify(payload),
  }
}
