import { describe, expect, it } from 'vitest'
import { mergeEnvelopeIntoProtocol } from '../src/envelope'

describe('mergeEnvelopeIntoProtocol：ApiEnvelopeConfig → protocol.defaultService 纯映射', () => {
  it('未传 apiEnvelope：原样返回原 protocol（引用不变，零漂移）', () => {
    const proto = { defaultService: { format: 'code-msg-data', successCode: 0 } }
    expect(mergeEnvelopeIntoProtocol(undefined, proto)).toBe(proto)
  })

  it('codeField + successCode + msgField + dataField 映射为 code-msg-data defaultService，显式 protocol.defaultService 优先覆盖', () => {
    const out = mergeEnvelopeIntoProtocol(
      { codeField: 'code', successCode: 2000000, msgField: 'message', dataField: 'data' },
      {
        defaultService: { dataField: 'payload' },
        timeoutMs: 8000,
      },
    ) as Record<string, any>
    expect(out.timeoutMs).toBe(8000)
    expect(out.defaultService).toMatchObject({
      format: 'code-msg-data',
      successCode: 2000000,
      codeField: 'code',
      msgField: 'message',
      dataField: 'payload',
    })
  })

  it('仅 successField（布尔标记）映射保留 successField/successValue；仅 codeField 时默认成功码 0', () => {
    const flagOnly = mergeEnvelopeIntoProtocol({ successField: 'success', msgField: 'message' }, undefined) as Record<string, any>
    expect(flagOnly.defaultService).toEqual({ successField: 'success', msgField: 'message' })

    const codeOnly = mergeEnvelopeIntoProtocol({ codeField: 'bizCode' }, undefined) as Record<string, any>
    expect(codeOnly.defaultService.format).toBe('code-msg-data')
    expect(codeOnly.defaultService.successCode).toBe(0)
    expect(codeOnly.defaultService.codeField).toBe('bizCode')
  })
})
