export const IFRAME_BODY_LOCK_STYLE_ATTR = 'data-vamis-iframe-body-lock'
export const IFRAME_BODY_LOCK_STYLE_CSS = 'html body { pointer-events: auto !important; }'

export function shouldUnlockHostBodyPointerEvents(
  iframeBodyInlinePointerEvents: string | undefined | null,
): boolean {
  return iframeBodyInlinePointerEvents === 'none'
}

export function syncIframeHostBodyLock(
  iframeBody: { style?: { pointerEvents?: string } } | null | undefined,
  hostDoc: Document | null | undefined,
): void {
  if (!hostDoc || !hostDoc.head) return
  const existing = hostDoc.querySelector<HTMLStyleElement>(`style[${IFRAME_BODY_LOCK_STYLE_ATTR}]`)
  if (shouldUnlockHostBodyPointerEvents(iframeBody?.style?.pointerEvents)) {
    if (existing) return
    const style = hostDoc.createElement('style')
    style.setAttribute(IFRAME_BODY_LOCK_STYLE_ATTR, '')
    style.textContent = IFRAME_BODY_LOCK_STYLE_CSS
    hostDoc.head.appendChild(style)
  } else {
    existing?.remove()
  }
}

interface CreatedHostStyle {
  textContent: string
  setAttribute: (key: string, value: string) => void
  remove?: () => void
}

export function createIframeHostBodyLockSync(deps: {
  getIframeBodyStyle: () => { pointerEvents?: string } | undefined
  getHostStyle: () => { textContent?: string | null; remove?: () => void } | null
  createHostStyle: () => { textContent: string; setAttribute: (k: string, v: string) => void }
  appendHostStyle: (el: unknown) => void
}) {
  let created: CreatedHostStyle | null = null

  return {
    sync() {
      const shouldUnlock = shouldUnlockHostBodyPointerEvents(deps.getIframeBodyStyle()?.pointerEvents)
      if (shouldUnlock) {
        if (created) return
        const style = deps.createHostStyle() as CreatedHostStyle
        style.setAttribute(IFRAME_BODY_LOCK_STYLE_ATTR, '')
        style.textContent = IFRAME_BODY_LOCK_STYLE_CSS
        deps.appendHostStyle(style)
        created = style
      } else if (created) {
        created.remove?.()
        created = null
      }
    },
    stop() {
      created?.remove?.()
      created = null
    },
  }
}

export function attachIframeHostBodyLock(
  doc: Document,
  hostDoc: Document,
): { stop(): void } {
  const instance = createIframeHostBodyLockSync({
    getIframeBodyStyle: () => doc.body?.style,
    getHostStyle: () => hostDoc.querySelector(`style[${IFRAME_BODY_LOCK_STYLE_ATTR}]`),
    createHostStyle: () => {
      const style = hostDoc.createElement('style')
      style.setAttribute(IFRAME_BODY_LOCK_STYLE_ATTR, '')
      style.textContent = IFRAME_BODY_LOCK_STYLE_CSS
      return style
    },
    appendHostStyle: (el) => {
      hostDoc.head?.appendChild(el as HTMLStyleElement)
    },
  })

  const observer = new MutationObserver(() => instance.sync())
  if (doc.body) {
    observer.observe(doc.body, {
      attributes: true,
      attributeFilter: ['style'],
      childList: true,
      subtree: true,
    })
  }
  instance.sync()
  const timer = setInterval(() => instance.sync(), 100)

  return {
    stop() {
      observer.disconnect()
      clearInterval(timer)
      instance.stop()
    },
  }
}
