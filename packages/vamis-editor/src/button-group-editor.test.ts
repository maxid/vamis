// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import {
  chooseSelectOption,
  clickSwitch,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 button-group real editor behavior', () => {
  it('writes btnLevel/size/vertical/tiled via real controls with exact undo/redo, preserves unknown enums and complex slots, fires host click once and switches locale labels', async () => {
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const initialBody = [{ type: 'button', label: '业务按钮甲' }, { type: 'button', label: '业务按钮乙', level: 'danger' }]
    const { el, manager } = await mountBl01Editor(
      {
        type: 'button-group',
        buttons: initialBody,
        btnLevel: 'brand-custom-level',
        vertical: false,
        themeCss: { keepToken: { fontSize: '17px' } },
        wrapperCustomStyle: { '.keep-me': { letterSpacing: '3px' } },
        unknownKeep: { flag: false, zero: 0, text: '' },
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: 'BG-CLICK|${event.context.nativeEvent.type}' }] },
          bizKeep: { actions: [{ actionType: 'toast', msg: 'KEEP' }] },
        },
      },
      { vamisEnv },
    )
    const m = manager()
    expect(m.schema.btnLevel).toBe('brand-custom-level')
    expect(m.canUndo).toBe(false)
    const groupEl = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-button-group]')!
    expect(groupEl().classList.contains('is-vertical')).toBe(false)

    await clickSwitch(el, 'vertical')
    expect(m.schema.vertical).toBe(true)
    expect(groupEl().classList.contains('is-vertical')).toBe(true)
    expect(m.schema.btnLevel).toBe('brand-custom-level')
    m.undo()
    await flush()
    expect(m.schema.vertical).toBe(false)
    expect(groupEl().classList.contains('is-vertical')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.vertical).toBe(true)

    await clickSwitch(el, 'tiled')
    expect(m.schema.tiled).toBe(true)
    expect(groupEl().classList.contains('is-tiled')).toBe(true)
    m.undo()
    await flush()
    expect('tiled' in m.schema).toBe(false)

    await chooseSelectOption(el, 'btnLevel', '危险')
    expect(m.schema.btnLevel).toBe('danger')
    m.undo()
    await flush()
    expect(m.schema.btnLevel).toBe('brand-custom-level')
    m.redo()
    await flush()
    expect(m.schema.btnLevel).toBe('danger')

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((item) => item.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'properties')

    const beforeClickSchema = JSON.parse(JSON.stringify(m.schema))
    const canvasNode = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node')!
    canvasNode.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('BG-CLICK|')).length).toBe(1), { timeout: 5000 })
    await flush(5)
    expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('BG-CLICK|'))).toHaveLength(1)
    expect(notify.mock.calls.some((c) => c[1] === 'BG-CLICK|click')).toBe(true)
    expect(m.schema).toEqual(beforeClickSchema)

    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Button level')
    expect(el.textContent).toContain('Buttons')
    expect(fieldItems(el, 'btnLevel')).toHaveLength(1)
    expect(m.schema.btnLevel).toBe('danger')
    expect(m.schema).toEqual(beforeClickSchema)
    vamisEnv.locale = 'zh-CN'
    await flush(8)
    expect(el.textContent).toContain('统一按钮样式')
    expect(m.schema).toEqual(beforeClickSchema)

    const bodyCard = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="body"]')
    expect(bodyCard).toBeTruthy()
    expect(bodyCard!.querySelector('[data-open-node-source]')?.getAttribute('data-source-entry')).toBe('available')
    const clean = cleanNodeSourceValue(m.schema) as Record<string, unknown>
    expect(clean.buttons).toEqual(initialBody)
    expect(clean.themeCss).toEqual({ keepToken: { fontSize: '17px' } })
    expect(clean.wrapperCustomStyle).toEqual({ '.keep-me': { letterSpacing: '3px' } })
    expect(clean.unknownKeep).toEqual({ flag: false, zero: 0, text: '' })
    expect((clean.onEvent as Record<string, unknown>).bizKeep).toEqual({ actions: [{ actionType: 'toast', msg: 'KEEP' }] })
  }, 45000)
})
