// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  clickSwitch,
  fieldInput,
  fieldItems,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  setInputValue,
  setTextareaValue,
} from './bl01-test-harness-fixtures'
import { shouldRunFullUndoRedo } from './test-undo-sampler'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function jsonTextarea(el: HTMLElement, field: string): HTMLTextAreaElement {
  const item = fieldItems(el, field)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`Textarea field not found: ${field}`)
  return textarea
}

async function writeJson(el: HTMLElement, field: string, text: string) {
  await setTextareaValue(jsonTextarea(el, field), text)
}

async function writeAndUndoRedo(
  el: HTMLElement,
  manager: { schema: SchemaObject; undo: () => void; redo: () => void; canUndo: boolean },
  field: string,
  run: () => Promise<void>,
  expected: unknown,
  label: string,
) {
  const before = clone(cleanNodeSourceValue(manager.schema)) as SchemaObject
  await run()
  expect((cleanNodeSourceValue(manager.schema) as SchemaObject)[field], `${label} write`).toEqual(expected)
  expect(manager.canUndo, `${label} undoable`).toBe(true)
  const after: SchemaObject = { ...before, [field]: expected }
  expect(clone(cleanNodeSourceValue(manager.schema)), `${label} only target`).toEqual(clone(after))
  if (shouldRunFullUndoRedo(manager)) {
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo`).toEqual(before)
    manager.redo()
    await flush()
    expect((cleanNodeSourceValue(manager.schema) as SchemaObject)[field], `${label} redo`).toEqual(expected)
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} redo schema`).toEqual(clone(after))
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo again`).toEqual(before)
  } else {
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo again`).toEqual(before)
  }
}

describe('B-Feed2 real VamisEditor writeback, undo/redo and defaultValue safety', () => {
  it('writes all 7 audio properties with exact undo/redo and preserves unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'audio',
      src: '/old.mp3',
      autoPlay: false,
      loop: true,
      inline: true,
      rates: [1, 1.5],
      controls: ['play', 'time'],
      progressInterval: 500,
      unknownAudio: { keep: [0, '', false, null] },
      themeCss: { unknownAudioTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-audio': { padding: '1px' } },
      onEvent: { customAudioEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-AUDIO' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    const steps: Array<[string, () => Promise<void>, unknown]> = [
      ['src', () => setInputValue(fieldInput(el, 'src'), '/new.mp3'), '/new.mp3'],
      ['autoPlay', () => clickSwitch(el, 'autoPlay'), true],
      ['loop', () => clickSwitch(el, 'loop'), false],
      ['inline', () => clickSwitch(el, 'inline'), false],
      ['rates', () => writeJson(el, 'rates', '[1, 2]'), [1, 2]],
      ['controls', () => writeJson(el, 'controls', '["play", "volume"]'), ['play', 'volume']],
      ['progressInterval', () => setInputValue(fieldNumberInput(el, 'progressInterval'), '250'), 250],
    ]
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(el, m, field, run, expected, `audio.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 90000)

  it('writes all 23 tasks properties including API controls, arrays and numeric status codes', async () => {
    const initial: SchemaObject = {
      type: 'tasks',
      items: [{ label: '旧任务', key: 'old', status: 2, remark: '旧备注' }],
      name: 'tasks',
      checkApi: '/api/check',
      interval: 1000,
      submitApi: '/api/submit',
      reSubmitApi: '/api/retry',
      taskNameLabel: '旧名称',
      operationLabel: '旧操作',
      statusLabel: '旧状态',
      remarkLabel: '旧备注列',
      btnText: '旧按钮',
      retryBtnText: '旧重试',
      statusTextMap: ['0', '1', '2', '3', '4', '5'],
      statusLabelMap: ['label-a'],
      initialStatusCode: 20,
      readyStatusCode: 21,
      loadingStatusCode: 22,
      errorStatusCode: 23,
      finishStatusCode: 24,
      canRetryStatusCode: 25,
      tableClassName: 'old-table',
      btnClassName: 'old-btn',
      retryBtnClassName: 'old-retry',
      unknownTasks: { keep: [0, '', false, null] },
      themeCss: { unknownTasksTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-tasks': { padding: '1px' } },
      onEvent: { customTasksEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TASKS' }] } },
      unknownEnum: 'legacy-tasks-value',
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    const inputSteps: Array<[string, string]> = [
      ['name', 'nextTasks'],
      ['taskNameLabel', '新名称'],
      ['operationLabel', '新操作'],
      ['statusLabel', '新状态'],
      ['remarkLabel', '新备注列'],
      ['btnText', '新按钮'],
      ['retryBtnText', '新重试'],
      ['tableClassName', 'new-table'],
      ['btnClassName', 'new-btn'],
      ['retryBtnClassName', 'new-retry'],
    ]
    for (const [field, value] of inputSteps) {
      await writeAndUndoRedo(el, m, field, () => setInputValue(fieldInput(el, field), value), value, `tasks.${field}`)
    }
    const apiSteps: Array<[string, string]> = [
      ['checkApi', '/api/check-new'],
      ['submitApi', '/api/submit-new'],
      ['reSubmitApi', '/api/retry-new'],
    ]
    for (const [field, value] of apiSteps) {
      await writeAndUndoRedo(el, m, field, () => setInputValue(fieldInput(el, field), value), value, `tasks.${field}`)
    }
    const numberSteps: Array<[string, string, number]> = [
      ['interval', '2500', 2500],
      ['initialStatusCode', '10', 10],
      ['readyStatusCode', '11', 11],
      ['loadingStatusCode', '12', 12],
      ['errorStatusCode', '13', 13],
      ['finishStatusCode', '14', 14],
      ['canRetryStatusCode', '15', 15],
    ]
    for (const [field, text, expected] of numberSteps) {
      await writeAndUndoRedo(
        el,
        m,
        field,
        () => setInputValue(fieldNumberInput(el, field), text),
        expected,
        `tasks.${field}`,
      )
    }
    await writeAndUndoRedo(
      el,
      m,
      'items',
      () => writeJson(el, 'items', '[{"label":"新任务","key":"fresh","status":1,"remark":"新备注"}]'),
      [{ label: '新任务', key: 'fresh', status: 1, remark: '新备注' }],
      'tasks.items',
    )
    await writeAndUndoRedo(
      el,
      m,
      'statusTextMap',
      () => writeJson(el, 'statusTextMap', '["待开始","就绪","加载","失败","完成","重试"]'),
      ['待开始', '就绪', '加载', '失败', '完成', '重试'],
      'tasks.statusTextMap',
    )
    await writeAndUndoRedo(
      el,
      m,
      'statusLabelMap',
      () => writeJson(el, 'statusLabelMap', '["label-warning","label-info"]'),
      ['label-warning', 'label-info'],
      'tasks.statusLabelMap',
    )
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 120000)

  it('writes all 4 web-component properties and keeps unknown objects intact', async () => {
    const initial: SchemaObject = {
      type: 'web-component',
      tag: 'web-component-demo',
      props: { prefix: 'hello', count: 3 },
      body: [{ type: 'tpl', tpl: '旧子节点' }],
      name: 'wcField',
      unknownWc: { keep: [0, '', false, null] },
      themeCss: { unknownWcTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-wc': { padding: '1px' } },
      onEvent: { customWcEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-WC' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    await writeAndUndoRedo(
      el,
      m,
      'tag',
      () => setInputValue(fieldInput(el, 'tag'), 'div'),
      'div',
      'web-component.tag',
    )
    await writeAndUndoRedo(
      el,
      m,
      'props',
      () => writeJson(el, 'props', '{"foo":"bar","flag":true,"count":7}'),
      { foo: 'bar', flag: true, count: 7 },
      'web-component.props',
    )
    await writeAndUndoRedo(
      el,
      m,
      'body',
      () => writeJson(el, 'body', '[{"type":"tpl","tpl":"新子节点"}]'),
      [{ type: 'tpl', tpl: '新子节点' }],
      'web-component.body',
    )
    await writeAndUndoRedo(
      el,
      m,
      'name',
      () => setInputValue(fieldInput(el, 'name'), 'nextWcField'),
      'nextWcField',
      'web-component.name',
    )
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 90000)

  it('writes all 6 vamis properties including JSON strings and nested schema objects without stringifying', async () => {
    const initial: SchemaObject = {
      type: 'vamis',
      value: { type: 'tpl', tpl: '旧内嵌' },
      name: 'embedded',
      defaultValue: { type: 'alert', body: '后备' },
      schema: { type: 'tpl', tpl: 'schema 后备' },
      body: { type: 'tpl', tpl: 'body 后备' },
      props: { title: '旧覆盖' },
      unknownVamis: { keep: [0, '', false, null] },
      themeCss: { unknownVamisTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-vamis': { padding: '1px' } },
      onEvent: { customVamisEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-VAMIS' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)
    await writeAndUndoRedo(
      el,
      m,
      'value',
      () => writeJson(el, 'value', '{"type":"tpl","tpl":"新内嵌"}'),
      { type: 'tpl', tpl: '新内嵌' },
      'vamis.value',
    )
    await writeAndUndoRedo(
      el,
      m,
      'name',
      () => setInputValue(fieldInput(el, 'name'), 'nextEmbedded'),
      'nextEmbedded',
      'vamis.name',
    )
    await writeAndUndoRedo(
      el,
      m,
      'defaultValue',
      () => writeJson(el, 'defaultValue', '{"type":"alert","body":"新后备"}'),
      { type: 'alert', body: '新后备' },
      'vamis.defaultValue',
    )
    await writeAndUndoRedo(
      el,
      m,
      'schema',
      () => writeJson(el, 'schema', '{"type":"tpl","tpl":"新 schema"}'),
      { type: 'tpl', tpl: '新 schema' },
      'vamis.schema',
    )
    await writeAndUndoRedo(
      el,
      m,
      'body',
      () => writeJson(el, 'body', '{"type":"tpl","tpl":"新 body"}'),
      { type: 'tpl', tpl: '新 body' },
      'vamis.body',
    )
    await writeAndUndoRedo(
      el,
      m,
      'props',
      () => writeJson(el, 'props', '{"title":"新覆盖","className":"inner"}'),
      { title: '新覆盖', className: 'inner' },
      'vamis.props',
    )
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 90000)

  it('shows defaultValue hints without writing them when opening all four panels', async () => {
    for (const type of ['audio', 'tasks', 'web-component', 'vamis', 'amis']) {
      const initial: SchemaObject = type === 'amis' ? { type: 'amis', value: { type: 'tpl', tpl: '别名内嵌' } } : { type }
      const { el, manager } = await mountBl01Editor(initial)
      const m = manager()
      expect(clone(cleanNodeSourceValue(m.schema)), type).toEqual(clone(initial))
      expect(m.canUndo, type).toBe(false)
      if (type === 'audio') {
        expect(fieldItems(el, 'inline')[0]?.querySelector<HTMLInputElement>('input.vamis-switch__input')?.checked).toBe(true)
        expect('inline' in m.schema).toBe(false)
        expect('progressInterval' in m.schema).toBe(false)
      }
      if (type === 'tasks') {
        expect('interval' in m.schema).toBe(false)
        expect('initialStatusCode' in m.schema).toBe(false)
      }
    }
  }, 90000)
})
