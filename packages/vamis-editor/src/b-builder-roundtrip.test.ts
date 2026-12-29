// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('./b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const EVENT_NAMES = ['click', 'mouseenter', 'mouseleave']

describe('B-Builder A/B and B->A->B fidelity', () => {
  it('condition-builder upgrades inline and click only in B and preserves unknown fields, enums, styles and onEvent', async () => {
    const lookup = getComponentContract('condition-builder')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((prop) => prop.name)).toContain('inline')

    const initial: SchemaObject = {
      type: 'condition-builder',
      name: 'cbOrig',
      label: '原条件标签',
      value: {
        conjunction: 'and',
        children: [{ left: { type: 'field', field: 'text' }, op: 'equal', right: 'old' }],
      },
      fields: [{ label: '文本', type: 'text', name: 'text' }],
      formula: { mixedMode: true, variables: [{ label: '价格', value: 'price' }] },
      showNot: false,
      addBtnVisibleOn: 'depth < 2',
      addGroupBtnVisibleOn: 'breadth < 3',
      resetValue: { conjunction: 'and', children: [] },
      inline: false,
      unknownCb: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownCbEnum: 'legacy-cb-rt-value',
      themeCss: { unknownCbTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-cb-rt': { padding: '1px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customCbEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-CB-RT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'condition-builder',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['click'] },
      bEventNames: EVENT_NAMES,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'click',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'addBtnVisibleOn', value: 'depth < 9', expectValue: 'depth < 9' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-condition-builder')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(42)
    expect(res.aPropNames).toHaveLength(41)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b2StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.value).toEqual(initial.value)
    expect(b2.fields).toEqual(initial.fields)
    expect(b2.formula).toEqual(initial.formula)
    expect(b2.showNot).toBe(false)
    expect(b2.addBtnVisibleOn).toBe('depth < 9')
    expect(b2.addGroupBtnVisibleOn).toBe('breadth < 3')
    expect(b2.resetValue).toEqual(initial.resetValue)
    expect(b2.inline).toBe(false)
    expect(b2.unknownCb).toEqual(initial.unknownCb)
    expect(b2.unknownCbEnum).toBe('legacy-cb-rt-value')
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)

  it('json-schema upgrades inline and click only in B and preserves unknown fields, enums, styles and onEvent', async () => {
    const lookup = getComponentContract('json-schema')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((prop) => prop.name)).toContain('inline')

    const initial: SchemaObject = {
      type: 'json-schema',
      name: 'jsOrig',
      label: '原Schema标签',
      value: { id: 1 },
      schema: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'number', title: 'ID' },
          name: { type: 'string', title: '名称' },
        },
      },
      inline: false,
      unknownJs: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownJsEnum: 'legacy-js-rt-value',
      themeCss: { unknownJsTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-js-rt': { padding: '1px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customJsEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-JS-RT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'json-schema',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['click'] },
      bEventNames: EVENT_NAMES,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'click',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'label', value: 'A代标签', expectValue: 'A代标签' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-json-schema')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(38)
    expect(res.aPropNames).toHaveLength(37)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b2StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.value).toEqual(initial.value)
    expect(b2.label).toBe('A代标签')
    expect(b2.schema).toEqual(initial.schema)
    expect(b2.inline).toBe(false)
    expect(b2.unknownJs).toEqual(initial.unknownJs)
    expect(b2.unknownJsEnum).toBe('legacy-js-rt-value')
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)

  it('json-schema-editor upgrades inline and click only in B and preserves unknown fields, enums, styles and onEvent', async () => {
    const lookup = getComponentContract('json-schema-editor')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((prop) => prop.name)).toContain('inline')

    const initial: SchemaObject = {
      type: 'json-schema-editor',
      name: 'seOrig',
      label: '原编辑器标签',
      value: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
      definitions: {
        user: { type: 'object', title: '用户', properties: { name: { type: 'string', title: '名称' } } },
      },
      rootTypeMutable: false,
      showRootInfo: false,
      disabledTypes: ['null'],
      inline: false,
      unknownJse: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownJseEnum: 'legacy-jse-rt-value',
      themeCss: { unknownJseTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-jse-rt': { padding: '1px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customJseEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-JSE-RT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'json-schema-editor',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['click'] },
      bEventNames: EVENT_NAMES,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'click',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'label', value: 'A代标签', expectValue: 'A代标签' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-schema-editor')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(44)
    expect(res.aPropNames).toHaveLength(43)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b2StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.value).toEqual(initial.value)
    expect(b2.definitions).toEqual(initial.definitions)
    expect(b2.label).toBe('A代标签')
    expect(b2.rootTypeMutable).toBe(false)
    expect(b2.showRootInfo).toBe(false)
    expect(b2.disabledTypes).toEqual(['null'])
    expect(b2.inline).toBe(false)
    expect(b2.unknownJse).toEqual(initial.unknownJse)
    expect(b2.unknownJseEnum).toBe('legacy-jse-rt-value')
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
