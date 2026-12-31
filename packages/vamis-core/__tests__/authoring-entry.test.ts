import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as authoring from '../src/authoring'
import * as irMod from '../src/ir'
import * as yamlMod from '../src/yaml'

const here = dirname(fileURLToPath(import.meta.url))
const coreDir = resolve(here, '..')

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

describe('@maxid-open/vamis-core/authoring 纯函数子出口', () => {
  it('package.json 声明 ./authoring，运行时模块闭包零 .vue、零包根 index 引用', () => {
    const pkg = JSON.parse(readFileSync(join(coreDir, 'package.json'), 'utf8'))
    expect(pkg.exports['./authoring']).toBe('./src/authoring.ts')
    const entry = resolve(coreDir, pkg.exports['./authoring'])
    expect(statSync(entry).isFile()).toBe(true)
    const files = closure(entry)
    expect(files.length).toBeGreaterThan(1)
    expect(files.filter((f) => f.endsWith('.vue'))).toEqual([])
    expect(files.filter((f) => f === join(coreDir, 'src/index.ts'))).toEqual([])
    expect(files.some((f) => f.endsWith('src/factory.ts'))).toBe(false)
  })

  it('与 ir/yaml 纯模块同名导出引用同一函数实现（无第二份解析器/转换器）', () => {
    for (const key of ['parseYaml', 'stringifyYaml'] as const) {
      expect(authoring[key], key).toBe(yamlMod[key])
      expect(typeof authoring[key]).toBe('function')
    }
    for (const key of [
      'parseSchemaText',
      'formatSchemaAs',
      'isIrDocument',
      'jsonToIr',
      'parseToIr',
      'compileIrToWidget',
      'documentToWidget',
    ] as const) {
      expect(authoring[key], key).toBe(irMod[key])
      expect(typeof authoring[key]).toBe('function')
    }
    expect(authoring.YAML_VERSION).toBe('1.2')
    expect(authoring.YAML_SCHEMA).toBe('core')
  })

  it('YAML 1.2 Core 解析与 JSON 自动识别、往返序列化不触发 1.1 布尔/八进制陷阱', () => {
    const fromYaml = authoring.parseSchemaText(`
type: page
title: 工作台
switchOn: on
switchOff: off
confirmText: yes
codeText: "012"
rawInt: 12
`) as Record<string, unknown>
    expect(fromYaml).toEqual({
      type: 'page',
      title: '工作台',
      switchOn: 'on',
      switchOff: 'off',
      confirmText: 'yes',
      codeText: '012',
      rawInt: 12,
    })

    const fromJson = authoring.parseSchemaText('{"type":"crud","title":"列表"}')
    expect(fromJson).toEqual({ type: 'crud', title: '列表' })

    const dumped = authoring.stringifyYaml(fromYaml)
    expect(authoring.parseYaml(dumped)).toEqual(fromYaml)
  })

  it('LCDP IR 信封与裸 Schema 均可转换为运行时 Schema', () => {
    const irText = `apiVersion: lcdp.ir/v1
kind: UiPage
metadata:
  name: demoPage
spec:
  type: page
  title: IR 页面
  body:
    - type: tpl
      tpl: hello
`
    const parsed = authoring.parseSchemaText(irText)
    expect(authoring.isIrDocument(parsed)).toBe(true)
    const widget = authoring.documentToWidget(parsed)
    expect(widget.type).toBe('page')
    expect(widget.title).toBe('IR 页面')

    const bare = authoring.parseSchemaText('{"type":"page","title":"裸页","body":[]}')
    expect(authoring.documentToWidget(bare)).toMatchObject({ type: 'page', title: '裸页' })
  })
})
