import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  compileProLoginNode,
  compileProNode,
  compileProPageNode,
  compileProResourceNode,
  ProCompileError,
  PRO_COMPILE_NODE_TYPES,
} from '../src'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as renderCompile from '../src/renderers/compile'

const here = dirname(fileURLToPath(import.meta.url))
const proDir = resolve(here, '..')

function localRuntimeImports(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const out: string[] = []
  for (const match of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const before = text.slice(Math.max(0, match.index! - 24), match.index!)
    if (/\bimport\s+type\s*$/.test(before) || /\bexport\s+type\s*\{[^}]*$/.test(before)) continue
    const spec = match[1]!
    if (!spec.startsWith('.')) continue
    const base = resolve(dirname(file), spec)
    for (const candidate of [base, `${base}.ts`, `${base}.vue`, join(base, 'index.ts')]) {
      if (existsSync(candidate) && statSync(candidate).isFile()) {
        out.push(candidate)
        break
      }
    }
  }
  return out
}

function closure(start: string): string[] {
  const seen = new Set<string>()
  const queue = [start]
  while (queue.length) {
    const f = queue.pop()!
    if (seen.has(f)) continue
    seen.add(f)
    for (const next of localRuntimeImports(f)) queue.push(next)
  }
  return [...seen]
}

describe('vamis-pro 包根纯函数整节点展开出口', () => {
  it('包根 index 与 compile-node 闭包零 .vue、不引用 ./renderers 或 ./runtime', () => {
    const pkg = JSON.parse(readFileSync(join(proDir, 'package.json'), 'utf8'))
    expect(pkg.exports['.']).toBe('./src/index.ts')

    const indexFile = join(proDir, 'src/index.ts')
    const indexFiles = closure(indexFile)
    expect(indexFiles.length).toBeGreaterThan(10)
    expect(indexFiles.filter((f) => f.endsWith('.vue'))).toEqual([])
    expect(indexFiles.filter((f) => f.includes(`${join('src', 'renderers')}/`) || f.endsWith('src/runtime.ts'))).toEqual([])

    const compileNodeFiles = closure(join(proDir, 'src/compile-node.ts'))
    expect(compileNodeFiles).toContain(indexFile.replace(/index\.ts$/, 'compile-node.ts'))
    expect(compileNodeFiles.filter((f) => f.endsWith('.vue'))).toEqual([])
  })

  it('包根导出的三个节点编译器与原 renderers/compile 是同一函数引用', () => {
    expect(compileProLoginNode).toBe(renderCompile.compileProLoginNode)
    expect(compileProPageNode).toBe(renderCompile.compileProPageNode)
    expect(compileProResourceNode).toBe(renderCompile.compileProResourceNode)
  })

  it('compileProNode 对 pro-login / pro-page / pro-resource 分发结果与各自专用函数一致', () => {
    const login: SchemaObject = { type: 'pro-login', mode: 'password', api: '/api/auth/login', title: '登录' }
    expect(compileProNode(login)).toEqual(compileProLoginNode(login))

    const page: SchemaObject = {
      type: 'pro-page',
      layout: 'form',
      title: '资料表单',
      className: 'outer-x',
      id: 'page-x',
      visibleOn: '${visibleFlag}',
      fields: [
        { name: 'nick', label: '昵称', type: 'input-text', required: true },
      ],
    }
    const compiledPage = compileProNode(page)
    expect(compiledPage).toEqual(compileProPageNode(page))
    expect(compiledPage.type).not.toBe('pro-page')
    expect(compiledPage.className).toBe('vamis-pro-page outer-x')
    expect(compileProPageNode({ ...page, pageChrome: false }).className).toBe('outer-x')
    expect(compiledPage.id).toBe('page-x')
    expect(compiledPage.visibleOn).toBe('${visibleFlag}')
    expect(JSON.stringify(compiledPage)).toContain('input-text')

    const resource: SchemaObject = {
      type: 'pro-resource',
      title: '资源标题',
      resource: 'asset',
      crudSpec: {
        fields: [{ name: 'code', label: '编码', type: 'input-text' }],
        actions: { list: '/api/assets' },
      } as never,
    }
    const compiledResource = compileProNode(resource)
    expect(compiledResource).toEqual(compileProResourceNode(resource))
    expect(compiledResource.type).toBe('crud')
    expect(compiledResource.title).toBe('资源标题')
    expect(compiledResource.name).toBe('assetCrud')
  })

  it('compileProNode 拒绝非纯展开节点（pro-admin / 原生 type / 缺 type / 非对象）', () => {
    for (const input of [
      { type: 'pro-admin', pages: [] },
      { type: 'crud' },
      { type: 'page' },
      {},
      null,
      [] as unknown as SchemaObject,
    ]) {
      let caught: unknown
      try {
        compileProNode(input as SchemaObject)
      } catch (err) {
        caught = err
      }
      expect(caught).toBeInstanceOf(ProCompileError)
      expect(['UNSUPPORTED_PATTERN', 'INVALID_RESOURCE_SPEC']).toContain((caught as ProCompileError).code)
      expect((caught as ProCompileError).path).toBe('type')
    }
    expect([...PRO_COMPILE_NODE_TYPES]).toEqual(['pro-login', 'pro-page', 'pro-resource'])
  })

  it('compileProNode 不改入参（冻结对象可直接传入）且两次输出无共享可变引用', () => {
    const input: SchemaObject = {
      type: 'pro-resource',
      crudSpec: {
        resource: 'book',
        fields: [{ name: 'title', label: '书名', type: 'input-text' }],
        actions: { list: '/api/books' },
      },
    }
    const freezeDeep = (v: unknown): void => {
      if (v && typeof v === 'object') {
        for (const k of Object.keys(v)) freezeDeep((v as Record<string, unknown>)[k])
        Object.freeze(v)
      }
    }
    freezeDeep(input)
    const a = compileProNode(input)
    const b = compileProNode(input)
    expect(a).toEqual(b)
    expect(a).not.toBe(b)
  })
})
