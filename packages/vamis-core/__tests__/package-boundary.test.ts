import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// 包分工的硬边界。口径见 .cursor/rules/packages.mdc。
const here = dirname(fileURLToPath(import.meta.url))
const packagesDir = resolve(here, '../..')

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(ts|vue|mjs)$/.test(name)) out.push(full)
  }
  return out
}

/** 每个包 src 里出现过的 workspace 包名（import / export from / 动态 import）。 */
function workspaceImports(pkg: string): Map<string, string[]> {
  const found = new Map<string, string[]>()
  const src = join(packagesDir, pkg, 'src')
  const pattern = /(?:from|import)\s*\(?\s*['"](@maxid-open\/[a-z-]+)(?:\/[^'"]*)?['"]/g
  for (const file of sourceFiles(src)) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(pattern)) {
      const list = found.get(match[1]) ?? []
      list.push(relative(packagesDir, file))
      found.set(match[1], list)
    }
  }
  return found
}

/** 每个文件从 `@maxid-open/vamis-ui` 具名导入的符号。 */
function uiImports(pkg: string): Array<{ file: string; names: string[] }> {
  const out: Array<{ file: string; names: string[] }> = []
  const src = join(packagesDir, pkg, 'src')
  const pattern = /import\s*(?:type\s*)?\{([^}]+)\}\s*from\s*['"]@maxid-open\/vamis-ui['"]/gs
  for (const file of sourceFiles(src)) {
    const text = readFileSync(file, 'utf8')
    const names: string[] = []
    for (const match of text.matchAll(pattern)) {
      names.push(
        ...match[1]
          .split(',')
          .map(name => name.trim().split(/\s+as\s+/)[0]?.replace(/^type\s+/, '').trim())
          .filter(Boolean),
      )
    }
    if (names.length) out.push({ file: relative(src, file).split('\\').join('/'), names })
  }
  return out
}

function expectOnly(pkg: string, self: string, allowed: string[]) {
  const imports = workspaceImports(pkg)
  imports.delete(self)
  const extra = [...imports.keys()].filter(name => !allowed.includes(name))
  expect(extra.map(name => `${name} <- ${imports.get(name)![0]}`)).toEqual([])
}

describe('package boundaries', () => {
  it('@maxid-open/vamis-formula depends on no workspace package', () => {
    expectOnly('vamis-formula', '@maxid-open/vamis-formula', [])
  })

  it('@maxid-open/vamis-core depends only on @maxid-open/vamis-formula', () => {
    expectOnly('vamis-core', '@maxid-open/vamis-core', ['@maxid-open/vamis-formula'])
  })

  it('@maxid-open/vamis-ui depends on no workspace package', () => {
    expectOnly('vamis-ui', '@maxid-open/vamis-ui', [])
  })

  it('@maxid-open/vamis-crypto 是纯函数包：零 Vue/零 vamis-core/零 workspace 依赖，外部 dependencies 白名单仅 sm-crypto', () => {
    expectOnly('vamis-crypto', '@maxid-open/vamis-crypto', [])
    const pkgJson = JSON.parse(readFileSync(join(packagesDir, 'vamis-crypto/package.json'), 'utf8'))
    expect(Object.keys(pkgJson.dependencies || {})).toEqual(['sm-crypto'])
    expect(pkgJson.private).toBe(true)
    for (const file of sourceFiles(join(packagesDir, 'vamis-crypto/src'))) {
      const text = readFileSync(file, 'utf8')
      expect(text, file).not.toMatch(/from\s+['"]vue['"]/)
      expect(text, file).not.toContain('@maxid-open/vamis-core')
    }
  })

  it('@maxid-open/vamis-crypto 不进入 vamis-core 的 dependencies 与根入口导出（sm-crypto 也不进 core）', () => {
    const corePkg = JSON.parse(readFileSync(join(packagesDir, 'vamis-core/package.json'), 'utf8'))
    expect(corePkg.dependencies || {}).not.toHaveProperty('@maxid-open/vamis-crypto')
    expect(corePkg.dependencies || {}).not.toHaveProperty('sm-crypto')
    const coreIndex = readFileSync(join(packagesDir, 'vamis-core/src/index.ts'), 'utf8')
    expect(coreIndex).not.toContain('vamis-crypto')
    expect(coreIndex).not.toContain('sm-crypto')
  })

  it('@maxid-open/vamis depends only on core / ui / formula', () => {
    expectOnly('vamis', '@maxid-open/vamis', ['@maxid-open/vamis-core', '@maxid-open/vamis-ui', '@maxid-open/vamis-formula'])
  })

  it('keeps Pro generation pure and isolates core runtime glue to ./runtime and ./renderers subpaths', () => {
    expectOnly('vamis-pro', '@maxid-open/vamis-pro', ['@maxid-open/vamis-core'])
    expect(workspaceImports('vamis-sdk').has('@maxid-open/vamis-pro')).toBe(false)
    for (const file of sourceFiles(join(packagesDir, 'vamis-pro/src'))) {
      const rel = relative(join(packagesDir, 'vamis-pro/src'), file).split('\\').join('/')
      if (rel === 'runtime.ts' || rel.startsWith('renderers/')) {
        const text = readFileSync(file, 'utf8')
        expect(text, file).not.toContain('@maxid-open/vamis-sdk')
        expect(text, file).not.toMatch(/from\s+['"]@maxid-open\/vamis['"]/)
        continue
      }
      const source = readFileSync(file, 'utf8').replace(/import type\s*\{[^}]*\}\s*from\s*['"]@maxid-open\/vamis-core['"]/g, '')
      expect(source, file).not.toContain('@maxid-open/vamis-core')
      expect(source, file).not.toMatch(/from\s+['"]vue['"]/)
    }
    const proPkg = JSON.parse(readFileSync(join(packagesDir, 'vamis-pro/package.json'), 'utf8'))
    expect(proPkg.exports['./runtime']).toBe('./src/runtime.ts')
    expect(proPkg.exports['./renderers']).toBe('./src/renderers/index.ts')
    expect(proPkg.peerDependencies['@maxid-open/vamis-core']).toBeTruthy()
    expect(proPkg.peerDependencies.vue).toBeTruthy()
    const proIndex = readFileSync(join(packagesDir, 'vamis-pro/src/index.ts'), 'utf8')
    expect(proIndex).not.toContain('./runtime')
    expect(proIndex).not.toContain('./renderers')
    const runtimeSource = readFileSync(join(packagesDir, 'vamis-pro/src/runtime.ts'), 'utf8')
    expect(runtimeSource).not.toMatch(/from\s+['"]vue['"]/)
    expect(runtimeSource).not.toContain('@maxid-open/vamis-sdk')
    expect(runtimeSource).toContain(`from '@maxid-open/vamis-core/runtime'`)

    // core ./runtime 桶必须保持纯 TS（零 .vue / 零包根 index 传递引用），避免非 Vue 宿主被迫编译 SFC
    const coreRuntime = readFileSync(join(packagesDir, 'vamis-core/src/runtime.ts'), 'utf8')
    expect(coreRuntime).not.toMatch(/(?:from|import)\s*['"][^'"]*\.vue['"]/)
    expect(coreRuntime).not.toContain(`from './index'`)
    const corePkg = JSON.parse(readFileSync(join(packagesDir, 'vamis-core/package.json'), 'utf8'))
    expect(corePkg.exports['./runtime']).toBe('./src/runtime.ts')
  })

  it('@maxid-open/vamis-ui does not ship shadcn recipes that Amis types replace', () => {
    const index = readFileSync(join(packagesDir, 'vamis-ui/src/index.ts'), 'utf8')
    const pkg = readFileSync(join(packagesDir, 'vamis-ui/package.json'), 'utf8')
    // Toast 走 @maxid-open/vamis-core 的 store + ToastHost；Tooltip 走 VamisTooltipLayer。
    expect(index).not.toMatch(/ui\/(sonner|tooltip)'/)
    expect(pkg).not.toContain('vue-sonner')
  })

  it('renderer chrome does not import shadcn recipes replaced by Amis primitives', () => {
    // Switch / Badge 的 Amis 契约见 style.mdc「原语配方闸门」：
    // Switch 走 VamisSwitch（Amis 44×20 轨道），Badge 走 BadgeHost / Tag / Select chip / label。
    const offenders = uiImports('vamis')
      .flatMap(({ file, names }) =>
        names.filter(name => name === 'Badge' || name === 'Switch').map(name => `${name} <- ${file}`),
      )
    expect(offenders).toEqual([])
  })

  it('shadcn Select stays limited to Amis Select-shaped controls', () => {
    // Combo 条件分支在 Amis 里就是 amis-ui Select；ChainedSelect / InputRepeat 等自定义选择
    // chrome 走原生 select / VamisPopUp / .vamis-select，不借 shadcn Select。
    const files = uiImports('vamis')
      .filter(({ names }) => names.includes('Select'))
      .map(({ file }) => file)
      .sort()
    expect(files).toEqual([
      'renderers/form/Combo.vue',
    ])
  })

  it('ui root index does not re-export zero-reference shadcn shell parts', () => {
    const index = readFileSync(join(packagesDir, 'vamis-ui/src/index.ts'), 'utf8')
    for (const name of [
      'badgeVariants',
      'CardAction',
      'CardDescription',
      'DialogOverlay',
      'ScrollBar',
      'SelectGroup',
      'SelectItemText',
      'SelectLabel',
      'SheetClose',
      'SheetDescription',
      'SheetTrigger',
      'Switch',
      'TableCaption',
      'TableEmpty',
      'TableFooter',
    ]) {
      expect(index).not.toMatch(new RegExp(`\\b${name}\\b`))
    }
    expect(index).toContain('VamisSwitch')
  })

  it('renderers carry no <style> block', () => {
    // Amis 的组件样式全在 amis-ui/scss；Vamis 的默认皮肤同样只有 @maxid-open/vamis-ui 的 styles.css 一个家。
    const src = join(packagesDir, 'vamis/src')
    const withStyle = sourceFiles(src)
      .filter(file => file.endsWith('.vue') && /<style[\s>]/.test(readFileSync(file, 'utf8')))
      .map(file => relative(src, file).split('\\').join('/'))
      .sort()
    expect(withStyle).toEqual([])
  })

  it('chrome SVG icons live in @maxid-open/vamis-ui, not next to renderers', () => {
    const src = join(packagesDir, 'vamis/src')
    const strays = sourceFiles(src)
      .map(file => relative(src, file).split('\\').join('/'))
      .filter(file => /(^|\/)[A-Za-z]*Icon\.vue$/.test(file))
    // Icon.vue 是 `type: icon` 渲染器，不是图标资源。
    expect(strays.filter(file => file !== 'renderers/Icon.vue')).toEqual([])
  })
})
