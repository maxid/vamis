// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const vamisSrc = resolve(here, '../../vamis/src')

function listFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...listFiles(full))
    else if (/\.(ts|vue)$/.test(name)) out.push(full)
  }
  return out
}

describe('[vamis-extension] M3.1 远程取数 requestApi 收口源码守卫', () => {
  it('packages/vamis/src 生产源码零 env.fetcher 直接调用，远程选项入口统一走 requestApi', () => {
    const offenders: string[] = []
    for (const f of listFiles(vamisSrc)) {
      const text = readFileSync(f, 'utf8')
      if (/\benv\.fetcher\s*\(/.test(text) || /\buseEnv\(\)\.fetcher\s*\(/.test(text)) {
        offenders.push(f.slice(vamisSrc.length + 1))
      }
    }
    expect(offenders).toEqual([])

    for (const rel of [
      'optionsControl.ts',
      'renderers/form/useTreeField.ts',
      'renderers/form/useTreeState.ts',
      'renderers/form/Picker.vue',
      'renderers/form/ChainedSelect.vue',
    ]) {
      const text = readFileSync(join(vamisSrc, rel), 'utf8')
      expect(text, rel).toMatch(/\brequestApi\s*\(/)
    }
  })

  it('InputCity 如实维持纯本地静态城市数据（经 city 工具导入本地 cityData，不发远程 source 请求）', () => {
    const text = readFileSync(join(vamisSrc, 'renderers/form/InputCity.vue'), 'utf8')
    const helper = readFileSync(join(vamisSrc, 'renderers/form/city/city.ts'), 'utf8')
    expect(text).toContain("./city/city")
    expect(helper).toContain('../../../data/cityData')
    expect(text).not.toContain('requestApi(')
    expect(text).not.toMatch(/\bsource\b/)
    expect(helper).not.toContain('requestApi(')
  })
})
