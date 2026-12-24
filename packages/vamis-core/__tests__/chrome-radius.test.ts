import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const read = (path: string) => readFileSync(resolve(here, path), 'utf8')

describe('Vamis chrome radius global switch', () => {
  it('keeps Amis-aligned defaults and maps every chrome token in one round block', () => {
    const css = read('../../vamis-ui/src/styles.css')
    expect(css).toContain('--page-radius: 0')
    expect(css).toContain('--panel-radius: var(--radius)')
    expect(css).toContain('--card-radius: var(--radius)')
    expect(css).toContain('--dialog-radius: var(--borderRadiusMd)')
    expect(css).toContain('--drawer-radius: 0px')
    expect(css).toContain('--table-heading-radius: 0px')

    const roundBlock = css.slice(css.indexOf('[data-vamis-radius="round"]'))
    const blockEnd = roundBlock.indexOf('}')
    const block = roundBlock.slice(0, blockEnd)
    expect(block).toContain('[data-theme][data-vamis-radius="round"]')
    expect(block).toContain('[data-vamis-radius="round"] [data-theme]')
    for (const token of [
      '--page-radius',
      '--panel-radius',
      '--card-radius',
      '--dialog-radius',
      '--drawer-radius',
      '--table-heading-radius',
    ]) {
      expect(block).toContain(`${token}: var(--borderRadiusLg)`)
    }
  })

  it('drives Page / Panel / Form / Dialog / Drawer / Card / heading chrome through tokens', () => {
    const css = read('../../vamis-ui/src/styles.css')
    expect(css).toContain('.vamis-page {\n')
    expect(css).toContain('border-radius: var(--page-radius)')
    expect(css).toContain('border-radius: var(--panel-radius)')
    expect(css).toContain('border-start-start-radius: var(--panel-radius);\n  border-start-end-radius: var(--panel-radius);')
    expect(css).toContain('[data-slot=\'dialog-content\'] {\n  border-radius: var(--dialog-radius);')
    expect(css).toContain('[data-slot=\'sheet-content\'] {\n  border-radius: var(--drawer-radius);')
    expect(css).toContain('border-radius: var(--drawer-radius);')
    expect(css).toContain('border-radius: var(--card-radius)')
    expect(css).toContain(
      'border-start-start-radius: var(--table-heading-radius);\n  border-start-end-radius: var(--table-heading-radius);',
    )
    expect(css).toContain('[data-vamis-dialog-inline] {\n  border-radius: var(--dialog-radius)')
    expect(css).toContain('[data-vamis-drawer-inline] {\n  border-radius: var(--drawer-radius)')
    expect(css).toContain('[data-vamis-radius="round"] .vamis-page')
  })

  it('removes the transitional component fields and class hooks', () => {
    const page = read('../../vamis/src/renderers/Page.vue')
    const form = read('../../vamis/src/renderers/Form.vue')
    const dialog = read('../../vamis/src/renderers/Dialog.vue')
    const drawer = read('../../vamis/src/renderers/Drawer.vue')
    const css = read('../../vamis-ui/src/styles.css')
    expect(page).not.toContain('schema.rounded')
    expect(form).not.toContain('schema.rounded')
    expect(form).not.toContain("'is-rounded'")
    expect(page).not.toContain("'is-rounded'")
    expect(css).not.toContain('.vamis-page.is-rounded')
    expect(css).not.toContain('.vamis-node.rounded-lg > .vamis-page')
    expect(css).not.toContain('.vamis-form-panel.is-rounded')
    expect(css).not.toContain('.vamis-form-panel.rounded-lg')
    expect(dialog).not.toContain('rounded-lg')
    expect(drawer).not.toContain('rounded-lg')
  })

  it('wires env.chromeRadius into the runtime root and document portal host', () => {
    const root = read('../src/VamisRoot.vue')
    const types = read('../src/types.ts')
    const helper = read('../src/chrome-radius.ts')
    expect(types).toContain("export type ChromeRadiusMode = 'default' | 'round'")
    expect(types).toContain('chromeRadius?: ChromeRadiusMode')
    expect(root).toContain("env.chromeRadius === 'round' ? 'round' : undefined")
    expect(root).toContain(':data-vamis-radius="chromeRadius"')
    expect(root).toContain('syncDocumentChromeRadius(chromeOwner, false)')
    expect(helper).toContain("root.setAttribute('data-vamis-radius', 'round')")
    expect(helper).toContain('owners.size')
  })
})
