// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, registerRenderer } from '@maxid-open/vamis-core'
import { PAGINATION_WRAPPER_CONTRACT } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { cleanNodeSourceValue } from './node-source'
import { BasePlugin } from './plugin'
import {
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 pagination-wrapper events contract and host mouse payload', () => {
  it('migrates 3 host mouse events to contract source with once-only real payloads, no inner wrapper change event, prevented host click and host overrides', async () => {
    expect(PAGINATION_WRAPPER_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'pagination-wrapper', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('pagination-wrapper')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events?.[0].dataSchema).toEqual(PAGINATION_WRAPPER_CONTRACT.events?.[0].dataSchema)
    expect(resolved.events?.[0].dataSchema).not.toBe(PAGINATION_WRAPPER_CONTRACT.events?.[0].dataSchema)

    const menuZh = eventsForType('pagination-wrapper', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(menuZh.map((e) => e.label)).toEqual(['点击', '鼠标移入', '鼠标移出'])
    expect(eventsForType('pagination-wrapper', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    class PwHostPlugin extends BasePlugin {
      rendererName = 'pagination-wrapper'
      events = [{ eventName: 'pwHostOnly', eventLabel: 'PW host only' }]
    }
    class PwEmptyPlugin extends BasePlugin {
      rendererName = 'pagination-wrapper'
      events: never[] = []
    }
    const hostMgr = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [PwHostPlugin] }, { type: 'pagination-wrapper' })
    expect(hostMgr.getPluginEvents('pagination-wrapper')?.map((e) => e.eventName)).toEqual(['pwHostOnly'])
    const emptyMgr = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [PwEmptyPlugin] }, { type: 'pagination-wrapper' })
    expect(emptyMgr.getPluginEvents('pagination-wrapper')).toEqual([])
    const plainMgr = new EditorManager({ autoFocus: true }, { type: 'pagination-wrapper' })
    expect(plainMgr.getPluginEvents('pagination-wrapper')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const notify = vi.fn()
    const expectedOnEvent = {
      change: { actions: [{ actionType: 'toast', msg: 'PW-CHANGE-UNEXPECTED' }] },
      click: {
        actions: [
          { actionType: 'toast', msg: 'PW|${event.context.nativeEvent.type}|${event.type}' },
          { actionType: 'preventDefault' },
        ],
      },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'PW|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'PW|${event.context.nativeEvent.type}|${event.type}' }] },
    }
    const { el, manager } = await mountBl01Editor(
      {
        type: 'pagination-wrapper',
        perPage: 1,
        body: [{ type: 'tpl', tpl: '行内容' }],
        onEvent: {
          change: { actions: [{ actionType: 'toast', msg: 'PW-CHANGE-UNEXPECTED' }] },
          click: {
            actions: [
              { actionType: 'toast', msg: 'PW|${event.context.nativeEvent.type}|${event.type}' },
              { actionType: 'preventDefault' },
            ],
          },
          mouseenter: { actions: [{ actionType: 'toast', msg: 'PW|${event.context.nativeEvent.type}|${event.type}' }] },
          mouseleave: { actions: [{ actionType: 'toast', msg: 'PW|${event.context.nativeEvent.type}|${event.type}' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify }) },
    )
    const m = manager()
    expect(m.getPluginEvents('pagination-wrapper')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(m.getEventContractDiagnostics()).toEqual([])

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(new Set(menu.map((i) => i.name)).size).toBe(3)

    const innerPager = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-pagination]')!
    expect(innerPager).toBeTruthy()
    const hostNode = innerPager.closest<HTMLElement>('.vamis-node')!
    hostNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await flush()
    hostNode.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    await flush()
    const clickEvt = new MouseEvent('click', { bubbles: true, cancelable: true })
    innerPager.dispatchEvent(clickEvt)
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('PW|')).length).toBe(3), { timeout: 5000 })

    const msgs = notify.mock.calls.map((c) => String(c[1]))
    expect(msgs.filter((x) => x === 'PW|mouseenter|mouseenter')).toHaveLength(1)
    expect(msgs.filter((x) => x === 'PW|mouseleave|mouseleave')).toHaveLength(1)
    expect(msgs.filter((x) => x === 'PW|click|click')).toHaveLength(1)
    expect(msgs.some((x) => x.includes('PW-CHANGE-UNEXPECTED'))).toBe(false)
    expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('PW|'))).toHaveLength(3)
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(expectedOnEvent)
  }, 30000)
})
