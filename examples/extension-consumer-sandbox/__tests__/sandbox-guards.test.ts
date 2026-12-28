// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const sandboxDir = resolve(here, '..')
const repoRoot = resolve(sandboxDir, '../..')

function listCodeFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...listCodeFiles(full))
    else if (/\.(ts|mts|vue)$/.test(name)) out.push(full)
  }
  return out
}

function publicPackageSpecifiers(): Set<string> {
  const names = [
    ['@maxid-open/vamis-core', 'vamis-core'],
    ['@maxid-open/vamis', 'vamis'],
    ['@maxid-open/vamis-ui', 'vamis-ui'],
    ['@maxid-open/vamis-editor', 'vamis-editor'],
    ['@maxid-open/vamis-formula', 'vamis-formula'],
    ['@maxid-open/vamis-sdk', 'vamis-sdk'],
  ] as const
  const allowed = new Set<string>()
  for (const [name, dir] of names) {
    const pkg = JSON.parse(readFileSync(join(repoRoot, 'packages', dir, 'package.json'), 'utf8')) as { exports?: Record<string, unknown> }
    allowed.add(name)
    for (const key of Object.keys(pkg.exports || {})) {
      if (key === '.') continue
      allowed.add(`${name}/${key.replace(/^\.\//, '')}`)
    }
  }
  return allowed
}

function extractImports(file: string): string[] {
  const raw = readFileSync(file, 'utf8')
  const code = file.endsWith('.vue')
    ? [...raw.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
    : raw
  const out: string[] = []
  for (const m of code.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) out.push(m[1])
  return out
}

describe('[consumer-sandbox] 独立工程位置、通用性与公开出口 import 硬守卫', () => {
  it('沙箱工程不在 packages/*/src 内，源码与测试无真实客户标识', () => {
    expect(sandboxDir.split('/')).not.toContain('packages')
    const forbidden = new RegExp(['xd' + 'mp', 'linkwith' + 'iot', '@' + 'xd' + 'mp-open'].join('|'), 'i')
    for (const file of listCodeFiles(sandboxDir)) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(forbidden)
    }
  })

  it('沙箱所有运行时/类型 import 只指向公开包 exports 出口、沙箱内部相对模块或白名单第三方包（无深路径私货 import）', () => {
    const publicSpecs = publicPackageSpecifiers()
    const thirdParty = new Set(['vue', 'pinia', 'vitest', 'vite'])
    for (const file of listCodeFiles(sandboxDir)) {
      for (const spec of extractImports(file)) {
        if (spec.startsWith('node:')) continue
        if (thirdParty.has(spec) || spec.startsWith('vitest/')) continue
        if (spec.startsWith('.')) {
          const resolved = resolve(dirname(file), spec)
          expect(resolved.startsWith(sandboxDir), `import escapes sandbox: ${spec} in ${file}`).toBe(true)
          continue
        }
        expect(publicSpecs.has(spec), `non-public package import: ${spec} in ${file}`).toBe(true)
      }
    }
  })

  it('沙箱公开出口 import 在 Node 侧通过包 exports 结构真实可达（对照 package.json 声明）', () => {
    for (const [pkgDir, sub] of [
      ['vamis-core', './template'],
      ['vamis-core', './envelope'],
      ['vamis-core', './schema-ops'],
      ['vamis', './template-panel'],
      ['vamis', './blocks'],
      ['vamis-editor', './inspector'],
      ['vamis-editor', './lazy'],
    ] as const) {
      const pkg = JSON.parse(readFileSync(join(repoRoot, 'packages', pkgDir, 'package.json'), 'utf8')) as { exports: Record<string, string> }
      const target = pkg.exports[sub]
      expect(target, `${pkgDir} ${sub}`).toBeTruthy()
      expect(statSync(join(repoRoot, 'packages', pkgDir, target)).isFile()).toBe(true)
    }
  })
})
