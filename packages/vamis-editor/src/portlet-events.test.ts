// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import { PORTLET_CONTRACT } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import { flush, mountBl01Editor, openEventMenuNamesAndLabels, switchRightTab } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 portlet change event contract, real payload and prevention', () => {
  it('migrates change (value=key string) plus 3 host mouse events to contract with once-only trigger, active/disabled guards and prevented state block', async () => {
    const four = ['change', 'click', 'mouseenter', 'mouseleave']
    expect(PORTLET_CONTRACT.events?.map((e) => e.eventName)).toEqual(four)
    const chg = PORTLET_CONTRACT.events![0]
    const rootProps = (chg.dataSchema as Array<{ properties: Record<string, { properties?: Record<string, { type?: string }> }> }>)[0].properties
    expect(rootProps.data.properties?.value?.type).toBe('string')
    expect(rootProps.context).toBeUndefined()

    const resolved = resolveEditorEvents({ type: 'portlet', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('portlet')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(four)
    expect(eventsForType('portlet').map((e) => e.name)).toEqual(four)
    expect(new EditorManager({ autoFocus: true }, { type: 'portlet' }).getPluginEvents('portlet')?.map((e) => e.eventName)).toEqual(four)

    class PtHostPlugin extends BasePlugin {
      rendererName = 'portlet'
      events = [{ eventName: 'ptOnly', eventLabel: 'PT only' }]
    }
    class PtEmptyPlugin extends BasePlugin {
      rendererName = 'portlet'
      events: never[] = []
    }
    expect(new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [PtHostPlugin] }, { type: 'portlet' }).getPluginEvents('portlet')?.map((e) => e.eventName)).toEqual(['ptOnly'])
    expect(new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [PtEmptyPlugin] }, { type: 'portlet' }).getPluginEvents('portlet')).toEqual([])
    expect(eventsForType('portlet', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Column change', 'Click', 'Mouse enter', 'Mouse leave'])

    const bodies: Array<Record<string, unknown>> = []
    const notify = vi.fn()
    const fetcher = vi.fn(async (_api: unknown, data: Record<string, unknown>) => {
      bodies.push(data)
      return { status: 0, data: {} }
    })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'portlet',
        tabs: [
          { title: '栏A', hash: 't1', body: [{ type: 'tpl', tpl: 'A正文' }] },
          { title: '栏B', hash: 't2', body: [{ type: 'tpl', tpl: 'B正文' }] },
          { title: '禁用栏', key: 't3', disabled: true, body: [{ type: 'tpl', tpl: 'C正文' }] },
        ],
        onEvent: {
          change: {
            actions: [
              { actionType: 'toast', msg: 'PO-CHG|${event.data.value}|${event.type}' },
              { actionType: 'ajax', api: { url: '/mock-po-chg', method: 'post', data: { valueVal: '${event.data.value}' } }, options: { silent: true } },
            ],
          },
          click: { actions: [{ actionType: 'toast', msg: 'PO-CLICK|${event.context.nativeEvent.type}' }] },
          mouseenter: { actions: [{ actionType: 'toast', msg: 'PO-ENTER|${event.context.nativeEvent.type}' }] },
          mouseleave: { actions: [{ actionType: 'toast', msg: 'PO-LEAVE|${event.context.nativeEvent.type}' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify, fetcher }) },
    )
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => i.name)).toEqual(four)
    await switchRightTab(el, 'properties')

    const links = () => Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-portlet] .vamis-tabs__link'))
    expect(links()).toHaveLength(3)
    const hostNode = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    hostNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    hostNode.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    await flush(4)

    links()[1].click()
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[1] === 'PO-CHG|t2|change')).toBe(true), { timeout: 5000 })
    await flush(6)
    expect(links()[1].classList.contains('is-active')).toBe(true)
    expect(notify.mock.calls.filter((c) => c[1] === 'PO-CHG|t2|change')).toHaveLength(1)
    expect(notify.mock.calls.filter((c) => c[1] === 'PO-CLICK|click')).toHaveLength(1)
    expect(bodies.some((b) => b.valueVal === 't2' && typeof b.valueVal === 'string')).toBe(true)

    links()[1].click()
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => c[1] === 'PO-CLICK|click').length).toBe(2), { timeout: 5000 })
    expect(notify.mock.calls.filter((c) => c[1] === 'PO-CHG|t2|change')).toHaveLength(1)

    links()[2].click()
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => c[1] === 'PO-CLICK|click').length).toBe(3), { timeout: 5000 })
    expect(notify.mock.calls.some((c) => String(c[1]).includes('t3'))).toBe(false)
    expect(links()[1].classList.contains('is-active')).toBe(true)
    expect(notify.mock.calls.filter((c) => c[1] === 'PO-ENTER|mouseenter')).toHaveLength(1)
    expect(notify.mock.calls.filter((c) => c[1] === 'PO-LEAVE|mouseleave').length).toBe(1)

    const blockNotify = vi.fn()
    const blocked = await mountBl01Editor(
      {
        type: 'portlet',
        tabs: [
          { title: '阻A', key: 'k1', body: 'A' },
          { title: '阻B', key: 'k2', body: 'B' },
        ],
        onEvent: {
          change: { actions: [{ actionType: 'preventDefault' }, { actionType: 'toast', msg: 'PO-BLK|${event.data.value}' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify: blockNotify }) },
    )
    const blinks = () => Array.from(blocked.el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-portlet] .vamis-tabs__link'))
    expect(blinks()[0].classList.contains('is-active')).toBe(true)
    blinks()[1].click()
    await vi.waitFor(() => expect(blockNotify.mock.calls.some((c) => c[1] === 'PO-BLK|k2')).toBe(true), { timeout: 5000 })
    await flush(6)
    expect(blinks()[0].classList.contains('is-active')).toBe(true)
    expect(blinks()[1].classList.contains('is-active')).toBe(false)
    expect(blockNotify.mock.calls.filter((c) => c[1] === 'PO-BLK|k2')).toHaveLength(1)
  }, 45000)
})
