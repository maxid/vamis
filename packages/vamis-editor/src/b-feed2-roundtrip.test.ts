// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'
import type { EditorManager } from './manager'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const HOST = ['click', 'mouseenter', 'mouseleave']

describe('B-Feed2 A/B and B->A->B fidelity', () => {
  it('audio upgrades loop and mouseenter only in B, keeps unknown schema through A and restores full events in B2', async () => {
    const initial: SchemaObject = {
      type: 'audio',
      src: '/old.mp3',
      autoPlay: false,
      loop: true,
      inline: true,
      rates: [1, 2],
      controls: ['play', 'time'],
      progressInterval: 800,
      unknownAudio: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEnum: 'legacy-audio-value',
      themeCss: { unknownAudioTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-audio': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customAudioEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-AUDIO' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'audio',
      initial,
      filter: { excludeProps: ['loop'], excludeEvents: ['mouseenter'] },
      bEventNames: HOST,
      bOnlyPropName: 'loop',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'switch', name: 'loop', expectValue: false },
      aWrite: { kind: 'switch', name: 'autoPlay', expectValue: true },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-audio')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(7)
    expect(res.aPropNames).not.toContain('loop')
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('audio').status).toBe('found')
  }, 90000)

  it('tasks upgrades name and mouseenter only in B, keeps unknown schema through A and restores full events in B2', async () => {
    const initial: SchemaObject = {
      type: 'tasks',
      items: [{ label: '任务甲', key: 'a', status: 4, remark: '完成' }],
      name: 'tasks',
      interval: 1000,
      btnText: '上线',
      retryBtnText: '重试',
      tableClassName: 'table-a',
      unknownTasks: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEnum: 'legacy-tasks-value',
      themeCss: { unknownTasksTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-tasks': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customTasksEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TASKS' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'tasks',
      initial,
      filter: { excludeProps: ['name'], excludeEvents: ['mouseenter'] },
      bEventNames: HOST,
      bOnlyPropName: 'name',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'input', name: 'name', value: 'nextTasks', expectValue: 'nextTasks' },
      aWrite: { kind: 'input', name: 'btnText', value: 'A改按钮', expectValue: 'A改按钮' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-tasks')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(23)
    expect(res.aPropNames).not.toContain('name')
  }, 90000)

  it('web-component upgrades name and mouseenter only in B, keeps unknown schema through A and restores full events in B2', async () => {
    const initial: SchemaObject = {
      type: 'web-component',
      tag: 'web-component-demo',
      props: { prefix: 'hello', count: 3 },
      body: [{ type: 'tpl', tpl: '旧子节点' }],
      name: 'wcField',
      unknownWc: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEnum: 'legacy-wc-value',
      themeCss: { unknownWcTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-wc': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customWcEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-WC' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'web-component',
      initial,
      filter: { excludeProps: ['name'], excludeEvents: ['mouseenter'] },
      bEventNames: [...HOST, 'change'],
      bOnlyPropName: 'name',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'input', name: 'name', value: 'nextWcField', expectValue: 'nextWcField' },
      aWrite: { kind: 'input', name: 'tag', value: 'div', expectValue: 'div' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(4)
    expect(res.aPropNames).not.toContain('name')
  }, 90000)

  it('vamis upgrades name and mouseenter only in B, keeps unknown schema through A and restores full events in B2', async () => {
    const initial: SchemaObject = {
      type: 'vamis',
      value: { type: 'tpl', tpl: '旧内嵌' },
      name: 'embedded',
      defaultValue: { type: 'tpl', tpl: '默认后备' },
      schema: { type: 'tpl', tpl: 'schema 后备' },
      body: { type: 'tpl', tpl: 'body 后备' },
      props: { title: '覆盖' },
      unknownVamis: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEnum: 'legacy-vamis-value',
      themeCss: { unknownVamisTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-vamis': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customVamisEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-VAMIS' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'vamis',
      initial,
      filter: { excludeProps: ['name'], excludeEvents: ['mouseenter'] },
      bEventNames: HOST,
      bOnlyPropName: 'name',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'input', name: 'name', value: 'nextEmbedded', expectValue: 'nextEmbedded' },
      aWrite: {
        kind: 'textarea',
        name: 'defaultValue',
        value: '"A改默认值"',
        expectValue: 'A改默认值',
      },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(6)
    expect(res.aPropNames).not.toContain('name')
    const schemaAfter = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(schemaAfter.unknownVamis).toEqual({ zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] })
    expect(schemaAfter.themeCss).toEqual({ unknownVamisTheme: { color: 'navy' } })
    expect(schemaAfter.wrapperCustomStyle).toEqual({ '.keep-vamis': { padding: '2px' } })
    expect(Object.keys(schemaAfter.onEvent as Record<string, unknown>).sort()).toEqual([
      'customVamisEvent',
      'mouseenter',
    ])
    const manager = res.managerB2 as EditorManager
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
  }, 90000)
})
