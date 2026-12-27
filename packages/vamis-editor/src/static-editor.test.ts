// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 static real VamisEditor writeback', () => {
  it('writes value/borderMode/text through panel controls to canvas DOM with undo/redo, readonly cards and single host click', async () => {
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'static',
            name: 's1',
            label: '业务静态标签',
            value: '初始值',
            borderMode: 'full',
            quickEdit: { type: 'input-text', saveImmediately: false },
            popOver: { title: '业务详情', body: '详情内容' },
            copyable: { content: '${s1}' },
            onEvent: {
              click: { actions: [{ actionType: 'toast', msg: 'S-CLICK|${event.context.nativeEvent.type}' }] },
              keepStaticEvt: { actions: [{ actionType: 'toast', msg: 'KEEP' }] },
            },
          },
        ],
      },
      { vamisEnv },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const pSchema = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const staticBox = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-static')!

    expect(staticBox().querySelector('.vamis-static__text')?.textContent).toBe('初始值')
    expect(fieldItems(el, 'value')).toHaveLength(1)
    expect(fieldItems(el, 'text')).toHaveLength(1)

    await setInputValue(fieldItems(el, 'value')[0].querySelector('input')!, '42')
    expect(pSchema().value).toBe(42)
    expect(typeof pSchema().value).toBe('number')
    expect(staticBox().querySelector('.vamis-static__text')?.textContent).toBe('初始值')
    m.undo()
    await flush()
    expect(pSchema().value).toBe('初始值')
    m.redo()
    await flush()
    expect(pSchema().value).toBe(42)

    await chooseSelectOption(el, 'borderMode', '半边框')
    expect(pSchema().borderMode).toBe('half')
    expect(staticBox().classList.contains('vamis-static--border-half')).toBe(true)
    m.undo()
    await flush()
    expect(pSchema().borderMode).toBe('full')
    expect(staticBox().classList.contains('vamis-static--border-half')).toBe(false)

    await setInputValue(fieldItems(el, 'text')[0].querySelector('input')!, '面板纯文本')
    expect(pSchema().text).toBe('面板纯文本')
    expect(staticBox().querySelector('.vamis-static__text')?.textContent).toBe('面板纯文本')
    m.undo()
    await flush()
    expect('text' in pSchema()).toBe(false)
    expect(staticBox().querySelector('.vamis-static__text')?.textContent).toBe('初始值')

    for (const name of ['quickEdit', 'popOver', 'copyable']) {
      const cards = el.querySelectorAll(`[data-contract-readonly][data-field-name="${name}"]`)
      expect(cards.length, `readonly card ${name}`).toBe(1)
      expect(cards[0].querySelector('[data-source-entry="available"]')).toBeTruthy()
    }

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'properties')

    const staticWrapper = staticBox().closest('.vamis-node') as HTMLElement
    staticWrapper.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]).startsWith('S-CLICK|')).length).toBe(1))
    expect(notify.mock.calls.some((c) => String(c[1] ?? c[0]) === 'S-CLICK|click')).toBe(true)

    const beforeLocale = cleanNodeSourceValue(m.schema)
    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Border mode')
    expect(fieldItems(el, 'text')).toHaveLength(1)
    expect(cleanNodeSourceValue(m.schema)).toEqual(beforeLocale)
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
