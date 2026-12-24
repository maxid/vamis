#!/usr/bin/env node
/**
 * 从全量注册表（packages/vamis/src/register.ts + extras/*.ts）生成按需注册所需的纯数据：
 *   - packages/vamis/src/renderer-defs.ts     type / alias / 选项 + 组件相对文件
 *   - packages/vamis/src/renderer-loaders.ts  文件 → 动态 import()（每个组件独立分块）
 *
 * 全量注册表仍是唯一真源；运行 `node scripts/gen-renderer-defs.mjs --check` 检查是否漂移。
 * 不要手改两个生成文件。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(repo, 'packages', 'vamis', 'src')
const outDefs = path.join(srcDir, 'renderer-defs.ts')
const outLoaders = path.join(srcDir, 'renderer-loaders.ts')
const check = process.argv.includes('--check')

const REGISTRY_FILES = [
  'register.ts',
  'extras/form.ts',
  'extras/layout.ts',
  'extras/display.ts',
  'extras/crud.ts',
  'extras/rest.ts',
]

const QUOTED = /^(['"])(.*)\1$/

function fail(message) {
  console.error(`[gen-renderer-defs] ${message}`)
  process.exit(1)
}

function readEntries() {
  const entries = []
  for (const rel of REGISTRY_FILES) {
    const full = path.join(srcDir, rel)
    if (!fs.existsSync(full)) fail(`缺少注册表文件：${rel}`)
    const text = fs.readFileSync(full, 'utf8')
    const imports = new Map()
    for (const match of text.matchAll(/^import\s+(\w+)\s+from\s+['"]([^'"]+\.vue)['"]/gm)) {
      imports.set(match[1], match[2].replace(/^\.\.?\/(?:renderers\/)?/, ''))
    }
    for (const match of text.matchAll(/registerRenderer\(\{([\s\S]*?)\}\)/g)) {
      let body = match[1]
      const component = body.match(/component:\s*(\w+)/)
      if (!component) fail(`${rel} 里的 registerRenderer 缺少 component：${body.trim()}`)
      const file = imports.get(component[1])
      if (!file) fail(`${rel} 里找不到 ${component[1]} 的 .vue import`)
      if (!fs.existsSync(path.join(srcDir, 'renderers', file))) {
        fail(`${rel} 引用的渲染器文件不存在：renderers/${file}`)
      }
      body = body
        .replace(/\n\s*component:\s*\w+,?/, '')
        .replace(/component:\s*\w+,?\s*/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/,$/, '')
      if (!/^type:\s*['"]/.test(body)) fail(`${rel} 里的 registerRenderer 缺少 type：${body}`)
      entries.push({ body, file })
    }
  }
  if (!entries.length) fail('未解析到任何 registerRenderer 调用')
  return entries
}

function render(entries) {
  const files = [...new Set(entries.map((entry) => entry.file))].sort((a, b) => a.localeCompare(b))
  const defs = [
    "import type { RendererConfig } from '@maxid-open/vamis-core'",
    '',
    '/**',
    ' * 渲染器注册元数据的唯一真源：type / alias / 选项 + 相对 renderers/ 的组件文件。',
    ' * 由 scripts/gen-renderer-defs.mjs 从全量注册表（register.ts + extras/*.ts）生成，勿手改。',
    ' * register.ts（全量急加载）与 register-lazy.ts（预览按需加载）共用。',
    ' */',
    "export type RendererDef = Pick<RendererConfig, 'type' | 'alias' | 'isFormItem' | 'isolateScope' | 'scope' | 'test' | 'weight' | 'wrap' | 'styleToComponent'> & { file: string }",
    '',
    'export const RENDERER_DEFS: readonly RendererDef[] = [',
    ...entries.map(({ body, file }) => {
      const withFile = body.replace(/(type:\s*(?:'[^']*'|"[^"]*"))/, `$1, file: '${file}'`)
      return `  { ${withFile} },`
    }),
    ']',
    '',
  ].join('\n')

  const loaders = [
    "import type { Component } from 'vue'",
    '',
    '/** 文件 → 动态 import()。由 scripts/gen-renderer-defs.mjs 生成，勿手改。 */',
    'export type RendererLoader = () => Promise<{ default: Component }>',
    '',
    'export const RENDERER_LOADERS: Record<string, RendererLoader> = {',
    ...files.map((file) => `  '${file}': () => import('./renderers/${file}'),`),
    '}',
    '',
  ].join('\n')

  return { defs, loaders, count: entries.length, files: files.length }
}

const generated = render(readEntries())

if (check) {
  const stale = []
  for (const [file, expected] of [
    [outDefs, generated.defs],
    [outLoaders, generated.loaders],
  ]) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== expected) stale.push(path.relative(repo, file))
  }
  if (stale.length) {
    console.error(`[gen-renderer-defs] 生成文件已过期：${stale.join('、')}。请运行 pnpm registry:gen`)
    process.exit(1)
  }
  console.log(`[gen-renderer-defs] 已同步：${generated.count} 条注册、${generated.files} 个渲染器文件`)
  process.exit(0)
}

fs.writeFileSync(outDefs, generated.defs)
fs.writeFileSync(outLoaders, generated.loaders)
console.log(`[gen-renderer-defs] 写入 ${generated.count} 条注册、${generated.files} 个渲染器文件`)
