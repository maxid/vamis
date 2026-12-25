// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import {
  EDITOR_MODAL_BODY_CLASS,
  EditorOverlayLayerController,
  isEditorBlockingOverlayOpen,
} from './editor-overlay'
import { EditorTooltipController } from './editor-tooltip'

const disposers: Array<() => void> = []

afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
  document.body.className = ''
  document.body.innerHTML = ''
})

function mountOverlay(slot: 'sheet-overlay' | 'dialog-overlay') {
  const el = document.createElement('div')
  el.setAttribute('data-slot', slot)
  el.setAttribute('data-state', 'open')
  document.body.appendChild(el)
  return el
}

async function flushObserver() {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('editor blocking overlay layer state', () => {
  it('detects only open Dialog/Sheet overlays, ignoring closed or non-modal nodes', () => {
    expect(isEditorBlockingOverlayOpen(document)).toBe(false)
    const popover = document.createElement('div')
    popover.setAttribute('data-slot', 'popover-content')
    popover.setAttribute('data-state', 'open')
    document.body.appendChild(popover)
    expect(isEditorBlockingOverlayOpen(document)).toBe(false)

    const sheet = mountOverlay('sheet-overlay')
    expect(isEditorBlockingOverlayOpen(document)).toBe(true)
    sheet.setAttribute('data-state', 'closed')
    expect(isEditorBlockingOverlayOpen(document)).toBe(false)

    mountOverlay('dialog-overlay')
    expect(isEditorBlockingOverlayOpen(document)).toBe(true)
  })

  it('toggles body marker across continuous open, switch and close, and cleans up on detach', async () => {
    const controller = new EditorOverlayLayerController(document)
    disposers.push(controller.attach())
    expect(document.body.classList.contains(EDITOR_MODAL_BODY_CLASS)).toBe(false)

    const first = mountOverlay('sheet-overlay')
    await flushObserver()
    expect(document.body.classList.contains(EDITOR_MODAL_BODY_CLASS)).toBe(true)

    // continuous insert keeps drawer open: state must remain stable
    await flushObserver()
    expect(document.body.classList.contains(EDITOR_MODAL_BODY_CLASS)).toBe(true)

    // drawer A closes while scaffold dialog B opens in same tick
    first.remove()
    mountOverlay('dialog-overlay')
    await flushObserver()
    expect(document.body.classList.contains(EDITOR_MODAL_BODY_CLASS)).toBe(true)

    document.body.querySelectorAll('[data-slot]').forEach((el) => el.setAttribute('data-state', 'closed'))
    await flushObserver()
    expect(document.body.classList.contains(EDITOR_MODAL_BODY_CLASS)).toBe(false)

    mountOverlay('sheet-overlay')
    await flushObserver()
    expect(document.body.classList.contains(EDITOR_MODAL_BODY_CLASS)).toBe(true)

    controller.detach()
    expect(document.body.classList.contains(EDITOR_MODAL_BODY_CLASS)).toBe(false)
    mountOverlay('sheet-overlay')
    await flushObserver()
    expect(document.body.classList.contains(EDITOR_MODAL_BODY_CLASS)).toBe(false)
  })

  it('suppresses editor dark tooltip while a blocking overlay is open and restores afterwards', () => {
    const trigger = document.createElement('button')
    trigger.setAttribute('data-tooltip', '插入')
    trigger.setAttribute('data-editor-tip', '')
    document.body.appendChild(trigger)

    const tooltip = new EditorTooltipController(document)
    disposers.push(tooltip.attach())

    const overlay = mountOverlay('sheet-overlay')
    trigger.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(document.querySelector('.vamis-editor-dark-tooltip')).toBeNull()

    tooltip.hide()
    overlay.remove()
    trigger.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(document.querySelector('.vamis-editor-dark-tooltip')).not.toBeNull()
  })
})
