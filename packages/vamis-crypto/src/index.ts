import smCrypto from 'sm-crypto'
import { base64ToBytes, bytesToBase64, bytesToHex, bytesToUtf8, hexToBytes, utf8ToBytes } from './encoding'

export {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  bytesToUtf8,
  hexToBytes,
  utf8ToBytes,
} from './encoding'

export type DigestEncoding = 'hex' | 'base64'
export type TextInputEncoding = 'utf8' | 'hex'

export interface Sm3DigestOptions {
  /** 输出摘要编码，默认 `'hex'`（小写 hex）。 */
  encoding?: DigestEncoding
  /** 输入字符串编码，默认 `'utf8'`。 */
  inputEncoding?: TextInputEncoding
}

export interface Sm3HmacOptions {
  /** HMAC 密钥字符串编码，默认 `'utf8'`。 */
  keyEncoding?: TextInputEncoding
  /** 消息字符串编码，默认 `'utf8'`。 */
  inputEncoding?: TextInputEncoding
  /** 输出 MAC 编码，默认 `'hex'`（小写 hex）。 */
  encoding?: DigestEncoding
}

export type Sm4Mode = 'cbc' | 'ecb'

export interface Sm4Options {
  /** 分组模式，默认 `'cbc'`（`cbc` 模式必须显式传非空 `iv`，绝不默认全零 IV）。 */
  mode?: Sm4Mode
  /** CBC 模式必传（`ecb` 模式忽略）。 */
  iv?: string
  /** 密钥编码，默认 `'hex'`（也可 `'utf8'`，解码后必须为 16 字节）。 */
  keyEncoding?: TextInputEncoding
  /** IV 编码，默认 `'hex'`（解码后必须为 16 字节）。 */
  ivEncoding?: TextInputEncoding
  /** 填充方式，默认 `'pkcs7'`；`'none'` 要求输入按 16 字节块对齐。 */
  padding?: 'pkcs7' | 'none'
  /** 密文编码（encrypt 输出密文编码 / decrypt 输入 `cipherText` 编码），默认 `'hex'`。 */
  outputEncoding?: DigestEncoding
  /** `sm4Encrypt` 明文输入编码（默认 `'utf8'`；`sm4Decrypt` 返回值恒为 UTF-8 明文字符串）。 */
  inputEncoding?: TextInputEncoding
}

function assertInputEncoding(value: unknown, fallback: TextInputEncoding): TextInputEncoding {
  const v = value ?? fallback
  if (v !== 'utf8' && v !== 'hex') throw new Error(`Unsupported text encoding: ${String(v)}`)
  return v
}

function assertDigestEncoding(value: unknown, fallback: DigestEncoding): DigestEncoding {
  const v = value ?? fallback
  if (v !== 'hex' && v !== 'base64') throw new Error(`Unsupported encoding: ${String(v)}`)
  return v
}

function encodeBytes(bytes: ArrayLike<number>, encoding: DigestEncoding): string {
  return encoding === 'base64' ? bytesToBase64(bytes) : bytesToHex(bytes)
}

/** SM3 摘要纯函数（默认小写 hex 输出，输入默认 UTF-8 字符串）。 */
export function sm3Digest(input: string, options: Sm3DigestOptions = {}): string {
  const inputEncoding = assertInputEncoding(options.inputEncoding, 'utf8')
  const encoding = assertDigestEncoding(options.encoding, 'hex')
  const bytes = inputEncoding === 'hex' ? hexToBytes(input) : utf8ToBytes(input)
  const hexOut = smCrypto.sm3(Array.from(bytes))
  return encoding === 'hex' ? hexOut : bytesToBase64(hexToBytes(hexOut))
}

/** HMAC-SM3 认证码纯函数（默认 UTF-8 密钥与 UTF-8 消息、小写 hex 输出）。 */
export function sm3Hmac(key: string, input: string, options: Sm3HmacOptions = {}): string {
  const keyEncoding = assertInputEncoding(options.keyEncoding, 'utf8')
  const inputEncoding = assertInputEncoding(options.inputEncoding, 'utf8')
  const encoding = assertDigestEncoding(options.encoding, 'hex')
  const keyBytes = keyEncoding === 'hex' ? hexToBytes(key) : utf8ToBytes(key)
  const msgBytes = inputEncoding === 'hex' ? hexToBytes(input) : utf8ToBytes(input)
  const hexOut = smCrypto.sm3(Array.from(msgBytes), {
    mode: 'hmac',
    key: Array.from(keyBytes),
  })
  return encoding === 'hex' ? hexOut : bytesToBase64(hexToBytes(hexOut))
}

interface ResolvedSm4Params {
  mode: Sm4Mode
  libPadding: string
  keyArr: number[]
  ivArr?: number[]
  outputEncoding: DigestEncoding
}

function resolveSm4Params(key: string, options: Sm4Options): ResolvedSm4Params {
  const mode = options.mode ?? 'cbc'
  if (mode !== 'cbc' && mode !== 'ecb') throw new Error(`Unsupported SM4 mode: ${String(mode)}`)
  const padding = options.padding ?? 'pkcs7'
  if (padding !== 'pkcs7' && padding !== 'none') throw new Error(`Unsupported SM4 padding: ${String(padding)}`)
  const keyEncoding = assertInputEncoding(options.keyEncoding, 'hex')
  const outputEncoding = assertDigestEncoding(options.outputEncoding, 'hex')
  const keyBytes = keyEncoding === 'hex' ? hexToBytes(key) : utf8ToBytes(key)
  if (keyBytes.length !== 16) throw new Error(`SM4 key must be 16 bytes (128 bits), got ${keyBytes.length}`)

  let ivBytes: Uint8Array | undefined
  if (mode === 'cbc') {
    if (typeof options.iv !== 'string' || options.iv.length === 0) {
      throw new Error('SM4 CBC mode requires an explicit non-empty iv')
    }
    const ivEncoding = assertInputEncoding(options.ivEncoding, 'hex')
    ivBytes = ivEncoding === 'hex' ? hexToBytes(options.iv) : utf8ToBytes(options.iv)
    if (ivBytes.length !== 16) throw new Error(`SM4 iv must be 16 bytes (128 bits), got ${ivBytes.length}`)
  }

  return {
    mode,
    libPadding: padding === 'pkcs7' ? 'pkcs#7' : 'none',
    keyArr: Array.from(keyBytes),
    ...(ivBytes ? { ivArr: Array.from(ivBytes) } : {}),
    outputEncoding,
  }
}

function sm4CallOptions(p: ResolvedSm4Params) {
  return {
    mode: p.mode,
    ...(p.ivArr ? { iv: p.ivArr } : {}),
    padding: p.libPadding,
    output: 'array' as const,
  }
}

/** SM4 加密纯函数：默认 CBC + PKCS7（CBC 必传显式 iv），输出 hex 或 base64 密文。 */
export function sm4Encrypt(plainText: string, key: string, options: Sm4Options = {}): string {
  const resolved = resolveSm4Params(key, options)
  const inputEncoding = assertInputEncoding(options.inputEncoding, 'utf8')
  const plainBytes = inputEncoding === 'hex' ? hexToBytes(plainText) : utf8ToBytes(plainText)
  if (resolved.libPadding === 'none' && plainBytes.length % 16 !== 0) {
    throw new Error('SM4 padding "none" requires plaintext aligned to 16-byte blocks')
  }
  const cipherArr = smCrypto.sm4.encrypt(Array.from(plainBytes), resolved.keyArr, sm4CallOptions(resolved))
  return encodeBytes(cipherArr, resolved.outputEncoding)
}

/** SM4 解密纯函数：参数与 `sm4Encrypt` 对称（`outputEncoding` 指输入密文的编码），返回 UTF-8 明文字符串。 */
export function sm4Decrypt(cipherText: string, key: string, options: Sm4Options = {}): string {
  const resolved = resolveSm4Params(key, options)
  const cipherBytes =
    resolved.outputEncoding === 'base64' ? base64ToBytes(cipherText) : hexToBytes(cipherText)
  if (cipherBytes.length === 0 || cipherBytes.length % 16 !== 0) {
    throw new Error('SM4 ciphertext byte length must be a positive multiple of 16')
  }
  const plainArr = smCrypto.sm4.decrypt(Array.from(cipherBytes), resolved.keyArr, sm4CallOptions(resolved))
  return bytesToUtf8(plainArr)
}

/** 基于 Web Crypto `getRandomValues` 的密码学安全随机 hex 串（默认 16 字节 = 32 hex 字符）。 */
export function generateRandomHex(byteLength = 16): string {
  if (!Number.isInteger(byteLength) || byteLength <= 0) {
    throw new Error('byteLength must be a positive integer')
  }
  const cryptoObj = (globalThis as { crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array } }).crypto
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Crypto getRandomValues is unavailable in this runtime')
  }
  return bytesToHex(cryptoObj.getRandomValues(new Uint8Array(byteLength)))
}

/** 生成 SM4 随机密钥 hex（默认 16 字节 = 32 hex 字符，可直接传给 `keyEncoding: 'hex'`）。 */
export function generateSm4Key(byteLength = 16): string {
  return generateRandomHex(byteLength)
}

export type Sm2CipherMode = 'C1C3C2' | 'C1C2C3'

export interface Sm2Options {
  /** 密文拼接模式：默认 `'C1C3C2'`（Hutool 新版 / sm-crypto `mode=1`），老 BouncyCastle 常用 `'C1C2C3'`（`mode=0`）。 */
  cipherMode?: Sm2CipherMode
  /** 公钥 hex 格式：`'auto'`（默认，兼容带 `04` 前缀的 130 位或不带 `04` 的 128 位非压缩公钥）或 `'uncompressed-hex'`（严格校验 `04` 前缀 + 128 hex）。 */
  publicKeyFormat?: 'auto' | 'uncompressed-hex'
  /** 密文 C1 是否带 `04` 字节前缀（默认 `true`；按位置处理，不靠首字节值猜测）。 */
  c1Prefix?: boolean
  /** 密文编码（encrypt 输出 / decrypt 输入），默认 `'hex'`（小写 hex），可选 `'base64'`。 */
  encoding?: DigestEncoding
}

function sm2CipherModeToLibMode(mode: Sm2CipherMode | undefined): number {
  const m = mode ?? 'C1C3C2'
  if (m === 'C1C3C2') return 1
  if (m === 'C1C2C3') return 0
  throw new Error(`Unsupported SM2 cipherMode: ${String(mode)}`)
}

function normalizeSm2PublicKeyHex(publicKey: string, format: Sm2Options['publicKeyFormat']): string {
  if (typeof publicKey !== 'string') throw new Error('SM2 public key must be a hex string')
  const trimmed = publicKey.trim()
  const fmt = format ?? 'auto'
  if (fmt === 'uncompressed-hex') {
    if (!/^04[0-9a-fA-F]{128}$/.test(trimmed)) {
      throw new Error('SM2 uncompressed-hex public key must be 04 prefix + 128 hex characters (130 hex total)')
    }
    return trimmed.toLowerCase()
  }
  if (fmt !== 'auto') throw new Error(`Unsupported SM2 publicKeyFormat: ${String(format)}`)
  if (/^04[0-9a-fA-F]{128}$/.test(trimmed)) return trimmed.toLowerCase()
  if (/^[0-9a-fA-F]{128}$/.test(trimmed)) return `04${trimmed.toLowerCase()}`
  throw new Error('SM2 auto public key must be 128 hex characters or 04-prefixed 130 hex characters')
}

function normalizeSm2PrivateKeyHex(privateKey: string): string {
  if (typeof privateKey !== 'string' || !/^[0-9a-fA-F]{64}$/.test(privateKey.trim())) {
    throw new Error('SM2 private key must be a 64-character hex string (32 bytes)')
  }
  return privateKey.trim().toLowerCase()
}

/**
 * SM2 加密纯函数（椭圆曲线加密每次随机生成临时点，同明文同公钥多次密文不同）。
 * 底层封装 sm-crypto `doEncrypt`（其内部输出 C1 不带 04），此处按 `c1Prefix` 与 `encoding` 统一封装。
 */
export function sm2Encrypt(plainText: string, publicKey: string, options: Sm2Options = {}): string {
  const modeNum = sm2CipherModeToLibMode(options.cipherMode)
  const encoding = assertDigestEncoding(options.encoding, 'hex')
  const pubHex = normalizeSm2PublicKeyHex(publicKey, options.publicKeyFormat)
  const c1Prefix = options.c1Prefix !== false
  const plainBytes = utf8ToBytes(plainText)
  const rawHexNoPrefix = smCrypto.sm2.doEncrypt(Array.from(plainBytes), pubHex, modeNum)
  const fullHex = c1Prefix ? `04${rawHexNoPrefix}` : rawHexNoPrefix
  return encoding === 'hex' ? fullHex : bytesToBase64(hexToBytes(fullHex))
}

/**
 * SM2 解密纯函数：与 `sm2Encrypt` 对称参数；C3 校验失败、模式/前缀配置错误或密钥不匹配均显式抛错，绝不静默返回空串。
 */
export function sm2Decrypt(cipherText: string, privateKey: string, options: Sm2Options = {}): string {
  const modeNum = sm2CipherModeToLibMode(options.cipherMode)
  const encoding = assertDigestEncoding(options.encoding, 'hex')
  const privHex = normalizeSm2PrivateKeyHex(privateKey)
  const c1Prefix = options.c1Prefix !== false

  if (typeof cipherText !== 'string') throw new Error('SM2 cipherText must be a string')
  const fullBytes = encoding === 'base64' ? base64ToBytes(cipherText) : hexToBytes(cipherText)
  // C1_xy 64B + C3 32B = 96B 最小体，外加 1B 04 前缀（若 c1Prefix=true）
  const minTotalBytes = 96 + (c1Prefix ? 1 : 0)
  if (fullBytes.length < minTotalBytes) {
    throw new Error('SM2 ciphertext is too short for the configured c1Prefix/encoding')
  }
  if (c1Prefix && fullBytes[0] !== 0x04) {
    throw new Error('SM2 ciphertext missing leading 04 byte for c1Prefix: true')
  }

  // 传给底层 doDecrypt 的格式为不带 04 的 C1_xy + ...（最小 192 hex 字符）
  const bodyHex = c1Prefix ? bytesToHex(fullBytes.slice(1)) : bytesToHex(fullBytes)
  if (bodyHex.length < 192) throw new Error('SM2 ciphertext body is too short')

  let plainArr: number[]
  try {
    plainArr = smCrypto.sm2.doDecrypt(bodyHex, privHex, modeNum, { output: 'array' })
  } catch {
    throw new Error('SM2 decryption failed: invalid ciphertext, private key, or mismatched cipherMode/c1Prefix')
  }
  // 库在 C3 校验失败时返回空数组 []（合法空明文仅当 C2 长度为 0，即 bodyHex 长度恰为 192）
  if (plainArr.length === 0 && bodyHex.length > 192) {
    throw new Error('SM2 decryption failed: C3 integrity check failed (wrong key or cipherMode mismatch)')
  }
  return bytesToUtf8(plainArr)
}
