// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { clickSwitch, fieldItems, flush, mountBl01Editor, openEventMenuNamesAndLabels, setInputValue, switchRightTab } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-signature full VamisEditor path', () => {
  beforeEach(() => {
    const ctx = {
      setTransform() {}, clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, stroke() {},
      fillStyle: '', strokeStyle: '', lineWidth: 2, lineCap: 'round', lineJoin: 'round',
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,ED')
  })
  afterEach(() => { vi.restoreAllMocks() })

  it('toggles embed via switch with visibleOn field swap and canvas trigger update, writes width integer to canvas px with undo/redo', async () => {
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'input-signature', name: 'sig', width: 400, height: 180, embed: false, ebmedCancelLabel: '业务取消' }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const canvas = () => el.querySelector<HTMLCanvasElement>('[data-editor-canvas] .vamis-signature__canvas')

    expect(canvas()).toBeTruthy()
    expect(canvas()!.style.width).toBe('400px')
    expect(fieldItems(el, 'confirmBtnLabel').length).toBe(1)
    expect(fieldItems(el, 'embedConfirmLabel').length).toBe(0)

    await clickSwitch(el, 'embed')
    expect(node().embed).toBe(true)
    await flush(4)
    expect(el.querySelector('[data-editor-canvas] .vamis-signature--embed')).toBeTruthy()
    expect(fieldItems(el, 'confirmBtnLabel').length).toBe(0)
    expect(fieldItems(el, 'embedConfirmLabel').length).toBe(1)
    m.undo()
    await flush(4)
    expect(node().embed).toBe(false)
    expect(canvas()).toBeTruthy()

    await setInputValue(fieldItems(el, 'width')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!, '480')
    expect(node().width).toBe(480)
    expect(canvas()!.style.width).toBe('480px')
    m.undo()
    await flush(4)
    expect(node().width).toBe(400)
    expect(canvas()!.style.width).toBe('400px')

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 90000)
})
