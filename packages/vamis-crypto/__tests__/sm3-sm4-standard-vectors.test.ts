import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  bytesToUtf8,
  generateRandomHex,
  generateSm4Key,
  hexToBytes,
  sm3Digest,
  sm3Hmac,
  sm4Decrypt,
  sm4Encrypt,
  utf8ToBytes,
} from '../src'

const here = dirname(fileURLToPath(import.meta.url))

function opensslSm3Hex(bytes: Uint8Array): string {
  return createHash('sm3').update(bytes).digest('hex')
}

function opensslSm4CbcHex(key: Uint8Array, iv: Uint8Array, plain: Uint8Array, autoPadding = true): string {
  const c = createCipheriv('sm4-cbc', key, iv)
  c.setAutoPadding(autoPadding)
  return Buffer.concat([c.update(plain), c.final()]).toString('hex')
}

describe('@maxid-open/vamis-crypto SM3 摘要与 HMAC-SM3', () => {
  it('GM/T 0004 标准向量精确匹配（空串与 "abc" 固定向量、hex 默认输出与 base64 输出）', () => {
    const v0 = '1ab21d8355cfa17f8e61194831e81a8f22bec8c728fefb747ed035eb5082aa2b'
    expect(sm3Digest('')).toBe(v0)
    expect(opensslSm3Hex(utf8ToBytes(''))).toBe(v0)

    const v1 = '66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0'
    expect(sm3Digest('abc')).toBe(v1)
    expect(sm3Digest('abc', { encoding: 'hex' })).toBe(v1)
    expect(bytesToHex(base64ToBytes(sm3Digest('abc', { encoding: 'base64' })))).toBe(v1)

    const msg2 = 'abcd'.repeat(16)
    const v2 = 'debe9ff92275b8a138604889c18e5a4d6fdb70e5387e5765293dcba39c0c5732'
    expect(sm3Digest(msg2)).toBe(v2)
    expect(opensslSm3Hex(utf8ToBytes(msg2))).toBe(v2)
  })

  it('SM3 支持 hex 输入编码与 UTF-8 中文/长消息，与独立 OpenSSL SM3 全量一致', () => {
    const hexInput = '00ff102030405060708090a0b0c0d0e0f0'
    expect(sm3Digest(hexInput, { inputEncoding: 'hex' })).toBe(opensslSm3Hex(hexToBytes(hexInput)))
    for (const text of ['', '中文国密摘要测试😀', 'a'.repeat(55), 'b'.repeat(56), 'c'.repeat(64), 'd'.repeat(1000)]) {
      expect(sm3Digest(text)).toBe(opensslSm3Hex(utf8ToBytes(text)))
    }
    expect(() => sm3Digest('zz', { inputEncoding: 'hex' })).toThrow()
  })

  it('HMAC-SM3 标准向量、hex/utf8 密钥编码与多种块边界长度均与 OpenSSL HMAC-SM3 一致', () => {
    const keyHex = '0123456789abcdeffedcba9876543210'
    const dataHex = '0123456789abcdeffedcba9876543210'
    const expectedHexKey = 'c4ca7d6152b8c1b25683dcfbd90b19eff6b603628704713acd0b804ae5199ff6'
    expect(sm3Hmac(keyHex, dataHex, { keyEncoding: 'hex', inputEncoding: 'hex' })).toBe(expectedHexKey)

    const utf8Key = '1234567890abcdef'
    const utf8Data = 'hello world'
    const expectedUtf8Key = '2170301eb3aa95f943bb4d71df15a660b93231fa3beb876a87f17995f1883b7d'
    expect(sm3Hmac(utf8Key, utf8Data)).toBe(expectedUtf8Key)
    expect(sm3Hmac(utf8Key, utf8Data, { keyEncoding: 'utf8', encoding: 'base64' })).toBe(
      createHmac('sm3', Buffer.from(utf8Key, 'utf8')).update(utf8Data, 'utf8').digest('base64'),
    )

    for (const len of [0, 1, 31, 63, 64, 65, 128, 257]) {
      const keyBytes = randomBytes(len % 2 === 0 ? 16 : 100) // 覆盖常规密钥与超长密钥（>64 字节预哈希分支）
      const msgBytes = randomBytes(len)
      const gotHex = sm3Hmac(bytesToHex(keyBytes), bytesToHex(msgBytes), {
        keyEncoding: 'hex',
        inputEncoding: 'hex',
      })
      const expected = createHmac('sm3', keyBytes).update(msgBytes).digest('hex')
      expect(gotHex).toBe(expected)
    }
  })
})

describe('@maxid-open/vamis-crypto SM4 对称加密（CBC/ECB、PKCS7、key/IV 与输出编码）', () => {
  const gmKeyHex = '0123456789abcdeffedcba9876543210'
  const gmPtHex = '0123456789abcdeffedcba9876543210'

  it('GM/T 0002 ECB 标准向量精确匹配（无填充单块对拍）', () => {
    const ct = sm4Encrypt(gmPtHex, gmKeyHex, {
      mode: 'ecb',
      padding: 'none',
      keyEncoding: 'hex',
      inputEncoding: 'hex',
      outputEncoding: 'hex',
    })
    expect(ct).toBe('681edf34d206965e86b3e94f536e4246')
  })

  it('GM/T CBC 标准向量（单块与三块无填充）精确匹配并与 OpenSSL CBC 对拍一致', () => {
    const opts = {
      mode: 'cbc' as const,
      padding: 'none' as const,
      keyEncoding: 'hex' as const,
      ivEncoding: 'hex' as const,
      iv: gmKeyHex,
      inputEncoding: 'hex' as const,
      outputEncoding: 'hex' as const,
    }
    expect(sm4Encrypt(gmPtHex, gmKeyHex, opts)).toBe('2677f46b09c122cc975533105bd4a22a')
    const threeBlockCt = '2677f46b09c122cc975533105bd4a22af6125f7275ce552c3a2bbcf533de8a3bfff5a4f208092c0901ba02d577297736'
    expect(sm4Encrypt(gmPtHex.repeat(3), gmKeyHex, opts)).toBe(threeBlockCt)
  })

  it('默认 CBC + PKCS7：cbc 模式必须显式传 IV（不默认全零 IV），密文与 OpenSSL 完全一致', () => {
    const keyHex = bytesToHex(randomBytes(16))
    const ivHex = bytesToHex(randomBytes(16))
    const text = '普通业务文本包含中文与 emoji 🔐，以及足够跨越多个分组的补充字符'

    // 默认 mode 为 cbc：未传 iv 直接抛错
    expect(() => sm4Encrypt(text, keyHex)).toThrow(/iv/i)

    const frozenOpts = Object.freeze({ iv: ivHex, outputEncoding: 'hex' as const })
    const ctHex = sm4Encrypt(text, keyHex, frozenOpts)
    const expectedHex = opensslSm4CbcHex(hexToBytes(keyHex), hexToBytes(ivHex), utf8ToBytes(text), true)
    expect(ctHex).toBe(expectedHex)
    expect(sm4Decrypt(ctHex, keyHex, { iv: ivHex, outputEncoding: 'hex' })).toBe(text)

    // base64 密文编码往返（encrypt 输出 / decrypt 输入）
    const ctB64 = sm4Encrypt(text, keyHex, { iv: ivHex, outputEncoding: 'base64' })
    expect(bytesToHex(base64ToBytes(ctB64))).toBe(expectedHex)
    expect(sm4Decrypt(ctB64, keyHex, { iv: ivHex, outputEncoding: 'base64' })).toBe(text)

    // keyEncoding: utf8（16 字符字符串密钥）
    const utf8Key = '1234567890abcdef'
    const ctUtf8Key = sm4Encrypt('hello sm4', utf8Key, { keyEncoding: 'utf8', iv: utf8Key, ivEncoding: 'utf8' })
    expect(ctUtf8Key).toBe(opensslSm4CbcHex(Buffer.from(utf8Key, 'utf8'), Buffer.from(utf8Key, 'utf8'), utf8ToBytes('hello sm4'), true))
    expect(sm4Decrypt(ctUtf8Key, utf8Key, { keyEncoding: 'utf8', iv: utf8Key, ivEncoding: 'utf8' })).toBe('hello sm4')

    // ECB PKCS7 与 OpenSSL 对拍
    const ecbCt = sm4Encrypt(text, keyHex, { mode: 'ecb' })
    const ec = createCipheriv('sm4-ecb', hexToBytes(keyHex), null)
    const expectedEcb = Buffer.concat([ec.update(Buffer.from(text, 'utf8')), ec.final()]).toString('hex')
    expect(ecbCt).toBe(expectedEcb)
    expect(sm4Decrypt(ecbCt, keyHex, { mode: 'ecb' })).toBe(text)

    // OpenSSL 加密 → 本包解密（反向跨实现验证）
    // 反向跨实现验证：OpenSSL 加密 → 本包解密
    const od = createCipheriv('sm4-cbc', hexToBytes(keyHex), hexToBytes(ivHex))
    const opensslCtHex = Buffer.concat([od.update(Buffer.from(text, 'utf8')), od.final()]).toString('hex')
    expect(sm4Decrypt(opensslCtHex, keyHex, { iv: ivHex, outputEncoding: 'hex' })).toBe(text)
  })

  it('非法参数清晰报错：key/iv 长度非 16 字节、密文非分组整数倍、padding:none 非对齐、错误密钥解密失败', () => {
    expect(() => sm4Encrypt('abc', '0011', { keyEncoding: 'hex', mode: 'ecb' })).toThrow()
    expect(() => sm4Encrypt('abc', 'too-short-utf8', { keyEncoding: 'utf8', mode: 'ecb' })).toThrow()
    expect(() => sm4Encrypt('abc', gmKeyHex, { keyEncoding: 'hex', mode: 'cbc', iv: '0011', ivEncoding: 'hex' })).toThrow()
    expect(() => sm4Encrypt(gmPtHex, gmKeyHex, { keyEncoding: 'hex', mode: 'ecb', padding: 'none', inputEncoding: 'hex' })).not.toThrow()
    expect(() =>
      sm4Encrypt('001122', gmKeyHex, { keyEncoding: 'hex', mode: 'ecb', padding: 'none', inputEncoding: 'hex' }),
    ).toThrow()

    const ivHex = bytesToHex(randomBytes(16))
    expect(() => sm4Decrypt('', gmKeyHex, { iv: ivHex })).toThrow()
    expect(() => sm4Decrypt('00112233', gmKeyHex, { iv: ivHex })).toThrow()
    expect(() => sm4Decrypt('zzzz', gmKeyHex, { iv: ivHex })).toThrow()

    const ct = sm4Encrypt('需要正确密钥才能解开的数据', gmKeyHex, { iv: ivHex })
    // 使用固定错误密钥（末分组解出确定非法填充）：避免随机错密钥约 1/256 概率末字节恰为合法 PKCS7 导致偶发假阴性
    expect(() => sm4Decrypt(ct, '00000000000000000000000000000000', { iv: ivHex })).toThrow()
  })
})

describe('编码转换与安全随机数积木', () => {
  it('hex/base64/utf8 编解码互逆且拒绝非法输入', () => {
    for (const size of [0, 1, 2, 3, 15, 16, 17, 255]) {
      const buf = randomBytes(size)
      expect(hexToBytes(bytesToHex(buf))).toEqual(new Uint8Array(buf))
      expect(Array.from(base64ToBytes(bytesToBase64(buf)))).toEqual(Array.from(buf))
    }
    expect(() => hexToBytes('abc')).toThrow()
    expect(() => hexToBytes('0x12')).toThrow()
    expect(() => base64ToBytes('a===')).toThrow()
    expect(bytesToUtf8(utf8ToBytes('国密 UTF-8 测试'))).toBe('国密 UTF-8 测试')
  })

  it('generateSm4Key 默认 16 字节 hex 可直接作为 SM4 密钥，generateRandomHex 长度可配且随机', () => {
    const k1 = generateSm4Key()
    const k2 = generateSm4Key()
    expect(k1).toMatch(/^[0-9a-f]{32}$/)
    expect(k2).toMatch(/^[0-9a-f]{32}$/)
    expect(k1).not.toBe(k2)

    const iv = generateRandomHex(16)
    expect(iv).toHaveLength(32)
    const msg = '用随机生成的会话密钥做加密往返'
    expect(sm4Decrypt(sm4Encrypt(msg, k1, { iv }), k1, { iv })).toBe(msg)

    expect(generateRandomHex(32)).toMatch(/^[0-9a-f]{64}$/)
    expect(generateRandomHex()).toHaveLength(32)
    expect(generateRandomHex(20)).not.toBe(generateRandomHex(20))
    expect(() => generateRandomHex(0)).toThrow()
    expect(() => generateRandomHex(-4)).toThrow()
    expect(() => generateRandomHex(1.5)).toThrow()
  })

  it('纯积木源码守护：不含 Vue/core 依赖、不发网络、不读写 storage、不缓存密钥', () => {
    const srcDir = join(here, '../src')
    for (const name of readdirSync(srcDir)) {
      if (!/\.(ts|js)$/.test(name)) continue
      const text = readFileSync(join(srcDir, name), 'utf8')
      expect(text).not.toMatch(/from\s+['"]vue['"]/)
      expect(text).not.toContain('@maxid-open/')
      expect(text).not.toMatch(/\bfetch\s*\(|\bXMLHttpRequest\b|localStorage|sessionStorage/)
      expect(text).not.toContain('Math.random')
    }
  })
})
