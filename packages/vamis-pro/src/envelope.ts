import type { ApiEnvelopeConfig } from '@maxid-open/vamis-core'

/**
 * 把通用 `ApiEnvelopeConfig` 映射为 `ProtocolServiceConfig`（纯函数，零 core 运行时依赖）。
 * `pro-admin` 默认会话走 `createProtocolFetcher` 协议解析（在 `requestApi` 之前完成一次解包并输出标准 `{status:0,msg,data}`），
 * 显式 `protocol.defaultService` 字段优先于由 `apiEnvelope` 推导出的默认值，保证原有 `protocol` 配置零漂移。
 */
export function mergeEnvelopeIntoProtocol(
  apiEnvelope: ApiEnvelopeConfig | undefined,
  protocol: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  const hasExplicitProtocol = protocol && typeof protocol === 'object' && Object.keys(protocol).length > 0
  if (!apiEnvelope || typeof apiEnvelope !== 'object') {
    return protocol
  }
  const baseProtocol = hasExplicitProtocol ? protocol! : {}
  const rawBaseService =
    baseProtocol.defaultService && typeof baseProtocol.defaultService === 'object' && !Array.isArray(baseProtocol.defaultService)
      ? (baseProtocol.defaultService as Record<string, unknown>)
      : {}

  const derived: Record<string, unknown> = {}
  const hasCodeRule = apiEnvelope.codeField !== undefined || apiEnvelope.successCode !== undefined
  if (hasCodeRule) {
    derived.format = 'code-msg-data'
    derived.successCode = apiEnvelope.successCode !== undefined
      ? (Array.isArray(apiEnvelope.successCode) ? apiEnvelope.successCode[0] : apiEnvelope.successCode)
      : 0
    if (apiEnvelope.codeField !== undefined) derived.codeField = apiEnvelope.codeField
  }
  if (apiEnvelope.successField !== undefined) derived.successField = apiEnvelope.successField
  if (apiEnvelope.successValue !== undefined) derived.successValue = apiEnvelope.successValue
  if (apiEnvelope.msgField !== undefined) derived.msgField = apiEnvelope.msgField
  if (apiEnvelope.dataField !== undefined && apiEnvelope.dataField !== '') derived.dataField = apiEnvelope.dataField

  return {
    ...baseProtocol,
    defaultService: {
      ...derived,
      ...rawBaseService,
    },
  }
}
