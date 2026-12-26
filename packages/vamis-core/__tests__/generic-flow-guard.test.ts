import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const coreDir = resolve(here, '..')

function tsFilesRecursive(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...tsFilesRecursive(full))
    else if (name.endsWith('.ts')) out.push(full)
  }
  return out.sort()
}

function blockBetween(source: string, startMarker: string, endMarker: string): string {
  const start = source.indexOf(startMarker)
  const end = start >= 0 ? source.indexOf(endMarker, start) : -1
  expect(start, `marker must exist: ${startMarker}`).toBeGreaterThanOrEqual(0)
  expect(end, `end marker must exist after start: ${endMarker}`).toBeGreaterThan(start)
  return source.slice(start, end)
}

describe('设计 §9.2 源码静态与依赖守护测试', () => {
  it('通用动作引擎与 utils/api.ts 不含业务案例专属词（passport/simpleLogin/ckey/firstFlag/existOtherToken/orderNo/mfaToken）', () => {
    const banned = [
      'passport',
      'simpleLogin',
      'ckey',
      'firstFlag',
      'existOtherToken',
      'orderNo',
      'mfaToken',
    ]
    const files = [...tsFilesRecursive(join(coreDir, 'src/actions')), join(coreDir, 'src/utils/api.ts')]
    expect(files.length).toBeGreaterThanOrEqual(8)
    expect(files.some((f) => f.endsWith('actions/run.ts'))).toBe(true)
    const offenders: string[] = []
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      for (const word of banned) {
        if (text.includes(word)) offenders.push(`${relative(coreDir, file)} <- ${word}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('vamis-core 不引入国密依赖（dependencies 精确锁定现有非加密包集合，无 sm-crypto/crypto-js/forge/crypto 包），且动作引擎不静态 import sm2Encrypt/sm4Encrypt', () => {
    const pkg = JSON.parse(readFileSync(join(coreDir, 'package.json'), 'utf8'))
    expect(Object.keys(pkg.dependencies || {}).sort()).toEqual([
      '@maxid-open/vamis-formula',
      'dayjs',
      'pinia',
      'vue',
      'yaml',
    ])
    for (const bannedDep of ['sm-crypto', 'sm-crypto-v2', 'gm-crypto', 'crypto-js', 'node-forge', '@maxid-open/vamis-crypto']) {
      expect(pkg.dependencies || {}).not.toHaveProperty(bannedDep)
      expect(pkg.peerDependencies || {}).not.toHaveProperty(bannedDep)
      expect(pkg.optionalDependencies || {}).not.toHaveProperty(bannedDep)
    }

    const actionFiles = tsFilesRecursive(join(coreDir, 'src/actions'))
    for (const file of actionFiles) {
      const text = readFileSync(file, 'utf8')
      expect(text, file).not.toMatch(/import\s+[^'"]*\b(sm2Encrypt|sm4Encrypt|sm2Decrypt|sm4Decrypt)\b/)
      expect(text, file).not.toContain("'sm-crypto'")
      expect(text, file).not.toContain('"sm-crypto"')
    }
    const apiTs = readFileSync(join(coreDir, 'src/utils/api.ts'), 'utf8')
    expect(apiTs).not.toContain('sm-crypto')
    expect(apiTs).not.toContain('vamis-crypto')
  })

  it('invoke 与 sequence 动作源码（含独立 invoke.ts 注册表模块）不含 new Function / eval( 字符串编译', () => {
    const runTs = readFileSync(join(coreDir, 'src/actions/run.ts'), 'utf8')
    const seqAndInvokeBlock = blockBetween(runTs, "registerAction('sequence'", "registerAction('parallel'")
    expect(seqAndInvokeBlock.length).toBeGreaterThan(500)
    expect(seqAndInvokeBlock).not.toContain('new Function')
    expect(seqAndInvokeBlock).not.toContain('eval(')
    expect(seqAndInvokeBlock).toContain("registerAction('invoke'")
    expect(seqAndInvokeBlock).toContain("registerAction('sequence'")

    const invokeTs = readFileSync(join(coreDir, 'src/actions/invoke.ts'), 'utf8')
    expect(invokeTs.length).toBeGreaterThan(200)
    expect(invokeTs).not.toContain('new Function')
    expect(invokeTs).not.toContain('eval(')

    // 顺序辅助模块同样只做数据映射不做字符串代码执行
    const sliderVerifyUtil = readFileSync(join(coreDir, 'src/utils/slider-verify.ts'), 'utf8')
    expect(sliderVerifyUtil).not.toContain('new Function')
    expect(sliderVerifyUtil).not.toContain('eval(')
  })
})
