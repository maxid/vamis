// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type * as TsType from 'typescript'

const requireRoot = createRequire(import.meta.url)
const ts: typeof TsType = requireRoot('typescript')
const here = dirname(fileURLToPath(import.meta.url))
const packagesDir = resolve(here, '../..')
const repoRoot = resolve(here, '../../..')

function scriptSource(file: string): string {
  const raw = readFileSync(file, 'utf8')
  if (!file.endsWith('.vue')) return raw
  return [...raw.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
}

interface ModuleRef {
  spec: string
  dynamic: boolean
}

function moduleRefs(file: string): ModuleRef[] {
  const source = scriptSource(file)
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const out: ModuleRef[] = []
  const visit = (node: TsType.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const ic = node.importClause
      let typeOnly = !ic || ic.isTypeOnly
      if (ic && !ic.isTypeOnly) {
        typeOnly = false
        if (ic.namedBindings && ts.isNamedImports(ic.namedBindings) && ic.namedBindings.elements.length > 0) {
          typeOnly = ic.namedBindings.elements.every((el) => el.isTypeOnly)
        }
      }
      if (!typeOnly) out.push({ spec: node.moduleSpecifier.text, dynamic: false })
      return
    }
    if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!node.isTypeOnly) out.push({ spec: node.moduleSpecifier.text, dynamic: false })
      return
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      out.push({ spec: node.arguments[0].text, dynamic: true })
      return
    }
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(sf, visit)
  return out
}

function resolveLocal(fromFile: string, spec: string): string | null {
  const base = resolve(dirname(fromFile), spec)
  for (const candidate of [base, `${base}.ts`, `${base}.vue`, `${base}.css`, join(base, 'index.ts')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

function staticClosure(entry: string): { files: string[]; dynamicEdges: Array<{ from: string; to: string }> } {
  const seen = new Set<string>()
  const dynamicEdges: Array<{ from: string; to: string }> = []
  const queue = [entry]
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    if (file.endsWith('.css')) continue
    for (const ref of moduleRefs(file)) {
      if (!ref.spec.startsWith('.')) continue
      const target = resolveLocal(file, ref.spec)
      if (!target) continue
      if (ref.dynamic) dynamicEdges.push({ from: file, to: target })
      else queue.push(target)
    }
  }
  return { files: [...seen], dynamicEdges }
}

describe('[vamis-extension] M6 三档辅助工具子出口边界守卫', () => {
  it('第 0 档 @maxid-open/vamis/template-panel：exports 注册、零 vamis-editor 依赖、不拉全量渲染器注册表', async () => {
    const vamisPkg = JSON.parse(readFileSync(join(packagesDir, 'vamis/package.json'), 'utf8'))
    expect(vamisPkg.exports['./template-panel']).toBe('./src/template-panel/index.ts')
    const entry = join(packagesDir, 'vamis', vamisPkg.exports['./template-panel'])
    const { files } = staticClosure(entry)
    expect(files.length).toBeGreaterThan(1)
    expect(files.some((f) => f.split('/').includes('vamis-editor'))).toBe(false)
    expect(files.some((f) => f.endsWith('vamis/src/register.ts') || f.endsWith('vamis/src/lazy.ts'))).toBe(false)
    for (const file of files) {
      if (file.endsWith('.ts') || file.endsWith('.vue')) {
        expect(readFileSync(file, 'utf8')).not.toContain('@maxid-open/vamis-editor')
      }
    }

    const mod = await import('@maxid-open/vamis/template-panel')
    expect(mod.TemplateParamsPanel).toBeTruthy()
    expect(typeof mod.registerTemplatePanelLocales).toBe('function')
  })

  it('第 1 档 @maxid-open/vamis-editor/inspector：闭包不含管理器/三栏外壳/画布/拖拽模块', () => {
    const editorPkg = JSON.parse(readFileSync(join(packagesDir, 'vamis-editor/package.json'), 'utf8'))
    expect(editorPkg.exports['./inspector']).toBe('./src/inspector/index.ts')
    const entry = join(packagesDir, 'vamis-editor', editorPkg.exports['./inspector'])
    const { files } = staticClosure(entry)
    const forbidden = /(?:^|\/)(manager\.ts|builtins\.ts|plugin\.ts|VamisEditor\.vue|EditorFrame\.vue|palette\.ts|interactions\.ts|selection-overlay\.ts|SchemaTreeNav\.vue|EditorSourcePanel\.vue)$/
    const badFiles = files.filter((f) => forbidden.test(f))
    expect(badFiles).toEqual([])
    for (const file of files) {
      if (file.endsWith('.ts') || file.endsWith('.vue')) {
        expect(/from\s*['"]@maxid-open\/vamis-editor['"]/.test(readFileSync(file, 'utf8'))).toBe(false)
      }
    }
  })

  it('第 2 档 @maxid-open/vamis-editor/lazy：VamisEditor.vue 仅出现在动态 import 边、不进静态闭包', () => {
    const editorPkg = JSON.parse(readFileSync(join(packagesDir, 'vamis-editor/package.json'), 'utf8'))
    expect(editorPkg.exports['./lazy']).toBe('./src/lazy/index.ts')
    const entry = join(packagesDir, 'vamis-editor', editorPkg.exports['./lazy'])
    const { files, dynamicEdges } = staticClosure(entry)
    expect(files.some((f) => f.endsWith('VamisEditor.vue'))).toBe(false)
    expect(files.some((f) => f.endsWith('manager.ts'))).toBe(false)
    expect(dynamicEdges.some((e) => e.to.endsWith('VamisEditor.vue') && e.from.endsWith('VamisLazyEditor.vue'))).toBe(true)
  })

  it('根 tsconfig.typecheck.json paths 同步覆盖新子路径', () => {
    const tsconfig = JSON.parse(readFileSync(join(repoRoot, 'tsconfig.typecheck.json'), 'utf8'))
    expect(tsconfig.compilerOptions.paths['@maxid-open/vamis/template-panel']).toEqual([
      './packages/vamis/src/template-panel/index.ts',
    ])
    expect(tsconfig.compilerOptions.paths['@maxid-open/vamis-editor/*']).toEqual([
      './packages/vamis-editor/src/*',
    ])
  })
})
