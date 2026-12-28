// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('./b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const EVENT_NAMES = ['add', 'delete', 'dragEnd', 'click', 'mouseenter', 'mouseleave']

describe('B-KV A/B and B->A->B fidelity', () => {
  it('input-kv upgrades inline and dragEnd only in B and preserves unknown fields, enums, styles and onEvent', async () => {
    const lookup = getComponentContract('input-kv')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((prop) => prop.name)).toContain('inline')

    const initial: SchemaObject = {
      type: 'input-kv',
      name: 'kvOrig',
      label: '原键值标签',
      value: { a: '1' },
      valueType: 'input-text',
      keyPlaceholder: '原键占位',
      inline: false,
      defaultValue: '1.0',
      autoParseJSON: true,
      draggable: true,
      unknownKv: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownKvEnum: 'legacy-kv-rt-value',
      themeCss: { unknownKvTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-kv-rt': { padding: '1px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customKvEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-KV-RT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-kv',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['dragEnd'] },
      bEventNames: EVENT_NAMES,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'dragEnd',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'keyPlaceholder', value: 'A键占位', expectValue: 'A键占位' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-combo')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(57)
    expect(res.aPropNames).toHaveLength(56)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b2StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.valueType).toBe('input-text')
    expect(b2.keyPlaceholder).toBe('A键占位')
    expect(b2.inline).toBe(false)
    expect(b2.value).toEqual({ a: '1' })
    expect(b2.defaultValue).toBe('1.0')
    expect(b2.autoParseJSON).toBe(true)
    expect(b2.draggable).toBe(true)
    expect(b2.unknownKv).toEqual(initial.unknownKv)
    expect(b2.unknownKvEnum).toBe('legacy-kv-rt-value')
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)

  it('input-kvs upgrades inline and dragEnd only in B and preserves unknown fields, enums, styles and onEvent', async () => {
    const lookup = getComponentContract('input-kvs')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((prop) => prop.name)).toContain('inline')

    const initial: SchemaObject = {
      type: 'input-kvs',
      name: 'kvsOrig',
      label: '原键值对象标签',
      value: { a: { primary: true } },
      valueIsArray: false,
      multiLine: true,
      inline: false,
      addButtonText: '原新增',
      keyItem: { label: '字段名', type: 'input-text' },
      valueItems: [{ type: 'switch', name: 'primary', label: '是否是主键' }],
      unknownKvs: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownKvsEnum: 'legacy-kvs-rt-value',
      themeCss: { unknownKvsTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-kvs-rt': { padding: '1px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customKvsEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-KVS-RT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-kvs',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['dragEnd'] },
      bEventNames: EVENT_NAMES,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'dragEnd',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'addButtonText', value: 'A新增字段', expectValue: 'A新增字段' },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] .vamis-combo')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(54)
    expect(res.aPropNames).toHaveLength(53)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b2StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.valueIsArray).toBe(false)
    expect(b2.inline).toBe(false)
    expect(b2.multiLine).toBe(true)
    expect(b2.addButtonText).toBe('A新增字段')
    expect(b2.value).toEqual({ a: { primary: true } })
    expect(b2.keyItem).toEqual(initial.keyItem)
    expect(b2.valueItems).toEqual(initial.valueItems)
    expect(b2.unknownKvs).toEqual(initial.unknownKvs)
    expect(b2.unknownKvsEnum).toBe('legacy-kvs-rt-value')
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
