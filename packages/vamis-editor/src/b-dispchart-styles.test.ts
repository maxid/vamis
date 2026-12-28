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

describe('B-DispChart style contract composition and appearance writeback', () => {
  it('wires chart baseControlClassName region with root and .vamis-node selectors and no fake style regions elsewhere', () => {
    const chart = ns.getComponentContract('chart')
    expect(chart.status).toBe('found')
    if (chart.status !== 'found') return
    expect(chart.contract.styles).toEqual([
      {
        className: 'baseControlClassName',
        labelKey: 'Chart.style.baseControlClassName',
        states: ['default', 'hover', 'active'],
        capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
        selectors: [
          { labelKey: 'Chart.style.selector.root', selector: 'root', isRoot: true },
          { labelKey: 'Chart.style.selector.child', selector: '.vamis-node' },
        ],
      },
    ])

    const raw = buildPanelBody('chart', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-style')).toHaveLength(0)
    expect(rawNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.baseControlClassName'))).toBe(false)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)

    const resolvedStyles = resolveEditorStyles({ type: 'chart' })
    expect(resolvedStyles.source).toBe('contract')
    expect(resolvedStyles.styles.map((style) => style.className)).toEqual(['baseControlClassName'])
    const composed = composeStyleContractPanel(raw, resolvedStyles.styles, {
      type: 'chart',
      autoCollect: true,
      enabled: true,
      strict: false,
    })
    expect(composed.diagnostics).toEqual([])
    expect(composed.consumed).toEqual(['baseControlClassName'])

    const built = buildPanelBody('chart', { schema: { type: 'chart', id: 'chart-style-1' } })!
    const nodes = allNodes(built)
    expect(nodes.filter((n) => n.__editorId === 'contract-style:base:baseControlClassName')).toHaveLength(1)
    expect(nodes.filter((n) => n.__editorId === 'contract-style:css:baseControlClassName')).toHaveLength(1)
    expect(nodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)
    const rootCss = nodes.filter((n) => n.name === 'wrapperCustomStyle[root]')
    expect(rootCss).toHaveLength(1)
    expect(rootCss[0].selector).toBe('root')
    const childCss = nodes.filter((n) => n.name === 'wrapperCustomStyle[.vamis-node]')
    expect(childCss).toHaveLength(1)
    expect(childCss[0].selector).toBe('.vamis-node')

    const manager = new EditorManager({ autoFocus: true }, { type: 'chart', id: 'chart-style-1' })
    manager.buildPanels()
    manager.getPluginStyles('chart')
    const panelBody = (manager.state.panels.find((panel) => panel.key === 'config')?.body as SchemaObject[]) || []
    expect(allNodes(panelBody).filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])

    for (const type of ['calendar', 'steps', 'property', 'sparkline', 'timeline', 'shape', 'slider']) {
      expect(resolveEditorStyles({ type }).styles, type).toEqual([])
      const other = allNodes(buildPanelBody(type, { schema: { type } }) || [])
      expect(other.filter((n) => n.type === 'theme-base-fields'), type).toHaveLength(0)
      expect(other.filter((n) => n.type === 'contract-style'), type).toHaveLength(0)
    }
  })

  it('writes chart themeCss/wrapperCustomStyle through real appearance controls with exact undo', async () => {
    const { el, manager } = await mountBl01Editor(
      {
        type: 'chart',
        id: 'chart-style-2',
        config: { series: [] },
        wrapperCustomStyle: { '.keep-unknown': { color: 'red' } },
      },
      { vamisEnv: { locale: 'zh-CN' } },
    )
    const m = manager()
    expect(m.canUndo).toBe(false)
    await switchRightTab(el, 'appearance')
    const themeBase = el.querySelector<HTMLElement>(
      '.vamis-editor-right-panel .vamis-theme-base-fields[data-classname="baseControlClassName"]',
    )
    expect(themeBase).toBeTruthy()
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields[data-classname="baseControlClassName"]')).toHaveLength(1)
    expect(
      el.querySelector('.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"]'),
    ).toBeTruthy()
    expect(
      el.querySelector('.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[.vamis-node]"]'),
    ).toBeTruthy()

    const before = cleanNodeSourceValue(m.schema)
    const rootField = el.querySelector<HTMLTextAreaElement>(
      '.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"] textarea[data-field="css-fallback"]',
    )
    expect(rootField).toBeTruthy()
    if (rootField) {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(rootField, 'letter-spacing: 5px;')
      rootField.dispatchEvent(new Event('input', { bubbles: true }))
      await flush(10)
      expect(cleanNodeSourceValue(m.schema.wrapperCustomStyle)).toMatchObject({
        root: { 'letter-spacing': '5px' },
      })
      expect(
        (cleanNodeSourceValue(m.schema.wrapperCustomStyle) as Record<string, unknown>)['.keep-unknown'],
      ).toEqual({ color: 'red' })
      m.undo()
      await flush(6)
      expect(cleanNodeSourceValue(m.schema)).toEqual(before)
    }
  })
})
