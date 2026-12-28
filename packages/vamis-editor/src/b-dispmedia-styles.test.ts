// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody } from './panel-metadata'
import { resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import { flush, mountBl01Editor, switchRightTab } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const TYPES = ['iframe', 'image', 'images', 'log', 'office-viewer', 'pdf-viewer', 'video'] as const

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

describe('B-DispMedia style contract emptiness and appearance writeback boundary', () => {
  it('keeps all 7 canonicals styles [] with zero fake themeCss regions and clears diagnostics', () => {
    for (const type of TYPES) {
      const lookup = ns.getComponentContract(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.contract.styles, type).toEqual([])
      expect(resolveEditorStyles({ type }).styles, type).toEqual([])

      const raw = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
      const rawNodes = allNodes(raw)
      expect(rawNodes.filter((n) => n.type === 'contract-style'), type).toHaveLength(0)
      expect(rawNodes.filter((n) => n.type === 'theme-base-fields'), type).toHaveLength(0)
      expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss'))).toBe(false)
      expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)

      const built = allNodes(buildPanelBody(type, { schema: { type, id: `${type}-style-1` } })!)
      expect(built.filter((n) => n.type === 'contract-style'), type).toHaveLength(0)
      expect(built.filter((n) => n.type === 'theme-base-fields'), type).toHaveLength(0)
      expect(built.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss'))).toBe(false)
      expect(built.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)

      const manager = new EditorManager({ autoFocus: true }, { type: type as string, id: `${type}-style-1` })
      manager.buildPanels()
      manager.getPluginStyles(type)
      const panelBody = (manager.state.panels.find((panel) => panel.key === 'config')?.body as SchemaObject[]) || []
      expect(allNodes(panelBody).filter((n) => n.type === 'theme-base-fields'), type).toHaveLength(0)
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
    }
  })

  it('never touches unknown themeCss/wrapperCustomStyle in appearance for any of the 7 canonicals', async () => {
    const body = TYPES.map((type) => ({
      type,
      id: `${type}-style`,
      ...(type === 'iframe' ? { src: '/embed' } : {}),
      ...(type === 'image' ? { src: '/a.png' } : {}),
      ...(type === 'images' ? { options: ['/a.png'] } : {}),
      ...(type === 'log' ? { source: 'static line' } : {}),
      ...(type === 'office-viewer' ? { src: '/a.docx' } : {}),
      ...(type === 'pdf-viewer' ? { src: '/a.pdf' } : {}),
      ...(type === 'video' ? { src: '/v.mp4' } : {}),
      themeCss: { unknownMediaTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-media': { padding: '2px' } },
    }))
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body }, { vamisEnv: { locale: 'zh-CN' } })
    const m = manager()
    const before = cleanNodeSourceValue(m.schema)
    await switchRightTab(el, 'appearance')
    await flush(6)
    for (let i = 0; i < body.length; i += 1) {
      m.setActiveId(String((m.schema.body as SchemaObject[])[i].$$id || ''))
      await flush(4)
      expect(
        el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields'),
        body[i].type,
      ).toHaveLength(0)
      expect(
        el.querySelectorAll('.vamis-editor-right-panel .vamis-css-code-field[data-name^="wrapperCustomStyle"]'),
        body[i].type,
      ).toHaveLength(0)
    }
    expect(cleanNodeSourceValue(m.schema)).toEqual(before)
    expect(m.getStyleContractDiagnostics()).toEqual([])
  }, 120000)
})
