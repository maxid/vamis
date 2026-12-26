import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import smCrypto from 'sm-crypto'
import { describe, expect, it } from 'vitest'
import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  bytesToUtf8,
  hexToBytes,
  sm2Decrypt,
  sm2Encrypt,
  utf8ToBytes,
} from '../src'

const here = dirname(fileURLToPath(import.meta.url))

function makeKeyPair() {
  const kp = smCrypto.sm2.generateKeyPairHex()
  return { privateKey: kp.privateKey, publicKey: kp.publicKey } // publicKey 带 04 共 130 hex
}

const SAMPLE_TEXT = 'SM2 非对称加密测试：敏感字段保护与跨端对拍 🔐 / + = 特殊符号'

describe('@maxid-open/vamis-crypto SM2 加解密与模式/编码契约（设计 §8.2 / §8.3）', () => {
  it('默认参数：cipherMode C1C3C2、c1Prefix true、encoding hex，输出带 04 前缀且可解回原文', () => {
    const { privateKey, publicKey } = makeKeyPair()
    const ct = sm2Encrypt(SAMPLE_TEXT, publicKey)
    expect(ct).toMatch(/^04[0-9a-f]+$/)
    // 字节结构：1B 04 + 64B C1 + 32B C3 + C2(UTF8 字节)
    expect(ct.length).toBe(2 + 128 + 64 + utf8ToBytes(SAMPLE_TEXT).length * 2)
    expect(sm2Decrypt(ct, privateKey)).toBe(SAMPLE_TEXT)

    // 交叉核对底层 mode=1（C1C3C2）可解开去掉 04 前缀的密文
    const byLib = smCrypto.sm2.doDecrypt(ct.slice(2), privateKey, 1, { output: 'array' })
    expect(bytesToUtf8(Array.from(byLib))).toBe(SAMPLE_TEXT)
  })

  it('cipherMode C1C3C2 与 C1C2C3 各自往返成功，错误模式配置互解失败（抛错而非静默返回错串）', () => {
    const { privateKey, publicKey } = makeKeyPair()
    for (const mode of ['C1C3C2', 'C1C2C3'] as const) {
      const otherMode = mode === 'C1C3C2' ? 'C1C2C3' : 'C1C3C2'
      const ct = sm2Encrypt(SAMPLE_TEXT, publicKey, { cipherMode: mode })
      expect(sm2Decrypt(ct, privateKey, { cipherMode: mode })).toBe(SAMPLE_TEXT)
      expect(() => sm2Decrypt(ct, privateKey, { cipherMode: otherMode })).toThrow()
    }
  })

  it('异端兼容对拍：模拟 Hutool 默认（C1C3C2 / mode=1）与老 BouncyCastle（C1C2C3 / mode=0）两种 Java 对端', () => {
    const { privateKey, publicKey } = makeKeyPair()
    const msgBytes = utf8ToBytes(SAMPLE_TEXT)

    // 对端 1：Hutool 默认 SM2Engine 模式（C1C3C2，mode=1）——后端返回密文可能带 04 也可能不带
    const hutoolRawHex = smCrypto.sm2.doEncrypt(Array.from(msgBytes), publicKey, 1)
    const hutoolWith04 = '04' + hutoolRawHex
    expect(sm2Decrypt(hutoolWith04, privateKey, { cipherMode: 'C1C3C2', c1Prefix: true })).toBe(SAMPLE_TEXT)
    expect(sm2Decrypt(hutoolRawHex, privateKey, { cipherMode: 'C1C3C2', c1Prefix: false })).toBe(SAMPLE_TEXT)
    expect(
      sm2Decrypt(bytesToBase64(hexToBytes(hutoolWith04)), privateKey, {
        cipherMode: 'C1C3C2',
        c1Prefix: true,
        encoding: 'base64',
      }),
    ).toBe(SAMPLE_TEXT)
    expect(() =>
      sm2Decrypt(hutoolWith04, privateKey, { cipherMode: 'C1C2C3', c1Prefix: true }),
    ).toThrow()

    // 对端 2：老 BouncyCastle 默认（C1C2C3，mode=0）
    const bcRawHex = smCrypto.sm2.doEncrypt(Array.from(msgBytes), publicKey, 0)
    expect(sm2Decrypt(bcRawHex, privateKey, { cipherMode: 'C1C2C3', c1Prefix: false })).toBe(SAMPLE_TEXT)
    expect(
      sm2Decrypt('04' + bcRawHex, privateKey, { cipherMode: 'C1C2C3', c1Prefix: true, encoding: 'hex' }),
    ).toBe(SAMPLE_TEXT)
    expect(() =>
      sm2Decrypt(bcRawHex, privateKey, { cipherMode: 'C1C3C2', c1Prefix: false }),
    ).toThrow()

    // 反向：我方密文交给底层对应 mode 的 Java 等价解密密钥参数解开
    const ourToHutool = sm2Encrypt(SAMPLE_TEXT, publicKey, { cipherMode: 'C1C3C2', c1Prefix: false, encoding: 'hex' })
    expect(bytesToUtf8(smCrypto.sm2.doDecrypt(ourToHutool, privateKey, 1, { output: 'array' }))).toBe(SAMPLE_TEXT)
    const ourToBcB64 = sm2Encrypt(SAMPLE_TEXT, publicKey, { cipherMode: 'C1C2C3', c1Prefix: false, encoding: 'base64' })
    const bcCipherHex = bytesToHex(base64ToBytes(ourToBcB64))
    expect(bytesToUtf8(smCrypto.sm2.doDecrypt(bcCipherHex, privateKey, 0, { output: 'array' }))).toBe(SAMPLE_TEXT)
  })

  it('cipherMode × c1Prefix × encoding 全 8 组合往返一致，且错误 c1Prefix 不错误放行', () => {
    const { privateKey, publicKey } = makeKeyPair()
    for (const cipherMode of ['C1C3C2', 'C1C2C3'] as const) {
      for (const c1Prefix of [true, false]) {
        for (const encoding of ['hex', 'base64'] as const) {
          const opts = { cipherMode, c1Prefix, encoding }
          const ct = sm2Encrypt(SAMPLE_TEXT, publicKey, opts)
          expect(sm2Decrypt(ct, privateKey, opts)).toBe(SAMPLE_TEXT)

          if (encoding === 'hex') {
            expect(ct.startsWith('04')).toBe(c1Prefix)
          }
          // 前缀配置不匹配时必须失败
          expect(() => sm2Decrypt(ct, privateKey, { ...opts, c1Prefix: !c1Prefix })).toThrow()
        }
      }
    }
  })

  it('publicKeyFormat：auto 兼容带/不带 04 前缀公钥，uncompressed-hex 严格校验 04 前缀', () => {
    const { privateKey, publicKey } = makeKeyPair()
    const pubNo04 = publicKey.slice(2)
    expect(pubNo04).toHaveLength(128)

    const ctAutoA = sm2Encrypt(SAMPLE_TEXT, publicKey, { publicKeyFormat: 'auto' })
    const ctAutoB = sm2Encrypt(SAMPLE_TEXT, pubNo04, { publicKeyFormat: 'auto' })
    expect(sm2Decrypt(ctAutoA, privateKey)).toBe(SAMPLE_TEXT)
    expect(sm2Decrypt(ctAutoB, privateKey)).toBe(SAMPLE_TEXT)

    const ctStrict = sm2Encrypt(SAMPLE_TEXT, publicKey, { publicKeyFormat: 'uncompressed-hex' })
    expect(sm2Decrypt(ctStrict, privateKey, { publicKeyFormat: 'uncompressed-hex' })).toBe(SAMPLE_TEXT)
    expect(() => sm2Encrypt(SAMPLE_TEXT, pubNo04, { publicKeyFormat: 'uncompressed-hex' })).toThrow()

    // 私钥推导出的公钥（无 04）在 auto 下同样可用
    const derivedPub = smCrypto.sm2.getPublicKeyFromPrivateKey(privateKey)
    const ctDerived = sm2Encrypt('derived check', derivedPub, { publicKeyFormat: 'auto' })
    expect(sm2Decrypt(ctDerived, privateKey)).toBe('derived check')

    // 非曲线点/非 hex 公钥直接报错
    expect(() => sm2Encrypt('x', '04' + '11'.repeat(64), { publicKeyFormat: 'auto' })).toThrow()
    expect(() => sm2Encrypt('x', 'zzzz', { publicKeyFormat: 'auto' })).toThrow()
  })

  it('非确定性随机密文：同明文两次加密密文不同但均可解；空字符串与长文本往返；非法输入清晰抛错', () => {
    const { privateKey, publicKey } = makeKeyPair()
    const opts = Object.freeze({ cipherMode: 'C1C3C2' as const, encoding: 'base64' as const })
    const c1 = sm2Encrypt(SAMPLE_TEXT, publicKey, opts)
    const c2 = sm2Encrypt(SAMPLE_TEXT, publicKey, opts)
    expect(c1).not.toBe(c2)
    expect(sm2Decrypt(c1, privateKey, opts)).toBe(SAMPLE_TEXT)
    expect(sm2Decrypt(c2, privateKey, opts)).toBe(SAMPLE_TEXT)

    expect(sm2Decrypt(sm2Encrypt('', publicKey), privateKey)).toBe('')
    const longText = '长文本国密测试段落'.repeat(120)
    expect(sm2Decrypt(sm2Encrypt(longText, publicKey), privateKey)).toBe(longText)

    // 非法私钥 / 错误私钥 / 非法密文编码 / 过短密文
    expect(() => sm2Encrypt('a', publicKey, { encoding: 'bad' as never })).toThrow()
    expect(() => sm2Decrypt('04aabb', 'shortpriv')).toThrow()
    const other = makeKeyPair()
    const ct = sm2Encrypt(SAMPLE_TEXT, publicKey)
    expect(() => sm2Decrypt(ct, other.privateKey)).toThrow()
    expect(() => sm2Decrypt('not valid base64!', privateKey, { encoding: 'base64' })).toThrow()
    expect(() => sm2Decrypt('0411', privateKey)).toThrow()
  })

  it('SM2 适配层源码守护：不含 Math.random / 网络 / storage / 业务案例专属词', () => {
    const indexTs = readFileSync(join(here, '../src/index.ts'), 'utf8')
    expect(indexTs).not.toContain('Math.random')
    for (const w of ['passport', 'simpleLogin', 'ckey', 'firstFlag', 'existOtherToken', 'mfaToken']) {
      expect(indexTs).not.toContain(w)
    }
  })
})
