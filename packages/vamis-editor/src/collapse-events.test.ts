// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import { COLLAPSE_CONTRACT, COLLAPSE_EVENTS } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import { flush, mountBl01Editor, openEventMenuNamesAndLabels, switchRightTab } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 collapse events contract and real change/expand/collapse payloads', () => {
  it('migrates change/expand/collapse plus 3 host mouse events to contract with ordered dispatch, boolean collapsed type, once-only host click and prevented state block', async () => {
    const six = ['change', 'expand', 'collapse', 'click', 'mouseenter', 'mouseleave']
    expect(COLLAPSE_CONTRACT.events?.map((e) => e.eventName)).toEqual(six)
    expect(COLLAPSE_EVENTS.map((e) => e.eventName)).toEqual(six)

    for (const evName of ['change', 'expand', 'collapse'] as const) {
      const ev = COLLAPSE_EVENTS.find((e) => e.eventName === evName)!
      const rootProps = (ev.dataSchema as Array<{ properties: Record<string, { properties?: Record<string, { type?: string }> }> }>)[0].properties
      expect(rootProps.data.properties?.collapsed?.type).toBe('boolean')
      expect(rootProps.context).toBeUndefined()
    }
    const resolved = resolveEditorEvents({ type: 'collapse', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('collapse')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(six)
    expect(eventsForType('collapse').map((e) => e.name)).toEqual(six)
    expect(eventsForType('collapse', makeTranslator('en-US')).map((e) => e.label)).toEqual([
      'Collapse state changed', 'Collapse expanded', 'Collapse collapsed', 'Click', 'Mouse enter', 'Mouse leave',
    ])

    class CHostPlugin extends BasePlugin {
      rendererName = 'collapse'
      events = [{ eventName: 'cHostEvt', eventLabel: 'C host' }]
    }
    class CEmptyPlugin extends BasePlugin {
      rendererName = 'collapse'
      events: never[] = []
    }
    const hm = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [CHostPlugin] }, { type: 'collapse' })
    expect(hm.getPluginEvents('collapse')?.map((e) => e.eventName)).toEqual(['cHostEvt'])
    const em = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [CEmptyPlugin] }, { type: 'collapse' })
    expect(em.getPluginEvents('collapse')).toEqual([])
    const pm = new EditorManager({ autoFocus: true }, { type: 'collapse' })
    expect(pm.getPluginEvents('collapse')?.map((e) => e.eventName)).toEqual(six)

    const sequence: string[] = []
    const fetchBodies: Array<Record<string, unknown>> = []
    const notify = vi.fn((_t: string, msg: unknown) => sequence.push(String(msg)))
    const fetcher = vi.fn(async (_api: unknown, data: Record<string, unknown>) => {
      fetchBodies.push(data)
      return { status: 0, data: {} }
    })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'collapse',
        title: '事件测试面板',
        body: [{ type: 'tpl', tpl: '事件正文' }],
        collapsed: true,
        onEvent: {
          change: {
            actions: [
              { actionType: 'toast', msg: 'C-CHG|${event.data.collapsed}' },
              { actionType: 'ajax', api: { url: '/mock-c-payload', method: 'post', data: { collapsedVal: '${event.data.collapsed}' } }, options: { silent: true } },
            ],
          },
          expand: { actions: [{ actionType: 'toast', msg: 'C-TOG|expand|${event.data.collapsed}' }] },
          collapse: { actions: [{ actionType: 'toast', msg: 'C-TOG|collapse|${event.data.collapsed}' }] },
          click: { actions: [{ actionType: 'toast', msg: 'C-CLICK|${event.context.nativeEvent.type}' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify, fetcher }) },
    )
    const m = manager()
    expect(m.getPluginEvents('collapse')?.map((e) => e.eventName)).toEqual(six)
    expect(m.getEventContractDiagnostics()).toEqual([])
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => i.name)).toEqual(six)
    expect(new Set(menu.map((i) => i.name)).size).toBe(6)
    await switchRightTab(el, 'properties')

    const headerBtn = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-collapse__header')!
    expect(headerBtn.getAttribute('aria-expanded')).toBe('false')
    headerBtn.click()
    await vi.waitFor(() => expect(sequence.filter((x) => x.startsWith('C-')).length).toBe(3), { timeout: 5000 })
    await flush(8)

    expect(sequence.filter((x) => x === 'C-CHG|false')).toHaveLength(1)
    expect(sequence.filter((x) => x === 'C-TOG|expand|false')).toHaveLength(1)
    expect(sequence.filter((x) => x === 'C-TOG|collapse|false')).toHaveLength(0)
    expect(sequence.filter((x) => x === 'C-CLICK|click')).toHaveLength(1)
    expect(sequence.indexOf('C-CHG|false')).toBeLessThan(sequence.indexOf('C-TOG|expand|false'))
    expect(headerBtn.getAttribute('aria-expanded')).toBe('true')
    expect(fetchBodies.some((b) => b.collapsedVal === false && typeof b.collapsedVal === 'boolean')).toBe(true)

    const seq2: string[] = []
    const notify2 = vi.fn((_t: string, msg: unknown) => seq2.push(String(msg)))
    const prevented = await mountBl01Editor(
      {
        type: 'collapse',
        title: '阻止默认折叠',
        body: [{ type: 'tpl', tpl: '正文' }],
        collapsed: true,
        onEvent: {
          change: { actions: [{ actionType: 'preventDefault' }, { actionType: 'toast', msg: 'P-CHG|${event.data.collapsed}' }] },
          expand: { actions: [{ actionType: 'toast', msg: 'P-EXP|${event.data.collapsed}' }] },
          collapse: { actions: [{ actionType: 'toast', msg: 'P-COL|${event.data.collapsed}' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify: notify2 }) },
    )
    const h2 = prevented.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-collapse__header')!
    h2.click()
    await vi.waitFor(() => expect(seq2.length).toBe(2), { timeout: 5000 })
    await flush(6)
    expect(seq2).toEqual(['P-CHG|false', 'P-EXP|false'])
    expect(h2.getAttribute('aria-expanded')).toBe('false')

    h2.click()
    await vi.waitFor(() => expect(seq2.length).toBe(4), { timeout: 5000 })
    expect(seq2.slice(2)).toEqual(['P-CHG|false', 'P-EXP|false'])
  }, 45000)
})
