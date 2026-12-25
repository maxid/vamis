// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EditorTooltipController, computeEditorTooltipPosition } from './editor-tooltip'

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('editor dark tooltip', () => {
  it('computes bottom, right and top-flip placements inside viewport bounds', () => {
    const rect = { left: 100, top: 200, right: 130, bottom: 224, width: 30, height: 24 }
    const bottom = computeEditorTooltipPosition(rect, { width: 80, height: 26 }, 'bottom')
    expect(bottom.top).toBe(228)
    expect(bottom.left).toBe(75)
    const right = computeEditorTooltipPosition(rect, { width: 80, height: 26 }, 'right')
    expect(right.left).toBe(138)
    const flipped = computeEditorTooltipPosition(
      { ...rect, bottom: 760, top: 736 },
      { width: 80, height: 26 },
      'bottom',
      { width: 800, height: 768 },
    )
    expect(flipped.top).toBe(706)
  })

  it('keeps one singleton tooltip, switches text and supports focus and keyboard dismissal', () => {
    vi.useFakeTimers()
    const a = document.createElement('button')
    a.setAttribute('data-tooltip', '上下文数据')
    a.setAttribute('data-position', 'bottom')
    a.setAttribute('data-editor-tip', '')
    a.getBoundingClientRect = () => ({ left: 100, top: 100, right: 130, bottom: 124, width: 30, height: 24 }) as DOMRect
    const b = document.createElement('button')
    b.setAttribute('data-tooltip', '删除')
    b.setAttribute('data-editor-tip', '')
    b.getBoundingClientRect = () => ({ left: 150, top: 100, right: 170, bottom: 124, width: 20, height: 24 }) as DOMRect
    document.body.append(a, b)
    const controller = new EditorTooltipController(document)
    const detach = controller.attach()

    a.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
    vi.advanceTimersByTime(120)
    const tips = () => document.querySelectorAll('.vamis-editor-dark-tooltip')
    expect(tips()).toHaveLength(1)
    expect(tips()[0].textContent).toBe('上下文数据')
    expect(a.getAttribute('aria-describedby')).toBe(tips()[0].id)

    b.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
    vi.advanceTimersByTime(120)
    expect(tips()).toHaveLength(1)
    expect(tips()[0].textContent).toBe('删除')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(tips()).toHaveLength(0)
    expect(b.hasAttribute('aria-describedby')).toBe(false)

    b.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(tips()).toHaveLength(1)
    document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(tips()).toHaveLength(0)

    detach()
  })
})
