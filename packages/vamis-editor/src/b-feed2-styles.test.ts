import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody } from './panel-metadata'
import { resolveEditorStyles } from './style-contract'

function collectNodes(nodes: unknown, out: Record<string, any>[] = []): Record<string, any>[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    out.push(item as Record<string, any>)
    collectNodes((item as Record<string, any>).body, out)
    if (Array.isArray((item as Record<string, any>).tabs)) {
      for (const tab of (item as Record<string, any>).tabs) collectNodes(tab?.body, out)
    }
  }
  return out
}

const TYPES = ['audio', 'tasks', 'web-component', 'vamis'] as const

describe('B-Feed2 truthful empty styles', () => {
  it('declares styles: [] for all four canonicals and never resolves fake themeCss regions', () => {
    for (const type of TYPES) {
      const lookup = ns.getComponentContract(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.contract.styles, type).toEqual([])
      const styles = resolveEditorStyles({ type })
      expect(styles.source, type).toBe('contract')
      expect(styles.styles, type).toEqual([])
      expect(styles.diagnostics, type).toEqual([])
    }
    expect(resolveEditorStyles({ type: 'amis' }).styles).toEqual([])
  })

  it('builds dedicated property/appearance/event tabs with zero themeCss or contract-style leftovers', () => {
    for (const type of TYPES) {
      const body = buildPanelBody(type)!
      const tabs = (body.find((node) => node.type === 'tabs')?.tabs as Record<string, any>[]) || []
      const appearance = tabs.find((tab) => tab.__editorId === 'appearance')
      expect(appearance, type).toBeTruthy()
      expect(collectNodes(appearance?.body).length, type).toBeGreaterThan(0)
      const all = collectNodes(body)
      expect(all.filter((node) => node.type === 'contract-style'), type).toEqual([])
      expect(all.filter((node) => node.type === 'theme-base-fields'), type).toEqual([])
      expect(all.filter((node) => typeof node.name === 'string' && node.name.startsWith('themeCss.')), type).toEqual([])
      expect(all.filter((node) => node.type === 'event-editor'), type).toHaveLength(1)
    }
  })

  it('keeps runtime style scan sources truthful for the directly mapped SFC files', async () => {
    const drift = (await import('../../../scripts/component-contract-drift.mjs')) as Record<string, any>
    expect(drift.canonicalStyleScanFiles('audio', ['../display/Audio.vue'])).toEqual(['../display/Audio.vue'])
    expect(drift.canonicalStyleScanFiles('tasks', ['Tasks.vue'])).toEqual(['Tasks.vue'])
    expect(drift.canonicalStyleScanFiles('web-component', ['WebComponent.vue'])).toEqual(['WebComponent.vue'])
    expect(drift.canonicalStyleScanFiles('vamis', ['VamisEmbed.vue'])).toEqual(['VamisEmbed.vue'])
  })
})
