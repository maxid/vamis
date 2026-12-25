import type { PlainRect } from './region-highlight'

export function isPlaceholderElement(el: Element): boolean {
  return (
    el.classList.contains('vamis-editor-region-placeholder-wrap') ||
    el.getAttribute('data-editor-placeholder') === 'true'
  )
}

/** 只匹配真实节点的宿主元素，跳过共享父 path 的占位 wrapper。 */
export function findOverlayNodeElement(
  root: ParentNode | null | undefined,
  path: string,
  id?: string,
): HTMLElement | null {
  if (!root || typeof root.querySelectorAll !== 'function') return null
  if (id) {
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-editor-id]'))) {
      if (el.getAttribute('data-editor-id') === id && !isPlaceholderElement(el)) return el
    }
  }
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-editor-path]'))) {
    if (el.getAttribute('data-editor-path') === path && !isPlaceholderElement(el)) return el
  }
  return null
}

/** hover 在占位上时向上归一到宿主节点 path，避免把占位本身当成选中目标。 */
export function resolveOverlayHoverPath(target: Element | null | undefined): string | null {
  let el = target?.closest?.('[data-editor-path]') || null
  while (el) {
    if (!isPlaceholderElement(el)) return el.getAttribute('data-editor-path')
    el = el.parentElement?.closest?.('[data-editor-path]') || null
  }
  return null
}

export function shouldRenderHoverOverlay(
  hoverPath: string | null | undefined,
  selectedPath: string | null | undefined,
): boolean {
  return hoverPath != null && hoverPath !== selectedPath
}

export function toHostViewportRect(
  rect: PlainRect,
  iframeRect?: { left: number; top: number; width: number; height: number; clientWidth?: number; clientHeight?: number } | null,
): PlainRect {
  if (!iframeRect) return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
  const scaleX = iframeRect.width / (iframeRect.clientWidth || iframeRect.width || 1) || 1
  const scaleY = iframeRect.height / (iframeRect.clientHeight || iframeRect.height || 1) || 1
  return {
    left: iframeRect.left + rect.left * scaleX,
    top: iframeRect.top + rect.top * scaleY,
    width: rect.width * scaleX,
    height: rect.height * scaleY,
  }
}
