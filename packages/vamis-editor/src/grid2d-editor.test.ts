// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import {
  GRID_2D_CONTRACT,
  GRID_2D_LOCALES,
  GRID_2D_NON_PROPERTY_FIELDS,
  GRID_2D_PROPERTIES,
  GRID_2D_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import {
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  openReadonlySourceAndParseYaml,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L01 CCP-007 Grid2D real VamisEditor writeback and empty style contract', () => {
  it('adds grids readonly source card and writes gap/rowHeight/width via union customField inputs to real grid styles with number/0/empty/null fidelity and exact undo/redo', async () => {
    expect(GRID_2D_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['grids', 'gap', 'gapRow', 'rowHeight', 'width']))
    expect(GRID_2D_PROPERTIES.find((p) => p.name === 'grids')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(GRID_2D_STYLES).toEqual([])
    const propNames = new Set(GRID_2D_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(GRID_2D_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)

    const grids = [
      { x: 1, y: 1, w: 2, h: 1, gridClassName: 'cell-a', body: [{ type: 'tpl', tpl: '格子A内容' }] },
      { x: 3, y: 1, w: 2, h: 1, gridClassName: 'cell-b', body: [{ type: 'tpl', tpl: '格子B内容' }] },
    ]
    const { el, manager } = await mountBl01Editor({ type: 'grid-2d', cols: 4, gapRow: null, grids })
    const m = manager()
    expect(m.canUndo).toBe(false)

    const gridRoot = () => el.querySelector<HTMLElement>('[data-editor-canvas] div[style*="grid-template-columns"]')!
    expect(gridRoot()).toBeTruthy()
    expect(gridRoot().style.gridTemplateColumns.split(' ')).toHaveLength(4)
    expect(['0', '0px']).toContain(gridRoot().style.columnGap)

    const cellA = el.querySelector<HTMLElement>('[data-editor-canvas] .cell-a')!
    expect(cellA).toBeTruthy()
    expect(cellA.textContent).toContain('格子A内容')
    expect(cellA.style.gridColumnStart).toBe('1')
    expect(cellA.style.gridColumnEnd).toBe('3')

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="grids"]')).toHaveLength(1)
    expect(fieldItems(el, 'grids')).toHaveLength(0)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="gapRow"]')).toHaveLength(1)
    expect(fieldItems(el, 'gapRow')).toHaveLength(0)
    expect(m.schema.gapRow).toBeNull()

    const doc = await openReadonlySourceAndParseYaml(el, 'grids')
    expect(doc.grids).toEqual(grids)
    expect(Array.isArray(doc.grids)).toBe(true)
    expect(m.canUndo).toBe(false)

    await setInputValue(fieldInput(el, 'gap'), '0')
    expect(m.schema.gap).toBe(0)
    expect(typeof m.schema.gap).toBe('number')
    expect(['0', '0px']).toContain(gridRoot().style.columnGap)
    expect(m.schema.gapRow).toBeNull()
    m.undo()
    await flush()
    expect('gap' in m.schema).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.gap).toBe(0)

    await setInputValue(fieldInput(el, 'gap'), '1.5rem')
    expect(m.schema.gap).toBe('1.5rem')
    expect(gridRoot().style.columnGap).toBe('1.5rem')
    m.undo()
    await flush()
    expect(m.schema.gap).toBe(0)

    await setInputValue(fieldInput(el, 'rowHeight'), '48')
    expect(m.schema.rowHeight).toBe(48)
    expect(typeof m.schema.rowHeight).toBe('number')
    expect(gridRoot().style.gridTemplateRows.split(' ')).toEqual(['48px'])

    await setInputValue(fieldInput(el, 'width'), '420')
    expect(m.schema.width).toBe(420)
    expect(gridRoot().style.width).toBe('420px')

    await setInputValue(fieldInput(el, 'width'), '')
    expect('width' in m.schema).toBe(false)
    expect(gridRoot().style.width).toBe('auto')
    m.undo()
    await flush()
    expect(m.schema.width).toBe(420)
    expect(gridRoot().style.width).toBe('420px')

    expect(m.schema.gapRow).toBeNull()
    expect(m.schema.cols).toBe(4)
    expect(cleanNodeSourceValue(m.schema.grids)).toEqual(grids)
  }, 30000)

  it('migrates 3 grid-2d host events from contract to menu/Manager with real single toast payload, host override and locale-stable event keys', async () => {
    expect(GRID_2D_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'grid-2d', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('grid-2d')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events![0].dataSchema).toEqual(GRID_2D_CONTRACT.events![0].dataSchema)
    expect(resolved.events![0].dataSchema).not.toBe(GRID_2D_CONTRACT.events![0].dataSchema)

    const menuZh = eventsForType('grid-2d', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    expect((menuZh[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context.title).toBe('上下文')
    expect(eventsForType('grid-2d', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    class G2DHostPlugin extends BasePlugin {
      rendererName = 'grid-2d'
      events = [{ eventName: 'g2dHostOnlyEvt', eventLabel: 'G2D host event' }]
    }
    class G2DEmptyPlugin extends BasePlugin {
      rendererName = 'grid-2d'
      events: never[] = []
    }
    const plain = new EditorManager({ autoFocus: true }, { type: 'grid-2d' })
    expect(plain.getPluginEvents('grid-2d')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(plain.getEventContractDiagnostics()).toEqual([])
    const hostCustom = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [G2DHostPlugin] }, { type: 'grid-2d' })
    expect(hostCustom.getPluginEvents('grid-2d')?.map((e) => e.eventName)).toEqual(['g2dHostOnlyEvt'])
    const hostEmpty = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [G2DEmptyPlugin] }, { type: 'grid-2d' })
    expect(hostEmpty.getPluginEvents('grid-2d')).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'D|click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'D|mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'D|mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizGrid2DEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-G2D' }] },
    }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      { type: 'grid-2d', grids: [{ x: 1, y: 1, w: 1, h: 1, body: [{ type: 'tpl', tpl: '格子事件' }] }], onEvent },
      { vamisEnv },
    )
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const gridInner = el.querySelector<HTMLElement>('[data-editor-canvas] div[style*="grid-template-columns"]')!
    const hostNode = gridInner.closest<HTMLElement>('.vamis-node')!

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
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`D|${step.name}|${step.name}|${step.name}`)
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
    expect(String(notify.mock.calls.at(-1)?.[1])).toBe('D|click|click|click')
  }, 30000)

  it('switches all labels/readonly hints/events between zh and en on one instance and across dual instances, keeps styles explicitly empty without fake theme fields, and preserves className/general slot writeback and host overrides', async () => {
    expect(GRID_2D_STYLES).toEqual([])
    expect(GRID_2D_CONTRACT.styles).toEqual([])
    expect(GRID_2D_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['rowGap']))
    expect(GRID_2D_LOCALES['zh-CN']['Grid2D.property.rowGap']).toBe('行间距别名')
    expect(GRID_2D_LOCALES['en-US']['Grid2D.property.rowGap']).toBe('Row gap alias')
    expect(validateComponentContractLocales(GRID_2D_CONTRACT, GRID_2D_LOCALES)).toEqual([])
    expect(Object.keys(GRID_2D_LOCALES['zh-CN'])).toEqual(Object.keys(GRID_2D_LOCALES['en-US']))
    for (const key of Object.keys(GRID_2D_LOCALES['zh-CN'])) expect(key.startsWith('Grid2D.runtime.')).toBe(false)

    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(
      {
        type: 'grid-2d',
        grids: [{ x: 1, y: 1, w: 1, h: 1, body: [{ type: 'tpl', tpl: '格子业务内容' }] }],
        onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务点击' }] } },
      },
      { vamisEnv: vamisEnv1 },
    )
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'grid-2d', grids: [{ x: 1, y: 1, w: 1, h: 1 }] }, { vamisEnv: vamisEnv2 })
    const m2 = inst2.manager()

    expect(fieldItems(inst1.el, 'gap')[0].textContent).toContain('格子间距')
    expect(fieldItems(inst1.el, 'rowGap')).toHaveLength(1)
    expect(fieldItems(inst1.el, 'rowGap')[0].textContent).toContain('行间距别名')
    expect(fieldItems(inst2.el, 'gap')[0].textContent).toContain('Grid gap')

    await switchRightTab(inst1.el, 'appearance')
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    await setInputValue(fieldInput(inst1.el, 'className'), 'custom-g2d-cls')
    expect(m1.schema.className).toBe('custom-g2d-cls')
    expect(inst1.el.querySelector('[data-editor-canvas] div[style*="grid-template-columns"]')!.closest('.vamis-node')!.classList.contains('custom-g2d-cls')).toBe(true)
    m1.undo()
    await flush()
    expect('className' in m1.schema).toBe(false)

    await switchRightTab(inst1.el, 'properties')
    await setInputValue(fieldInput(inst1.el, 'rowGap'), '7px')
    expect(m1.schema.rowGap).toBe('7px')
    expect(m1.canUndo).toBe(true)

    vamisEnv1.locale = 'en-US'
    await flush()
    expect(fieldItems(inst1.el, 'gap')[0].textContent).toContain('Grid gap')
    expect(fieldItems(inst1.el, 'rowGap')[0].textContent).toContain('Row gap alias')
    expect(fieldInput(inst1.el, 'rowGap').value).toBe('7px')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="grids"]')!.textContent).toContain('Grid cells')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="grids"]')!.textContent).toContain('Visual editing is not supported')

    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(inst1.el, 'properties')

    expect(m1.schema.rowGap).toBe('7px')
    expect(cleanNodeSourceValue(m1.schema.grids)).toEqual([{ x: 1, y: 1, w: 1, h: 1, body: [{ type: 'tpl', tpl: '格子业务内容' }] }])
    expect(Object.keys(cleanNodeSourceValue(m1.schema.onEvent) as Record<string, unknown>)).toEqual(['click'])
    expect(m1.canUndo).toBe(true)
    expect(m1.getPluginStyles('grid-2d')).toEqual([])
    m1.undo()
    await flush()
    expect('rowGap' in m1.schema).toBe(false)
    expect(cleanNodeSourceValue(m2.schema.grids)).toEqual([{ x: 1, y: 1, w: 1, h: 1 }])

    vamisEnv2.locale = 'zh-CN'
    await flush()
    expect(fieldItems(inst2.el, 'gap')[0].textContent).toContain('格子间距')
    expect(fieldItems(inst1.el, 'gap')[0].textContent).toContain('Grid gap')

    const hostOverride = await mountBl01Editor(
      { type: 'grid-2d', grids: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'Grid2D.property.gap' ? '宿主G2D间距' : makeTranslator('zh-CN')(key, data),
        },
      },
    )
    expect(fieldItems(hostOverride.el, 'gap')[0].textContent).toContain('宿主G2D间距')

    registerLocale('zh-CN', { 'BL01G2DPre.key': '宿主G2D预设' })
    registerLocalePack({ 'zh-CN': { 'BL01G2DPre.key': '内建G2D默认' } })
    expect(makeTranslator('zh-CN')('BL01G2DPre.key')).toBe('宿主G2D预设')
    extendLocale('zh-CN', { 'Grid2D.property.cols': '宿主临时键' })
    try {
      expect(makeTranslator('zh-CN')('Grid2D.property.cols')).toBe('宿主临时键')
    } finally {
      extendLocale('zh-CN', { 'Grid2D.property.cols': '列数' })
    }
    expect(makeTranslator('zh-CN')('Grid2D.notRealKey')).toBe('Grid2D.notRealKey')
  }, 30000)
})
