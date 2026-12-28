// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody } from './panel-metadata'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import { flush, mountBl01Editor, switchRightTab } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}

const UNITS = [
  {
    type: 'dialog',
    styles: [
      'dialogClassName',
      'dialogMaskClassName',
      'dialogHeaderClassName',
      'dialogTitleClassName',
      'dialogBodyClassName',
      'dialogFooterClassName',
    ],
  },
  {
    type: 'drawer',
    styles: [
      'drawerClassName',
      'drawerMaskClassName',
      'drawerHeaderClassName',
      'drawerTitleClassName',
      'drawerBodyClassName',
      'drawerFooterClassName',
    ],
  },
] as const

describe('B-Overlay style contract composition and appearance writeback', () => {
  it('wires six themeCss regions and one root wrapper selector per overlay type', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') continue
      const styles = lookup.contract.styles || []
      expect(styles.map((style) => style.className)).toEqual([...unit.styles])
      for (const style of styles) {
        expect(style.states).toEqual(['default'])
        expect(style.labelKey).toBe(
          `${unit.type === 'dialog' ? 'Dialog' : 'Drawer'}.style.${style.className}`,
        )
        expect(style.selectors === undefined).toBe(style.className !== unit.styles[0])
      }

      const raw = buildPanelBody(unit.type, {
        composeContractProperties: false,
        composeContractStyles: false,
      })!
      const rawNodes = allNodes(raw)
      expect(rawNodes.filter((node) => node.type === 'contract-style')).toHaveLength(0)
      expect(rawNodes.filter((node) => node.type === 'theme-base-fields')).toHaveLength(0)
      expect(
        rawNodes.some(
          (node) => typeof node.name === 'string' && (node.name.startsWith('themeCss.') || node.name.startsWith('wrapperCustomStyle')),
        ),
      ).toBe(false)

      const resolved = resolveEditorStyles({ type: unit.type })
      expect(resolved.source).toBe('contract')
      expect(resolved.styles.map((style) => style.className)).toEqual([...unit.styles])
      const composed = composeStyleContractPanel(raw, resolved.styles, {
        type: unit.type,
        autoCollect: true,
        enabled: true,
        strict: false,
      })
      expect(composed.diagnostics).toEqual([])
      expect(composed.consumed).toEqual([...unit.styles])

      const built = buildPanelBody(unit.type, {
        schema: { type: unit.type, id: `${unit.type}-style-1` },
      })!
      const nodes = allNodes(built)
      for (const style of unit.styles) {
        expect(
          nodes.filter((node) => node.__editorId === `contract-style:base:${style}`),
          `${unit.type}.${style}`,
        ).toHaveLength(1)
        expect(
          nodes.filter((node) => node.type === 'theme-base-fields' && node.classname === style),
          `${unit.type}.${style} theme`,
        ).toHaveLength(1)
      }
      expect(nodes.filter((node) => node.__editorId?.startsWith('contract-style:css:'))).toHaveLength(1)
      const rootCss = nodes.filter((node) => node.name === 'wrapperCustomStyle[root]')
      expect(rootCss).toHaveLength(1)
      expect(rootCss[0].selector).toBe('root')
      expect(
        nodes.filter((node) => typeof node.name === 'string' && node.name.startsWith('wrapperCustomStyle') && node.name !== 'wrapperCustomStyle[root]'),
      ).toHaveLength(0)

      const manager = new EditorManager({ autoFocus: true }, { type: unit.type, id: `${unit.type}-style-1` })
      manager.buildPanels()
      manager.getPluginStyles(unit.type)
      const panelBody = (manager.state.panels.find((panel) => panel.key === 'config')?.body as SchemaObject[]) || []
      for (const style of unit.styles) {
        expect(
          allNodes(panelBody).filter((node) => node.type === 'theme-base-fields' && node.classname === style),
          `${unit.type} manager ${style}`,
        ).toHaveLength(1)
      }
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
    }
  })

  it('writes wrapperCustomStyle root through the real appearance CSS editor with exact undo for dialog and drawer', async () => {
    for (const [index, unit] of UNITS.entries()) {
      const type = unit.type
      const initial: SchemaObject = {
        type,
        id: `${type}-style-2`,
        title: `${type} 样式`,
        wrapperCustomStyle: { '.keep-unknown': { color: 'red' } },
      }
      const { el, manager } = await mountBl01Editor(initial, { vamisEnv: { locale: 'zh-CN' } })
      const m = manager()
      expect(m.canUndo).toBe(false)
      await switchRightTab(el, 'appearance')
      for (const style of unit.styles) {
        expect(
          el.querySelectorAll(
            `.vamis-editor-right-panel .vamis-theme-base-fields[data-classname="${style}"]`,
          ),
          `${type} appearance ${style}`,
        ).toHaveLength(1)
      }
      expect(
        el.querySelectorAll('.vamis-editor-right-panel .vamis-css-code-field[data-name^="wrapperCustomStyle"]'),
        `${type} wrapper fields`,
      ).toHaveLength(1)
      expect(
        el.querySelector('.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"]'),
        `${type} wrapper root`,
      ).toBeTruthy()

      const before = cleanNodeSourceValue(m.schema)
      const rootField = el.querySelector<HTMLTextAreaElement>(
        '.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"] textarea[data-field="css-fallback"]',
      )
      expect(rootField, `${type} wrapper textarea`).toBeTruthy()
      if (rootField) {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
          rootField,
          `letter-spacing: ${5 + index}px;`,
        )
        rootField.dispatchEvent(new Event('input', { bubbles: true }))
        await flush(10)
        expect(cleanNodeSourceValue(m.schema.wrapperCustomStyle), `${type} write`).toMatchObject({
          root: { 'letter-spacing': `${5 + index}px` },
        })
        expect(
          (cleanNodeSourceValue(m.schema.wrapperCustomStyle) as Record<string, unknown>)['.keep-unknown'],
          `${type} unknown kept`,
        ).toEqual({ color: 'red' })
        m.undo()
        await flush(6)
        expect(cleanNodeSourceValue(m.schema), `${type} undo`).toEqual(before)
      }
    }
  })
})
