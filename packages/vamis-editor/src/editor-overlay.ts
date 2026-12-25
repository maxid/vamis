export const EDITOR_MODAL_BODY_CLASS = 'vamis-editor-modal-open'

const BLOCKING_OVERLAY_SELECTOR = [
  '[data-slot="dialog-overlay"][data-state="open"]',
  '[data-slot="sheet-overlay"][data-state="open"]',
].join(', ')

export function isEditorBlockingOverlayOpen(doc: Document): boolean {
  return doc.querySelector(BLOCKING_OVERLAY_SELECTOR) !== null
}

export class EditorOverlayLayerController {
  private observer: MutationObserver | null = null

  constructor(private readonly doc: Document) {}

  isOpen(): boolean {
    return isEditorBlockingOverlayOpen(this.doc)
  }

  sync(): boolean {
    const open = this.isOpen()
    this.doc.body?.classList.toggle(EDITOR_MODAL_BODY_CLASS, open)
    return open
  }

  attach(): () => void {
    this.detach()
    this.sync()
    if (typeof MutationObserver !== 'undefined' && this.doc.body) {
      this.observer = new MutationObserver(() => this.sync())
      this.observer.observe(this.doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-state'],
      })
    }
    return () => this.detach()
  }

  detach(): void {
    this.observer?.disconnect()
    this.observer = null
    this.doc.body?.classList.remove(EDITOR_MODAL_BODY_CLASS)
  }
}
