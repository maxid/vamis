import type { EditorManager, EditorNode } from './manager'

export interface BoxRect {
  top: number
  right: number
  bottom: number
  left: number
  width?: number
  height?: number
}

export interface ToolbarPlacementResult {
  visible: boolean
  left: number
  top: number
  maxWidth: number
  placement: 'top' | 'bottom'
}

export function getMoveAvailability(node: EditorNode): { canMoveUp: boolean; canMoveDown: boolean } {
  const collection = node.parent ? node.parent.schema[node.region || ''] : undefined
  const siblings = Array.isArray(collection) ? collection : []
  return {
    canMoveUp: !!node.parent && node.moveable && node.index > 0 && node.index < siblings.length,
    canMoveDown:
      !!node.parent && node.moveable && node.index >= 0 && node.index < siblings.length - 1,
  }
}

export function computeToolbarPlacement(options: {
  rect: BoxRect
  toolbar: { width: number; height: number }
  bounds: BoxRect
}): ToolbarPlacementResult {
  const { rect, toolbar, bounds } = options
  const availableWidth = Math.max(0, bounds.right - bounds.left)
  const width = Math.min(toolbar.width || availableWidth, availableWidth)
  const height = toolbar.height || 26
  const visible =
    availableWidth > 0 &&
    (rect.right ?? rect.left) >= bounds.left &&
    rect.left <= bounds.right &&
    (rect.bottom ?? rect.top) >= bounds.top &&
    rect.top <= bounds.bottom
  const left = Math.min(Math.max(rect.left, bounds.left), Math.max(bounds.left, bounds.right - width))
  const aboveTop = rect.top - height
  if (aboveTop >= bounds.top) {
    return { visible, left, top: aboveTop, maxWidth: availableWidth, placement: 'top' }
  }
  const belowTop = rect.bottom ?? rect.top
  if (belowTop + height <= bounds.bottom) {
    return { visible, left, top: belowTop, maxWidth: availableWidth, placement: 'bottom' }
  }
  const preferTop = rect.top - bounds.top > bounds.bottom - (rect.bottom ?? rect.top)
  const maxTop = Math.max(bounds.top, bounds.bottom - height)
  return {
    visible,
    left,
    top: Math.min(Math.max(bounds.top, aboveTop), maxTop),
    maxWidth: availableWidth,
    placement: preferTop ? 'top' : 'bottom',
  }
}

export function computeMenuPosition(
  anchor: { x: number; y: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  padding = 8,
): { x: number; y: number } {
  const maxX = Math.max(padding, viewport.width - size.width - padding)
  const maxY = Math.max(padding, viewport.height - size.height - padding)
  return {
    x: Math.min(Math.max(padding, anchor.x), maxX),
    y: Math.min(Math.max(padding, anchor.y), maxY),
  }
}

export function ancestorChain(node: EditorNode | undefined): EditorNode[] {
  const chain: EditorNode[] = []
  let current = node
  while (current) {
    chain.push(current)
    current = current.parent
  }
  return chain
}

export function findEditorNodeElement(
  root: ParentNode | null | undefined,
  id: string,
  path: string,
): HTMLElement | null {
  if (!root || typeof root.querySelectorAll !== 'function') return null
  if (id) {
    const byId = root.querySelectorAll<HTMLElement>('[data-editor-id]')
    for (const element of Array.from(byId)) {
      if (element.getAttribute('data-editor-id') === id) return element
    }
  }
  const byPath = root.querySelectorAll<HTMLElement>('[data-editor-path]')
  for (const element of Array.from(byPath)) {
    if (
      element.getAttribute('data-editor-path') === path &&
      !element.classList.contains('vamis-editor-region-placeholder-wrap')
    ) {
      return element
    }
  }
  return null
}

function nodeFromElement(
  target: unknown,
  manager: Pick<EditorManager, 'getNodeById' | 'getNodeByPath'>,
): EditorNode | undefined {
  if (!target || typeof (target as Element).closest !== 'function') return undefined
  const element = (target as Element).closest('[data-editor-id], [data-editor-path]')
  if (!element) return undefined
  const id = element.getAttribute('data-editor-id') || ''
  const path = element.getAttribute('data-editor-path')
  return (
    (id ? manager.getNodeById(id) : undefined) ||
    (path != null ? manager.getNodeByPath(path) : undefined)
  )
}

export function collectPointerChain(
  target: EventTarget | null | undefined,
  clientX: number | undefined,
  clientY: number | undefined,
  manager: Pick<EditorManager, 'getNodeById' | 'getNodeByPath'>,
  fallbackNode?: EditorNode,
): EditorNode[] {
  const targetDoc =
    (target as Node | null)?.nodeType === 9
      ? (target as unknown as Document)
      : (target as Node | null)?.ownerDocument
  let deepest = nodeFromElement(target, manager)

  if (
    targetDoc &&
    typeof targetDoc.elementsFromPoint === 'function' &&
    typeof clientX === 'number' &&
    typeof clientY === 'number' &&
    Number.isFinite(clientX) &&
    Number.isFinite(clientY)
  ) {
    const elements = targetDoc.elementsFromPoint(clientX, clientY)
    for (const element of elements) {
      const candidate = nodeFromElement(element, manager)
      if (candidate && candidate.info?.editable !== false) {
        deepest = candidate
        break
      }
    }
  }

  if (!deepest || deepest.info?.editable === false) deepest = fallbackNode
  return ancestorChain(deepest).filter((node) => node.info?.editable !== false)
}

export function resolveContextMenuNode(
  manager: Pick<EditorManager, 'activeNode'>,
  clickedNode: EditorNode,
  target: EventTarget | null | undefined,
): EditorNode {
  const active = manager.activeNode
  if (!active || active.id === clickedNode.id || !target || (target as Node).nodeType !== 1) return clickedNode
  const doc = (target as Node).ownerDocument
  const activeElement = findEditorNodeElement(doc, active.id, active.path)
  if (activeElement && typeof activeElement.contains === 'function' && activeElement.contains(target as Node)) {
    return active
  }
  return clickedNode
}

export function hostPointFromMouseEvent(event: MouseEvent): { x: number; y: number } {
  const view = (event.target as Node | null)?.ownerDocument?.defaultView
  const frameElement = view?.frameElement as HTMLElement | null | undefined
  if (frameElement && typeof frameElement.getBoundingClientRect === 'function') {
    const frameRect = frameElement.getBoundingClientRect()
    const width = frameElement.clientWidth || frameRect.width || 1
    const height = frameElement.clientHeight || frameRect.height || 1
    const scaleX = frameRect.width / width || 1
    const scaleY = frameRect.height / height || 1
    return {
      x: frameRect.left + event.clientX * scaleX,
      y: frameRect.top + event.clientY * scaleY,
    }
  }
  return { x: event.clientX, y: event.clientY }
}
