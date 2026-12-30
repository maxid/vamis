import { childCollections, ensureArray, joinPath, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import type { ChildCollectionResolver } from './child-collections'
import type { EditorManager, EditorNode } from './manager'
import { REGION_LABELS } from './tree'

export interface RegionPlaceholder {
  path: string
  region: string
  label: string
}

interface PlaceholderManager {
  getNodeByPath(path: string): EditorNode | undefined
}

const PLACEHOLDER_REGIONS = new Set(['body', 'items', 'buttons'])
const PAGE_REGION_KEYS = ['body', 'toolbar', 'aside', 'header'] as const

export interface RegionActivationContext {
  activePath?: string | null
  dropPath?: string | null
}

export function normalizePageRegions(value: unknown): string[] | null {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value === 'string' && value.trim()) {
    return value.split(',').map((item) => item.trim()).filter(Boolean)
  }
  return null
}

function placeholderHtml(label: string, region: string, pageRegion = false, ownerType = ''): string {
  const safe = label.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
  const modifier = pageRegion ? ' vamis-editor-page-region-placeholder' : ''
  const height = placeholderHeight(ownerType, region)
  const style = pageRegion
    ? ''
    : ` style="width:100%;box-sizing:border-box;margin:0;padding:0;display:flex;align-items:center;justify-content:center;${
        height ? `height:${height}px;min-height:${height}px;` : ''
      }"`
  return `<div class="vamis-editor-region-placeholder${modifier}" data-editor-region="${region}"${style}>${safe}</div>`
}

function placeholderHeight(ownerType: string, region: string): number | undefined {
  if (!ownerType || ownerType === 'page') return undefined
  if (region === 'toolbar' && ownerType === 'tabs') return 34
  if (region === 'body') {
    if (ownerType === 'container') return 34
    if (ownerType === 'collapse') return 20
    return 23
  }
  if (region === 'items') return 23
  return undefined
}

const REGION_LABEL_TRANSLATE_KEYS: Record<string, string> = {
  body: 'Editor.region.body',
  aside: 'Editor.region.aside',
  toolbar: 'Editor.region.toolbar',
  actions: 'Editor.region.actions',
  header: 'Editor.region.header',
  items: 'Editor.region.items',
  columns: 'Editor.region.columns',
  tabs: 'Editor.region.tabs',
  steps: 'Editor.region.steps',
  filter: 'Editor.region.filter',
}

function translatedLabel(translate: TranslateFn | undefined, key: string, fallback: string): string {
  return translate ? translate(key) : fallback
}

function fallbackRegionLabel(regionKey: string, translate?: TranslateFn): string {
  const key = REGION_LABEL_TRANSLATE_KEYS[regionKey]
  if (key) return translatedLabel(translate, key, REGION_LABELS[regionKey] || '内容区')
  return translatedLabel(translate, 'Editor.region.body', '内容区')
}

function createPlaceholder(
  parentPath: string,
  region: string,
  label: string,
  pageRegion = false,
  ownerType = '',
): SchemaObject {
  const style = pageRegion
    ? undefined
    : {
        width: '100%',
        minWidth: '0px',
        minHeight: '0px',
        flex: region === 'items' ? '1 1 100%' : '1 1 auto',
        boxSizing: 'border-box',
      }
  return {
    type: 'tpl',
    tpl: placeholderHtml(label, region, pageRegion, ownerType),
    className: `vamis-editor-region-placeholder-wrap vamis-editor-placeholder--${ownerType || 'region'}`,
    ...(style ? { style } : {}),
    __editorPlaceholder: true,
    __editorPath: parentPath,
    __editorRegion: region,
  }
}

function regionEmpty(value: unknown): boolean {
  return value == null || value === '' || (Array.isArray(value) && value.length === 0)
}

export function isContainerPathActive(
  path: string,
  context: RegionActivationContext = {},
): boolean {
  return (
    (context.activePath != null && context.activePath === path) ||
    (context.dropPath != null && context.dropPath === path)
  )
}

/**
 * Page 的 toolbar / aside 只在 Page 自身选中或 drop 命中时临时注入占位，
 * 不改写 node.regions，也不写回 EditorManager 中的原始 Schema。
 */
export function applyActivePageRegionPlaceholders(
  root: SchemaObject,
  context: RegionActivationContext = {},
  translate?: TranslateFn,
  resolveCollections: ChildCollectionResolver = childCollections,
): void {
  const visit = (node: SchemaObject, path: string) => {
    if (!node || typeof node !== 'object' || node.__editorPlaceholder) return
    for (const { key, nodes } of resolveCollections(node)) {
      nodes.forEach((child, index) => {
        if (child && typeof child === 'object') visit(child as SchemaObject, joinPath(path, key, index))
      })
    }
    if (node.type !== 'page' || !isContainerPathActive(path, context)) return

    const explicit = normalizePageRegions(node.regions)
    const enabled = (key: string) => !explicit || explicit.includes(key)

    if (enabled('toolbar') && regionEmpty(node.toolbar)) {
      node.toolbar = [createPlaceholder(path, 'toolbar', translatedLabel(translate, 'Editor.region.toolbar', '工具栏'), true)]
    }
    if (enabled('aside') && regionEmpty(node.aside)) {
      node.aside = [createPlaceholder(path, 'aside', translatedLabel(translate, 'Editor.region.asideContent', '边栏内容'), true)]
    }
    if (enabled('header') && !node.title && !node.subTitle && !node.remark) {
      node.title = {
        type: 'tpl',
        tpl: translatedLabel(translate, 'Editor.region.pageTitle', '页面标题'),
        className: 'vamis-editor-page-title-placeholder',
        __editorPath: path,
      }
    }
  }
  visit(root, '')
}

/**
 * Tabs 的 toolbar 占位只在 tabs 容器自身选中（或拖入命中）且 toolbar 为空时注入预览克隆体，
 * 选中 tab 内子组件或外部兄弟时移除；不写回原始 Schema。
 */
export function shouldInjectTabsToolbarPlaceholder(
  node: SchemaObject,
  path: string,
  context: RegionActivationContext = {},
): boolean {
  if (node.type !== 'tabs') return false
  if (!isContainerPathActive(path, context)) return false
  return regionEmpty(node.toolbar)
}

export function shouldInjectFormActionsPlaceholder(
  node: SchemaObject,
  path: string,
  context: RegionActivationContext = {},
): boolean {
  if (node.type !== 'form') return false
  if (!isContainerPathActive(path, context)) return false
  if (node.wrapWithPanel === false || node.submitText === '') return false
  return node.actions == null || (Array.isArray(node.actions) && node.actions.length === 0)
}

function shouldInjectRegion(node: SchemaObject, region: string): boolean {
  if (!PLACEHOLDER_REGIONS.has(region)) return false
  if (node.type === 'page' && (PAGE_REGION_KEYS as readonly string[]).includes(region)) {
    const explicit = normalizePageRegions(node.regions)
    if (explicit && !explicit.includes(region)) return false
  }
  const value = node[region]
  if (region === 'body' || region === 'items') {
    return value == null || (Array.isArray(value) && value.length === 0)
  }
  return Array.isArray(value) && value.length === 0
}

/**
 * 给画布克隆体注入空区域占位节点。只改克隆体，不写回 Schema / EditorManager。
 * 占位节点带父节点路径与区域 key，点选/拖入时按父节点处理。
 */
export function injectRegionPlaceholders(
  root: SchemaObject,
  manager: Pick<EditorManager, 'getNodeByPath'> | PlaceholderManager,
  context: RegionActivationContext = {},
  translate?: TranslateFn,
  resolveCollections: ChildCollectionResolver = childCollections,
): RegionPlaceholder[] {
  const inserted: RegionPlaceholder[] = []

  const visit = (node: SchemaObject, path: string) => {
    if (!node || typeof node !== 'object' || node.__editorPlaceholder) return
    const children = resolveCollections(node)
    for (const { key, nodes } of children) {
      nodes.forEach((child, index) => {
        if (!child || typeof child !== 'object') return
        visit(child as SchemaObject, joinPath(path, key, index))
      })
    }
    if (path === '' && !node.type) return
    const editorNode = manager.getNodeByPath(path)
    const info = editorNode?.info
    if (shouldInjectTabsToolbarPlaceholder(node, path, context)) {
      const label = translatedLabel(translate, 'Editor.region.toolbar', '工具栏')
      node.toolbar = [createPlaceholder(path, 'toolbar', label, false, 'tabs')]
      inserted.push({ path, region: 'toolbar', label })
    }
    const regions = info?.regions
    if (regions?.length) {
      for (const region of regions) {
        if (region.hiddenOn?.(node)) continue
        if (region.key === 'actions') {
          if (!shouldInjectFormActionsPlaceholder(node, path, context)) continue
          const label = translatedLabel(translate, 'Editor.region.actions', '操作区')
          const placeholder = createPlaceholder(path, region.key, label, false, String(node.type || ''))
          ensureArray(node, region.key).push(placeholder)
          inserted.push({ path, region: region.key, label })
          continue
        }
        if (!shouldInjectRegion(node, region.key)) continue
        const label =
          region.placeholder ||
          (region.key === 'items'
            ? fallbackRegionLabel(region.key, translate)
            : region.label || fallbackRegionLabel(region.key, translate))
        const placeholder = createPlaceholder(path, region.key, label, false, String(node.type || ''))
        ensureArray(node, region.key).push(placeholder)
        inserted.push({ path, region: region.key, label })
      }
      return
    }
    // TableView 单元格（trs.N.tds.M）支持把组件拖进格子；没有 body 也补占位。
    if (!node.type && /(^|\.)tds\.\d+$/.test(path) && editorNode) {
      if (node.body == null || (Array.isArray(node.body) && node.body.length === 0)) {
        const label = translatedLabel(translate, 'Editor.region.cell', '单元格')
        const placeholder = createPlaceholder(path, 'body', label, false, 'td')
        ensureArray(node, 'body').push(placeholder)
        inserted.push({ path, region: 'body', label })
      }
    } else if (!node.type && Array.isArray(node.body) && node.body.length === 0 && editorNode) {
      // Tabs / Steps 这类没有 type 的条目本身不在 renderer registry 里，但 body 是合法区域。
      const label = translatedLabel(translate, 'Editor.region.body', '内容区')
      const placeholder = createPlaceholder(path, 'body', label, false, 'tab')
      node.body.push(placeholder)
      inserted.push({ path, region: 'body', label })
    }
  }

  visit(root, '')
  return inserted
}

/**
 * Amis 编辑器靠 `ensureSchemaId` 给每个节点补 `u:` id，`themeCss` 才会生成类与 `<style>`。
 * Vamis 不在业务 Schema 上强写 `id`，只在画布克隆体上按 path 生成确定性 id，避免回写污染导出。
 */
export function ensurePreviewNodeIds(
  root: SchemaObject,
  resolveCollections: ChildCollectionResolver = childCollections,
): void {
  const visit = (node: SchemaObject, path: string) => {
    if (!node || typeof node !== 'object' || node.__editorPlaceholder) return
    if (typeof node.type === 'string' && node.type && (node.id == null || node.id === '')) {
      node.id = `u:ve-${path === '' ? 'root' : path.replace(/[^a-zA-Z0-9_-]/g, '-')}`
    }
    for (const { key, nodes } of resolveCollections(node)) {
      nodes.forEach((child, index) => {
        if (child && typeof child === 'object') visit(child as SchemaObject, joinPath(path, key, index))
      })
    }
  }
  visit(root, '')
}

/** 占位节点不参与真实节点树；选中/拖入时取父路径。 */
export function placeholderParentPath(schema: SchemaObject | null | undefined): string | undefined {
  if (!schema || typeof schema !== 'object') return undefined
  if (schema.__editorPlaceholder) {
    return typeof schema.__editorPath === 'string' ? schema.__editorPath : undefined
  }
  return undefined
}

/** 空区域占位由编辑器克隆体注入；对外导出的 Schema 不包含占位字段。 */
export function stripEditorPlaceholders<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => stripEditorPlaceholders(item)) as T
  if (!value || typeof value !== 'object') return value
  const result: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (key === '__editorPlaceholder' || key === '__editorRegion') continue
    result[key] = stripEditorPlaceholders(child)
  }
  return result as T
}
