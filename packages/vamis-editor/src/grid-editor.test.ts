// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { GRID_CONTRACT, GRID_NON_PROPERTY_FIELDS, GRID_PROPERTIES } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import {
  chooseSelectOption,
  fieldItems,
  flush,
  mountBl01Editor,
  openReadonlySourceAndParseYaml,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L01 CCP-006 Grid real VamisEditor property writeback and nested column boundary', () => {
  it('writes gap/align via real selects to data attrs without defaults, keeps column themeCss scoped to column item and complex columns/body/null/unknown gap unstringified and preserved', async () => {
    expect(GRID_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['gap', 'align', 'columns', 'body']))
    const propNames = new Set(GRID_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(GRID_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)
    expect(GRID_PROPERTIES.find((p) => p.name === 'columns')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(GRID_PROPERTIES.find((p) => p.name === 'body')).toMatchObject({ valueType: 'schema', edit: 'custom' })

    const columns = [
      {
        id: 'col-a',
        md: 6,
        columnClassName: 'biz-col-cls',
        body: [{ type: 'tpl', tpl: '第一列内容' }],
        themeCss: { baseControlClassName: { 'font:default': { fontSize: '17px' } } },
      },
      { id: 'col-b', md: 6, body: [{ type: 'tpl', tpl: '第二列内容' }] },
    ]
    const { el, manager } = await mountBl01Editor({ type: 'grid', columns, body: null as unknown as SchemaObject['body'] })
    const m = manager()
    expect(m.canUndo).toBe(false)
    expect('gap' in m.schema).toBe(false)
    expect('align' in m.schema).toBe(false)

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="columns"]')).toHaveLength(1)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="body"]')).toHaveLength(1)
    expect(fieldItems(el, 'columns')).toHaveLength(0)
    expect(fieldItems(el, 'body')).toHaveLength(0)

    const gridRoot = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-grid]')!
    expect(gridRoot()).toBeTruthy()
    expect(gridRoot().hasAttribute('data-gap')).toBe(false)
    const cols = el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-grid] > [data-col]')
    expect(cols).toHaveLength(2)
    expect(cols[0].getAttribute('data-col')).toBe('md6')
    expect(cols[0].classList.contains('biz-col-cls')).toBe(true)
    expect(cols[0].classList.contains('baseControlClassName-col-a')).toBe(true)
    expect(gridRoot().classList.contains('baseControlClassName-col-a')).toBe(false)
    expect((document.getElementById('amis-col-a') as HTMLStyleElement | null)?.textContent || '').toContain('font-size: 17px')

    const doc = await openReadonlySourceAndParseYaml(el, 'columns')
    expect(doc.columns).toEqual(columns)
    expect(Array.isArray(doc.columns)).toBe(true)
    expect(m.schema.body).toBeNull()
    expect(m.canUndo).toBe(false)

    await chooseSelectOption(el, 'gap', '正常')
    expect(m.schema.gap).toBe('base')
    expect(gridRoot().getAttribute('data-gap')).toBe('base')
    m.undo()
    await flush()
    expect('gap' in m.schema).toBe(false)
    expect(gridRoot().hasAttribute('data-gap')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.gap).toBe('base')

    await chooseSelectOption(el, 'align', '居中')
    expect(m.schema.align).toBe('center')
    expect(gridRoot().getAttribute('data-align')).toBe('center')
    m.undo()
    await flush()
    expect('align' in m.schema).toBe(false)
    expect(gridRoot().hasAttribute('data-align')).toBe(false)
    expect(m.schema.gap).toBe('base')
    expect(m.schema.body).toBeNull()
    expect(cleanNodeSourceValue(m.schema.columns)).toEqual(columns)

    const second = await mountBl01Editor({
      type: 'grid',
      columns: [],
      body: [{ type: 'tpl', tpl: '不应显示的body' }],
      gap: 'weird-gap',
    })
    const m2 = second.manager()
    const grid2 = second.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-grid]')!
    expect(second.el.querySelectorAll('[data-editor-canvas] [data-vamis-grid] > [data-col]')).toHaveLength(0)
    expect(fieldItems(second.el, 'gap')).toHaveLength(1)
    expect(m2.schema.gap).toBe('weird-gap')
    expect(grid2.hasAttribute('data-gap')).toBe(false)

    await chooseSelectOption(second.el, 'align', '右对齐')
    expect(m2.schema.align).toBe('right')
    expect(m2.schema.gap).toBe('weird-gap')
    expect(cleanNodeSourceValue(m2.schema.body)).toEqual([{ type: 'tpl', tpl: '不应显示的body' }])
    m2.undo()
    await flush()
    expect('align' in m2.schema).toBe(false)
    expect(m2.schema.gap).toBe('weird-gap')
  }, 30000)

  it('migrates 3 host events from grid contract to menu/Manager and fires real DOM triggers once with nativeEvent payload, host override and stable onEvent across locale switch', async () => {
    expect(GRID_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'grid', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('grid')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events![0].dataSchema).toEqual(GRID_CONTRACT.events![0].dataSchema)
    expect(resolved.events![0].dataSchema).not.toBe(GRID_CONTRACT.events![0].dataSchema)

    const menuZh = eventsForType('grid', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    const ctxZh = (menuZh[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context
    expect(ctxZh.title).toBe('上下文')
    expect(eventsForType('grid', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    class GridHostPlugin extends BasePlugin {
      rendererName = 'grid'
      events = [{ eventName: 'gridHostOnlyEvt', eventLabel: 'Grid host event' }]
    }
    class GridEmptyPlugin extends BasePlugin {
      rendererName = 'grid'
      events: never[] = []
    }
    const plain = new EditorManager({ autoFocus: true }, { type: 'grid' })
    expect(plain.getPluginEvents('grid')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(plain.getEventContractDiagnostics()).toEqual([])
    const hostCustom = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [GridHostPlugin] }, { type: 'grid' })
    expect(hostCustom.getPluginEvents('grid')?.map((e) => e.eventName)).toEqual(['gridHostOnlyEvt'])
    const hostEmpty = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [GridEmptyPlugin] }, { type: 'grid' })
    expect(hostEmpty.getPluginEvents('grid')).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'G|click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'G|mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'G|mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizGridEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-GRID' }] },
    }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      { type: 'grid', id: 'g-ev-1', columns: [{ body: [{ type: 'tpl', tpl: 'Grid 事件内容' }] }], onEvent },
      { vamisEnv },
    )
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const hostNode = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-grid]')!.closest<HTMLElement>('.vamis-node')!

    const steps = [
      { name: 'click', fire: () => hostNode.click() },
      { name: 'mouseenter', fire: () => hostNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })) },
      { name: 'mouseleave', fire: () => hostNode.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true })) },
    ]
    for (const step of steps) {
      const before = notify.mock.calls.length
      step.fire()
      await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(before), { timeout: 3000 })
      await new Promise((r) => setTimeout(r, 60))
      await flush()
      expect(notify.mock.calls.length, `${step.name} fires once`).toBe(before + 1)
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`G|${step.name}|${step.name}|${step.name}`)
      expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
      expect(m.canUndo).toBe(false)
    }

    vamisEnv.locale = 'en-US'
    await flush()
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const beforeEn = notify.mock.calls.length
    hostNode.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(beforeEn), { timeout: 3000 })
    await flush()
    expect(notify.mock.calls.length).toBe(beforeEn + 1)
    expect(String(notify.mock.calls.at(-1)?.[1])).toBe('G|click|click|click')
  }, 30000)
})
