// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import { COLLAPSE_GROUP_CONTRACT } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import { flush, mountBl01Editor, openEventMenuNamesAndLabels, switchRightTab } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 collapse-group change contract and child/group dispatch order', () => {
  it('exposes only change plus declared host mouse events from contract (no expand/collapse), with child events before group change once each and typed group payload', async () => {
    expect(COLLAPSE_GROUP_CONTRACT.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const chg = COLLAPSE_GROUP_CONTRACT.events![0]
    const rootProps = (chg.dataSchema as Array<{ properties: Record<string, { properties?: Record<string, { type?: string }> }> }>)[0].properties
    expect(rootProps.data.properties?.activeKeys?.type).toBe('array')
    expect(rootProps.data.properties?.collapseId?.type).toBe('string')
    expect(rootProps.data.properties?.collapsed?.type).toBe('boolean')
    expect(rootProps.context).toBeUndefined()

    const resolved = resolveEditorEvents({ type: 'collapse-group', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('collapse-group')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('collapse-group').map((e) => e.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(new EditorManager({ autoFocus: true }, { type: 'collapse-group' }).getPluginEvents('collapse-group')?.map((e) => e.eventName)).toEqual([
      'change',
      'click',
      'mouseenter',
      'mouseleave',
    ])

    class CgHostPlugin extends BasePlugin {
      rendererName = 'collapse-group'
      events = [{ eventName: 'cgOnlyEvt', eventLabel: 'CG host' }]
    }
    class CgEmptyPlugin extends BasePlugin {
      rendererName = 'collapse-group'
      events: never[] = []
    }
    expect(new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [CgHostPlugin] }, { type: 'collapse-group' }).getPluginEvents('collapse-group')?.map((e) => e.eventName)).toEqual(['cgOnlyEvt'])
    expect(new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [CgEmptyPlugin] }, { type: 'collapse-group' }).getPluginEvents('collapse-group')).toEqual([])
    expect(makeTranslator('en-US')('CollapseGroup.event.change')).toBe('Group active state changed')

    const seq: string[] = []
    const bodies: Array<Record<string, unknown>> = []
    const notify = vi.fn((_t: string, msg: unknown) => seq.push(String(msg)))
    const fetcher = vi.fn(async (_api: unknown, data: Record<string, unknown>) => {
      bodies.push(data)
      return { status: 0, data: {} }
    })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'collapse-group',
        activeKey: ['a'],
        accordion: false,
        body: [
          {
            type: 'collapse',
            key: 'a',
            title: '子面板甲',
            body: [{ type: 'tpl', tpl: '甲正文' }],
            onEvent: {
              change: { actions: [{ actionType: 'toast', msg: 'CHILD-CHG|${event.data.collapsed}' }] },
              collapse: { actions: [{ actionType: 'toast', msg: 'CHILD-COL|${event.data.collapsed}' }] },
            },
          },
          { type: 'collapse', key: 'b', title: '子面板乙', body: [{ type: 'tpl', tpl: '乙正文' }] },
        ],
        onEvent: {
          change: {
            actions: [
              { actionType: 'toast', msg: 'G-CHG|${event.data.collapseId}|${event.data.collapsed}' },
              {
                actionType: 'ajax',
                api: {
                  url: '/mock-g-payload',
                  method: 'post',
                  data: {
                    activeKeysVal: '${event.data.activeKeys}',
                    collapseIdVal: '${event.data.collapseId}',
                    collapsedVal: '${event.data.collapsed}',
                  },
                },
                options: { silent: true },
              },
            ],
          },
          click: { actions: [{ actionType: 'toast', msg: 'G-CLICK|${event.context.nativeEvent.type}' }] },
          collapse: { actions: [{ actionType: 'toast', msg: 'G-COLLAPSE-NEVER' }] },
          expand: { actions: [{ actionType: 'toast', msg: 'G-EXPAND-NEVER' }] },
        },
      },
      { vamisEnv: reactive({ locale: 'zh-CN', notify, fetcher }) },
    )
    expect(manager().getPluginEvents('collapse-group')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => i.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'properties')

    const headers = () => Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-collapse-group .vamis-collapse__header'))
    expect(headers()).toHaveLength(2)
    expect(headers()[0].getAttribute('aria-expanded')).toBe('true')
    expect(headers()[1].getAttribute('aria-expanded')).toBe('false')

    headers()[1].click()
    await vi.waitFor(() => expect(seq).toContain('G-CHG|b|false'), { timeout: 5000 })
    await flush(6)
    expect(seq.filter((x) => x === 'G-CHG|b|false')).toHaveLength(1)
    expect(headers()[1].getAttribute('aria-expanded')).toBe('true')
    expect(bodies.some((b) => Array.isArray(b.activeKeysVal) && JSON.stringify(b.activeKeysVal) === JSON.stringify(['a', 'b']) && b.collapseIdVal === 'b' && b.collapsedVal === false)).toBe(true)
    expect(seq.filter((x) => x.startsWith('G-CLICK|'))).toHaveLength(1)
    expect(seq).not.toContain('G-COLLAPSE-NEVER')
    expect(seq).not.toContain('G-EXPAND-NEVER')

    headers()[0].click()
    await vi.waitFor(() => expect(seq).toContain('G-CHG|a|true'), { timeout: 5000 })
    await flush(6)
    expect(seq.filter((x) => x === 'CHILD-CHG|true')).toHaveLength(1)
    expect(seq.filter((x) => x === 'CHILD-COL|true')).toHaveLength(1)
    expect(seq.filter((x) => x === 'G-CHG|a|true')).toHaveLength(1)
    expect(seq.indexOf('CHILD-CHG|true')).toBeLessThan(seq.indexOf('CHILD-COL|true'))
    expect(seq.indexOf('CHILD-COL|true')).toBeLessThan(seq.indexOf('G-CHG|a|true'))
    expect(seq.filter((x) => x.startsWith('G-CLICK|'))).toHaveLength(2)
    expect(seq).not.toContain('G-COLLAPSE-NEVER')
    expect(seq).not.toContain('G-EXPAND-NEVER')
  }, 45000)
})
