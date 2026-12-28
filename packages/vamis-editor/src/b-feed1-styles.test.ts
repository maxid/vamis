import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import {
  badgeHostPropertyPanelLayout,
  buildPanelBody,
  toastHostPropertyPanelLayout,
} from './panel-metadata'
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

describe('B-Feed1 truthful empty styles', () => {
  it('declares styles: [] for all five canonicals and never resolves fake themeCss regions', () => {
    for (const type of ['alert', 'spinner', 'avatar', 'toast', 'badge']) {
      const lookup = ns.getComponentContract(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.contract.styles, type).toEqual([])
      const styles = resolveEditorStyles({ type })
      expect(styles.source, type).toBe('contract')
      expect(styles.styles, type).toEqual([])
      expect(styles.diagnostics, type).toEqual([])
    }
  })

  it('builds dedicated property/appearance/event tabs with zero themeCss or contract-style leftovers', () => {
    for (const type of ['alert', 'spinner', 'avatar']) {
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
    for (const [type, layout] of [
      ['toast', toastHostPropertyPanelLayout()],
      ['badge', badgeHostPropertyPanelLayout()],
    ] as const) {
      const all = collectNodes(layout)
      expect(all.filter((node) => node.type === 'contract-style'), type).toEqual([])
      expect(all.filter((node) => node.type === 'theme-base-fields'), type).toEqual([])
      expect(all.filter((node) => typeof node.name === 'string' && node.name.startsWith('themeCss.')), type).toEqual([])
    }
  })

  it('keeps the runtime style scan sources truthful for host-rendered toast and badge', async () => {
    const drift = (await import('../../../scripts/component-contract-drift.mjs')) as Record<string, any>
    expect(drift.canonicalStyleScanFiles('toast', ['../ToastHost.vue'])).toEqual(['../ToastHost.vue'])
    expect(drift.canonicalStyleScanFiles('badge', ['BadgeHost.vue'])).toEqual(['BadgeHost.vue'])
    expect(drift.canonicalStyleScanFiles('alert', ['Alert.vue'])).toEqual(['Alert.vue'])
    expect(drift.canonicalStyleScanFiles('spinner', ['Spinner.vue'])).toEqual(['Spinner.vue'])
    expect(drift.canonicalStyleScanFiles('avatar', ['Avatar.vue'])).toEqual(['Avatar.vue'])
  })
})
