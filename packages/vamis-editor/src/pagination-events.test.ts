// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, registerRenderer } from '@maxid-open/vamis-core'
import { PAGINATION_CONTRACT, PAGINATION_EVENTS, getComponentContract } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorProperties } from './property-contract'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import { flush, mountBl01Editor, openEventMenuNamesAndLabels, switchRightTab } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

function pageItem(el: HTMLElement, page: number): HTMLElement {
  const li = Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] li[data-pager="page"]')).find(
    (item) => item.textContent?.trim() === String(page),
  )
  expect(li, `page item ${page}`).toBeTruthy()
  return li!
}

function activePageText(el: HTMLElement): string {
  return (el.querySelector('[data-editor-canvas] li[data-pager="page"].is-active')?.textContent || '').trim()
}

describe('B-L02 pagination change event payload, order, prevention and pager alias boundary', () => {
  it('declares change plus 3 host mouse events from contract with real once-only payload, write-after-onEvent order and prevented state block, while pager keeps generic events and host override priority', async () => {
    expect(PAGINATION_CONTRACT.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(PAGINATION_EVENTS.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const changeEvent = PAGINATION_CONTRACT.events![0]
    const changeProps = (changeEvent.dataSchema as Array<{ properties: Record<string, { properties?: Record<string, unknown> }> }>)[0].properties
    expect(changeProps.data.properties?.page).toBeTruthy()
    expect(changeProps.data.properties?.perPage).toBeTruthy()
    expect(changeProps.data.properties?.dir).toBeTruthy()

    const resolved = resolveEditorEvents({ type: 'pagination', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('pagination')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('pagination').map((e) => e.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(new EditorManager({ autoFocus: true }, { type: 'pagination' }).getPluginEvents('pagination')?.map((e) => e.eventName)).toEqual([
      'change',
      'click',
      'mouseenter',
      'mouseleave',
    ])

    const pagerLookup = getComponentContract('pager')
    expect(pagerLookup).toMatchObject({ status: 'found', canonicalType: 'pagination' })
    expect(resolveEditorProperties({ type: 'pager' }).source).toBe('contract')
    const pagerEvents = resolveEditorEvents({ type: 'pager', includeGeneric: true })
    expect(pagerEvents.source).toBe('generic')
    expect(pagerEvents.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'pager', includeGeneric: false }).source).toBe('none')
    expect(eventsForType('pager').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(new EditorManager({ autoFocus: true }, { type: 'pager' }).getPluginEvents('pager')).toBeUndefined()

    class PagerHostPlugin extends BasePlugin {
      rendererName = 'pager'
      events = [{ eventName: 'pagerCustomEvt', eventLabel: 'Pager custom' }]
    }
    class PagerEmptyPlugin extends BasePlugin {
      rendererName = 'pager'
      events: never[] = []
    }
    const pm1 = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [PagerHostPlugin] }, { type: 'pager' })
    expect(pm1.getPluginEvents('pager')?.map((e) => e.eventName)).toEqual(['pagerCustomEvt'])
    const pm2 = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [PagerEmptyPlugin] }, { type: 'pager' })
    expect(pm2.getPluginEvents('pager')).toEqual([])
    expect(makeTranslator('en-US')('Pagination.property.perPage')).toBe('Items per page')

    registerRenderer({ type: 'pager', name: 'PagerAlias', component: { name: 'PagerAliasProbe' } })
    const activeDuringNotify: string[] = []
    const notify = vi.fn((_type: string, msg: unknown) => {
      if (String(msg).startsWith('PG|')) activeDuringNotify.push(activePageText(document.body))
    })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'pagination',
        total: 100,
        perPage: 10,
        activePage: 1,
        mode: 'normal',
        onEvent: {
          change: { actions: [{ actionType: 'toast', msg: 'PG|${event.data.page}|${event.data.perPage}|${event.data.dir || "none"}|${event.type}' }] },
          click: { actions: [{ actionType: 'toast', msg: 'PG-HOST-CLICK|${event.context.nativeEvent.type}' }] },
          mouseenter: { actions: [{ actionType: 'toast', msg: 'PG-HOST-ENTER|${event.context.nativeEvent.type}' }] },
          mouseleave: { actions: [{ actionType: 'toast', msg: 'PG-HOST-LEAVE|${event.context.nativeEvent.type}' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify }) },
    )
    expect(manager().getPluginEvents('pagination')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(manager().getEventContractDiagnostics()).toEqual([])
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => i.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(new Set(menu.map((i) => i.name)).size).toBe(4)
    await switchRightTab(el, 'properties')

    pageItem(el, 3).click()
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[1] === 'PG|3|10|none|change')).toBe(true), { timeout: 5000 })
    await flush()
    expect(activePageText(el)).toBe('3')
    expect(activeDuringNotify[0]).toBe('1')
    expect(notify.mock.calls.filter((c) => c[1] === 'PG-HOST-CLICK|click')).toHaveLength(1)

    el.querySelector<HTMLElement>('[data-editor-canvas] li[data-pager="next"]')!.click()
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[1] === 'PG|4|10|forward|change')).toBe(true), { timeout: 5000 })
    await flush()
    expect(activePageText(el)).toBe('4')
    expect(activeDuringNotify.at(-1)).toBe('3')

    el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await flush()
    el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => c[1] === 'PG-HOST-LEAVE|mouseleave')).toBe(true), { timeout: 5000 })
    expect(notify.mock.calls.filter((c) => c[1] === 'PG-HOST-ENTER|mouseenter')).toHaveLength(1)

    pageItem(el, 4).click()
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => c[1] === 'PG|4|10|none|change').length).toBe(1), { timeout: 5000 })

    const preventNotify = vi.fn()
    const blocked = await mountBl01Editor(
      {
        type: 'pagination',
        total: 100,
        perPage: 10,
        activePage: 1,
        onEvent: {
          change: {
            actions: [
              { actionType: 'preventDefault' },
              { actionType: 'toast', msg: 'PG-BLOCKED|${event.data.page}' },
            ],
          },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify: preventNotify }) },
    )
    pageItem(blocked.el, 3).click()
    await vi.waitFor(() => expect(preventNotify.mock.calls.some((c) => c[1] === 'PG-BLOCKED|3')).toBe(true), { timeout: 5000 })
    await flush(8)
    expect(activePageText(blocked.el)).toBe('1')
    expect(preventNotify.mock.calls.filter((c) => c[1] === 'PG-BLOCKED|3')).toHaveLength(1)
  }, 45000)
})
