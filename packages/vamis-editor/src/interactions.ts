import type { TranslateFn } from '@maxid-open/vamis-core'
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
  const aboveTop = rect.top - height + 2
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
  let cursor = (target as Element).closest<HTMLElement>('[data-editor-id], [data-editor-path]')
  while (cursor) {
    const placeholder =
      cursor.classList.contains('vamis-editor-region-placeholder-wrap') ||
      cursor.getAttribute('data-editor-placeholder') === 'true'
    if (!placeholder) {
      const id = cursor.getAttribute('data-editor-id') || ''
      const path = cursor.getAttribute('data-editor-path')
      const node =
        (id ? manager.getNodeById(id) : undefined) ||
        (path != null ? manager.getNodeByPath(path) : undefined)
      if (node) return node
    }
    cursor = cursor.parentElement?.closest<HTMLElement>('[data-editor-id], [data-editor-path]') || null
  }
  return undefined
}

function isEditableLevelNode(node: EditorNode | undefined): node is EditorNode {
  return (
    !!node &&
    node.info?.editable !== false &&
    !(node as EditorNode & { isRegion?: boolean }).isRegion &&
    !node.schema?.__editorPlaceholder
  )
}

function chainFromElements(
  elements: Element[],
  manager: Pick<EditorManager, 'getNodeById' | 'getNodeByPath'>,
): EditorNode[] {
  const nodes: EditorNode[] = []
  const seen = new Set<string>()
  for (const element of elements) {
    const candidate = nodeFromElement(element, manager)
    if (!isEditableLevelNode(candidate) || seen.has(candidate.id)) continue
    seen.add(candidate.id)
    nodes.push(candidate)
  }
  return nodes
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
  const targetNode = nodeFromElement(target, manager)
  const fallback =
    (isEditableLevelNode(targetNode) ? targetNode : undefined) ||
    (isEditableLevelNode(fallbackNode) ? fallbackNode : undefined)

  if (
    targetDoc &&
    typeof targetDoc.elementsFromPoint === 'function' &&
    typeof clientX === 'number' &&
    typeof clientY === 'number' &&
    Number.isFinite(clientX) &&
    Number.isFinite(clientY)
  ) {
    const rawNodes = chainFromElements(targetDoc.elementsFromPoint(clientX, clientY), manager)
    const frame = targetDoc.defaultView?.frameElement as HTMLIFrameElement | null | undefined
    if (frame && typeof frame.getBoundingClientRect === 'function') {
      const frameRect = frame.getBoundingClientRect()
      const scaleX = frameRect.width / (frame.clientWidth || frameRect.width || 1) || 1
      const scaleY = frameRect.height / (frame.clientHeight || frameRect.height || 1) || 1
      const localX = (clientX - frameRect.left) / scaleX
      const localY = (clientY - frameRect.top) / scaleY
      const hasExpected = (nodes: EditorNode[]) =>
        nodes.some((node) => node.id === (targetNode?.id || fallback?.id))
      const clientWidth = targetDoc.documentElement?.clientWidth || 0
      if (!hasExpected(rawNodes) || (clientWidth > 0 && clientX > clientWidth)) {
        const convertedNodes = chainFromElements(targetDoc.elementsFromPoint(localX, localY), manager)
        if (convertedNodes.length && (!rawNodes.length || hasExpected(convertedNodes))) {
          return convertedNodes
        }
      }
    }
    if (rawNodes.length) return rawNodes
  }

  return ancestorChain(fallback).filter(isEditableLevelNode)
}

export function breadcrumbSiblings(node: EditorNode | undefined): EditorNode[] {
  if (!node?.parent) return []
  const seen = new Set<string>()
  const siblings: EditorNode[] = []
  for (const child of node.parent.children || []) {
    if (child.schema?.__editorPlaceholder) continue
    if (node.region && child.region !== node.region) continue
    if (seen.has(child.id)) continue
    seen.add(child.id)
    siblings.push(child)
  }
  return siblings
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

export function hostPointFromMouseEvent(event: MouseEvent | DragEvent): { x: number; y: number } {
  const rawTarget = event.target as Node | null
  const doc = rawTarget?.nodeType === 9 ? (rawTarget as unknown as Document) : rawTarget?.ownerDocument
  const view = doc?.defaultView || (event.view as Window | null)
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

export interface LeftRailItem {
  key: 'components' | 'globals' | 'outline' | 'source'
  icon: string
  tooltip: string
}

export const EDITOR_LEFT_RAIL_ITEMS: LeftRailItem[] = [
  { key: 'components', icon: 'editor-renderer', tooltip: '组件' },
  { key: 'globals', icon: 'global-var', tooltip: '全局变量' },
  { key: 'outline', icon: 'editor-outline', tooltip: '大纲' },
  { key: 'source', icon: 'editor-code', tooltip: '代码' },
]

export function editorNodeLabel(
  node: Pick<EditorNode, 'label' | 'info' | 'type' | 'schema' | 'region'>,
): string {
  if (node.region === 'columns' && node.label) return node.label
  const instanceLabel =
    node.schema && typeof node.schema.label === 'string' ? node.schema.label.trim() : ''
  if (instanceLabel) return instanceLabel
  if (!node.schema && node.label) return node.label
  return node.info?.name || node.label || node.type || ''
}

const TOOLBAR_BUTTON_TYPES = new Set(['button', 'submit', 'reset'])

const TOOLBAR_TYPE_NAMES: Record<string, string> = {
  button: '按钮',
  submit: '提交',
  reset: '重置',
}

export function toolbarNodeLabel(node: Pick<EditorNode, 'label' | 'info' | 'type' | 'schema' | 'region'>): string {
  if (node.region === 'columns' && node.label) return node.label
  const type = String(node.type || node.schema?.type || '')
  const pluginName = typeof node.info?.name === 'string' ? node.info.name.trim() : ''
  if (TOOLBAR_BUTTON_TYPES.has(type)) {
    const instanceLabel = typeof node.schema?.label === 'string' ? node.schema.label.trim() : ''
    return instanceLabel || TOOLBAR_TYPE_NAMES[type] || pluginName || type
  }
  if (pluginName && pluginName !== type) return pluginName
  return TOOLBAR_TYPE_NAMES[type] || pluginName || type
}

export const TPL_WRAPPER_FORMAT_OPTIONS = [
  { label: '普通文字', value: 'plain-text' },
  { label: '段落', value: 'p' },
  { label: '一级标题', value: 'h1' },
  { label: '二级标题', value: 'h2' },
  { label: '三级标题', value: 'h3' },
  { label: '四级标题', value: 'h4' },
  { label: '五级标题', value: 'h5' },
  { label: '六级标题', value: 'h6' },
  { label: '富文本', value: 'rich-text' },
] as const

const TPL_FORMAT_LABEL_KEYS: Record<string, string> = {
  'plain-text': 'Editor.quickEdit.formatPlainText',
  p: 'Editor.quickEdit.formatParagraph',
  h1: 'Editor.quickEdit.formatH1',
  h2: 'Editor.quickEdit.formatH2',
  h3: 'Editor.quickEdit.formatH3',
  h4: 'Editor.quickEdit.formatH4',
  h5: 'Editor.quickEdit.formatH5',
  h6: 'Editor.quickEdit.formatH6',
  'rich-text': 'Editor.quickEdit.formatRichText',
}

export function localizeTplWrapperFormatOptions(translate: TranslateFn) {
  return TPL_WRAPPER_FORMAT_OPTIONS.map((item) => ({
    ...item,
    label: translate(TPL_FORMAT_LABEL_KEYS[item.value]),
  }))
}

const TPL_FORMAT_MODEL_VALUES = new Set<string>(TPL_WRAPPER_FORMAT_OPTIONS.map((item) => item.value))

export function tplWrapperFormatModel(wrapperComponent: unknown): string {
  if (wrapperComponent === undefined || wrapperComponent === 'rich-text') return 'rich-text'
  if (wrapperComponent === '' || wrapperComponent === 'plain-text') return 'plain-text'
  if (typeof wrapperComponent === 'string' && TPL_FORMAT_MODEL_VALUES.has(wrapperComponent)) {
    return wrapperComponent
  }
  return 'plain-text'
}

export function tplWrapperFormatValue(modelValue: unknown): string | undefined {
  if (modelValue === 'rich-text' || modelValue == null) return undefined
  if (modelValue === 'plain-text') return ''
  if (typeof modelValue === 'string' && TPL_FORMAT_MODEL_VALUES.has(modelValue)) return modelValue
  return undefined
}

export function isTplRichContentMode(wrapperComponent: unknown): boolean {
  return wrapperComponent === undefined || wrapperComponent === 'rich-text'
}

export function computeQuickEditPopoverPosition(options: {
  anchor: BoxRect
  popover: { width: number; height: number }
  viewport: { width: number; height: number }
  offset?: number
}): { left: number; top: number; placement: 'top' | 'bottom' } {
  const { anchor, popover, viewport, offset = 4 } = options
  const width = Math.min(popover.width || 445, Math.max(0, viewport.width - 16))
  const height = popover.height || 0
  const left = Math.min(Math.max(8, anchor.left), Math.max(8, viewport.width - width - 8))
  const belowTop = anchor.bottom + offset
  const aboveTop = anchor.top - height - offset
  if (belowTop + height <= viewport.height - 8 || aboveTop < 8) {
    return {
      left,
      top: belowTop + height > viewport.height - 8 ? Math.max(8, viewport.height - height - 8) : belowTop,
      placement: 'bottom',
    }
  }
  return { left, top: aboveTop, placement: 'top' }
}

export interface DropBoxRect {
  left: number
  top: number
  width: number
  height: number
}

export interface DropSiblingEntry {
  id: string
  path: string
  region?: string
  rect: DropBoxRect
}

export interface DropInsertionResult {
  position: 'before' | 'after' | 'inside'
  beforeId: string | undefined
  afterId: string | undefined
  indicatorRect: { left: number; top: number; width: number }
}

export function computeSiblingInsertion(
  siblings: DropSiblingEntry[],
  point: { x: number; y: number },
  containerRect?: DropBoxRect,
): DropInsertionResult {
  const valid = siblings
    .filter((item) => item.rect && item.rect.width > 0 && item.rect.height > 0)
    .slice()
    .sort((a, b) => (a.rect.top - b.rect.top) || (a.rect.left - b.rect.left))
  if (!valid.length) {
    const base = containerRect || { left: point.x, top: point.y, width: 200, height: 40 }
    return {
      position: 'inside',
      beforeId: undefined,
      afterId: undefined,
      indicatorRect: {
        left: base.left + 8,
        top: base.top + 12,
        width: Math.max(40, base.width - 16),
      },
    }
  }

  for (let i = 0; i < valid.length; i++) {
    const item = valid[i]
    const midY = item.rect.top + item.rect.height / 2
    if (point.y < midY) {
      return {
        position: i === 0 ? 'before' : 'after',
        beforeId: item.id,
        afterId: i > 0 ? valid[i - 1].id : undefined,
        indicatorRect: {
          left: item.rect.left,
          top: item.rect.top - 1.5,
          width: item.rect.width,
        },
      }
    }
  }
  const last = valid[valid.length - 1]
  return {
    position: 'after',
    beforeId: undefined,
    afterId: last.id,
    indicatorRect: {
      left: last.rect.left,
      top: last.rect.top + last.rect.height - 1.5,
      width: last.rect.width,
    },
  }
}

const DROP_REGION_FALLBACK_LABELS: Record<string, string> = {
  body: '内容区',
  aside: '边栏',
  toolbar: '工具栏',
  header: '标题栏',
  actions: '操作区',
  buttons: '按钮组',
  items: '子项',
  footer: '底部区域',
}

export interface DropRegionRow {
  key: string
  nodeId: string
  nodePath: string
  region: string
  regionLabel: string
  label: string
}

interface DropRowHost {
  id: string
  path: string
  type: string
  label: string
  schema: EditorNode['schema']
  info?: EditorNode['info']
  children?: DropRowHost[]
}

function isSubPath(path: string, ancestorPath: string): boolean {
  if (!ancestorPath) return true
  return path === ancestorPath || path.startsWith(`${ancestorPath}.`)
}

export function buildDropRegionRows(
  root: DropRowHost | undefined | null,
  options: { excludeId?: string | null; excludePath?: string | null } = {},
): DropRegionRow[] {
  if (!root) return []
  const rows: DropRegionRow[] = []
  const visit = (node: DropRowHost) => {
    if (
      (options.excludeId && node.id === options.excludeId) ||
      (options.excludePath != null && options.excludePath !== '' && isSubPath(node.path, options.excludePath))
    ) {
      return
    }
    const visibleRegions = (node.info?.regions || []).filter(
      (region) =>
        region.key !== 'columns' &&
        region.key !== 'tabs' &&
        region.key !== 'header' &&
        !region.hiddenOn?.(node.schema),
    )
    if (visibleRegions.length) {
      const hostLabel = node.info?.name || node.label || node.type
      for (const region of visibleRegions) {
        const fallback = DROP_REGION_FALLBACK_LABELS[region.key] || region.key
        const rawRegionLabel = region.label || ''
        const hasLatinOnly = /^[a-zA-Z0-9_-]+$/.test(rawRegionLabel)
        const regionLabel = !rawRegionLabel || (hasLatinOnly && rawRegionLabel === region.key)
          ? fallback
          : rawRegionLabel
        rows.push({
          key: `${node.id}:${region.key}`,
          nodeId: node.id,
          nodePath: node.path,
          region: region.key,
          regionLabel,
          label: visibleRegions.length === 1 ? hostLabel : `(${hostLabel})${regionLabel}`,
        })
      }
    }
    for (const child of node.children || []) visit(child)
  }
  visit(root)
  return rows
}
