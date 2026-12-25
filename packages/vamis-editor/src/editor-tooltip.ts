import { isEditorBlockingOverlayOpen } from './editor-overlay'

export interface TooltipPositionSize {
  width: number
  height: number
}

export function computeEditorTooltipPosition(
  rect: { left: number; top: number; right: number; bottom: number; width: number; height: number },
  tip: TooltipPositionSize,
  placement = 'bottom',
  viewport = { width: 1024, height: 768 },
): { left: number; top: number } {
  const width = tip.width || 80
  const height = tip.height || 28
  const pos = placement || 'bottom'
  let left = rect.left + rect.width / 2 - width / 2
  let top = rect.bottom + 4
  if (pos === 'right') {
    left = rect.right + 8
    top = rect.top + rect.height / 2 - height / 2
  } else if (pos === 'left') {
    left = rect.left - width - 8
    top = rect.top + rect.height / 2 - height / 2
  } else if (pos === 'top' || (pos === 'bottom' && top + height > viewport.height - 4 && rect.top - height - 4 >= 4)) {
    top = rect.top - height - 4
  }
  left = Math.min(Math.max(4, left), Math.max(4, viewport.width - width - 4))
  top = Math.min(Math.max(4, top), Math.max(4, viewport.height - height - 4))
  return { left, top }
}

const TIP_SELECTOR = '[data-tooltip][data-editor-tip]'

export class EditorTooltipController {
  private timer: ReturnType<typeof setTimeout> | null = null
  private trigger: HTMLElement | null = null
  private tipEl: HTMLElement | null = null
  private previousDescribedBy: string | null = null

  constructor(private readonly doc: Document) {}

  private onPointerOver = (event: Event) => {
    const trigger = this.findTrigger(event.target)
    if (!trigger || trigger === this.trigger) return
    this.scheduleShow(trigger, false)
  }

  private onPointerOut = (event: PointerEvent | MouseEvent) => {
    if (!this.trigger) return
    const related = event.relatedTarget as Node | null
    if (related && this.trigger.contains(related)) return
    this.hide()
  }

  private onFocusIn = (event: FocusEvent) => {
    const trigger = this.findTrigger(event.target)
    if (trigger) this.scheduleShow(trigger, true)
  }

  private onFocusOut = (event: FocusEvent) => {
    if (!this.trigger) return
    const related = event.relatedTarget as Node | null
    if (related && this.trigger.contains(related)) return
    this.hide()
  }

  private onPointerDown = () => this.hide()
  private onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') this.hide()
  }
  private onScroll = () => this.hide()

  attach(): () => void {
    this.doc.addEventListener('pointerover', this.onPointerOver, true)
    this.doc.addEventListener('pointerout', this.onPointerOut, true)
    this.doc.addEventListener('focusin', this.onFocusIn, true)
    this.doc.addEventListener('focusout', this.onFocusOut, true)
    this.doc.addEventListener('pointerdown', this.onPointerDown, true)
    this.doc.addEventListener('keydown', this.onKeydown, true)
    this.doc.addEventListener('scroll', this.onScroll, true)
    return () => this.destroy()
  }

  private findTrigger(target: EventTarget | null): HTMLElement | null {
    if (!target || (target as Element).nodeType !== 1) return null
    const el = (target as Element).closest<HTMLElement>(TIP_SELECTOR)
    return el && (el.getAttribute('data-tooltip') || '').trim() ? el : null
  }

  private scheduleShow(trigger: HTMLElement, immediate: boolean) {
    this.clearTimer()
    this.removeTip()
    this.trigger = trigger
    if (immediate) {
      this.show(trigger)
      return
    }
    this.timer = setTimeout(() => {
      this.timer = null
      if (this.trigger === trigger) this.show(trigger)
    }, 100)
  }

  private show(trigger: HTMLElement) {
    const text = (trigger.getAttribute('data-tooltip') || '').trim()
    if (!text || !this.doc.body || isEditorBlockingOverlayOpen(this.doc)) return
    const tip = this.doc.createElement('div')
    tip.className = 'vamis-editor-dark-tooltip'
    tip.setAttribute('role', 'tooltip')
    tip.id = `vamis-editor-tooltip-${Math.random().toString(36).slice(2, 9)}`
    tip.textContent = text
    this.doc.body.appendChild(tip)
    this.tipEl = tip
    this.previousDescribedBy = trigger.getAttribute('aria-describedby')
    trigger.setAttribute('aria-describedby', tip.id)

    const rect = trigger.getBoundingClientRect()
    const tipRect = tip.getBoundingClientRect()
    const pos = computeEditorTooltipPosition(
      rect,
      { width: tipRect.width || tip.offsetWidth || 80, height: tipRect.height || tip.offsetHeight || 28 },
      trigger.getAttribute('data-position') || 'bottom',
      { width: this.doc.defaultView?.innerWidth || window.innerWidth, height: this.doc.defaultView?.innerHeight || window.innerHeight },
    )
    tip.style.left = `${pos.left}px`
    tip.style.top = `${pos.top}px`
  }

  private clearTimer() {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }

  private removeTip() {
    if (this.trigger) {
      if (this.previousDescribedBy) this.trigger.setAttribute('aria-describedby', this.previousDescribedBy)
      else this.trigger.removeAttribute('aria-describedby')
    }
    this.previousDescribedBy = null
    this.tipEl?.remove()
    this.tipEl = null
  }

  hide() {
    this.clearTimer()
    this.removeTip()
    this.trigger = null
  }

  destroy() {
    this.hide()
    this.doc.removeEventListener('pointerover', this.onPointerOver, true)
    this.doc.removeEventListener('pointerout', this.onPointerOut, true)
    this.doc.removeEventListener('focusin', this.onFocusIn, true)
    this.doc.removeEventListener('focusout', this.onFocusOut, true)
    this.doc.removeEventListener('pointerdown', this.onPointerDown, true)
    this.doc.removeEventListener('keydown', this.onKeydown, true)
    this.doc.removeEventListener('scroll', this.onScroll, true)
  }
}
