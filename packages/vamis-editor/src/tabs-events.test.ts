// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import { TABS_CONTRACT, TABS_LOCALES } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import { flush, mountBl01Editor, openEventMenuNamesAndLabels, switchRightTab } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 tabs change/delete contract events and real payload/prevented behavior', () => {
  it('migrates change/delete (value=key string) plus 3 host mouse events to contract with single firing, close stopPropagation without click/change and prevented guards', async () => {
    const five = ['change', 'delete', 'click', 'mouseenter', 'mouseleave']
    expect(TABS_CONTRACT.events?.map((e) => e.eventName)).toEqual(five)
    for (const evName of ['change', 'delete'] as const) {
      const ev = TABS_CONTRACT.events!.find((e) => e.eventName === evName)!
      const rootProps = (ev.dataSchema as Array<{ properties: Record<string, { properties?: Record<string, { type?: string }> }> }>)[0].properties
      expect(rootProps.data.properties?.value?.type).toBe('string')
      expect(rootProps.context).toBeUndefined()
    }
    const resolved = resolveEditorEvents({ type: 'tabs', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('tabs')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(five)
    expect(eventsForType('tabs').map((e) => e.name)).toEqual(five)
    expect(new EditorManager({ autoFocus: true }, { type: 'tabs' }).getPluginEvents('tabs')?.map((e) => e.eventName)).toEqual(five)
    expect('Tabs.close' in TABS_LOCALES['zh-CN']).toBe(false)
    expect(makeTranslator('zh-CN')('Tabs.close')).toBe('关闭')
    expect(makeTranslator('en-US')('Tabs.close')).toBe('Close')

    class THostPlugin extends BasePlugin {
      rendererName = 'tabs'
      events = [{ eventName: 'tabsHostOnly', eventLabel: 'Tabs host' }]
    }
    class TEmptyPlugin extends BasePlugin {
      rendererName = 'tabs'
      events: never[] = []
    }
    expect(new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [THostPlugin] }, { type: 'tabs' }).getPluginEvents('tabs')?.map((e) => e.eventName)).toEqual(['tabsHostOnly'])
    expect(new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [TEmptyPlugin] }, { type: 'tabs' }).getPluginEvents('tabs')).toEqual([])

    const bodies: Array<Record<string, unknown>> = []
    const notify = vi.fn()
    const fetcher = vi.fn(async (_api: unknown, data: Record<string, unknown>) => {
      bodies.push(data)
      return { status: 0, data: {} }
    })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'tabs',
        closable: true,
        activeKey: 't1',
        tabs: [
          { title: '页一', hash: 't1', body: [{ type: 'tpl', tpl: '一内容' }] },
          { title: '页二', hash: 't2', body: [{ type: 'tpl', tpl: '二内容' }] },
        ],
        onEvent: {
          change: {
            actions: [
              { actionType: 'toast', msg: 'T-CHG|${event.data.value}|${event.type}' },
              { actionType: 'ajax', api: { url: '/mock-t-chg', method: 'post', data: { valueVal: '${event.data.value}' } }, options: { silent: true } },
            ],
          },
          delete: { actions: [{ actionType: 'toast', msg: 'T-DEL|${event.data.value}|${event.type}' }] },
          click: { actions: [{ actionType: 'toast', msg: 'T-CLICK|${event.context.nativeEvent.type}' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify, fetcher }) },
    )
    expect(manager().getPluginEvents('tabs')?.map((e) => e.eventName)).toEqual(five)
    expect(manager().getEventContractDiagnostics()).toEqual([])
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => i.name)).toEqual(five)
    await switchRightTab(el, 'properties')

    const links = () => Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-tabs] .vamis-tabs__links > .vamis-tabs__link:not(.vamis-tabs__more-host)'))
    expect(links()).toHaveLength(2)
    expect(links()[0].classList.contains('is-active')).toBe(true)

    links()[0].querySelector('button')!.click()
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[1] === 'T-CHG|t1|change')).toBe(true), { timeout: 5000 })
    expect(notify.mock.calls.filter((c) => c[1] === 'T-CHG|t1|change')).toHaveLength(1)

    links()[1].querySelector('button')!.click()
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[1] === 'T-CHG|t2|change')).toBe(true), { timeout: 5000 })
    await flush(6)
    expect(links()[1].classList.contains('is-active')).toBe(true)
    expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('T-CHG|'))).toHaveLength(2)
    expect(bodies.some((b) => b.valueVal === 't2' && typeof b.valueVal === 'string')).toBe(true)
    expect(notify.mock.calls.filter((c) => c[1] === 'T-CLICK|click')).toHaveLength(2)

    el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-tabs__close')[1].click()
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[1] === 'T-DEL|t2|delete')).toBe(true), { timeout: 5000 })
    await flush(8)
    expect(links()).toHaveLength(1)
    expect(manager().schema.tabs).toHaveLength(2)
    expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('T-CHG|'))).toHaveLength(2)
    expect(notify.mock.calls.filter((c) => c[1] === 'T-CLICK|click')).toHaveLength(2)
    expect(notify.mock.calls.filter((c) => c[1] === 'T-DEL|t2|delete')).toHaveLength(1)

    const chgBlockNotify = vi.fn()
    const chgBlocked = await mountBl01Editor(
      {
        type: 'tabs',
        activeKey: 'a',
        tabs: [{ title: 'A', key: 'a', body: 'A' }, { title: 'B', key: 'b', body: 'B' }],
        onEvent: { change: { actions: [{ actionType: 'preventDefault' }, { actionType: 'toast', msg: 'TC-BLK|${event.data.value}' }] } },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify: chgBlockNotify }) },
    )
    const clinks = () => Array.from(chgBlocked.el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-tabs__link'))
    clinks()[1].querySelector('button')!.click()
    await vi.waitFor(() => expect(chgBlockNotify.mock.calls.some((c) => c[1] === 'TC-BLK|b')).toBe(true), { timeout: 5000 })
    await flush(6)
    expect(clinks()[0].classList.contains('is-active')).toBe(true)
    expect(clinks()[1].classList.contains('is-active')).toBe(false)

    const delBlockNotify = vi.fn()
    const delBlocked = await mountBl01Editor(
      {
        type: 'tabs',
        closable: true,
        activeKey: 'a',
        tabs: [{ title: 'A', key: 'a', body: 'A' }, { title: 'B', key: 'b', body: 'B' }],
        onEvent: { delete: { actions: [{ actionType: 'preventDefault' }, { actionType: 'toast', msg: 'TD-BLK|${event.data.value}' }] } },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify: delBlockNotify }) },
    )
    delBlocked.el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-tabs__close')[0].click()
    await vi.waitFor(() => expect(delBlockNotify.mock.calls.some((c) => c[1] === 'TD-BLK|a')).toBe(true), { timeout: 5000 })
    await flush(6)
    expect(delBlocked.el.querySelectorAll('[data-editor-canvas] .vamis-tabs__link')).toHaveLength(2)
    expect(delBlockNotify.mock.calls.filter((c) => c[1] === 'TD-BLK|a')).toHaveLength(1)
  }, 45000)
})
