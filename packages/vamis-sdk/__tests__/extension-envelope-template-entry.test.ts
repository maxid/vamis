// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const packagesDir = resolve(here, '../..')

function listSourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...listSourceFiles(full))
    else if (/\.(ts|vue)$/.test(name) && !/\.(test|spec)\.(ts|vue)$/.test(name)) out.push(full)
  }
  return out
}

describe('[vamis-extension] E3 子出口公开导入与通用性源码守卫', () => {
  it('公开包路径 @maxid-open/vamis-core/template 与 /envelope 可动态加载并导出核心 API', async () => {
    const tpl = await import('@maxid-open/vamis-core/template')
    expect(typeof tpl.validateTemplate).toBe('function')
    expect(typeof tpl.instantiateSchemaTemplate).toBe('function')
    expect(typeof tpl.createTemplateDraft).toBe('function')
    expect(typeof tpl.paramsToFormSchema).toBe('function')
    expect(typeof tpl.computeSchemaHash).toBe('function')

    const env = await import('@maxid-open/vamis-core/envelope')
    expect(typeof env.createEnvelopeRegistry).toBe('function')
    expect(typeof env.applyEnvelopeSchema).toBe('function')
    expect(typeof env.applyEnvelopeCodecPatch).toBe('function')
    expect(typeof env.applyEnvelopeBinding).toBe('function')
  })

  it('packages/*/src 生产源码不含任何消费方专属标识（通用性源码守卫）', () => {
    const forbidden = new RegExp(['xdmp', 'linkwithiot', '@' + 'xdmp-open'].join('|'), 'i')
    const offenders: string[] = []
    for (const pkg of readdirSync(packagesDir)) {
      const srcDir = join(packagesDir, pkg, 'src')
      try {
        if (!statSync(srcDir).isDirectory()) continue
      } catch {
        continue
      }
      for (const file of listSourceFiles(srcDir)) {
        const text = readFileSync(file, 'utf8')
        if (forbidden.test(text)) offenders.push(file.slice(packagesDir.length + 1))
      }
    }
    expect(offenders).toEqual([])
  })
})
