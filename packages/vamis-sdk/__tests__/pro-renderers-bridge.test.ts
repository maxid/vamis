// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(join(here, rel), 'utf8')

function extractObjectKeys(source: string, startMarker: string): string[] {
  const start = source.indexOf(startMarker)
  expect(start, `marker ${startMarker}`).toBeGreaterThanOrEqual(0)
  const open = source.indexOf('{', start)
  const close = source.indexOf('\n}', open)
  const block = source.slice(open + 1, close)
  return block
    .split('\n')
    .map((line) => line.trim().replace(/,$/, ''))
    .filter((line) => /^[A-Za-z_$][\w$]*$/.test(line))
}

function extractArrayStrings(source: string, startMarker: string): string[] {
  const start = source.indexOf(startMarker)
  expect(start, `marker ${startMarker}`).toBeGreaterThanOrEqual(0)
  const open = source.indexOf('[', start)
  const close = source.indexOf(']', open)
  return [...source.slice(open + 1, close).matchAll(/['"]([A-Za-z_$][\w$]*)['"]/g)].map((m) => m[1])
}

describe('Pro 渲染器独立 bundle 与 SDK 运行时桥契约', () => {
  it('proCore 袋与构建脚本 PRO_CORE_BRIDGE_EXPORTS 键集合完全一致，且覆盖 renderers 全部 core 运行时具名导入', () => {
    const sdkIndex = read('../src/index.ts')
    const buildScript = read('../build-pro-renderers.mjs')
    const bagKeys = extractObjectKeys(sdkIndex, 'export const proCore =')
    const bridgeKeys = extractArrayStrings(buildScript, 'const PRO_CORE_BRIDGE_EXPORTS =')

    expect([...bagKeys].sort()).toEqual([...bridgeKeys].sort())
    expect(new Set(bagKeys).size).toBe(bagKeys.length)

    const proRenderersDir = join(here, '../../vamis-pro/src/renderers')
    const files = [
      ...readdirSync(proRenderersDir)
        .filter((f) => f.endsWith('.ts'))
        .map((f) => join(proRenderersDir, f)),
      join(here, '../../vamis-pro/src/runtime.ts'),
    ]
    const importedSymbols = new Set<string>()
    const coreSpecifiers = new Set<string>()
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      const re = /import\s+(type\s+)?\{([^}]+)\}\s*from\s*['"](@maxid-open\/vamis-core(?:\/runtime)?)['"]/g
      for (const m of text.matchAll(re)) {
        if (m[1]) continue
        coreSpecifiers.add(m[3])
        for (const rawPart of m[2].split(',')) {
          const part = rawPart.trim()
          if (!part || part.startsWith('type ')) continue
          importedSymbols.add(part.split(/\s+as\s+/)[0].trim())
        }
      }
    }

    expect(coreSpecifiers.has('@maxid-open/vamis-core')).toBe(true)
    for (const symbol of importedSymbols) {
      expect(bagKeys, `proCore 缺少 ${symbol}`).toContain(symbol)
      expect(bridgeKeys, `桥虚拟模块缺少 ${symbol}`).toContain(symbol)
    }
  })

  it('SDK 源码保持零 Pro 代码依赖；pro-renderers.js 独立产物与 script 构建链就绪', () => {
    const sdkIndex = read('../src/index.ts')
    expect(sdkIndex).not.toContain('@maxid-open/vamis-pro')
    const pkgJson = JSON.parse(read('../package.json'))
    expect(pkgJson.exports['./pro-renderers.js']).toBe('./dist/pro-renderers.js')
    expect(pkgJson.scripts.build).toContain('build-pro-css.mjs')
    expect(pkgJson.scripts.build).toContain('build-pro-renderers.mjs')

    const proPkg = JSON.parse(read('../../vamis-pro/package.json'))
    expect(proPkg.exports['./renderers']).toBe('./src/renderers/index.ts')
    // Pro 包根不导出渲染器，保持纯 JSON 生成器
    const proIndex = read('../../vamis-pro/src/index.ts')
    expect(proIndex).not.toContain('renderers')
  })
})
