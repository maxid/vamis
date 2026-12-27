import { describe, expect, it } from 'vitest'
import { makeTranslator, registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'

import { EditorManager } from './manager'
import './builtins'

describe('B-Opt1 U3 radios dedicated panel and style contract composition', () => {
  it('creates dedicated panel and 4 real styles with single consumption, selectors and 0 diagnostics on both paths', () => {
    registerRenderer({ type: 'radios', name: 'Radios', component: { name: 'RadiosStub' } })
    const lookup = ns.getComponentContract('radios')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('radios')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('radios', propNames)
    assertOptPanelHealthy('radios', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const optType = collectAll(enBuilt).find((n) => n.__editorContractField === 'optionType' && n.type === 'select')
        expect(optType).toBeTruthy()
        expect((optType!.options as Array<{ value: string; label: string }>).map((o) => o.label)).toEqual(['Default radio', 'Button style'])
      },
    })

    const cnList = ['radiosControlClassName', 'radiosClassName', 'radiosCheckedInnerClassName', 'radiosShowClassName']
    for (const [label, body] of [
      ['build', buildPanelBody('radios')!],
      ['manager', ((m => (m.buildPanels(), m.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]))(new EditorManager({ autoFocus: true }, { type: 'radios', name: 'r1' })) as SchemaObject[])],
    ] as const) {
      const nodes = collectAll(body)
      expect(nodes.filter((n) => n.type === 'contract-style')).toEqual([])
      for (const cn of cnList) {
        expect(nodes.filter((n) => n.__editorId === `contract-style:base:${cn}`).length, `${label} base ${cn}`).toBe(1)
        expect(nodes.filter((n) => n.type === 'theme-base-fields' && n.classname === cn).length, `${label} fields ${cn}`).toBe(1)
        expect(nodes.filter((n) => n.__editorId === `contract-style:css:${cn}`).length, `${label} css ${cn}`).toBe(cn === 'radiosControlClassName' ? 1 : 0)
      }
      const rootSel = nodes.filter((n) => n.name === 'wrapperCustomStyle[root]')
      expect(rootSel).toHaveLength(1)
      expect(rootSel[0].selector).toBe('root')
      const optSel = nodes.filter((n) => n.name === 'wrapperCustomStyle[.vamis-radio-option]')
      expect(optSel).toHaveLength(1)
      expect(optSel[0].selector).toBe('.vamis-radio-option')
    }

    const enApp = (buildPanelBody('radios', { translate: makeTranslator('en-US') })![0].tabs as SchemaObject[]).find((t) => t.__editorId === 'appearance')!
    const enTitles = collectAll(enApp.body).map((n) => n.title).filter(Boolean)
    expect(enTitles).toContain('Unselected item box style')
    expect(enTitles).toContain('Custom CSS')
    expect(collectAll(enApp.body).map((n) => n.label).filter(Boolean)).toContain('Radio group root')
    expect(collectAll(enApp.body).map((n) => n.label).filter(Boolean)).toContain('Radio option label')
  })
})
