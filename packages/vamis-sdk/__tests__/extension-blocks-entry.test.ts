// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function findRepoRoot(start: string): string {
  let cur = start
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(cur, 'pnpm-workspace.yaml'))) return cur
    const parent = dirname(cur)
    if (parent === cur) break
    cur = parent
  }
  return resolve(process.cwd(), '../..')
}

const repoRoot = findRepoRoot(process.cwd())
const packagesDir = resolve(repoRoot, 'packages')

function localImports(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const out: string[] = []
  // 跳过 import type 行，只追踪运行时值导入
  for (const match of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const before = text.slice(Math.max(0, match.index! - 20), match.index!)
    if (/\bimport\s+type\s*$/.test(before)) continue
    const spec = match[1]
    if (!spec.startsWith('.')) continue
    const base = resolve(dirname(file), spec)
    for (const candidate of [base, `${base}.ts`, `${base}.vue`, join(base, 'index.ts')]) {
      try {
        if (statSync(candidate).isFile()) {
          out.push(candidate)
          break
        }
      } catch {
        // try next candidate
      }
    }
  }
  return out
}

function closure(startFile: string): string[] {
  const seen = new Set<string>()
  const queue = [startFile]
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    for (const next of localImports(file)) queue.push(next)
  }
  return [...seen]
}

describe('[vamis-extension] E2 纯函数/Block 子出口包边界', () => {
  it('package.json exports 注册 ./schema-ops 与 ./blocks 且指向存在的 .ts 文件', () => {
    const corePkg = JSON.parse(readFileSync(resolve(packagesDir, 'vamis-core/package.json'), 'utf8'))
    const vamisPkg = JSON.parse(readFileSync(resolve(packagesDir, 'vamis/package.json'), 'utf8'))
    expect(corePkg.exports['./schema-ops']).toBe('./src/schema-ops.ts')
    expect(vamisPkg.exports['./blocks']).toBe('./src/blocks/index.ts')
    expect(statSync(resolve(packagesDir, 'vamis-core', corePkg.exports['./schema-ops'])).isFile()).toBe(true)
    expect(statSync(resolve(packagesDir, 'vamis', vamisPkg.exports['./blocks'])).isFile()).toBe(true)
  })

  it('core schema-ops 闭包零 .vue、不引 core 根桶，且在 node 环境可直接加载', async () => {
    const entry = resolve(packagesDir, 'vamis-core/src/schema-ops.ts')
    const files = closure(entry)
    expect(files.some((f) => f.endsWith('.vue'))).toBe(false)
    expect(files.some((f) => f.endsWith('vamis-core/src/index.ts'))).toBe(false)
    // 动态 import 子路径名真实可解析
    const mod = await import('@maxid-open/vamis-core/schema-ops')
    expect(typeof mod.validateSchema).toBe('function')
    expect(typeof mod.applySchemaPatch).toBe('function')
    expect(typeof mod.resolveBlockProps).toBe('function')
  })

  it('vamis/blocks 闭包零 .vue、不拉全量渲染器注册入口', async () => {
    const entry = resolve(packagesDir, 'vamis/src/blocks/index.ts')
    const files = closure(entry)
    expect(files.some((f) => f.endsWith('.vue'))).toBe(false)
    expect(files.some((f) => f.endsWith('vamis/src/index.ts'))).toBe(false)
    expect(files.some((f) => /vamis\/src\/(register|lazy)\.ts$/.test(f))).toBe(false)

    const mod = await import('@maxid-open/vamis/blocks')
    expect(typeof mod.useBlockValue).toBe('function')
    expect(typeof mod.useBlockEvents).toBe('function')
    expect(typeof mod.useBlockActions).toBe('function')
    expect(typeof mod.resolveBlockProps).toBe('function')
    expect(typeof mod.defineVamisBlock).toBe('function')
  })
})
