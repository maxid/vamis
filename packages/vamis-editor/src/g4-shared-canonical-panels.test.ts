import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { resolveEditorProperties } from './property-contract'
import { resolveEditorStyles } from './style-contract'
import { eventsForType } from './event-actions'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

for (const type of ['control', 'formitem', 'options']) {
  registerRenderer({ type, name: type, component: { name: `G4SharedPanelProbe_${type}` } })
}

function walk(nodes: unknown, visit: (n: SchemaObject) => void): void {
  if (!Array.isArray(nodes)) return
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    const node = item as SchemaObject
    visit(node)
    walk(node.body, visit)
    if (Array.isArray(node.tabs)) for (const t of node.tabs as SchemaObject[]) walk(t?.body, visit)
  }
}

describe('G4 canonical panels for formitem, options and control', () => {
  it('builds dedicated contract-ref panels for all three canonicals on buildPanelBody and Manager with full field/style consumption, no generic mouse events on pseudo types and preserved body/control cards', () => {
    for (const type of ['control', 'formitem', 'options']) {
      expect(hasDedicatedPanel(type), `${type} hasDedicatedPanel`).toBe(true)
      const rawBody = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
      expect(Array.isArray(rawBody) && rawBody.length > 0).toBe(true)

      const resolvedProps = resolveEditorProperties({ type })
      const resolvedStyles = resolveEditorStyles({ type })
      expect(resolvedProps.source).toBe('contract')
      expect(resolvedStyles.source).toBe('contract')

      const buildBody = buildPanelBody(type, { schema: { type } })!
      const manager = new EditorManager({ autoFocus: true }, { type, name: 'bizField', label: '业务标签' })
      manager.buildPanels()
      manager.getPluginProperties(type, { type })
      manager.getPluginStyles(type, { type })
      manager.getPluginEvents(type, { type })
      const managerBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []

      for (const [label, body] of [['buildPanelBody', buildBody], ['Manager', managerBody]] as const) {
        expect(Array.isArray(body) && body.length > 0, `${type} ${label} body non-empty`).toBe(true)
        const all: SchemaObject[] = []
        walk(body, (n) => all.push(n))
        expect(all.filter((n) => n.type === 'collapse').every((n) => Array.isArray(n.body)), `${type} ${label} every collapse body must be array`).toBe(true)
        expect(all.filter((n) => n.type === 'contract-property')).toHaveLength(0)
        expect(all.filter((n) => n.type === 'contract-style')).toHaveLength(0)
        for (const prop of resolvedProps.properties) {
          expect(all.filter((n) => n.__editorContractField === prop.name), `${type} ${label} ${prop.name}`).toHaveLength(1)
        }
        for (const style of resolvedStyles.styles) {
          expect(all.filter((n) => n.__editorId === `contract-style:base:${style.className}`)).toHaveLength(1)
          expect(all.filter((n) => n.type === 'theme-base-fields' && n.classname === style.className)).toHaveLength(1)
        }
        expect(all.filter((n) => n.__editorId === 'state')).toHaveLength(1)
        if (type !== 'options') {
          expect(all.filter((n) => n.__editorId === 'validation')).toHaveLength(1)
        } else {
          expect(all.filter((n) => n.__editorId === 'validation')).toHaveLength(0)
          expect(all.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
        }
      }

      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])

      const managerEvents = manager.getPluginEvents(type)?.map((e) => e.eventName)
      if (type === 'control') {
        expect(managerEvents).toEqual(['click', 'mouseenter', 'mouseleave'])
        expect(eventsForType('control').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
      } else {
        expect(managerEvents).toEqual([])
        expect(eventsForType(type)).toEqual([])
      }

      for (const keys of [
        (legacyFieldsForPanel(type) || []).map((f) => f.key),
        (typeProps[type] || []).map((f) => f.key),
        fieldsForType(type).map((f) => f.key),
      ]) {
        expect(new Set(keys).size).toBe(keys.length)
      }
    }

    const optPropsTab = ((buildPanelBody('options')![0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!.body as SchemaObject[])
    const optGroupNames = optPropsTab.map((g) => g.title)
    expect(optGroupNames).toEqual(['选项数据', '值序列化', '搜索与选择', '状态'])
    for (const g of optPropsTab.slice(0, 3)) {
      expect(Array.isArray(g.body)).toBe(true)
      expect((g.body as SchemaObject[]).length).toBeGreaterThan(0)
    }

    for (const body of [buildPanelBody('control')!, (() => {
      const m = new EditorManager({ autoFocus: true }, { type: 'control', body: { type: 'tpl', tpl: '子内容' } })
      m.buildPanels()
      return m.state.panels.find((p) => p.key === 'config')!.body as SchemaObject[]
    })()]) {
      const all: SchemaObject[] = []
      walk(body, (n) => all.push(n))
      expect(all.filter((n) => n.type === 'contract-property-readonly' && n.fieldName === 'body')).toHaveLength(1)
      expect(all.filter((n) => n.type === 'contract-property-readonly' && n.fieldName === 'control')).toHaveLength(1)
      expect(all.filter((n) => n.name === 'name' && n.__editorContractField === 'name')).toHaveLength(1)
      expect(all.filter((n) => n.name === 'disabled' && n.type === 'switch')).toHaveLength(1)
    }
  })
})

describe('G4 shared shell style source resolution in drift guard', () => {
  it('scans FormItem.vue for formitem and FormItem-wrapped control descriptionClassName while keeping existing snapshots and mount errors intact', async () => {
    const drift = await import('../../../scripts/component-contract-drift.mjs') as Record<string, any>
    expect(typeof drift.canonicalStyleScanFiles).toBe('function')

    expect(drift.canonicalStyleScanFiles('formitem', [])).toEqual(['FormItem.vue'])
    expect(drift.canonicalStyleScanFiles('control', ['rest/Control.vue'])).toEqual(['rest/Control.vue', 'FormItem.vue'])
    expect(drift.canonicalStyleScanFiles('input-text', ['form/InputText.vue'])).toEqual(['form/InputText.vue'])
    expect(drift.canonicalStyleScanFiles('action', ['Action.vue'])).toEqual(['Action.vue'])
    expect(drift.canonicalStyleScanFiles('divider', ['Divider.vue'])).toEqual(['Divider.vue'])
    expect(drift.canonicalStyleScanFiles('options', [])).toEqual([])

    const { evaluateContractDrift } = drift
    const makeInput = (keys: string[]) => ({
      canonicals: [{
        canonicalType: 'control',
        contract: { protocol: 1, type: 'control', properties: [], styles: [{ className: 'descriptionClassName', labelKey: 'FormItem.style.descriptionClassName' }], events: [] },
        contractLookup: { status: 'found', requestedType: 'control', canonicalType: 'control', contract: { protocol: 1, type: 'control' } },
        indexTypes: ['control'],
        lookupsByType: { control: { status: 'found', canonicalType: 'control' } },
        localeStatus: 'found',
        localeDiagnostics: [],
        runtimeStyles: { canDetermine: true, keys, files: ['rest/Control.vue', 'FormItem.vue'] },
        panels: [],
        events: [],
        expectedEventsByType: {},
      }],
    })
    expect(evaluateContractDrift(makeInput(['descriptionClassName'])).errors).toEqual([])
    expect(evaluateContractDrift(makeInput([])).errors.some((e: string) => e.includes('[style.runtime.mount]'))).toBe(true)
  })
})
