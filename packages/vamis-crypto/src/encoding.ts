/** 纯编码转换工具：UTF-8 / hex / base64 与字节数组互转。无环境分支依赖（不依赖 Node Buffer 或 btoa）。 */

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const B64_LOOKUP = new Int16Array(256).fill(-1)
for (let i = 0; i < B64_CHARS.length; i++) B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i

function assertByte(value: number, index: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 255) {
    throw new Error(`Invalid byte at index ${index}`)
  }
  return value
}

/** 字节序列转小写 hex 字符串。 */
export function bytesToHex(bytes: ArrayLike<number>): string {
  const out: string[] = []
  for (let i = 0; i < bytes.length; i++) {
    const b = assertByte(Number(bytes[i]), i)
    out.push(b < 16 ? `0${b.toString(16)}` : b.toString(16))
  }
  return out.join('')
}

/** 严格解析偶数长度 hex 字符串为字节数组（非法字符或奇数长度抛错）。 */
export function hexToBytes(hex: string): Uint8Array {
  if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^(?:[0-9a-fA-F]{2})*$/.test(hex)) {
    throw new Error('Invalid hex string (expected even-length hexadecimal characters)')
  }
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

/** RFC 4648 标准 base64 编码（带 `=` 填充）。 */
export function bytesToBase64(bytes: ArrayLike<number>): string {
  const parts: string[] = []
  const len = bytes.length
  for (let i = 0; i < len; i += 3) {
    const b0 = assertByte(Number(bytes[i]), i)
    const hasB1 = i + 1 < len
    const hasB2 = i + 2 < len
    const b1 = hasB1 ? assertByte(Number(bytes[i + 1]), i + 1) : 0
    const b2 = hasB2 ? assertByte(Number(bytes[i + 2]), i + 2) : 0
    const triple = (b0 << 16) | (b1 << 8) | b2
    parts.push(
      B64_CHARS[(triple >> 18) & 0x3f] +
        B64_CHARS[(triple >> 12) & 0x3f] +
        (hasB1 ? B64_CHARS[(triple >> 6) & 0x3f] : '=') +
        (hasB2 ? B64_CHARS[triple & 0x3f] : '='),
    )
  }
  return parts.join('')
}

/** 严格解析标准 RFC 4648 base64 字符串（带标准 `=` 填充）为 Uint8Array。 */
export function base64ToBytes(base64: string): Uint8Array {
  if (typeof base64 !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) {
    throw new Error('Invalid base64 string')
  }
  if (!base64) return new Uint8Array(0)
  const pad = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  const byteLen = (base64.length / 4) * 3 - pad
  const out = new Uint8Array(byteLen)
  let writeAt = 0
  for (let i = 0; i < base64.length; i += 4) {
    const c0 = B64_LOOKUP[base64.charCodeAt(i)]
    const c1 = B64_LOOKUP[base64.charCodeAt(i + 1)]
    const ch2 = base64.charCodeAt(i + 2)
    const ch3 = base64.charCodeAt(i + 3)
    const c2 = ch2 === 61 ? 0 : B64_LOOKUP[ch2] // 61 = '='
    const c3 = ch3 === 61 ? 0 : B64_LOOKUP[ch3]
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3
    if (writeAt < byteLen) out[writeAt++] = (triple >> 16) & 0xff
    if (writeAt < byteLen) out[writeAt++] = (triple >> 8) & 0xff
    if (writeAt < byteLen) out[writeAt++] = triple & 0xff
  }
  return out
}

export function utf8ToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

export function bytesToUtf8(bytes: ArrayLike<number>): string {
  const arr = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) arr[i] = assertByte(Number(bytes[i]), i)
  return new TextDecoder('utf-8').decode(arr)
}
