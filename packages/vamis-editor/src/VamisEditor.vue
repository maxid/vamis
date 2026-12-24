<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import '@maxid-open/vamis'
import { VamisRoot } from '@maxid-open/vamis'
import {
  IR_API_VERSION,
  annotateEditorPaths,
  canInsertChild,
  cloneSchema,
  compileIrToWidget,
  createDefaultEnv,
  formatSchemaAs,
  insertKeyFor,
  jsonToIr,
  parseToIr,
  provideEditorSelection,
  setByPathCopy,
  yamlFromIr,
  type IrDocument,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  ScrollArea,
} from '@maxid-open/vamis-ui'
import './builtins'
import './editor.css'
import { EditorManager, primaryRegionKey, type EditorNode } from './manager'
import type { PanelItem, SubRendererInfo } from './plugin'
import { buildOutlineNodes, collectDialogEntries, filterOutlineNodes } from './tree'
import { PALETTE_MIME, TREE_MIME, matchesPaletteKeyword, matchesPaletteScope } from './palette'
import SchemaTreeNav from './SchemaTreeNav.vue'
import GlobalVariablesPanel from './GlobalVariablesPanel.vue'
import SchemaControls from './SchemaControls.vue'
import EditorSourcePanel from './EditorSourcePanel.vue'
import EditorFrame from './EditorFrame.vue'
import EditorRendererIcon from './EditorRendererIcon.vue'
import EditorNodeToolbar from './EditorNodeToolbar.vue'
import EditorRegionHighlight from './EditorRegionHighlight.vue'
import EditorContextMenu from './EditorContextMenu.vue'
import EditorInsertDrawer from './EditorInsertDrawer.vue'
import EditorSubRendererPicker from './EditorSubRendererPicker.vue'
import { ensurePreviewNodeIds, injectRegionPlaceholders, preparePageEditorRegions } from './preview'
import { hostPointFromMouseEvent } from './interactions'
import type { EditorProps } from './types'
import { findContextDataFromElement, safeStringifyContextData } from './context-data'

const props = withDefaults(defineProps<EditorProps>(), { autoFocus: true })
const emit = defineEmits<{
  change: [value: SchemaObject]
  'update:modelValue': [value: SchemaObject | string]
  'update:preview': [value: boolean]
  'update:isMobile': [value: boolean]
  save: []
}>()

interface ParsedInput {
  root: SchemaObject
  ir: IrDocument
  text?: string
}

function parseInput(input: SchemaObject | string | undefined): ParsedInput {
  const ir = typeof input === 'string' ? parseToIr(input) : jsonToIr(input || { type: 'page', body: [] })
  return { root: compileIrToWidget(ir), ir, text: typeof input === 'string' ? input : undefined }
}

const initialInput = props.value ?? props.modelValue
const initial = parseInput(initialInput)
const envelope = ref(initial.ir)
const sourceFormat = ref<'yaml' | 'json'>(
  typeof initialInput === 'string' && initialInput.trim().startsWith('{') ? 'json' : 'yaml',
)
const sourceText = ref(initial.text || formatSchemaAs(initial.root, sourceFormat.value))
const sourceError = ref('')
const dropPath = ref('')
const paletteSearch = ref('')
const leftPanel = ref<'components' | 'outline' | 'source' | 'globals'>('components')
const leftPanelCollapsed = ref(false)
const rightPanelCollapsed = ref(false)
const paletteScope = ref<'base' | 'custom'>('base')
const collapsedPaletteGroups = ref<Record<string, boolean>>({})
const rightTab = ref<string>('属性')
const outlineTab = ref<'outline' | 'dialogs'>('outline')
const outlineSearch = ref('')
const selectedRegionNodePath = ref('')
const activePanelKey = ref('config')
const insertRegion = ref('')
const leftPanelWidth = ref(260)
const rightPanelWidth = ref(280)
const canvasWidth = ref<number | null>(null)
const canvasHeight = ref<number | null>(null)
const stageViewportHeight = ref<number | null>(null)
let stageResizeObserver: ResizeObserver | null = null
const resizing = ref<'' | 'width' | 'height' | 'both'>('')
const stageRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLElement | null>(null)
const internalPreview = ref(!!props.preview)
const internalMobile = ref(!!props.isMobile)
let lastObject: SchemaObject | null = null
let lastText = initial.text || ''

const manager = new EditorManager(
  {
    ...props,
    onChange: handleManagerChange,
    onPreview(value) {
      internalPreview.value = value
      emit('update:preview', value)
      props.onPreview?.(value)
    },
    onSave() {
      emit('save')
      props.onSave?.()
    },
  },
  initial.root,
)
const isPreview = computed(() => internalPreview.value)
const selected = computed(() => {
  void manager.state.version
  return manager.activeNode
})
const selectedPath = computed({
  get: () => selected.value?.path || '',
  set: (path: string) => manager.setActivePath(path),
})
const selectionApi = {
  selectedPath,
  dropPath,
  select(path: string) {
    manager.setActivePath(path)
  },
  enabled: computed(() => !isPreview.value),
}
provideEditorSelection(selectionApi)

const previewWidget = computed(() => {
  const cloned = cloneSchema(manager.state.schema)
  const filtered = props.schemaFilter ? props.schemaFilter(cloned, isPreview.value) : cloned
  annotateEditorPaths(filtered)
  ensurePreviewNodeIds(filtered)
  if (!isPreview.value) {
    preparePageEditorRegions(filtered, { defaultAll: !internalMobile.value })
    injectRegionPlaceholders(filtered, manager)
  }
  return filtered
})
const canvasStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  const width = canvasWidth.value ?? (internalMobile.value ? 395 : null)
  const height = canvasHeight.value ?? (internalMobile.value ? 812 : null)
  if (width != null) style.width = `${width}px`
  if (height != null) style.height = `${height}px`
  else if (!internalMobile.value && stageViewportHeight.value != null) {
    style.minHeight = `${Math.max(320, stageViewportHeight.value - 32)}px`
  }
  return style
})
const stageStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (stageViewportHeight.value != null) style.minHeight = `${stageViewportHeight.value}px`
  return style
})
const canvasSizeLabel = computed(() => {
  const width = canvasWidth.value ?? (internalMobile.value ? 395 : null)
  const height = canvasHeight.value ?? (internalMobile.value ? 812 : null)
  if (width == null && height == null) return '自适应'
  return `${width != null ? `${width}px` : 'auto'} × ${height != null ? `${height}px` : 'auto'}`
})
const defaultEnvForJump = createDefaultEnv({ parseLocation: false })
const previewEnv = computed<Partial<RendererEnv>>(() => {
  const base = {
    ...(props.amisEnv || {}),
    ...(props.vamisEnv || {}),
  }
  const baseJumpTo = base.jumpTo || defaultEnvForJump.jumpTo
  return {
    ...base,
    theme: props.theme || props.vamisEnv?.theme || props.amisEnv?.theme,
    parseLocation: false,
    // 设计态拦截跳转（Nav/Breadcrumb 子项点击直接调 env.jumpTo，DOM preventDefault 拦不住）；预览态正常跳转。
    jumpTo: (to, opts) => {
      if (!isPreview.value) return
      return baseJumpTo(to, opts)
    },
  }
})
const panels = computed(() => manager.state.panels.filter((panel) => panel.position !== 'left'))
const currentPanel = computed<PanelItem | undefined>(
  () => panels.value.find((panel) => panel.key === activePanelKey.value) || panels.value[0],
)
const selectedRegions = computed(() => selected.value?.info?.regions || [])
function isPaletteGroupCollapsed(title: string): boolean {
  if (paletteSearch.value.trim()) return false
  return !!collapsedPaletteGroups.value[title]
}

function togglePaletteGroup(title: string) {
  if (paletteSearch.value.trim()) return
  collapsedPaletteGroups.value = {
    ...collapsedPaletteGroups.value,
    [title]: !collapsedPaletteGroups.value[title],
  }
}

const leftPanelTitle = computed(() => {
  switch (leftPanel.value) {
    case 'outline':
      return '视图结构'
    case 'globals':
      return '全局变量'
    case 'source':
      return '源码'
    default:
      return '组件'
  }
})
const outlineSourceNodes = computed<EditorNode[]>(() => {
  void manager.state.version
  if (!manager.state.schema?.$$id) return []
  const root = manager.getNodeByPath('')
  return root ? [root] : []
})
const outlineNodes = computed(() =>
  filterOutlineNodes(
    buildOutlineNodes(outlineSourceNodes.value, (node) => node.info?.name || node.label || node.type),
    outlineSearch.value,
  ),
)
const dialogEntries = computed(() => {
  const root = outlineSourceNodes.value[0]
  return root ? collectDialogEntries(root) : []
})
const breadcrumbNodes = computed<EditorNode[]>(() => {
  void manager.state.version
  const list: EditorNode[] = []
  let current: EditorNode | undefined = selected.value
  while (current) {
    list.unshift(current)
    current = current.parent
  }
  return list
})

function selectLeftPanel(key: 'components' | 'outline' | 'source' | 'globals') {
  leftPanel.value = key
  leftPanelCollapsed.value = false
  if (key !== 'outline') selectedRegionNodePath.value = ''
}

function onOutlineSelect(path: string) {
  selectedRegionNodePath.value = ''
  manager.setActivePath(path)
}

function onSelectOutlineRegion(parentPath: string, regionKey: string) {
  let parentNode: EditorNode | undefined
  try {
    parentNode = manager.getNodeByPath(parentPath)
  } catch {
    parentNode = undefined
  }
  parentNode = parentNode || manager.activeNode
  if (!parentNode) return
  manager.setActiveId(parentNode.id)
  insertRegion.value = regionKey
  selectedRegionNodePath.value = `${parentNode.path}::region:${regionKey}`
}

function syncMultiSelectHighlight() {
  const root = canvasRef.value
  if (!root) return
  root.querySelectorAll('.vamis-editor-multi-selected').forEach((el) => {
    el.classList.remove('vamis-editor-multi-selected')
  })
  const paths = new Set<string>()
  for (const id of manager.state.selections) {
    const node = manager.getNodeById(id)
    if (node) paths.add(node.path)
  }
  if (!paths.size) return
  root.querySelectorAll('[data-editor-path]').forEach((el) => {
    if (paths.has(el.getAttribute('data-editor-path') || '')) {
      el.classList.add('vamis-editor-multi-selected')
    }
  })
}

watch(
  () => [manager.state.selections.slice(), manager.state.version],
  async () => {
    await nextTick()
    syncMultiSelectHighlight()
  },
)

watch(
  () => selected.value?.id,
  () => {
    const regions = selectedRegions.value
    insertRegion.value = regions.some((region) => region.key === insertRegion.value)
      ? insertRegion.value
      : selected.value
        ? primaryRegionKey(selected.value)
        : ''
  },
  { immediate: true },
)
const panelTabTitles = computed<string[]>(() => {
  const body = currentPanel.value?.body
  if (body == null) return ['属性', '外观', '事件']
  const nodes = Array.isArray(body) ? body : [body]
  for (const node of nodes) {
    if (node && typeof node === 'object' && node.type === 'tabs' && Array.isArray(node.tabs) && node.tabs.length) {
      const titles = node.tabs.map((t) => String(t?.title || '')).filter(Boolean)
      if (titles.length) return titles
    }
  }
  return ['属性', '外观', '事件']
})
watch(
  [() => selected.value?.id, () => panelTabTitles.value.join('|')],
  () => {
    if (!panelTabTitles.value.includes(rightTab.value)) rightTab.value = panelTabTitles.value[0] || '属性'
  },
  { immediate: true },
)
const currentPanelBody = computed(() => {
  const body = currentPanel.value?.body
  if (body == null) return []
  const nodes = Array.isArray(body) ? body : [body]
  for (const node of nodes) {
    if (!node || typeof node !== 'object' || node.type !== 'tabs') continue
    const tabs = Array.isArray(node.tabs) ? node.tabs : []
    const tab = tabs.find(
      (item) => item && typeof item === 'object' && item.title === rightTab.value,
    )
    if (tab && typeof tab === 'object') return tab.body || []
  }
  return rightTab.value === '属性' ? body : []
})
const panelComponent = computed(() => {
  const panel = currentPanel.value
  const node = selected.value
  if (!panel?.render || !node) return null
  return () => panel.render!({ node, value: node.schema, manager, readonly: props.readonly })
})
const quickEditNode = computed(() => {
  void manager.state.version
  return manager.getNodeById(manager.state.quickEditId)
})
const quickEditBody = computed(() => {
  const node = quickEditNode.value
  const plugin = node?.info?.plugin
  if (!node || !plugin) return []
  return plugin.popOverBodyCreator?.(manager.buildEventContext(node)) || plugin.popOverBody || []
})
const contextDataNode = computed(() =>
  manager.state.contextDataNodeId ? manager.getNodeById(manager.state.contextDataNodeId) || null : null,
)
const contextDataJson = computed(() => {
  void manager.state.version
  const node = contextDataNode.value
  if (!node) return ''
  let frameDoc: Document | null = null
  try {
    frameDoc =
      canvasRef.value?.querySelector<HTMLIFrameElement>('iframe.vamis-editor-frame')?.contentDocument ||
      document.querySelector<HTMLIFrameElement>('iframe.vamis-editor-frame')?.contentDocument ||
      null
  } catch {
    frameDoc = null
  }
  const roots: Array<ParentNode | null | undefined> = []
  if (internalMobile.value) roots.push(frameDoc)
  roots.push(canvasRef.value, frameDoc, document)
  let target: Element | undefined
  for (const root of Array.from(new Set(roots))) {
    if (!root) continue
    target = Array.from(root.querySelectorAll('[data-editor-path]')).find(
      (el) => el.getAttribute('data-editor-path') === node.path,
    )
    if (target) break
  }
  const dataObj = target ? findContextDataFromElement(target) : undefined
  return safeStringifyContextData(dataObj ?? node.schema)
})
const palette = computed(() => {
  const query = paletteSearch.value.trim().toLowerCase()
  const groups = new Map<string, SubRendererInfo[]>()
  for (const renderer of manager.state.availableRenderers) {
    if (!matchesPaletteScope(renderer, paletteScope.value)) continue
    if (!matchesPaletteKeyword(renderer, query)) continue
    const rawTags = (Array.isArray(renderer.tags) ? renderer.tags : renderer.tags ? [renderer.tags] : [])
      .map((tag) => String(tag).trim())
      .filter(Boolean)
    const tags = Array.from(new Set(rawTags.length ? rawTags : ['自定义']))
    for (const tag of tags) {
      if (!groups.has(tag)) groups.set(tag, [])
      const items = groups.get(tag)!
      if (!items.some((item) => item.id === renderer.id)) items.push(renderer)
    }
  }
  return Array.from(groups, ([title, items]) => ({ title, items }))
})
watch(
  () => props.preview,
  (value) => {
    internalPreview.value = !!value
  },
)
watch(
  () => props.isMobile,
  (value) => {
    internalMobile.value = !!value
  },
)
watch(panels, (value) => {
  if (!value.some((panel) => panel.key === activePanelKey.value)) activePanelKey.value = value[0]?.key || 'config'
})
watch(
  () => [props.value, props.modelValue] as const,
  ([value, modelValue]) => {
    const input = value ?? modelValue
    if (input == null || input === lastObject || input === lastText) return
    try {
      const parsed = parseInput(input)
      envelope.value = parsed.ir
      manager.setSchema(parsed.root)
      sourceText.value = parsed.text || formatSchemaAs(manager.value, sourceFormat.value)
      sourceError.value = ''
      if (parsed.text) lastText = parsed.text
    } catch (error) {
      sourceError.value = error instanceof Error ? error.message : String(error)
    }
  },
  { deep: false },
)

function syncStageViewportHeight() {
  const viewport = stageRef.value?.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
  stageViewportHeight.value = viewport ? viewport.clientHeight : null
}

onMounted(() => {
  manager.init()
  nextTick(() => {
    manager.rebuild()
    syncStageViewportHeight()
    const viewport = stageRef.value?.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
    if (viewport && typeof ResizeObserver !== 'undefined') {
      stageResizeObserver = new ResizeObserver(() => syncStageViewportHeight())
      stageResizeObserver.observe(viewport)
    }
  })
  nextTick(() => syncMultiSelectHighlight())
})
onBeforeUnmount(() => {
  stageResizeObserver?.disconnect()
  stageResizeObserver = null
  canvasRef.value?.querySelectorAll('.vamis-editor-multi-selected').forEach((el) => {
    el.classList.remove('vamis-editor-multi-selected')
  })
  manager.dispose()
})

defineExpose({ manager })

function serialize(value: SchemaObject): string {
  if (typeof (props.value ?? props.modelValue) === 'object') return formatSchemaAs(value, sourceFormat.value)
  const doc: IrDocument = {
    ...envelope.value,
    apiVersion: envelope.value.apiVersion || IR_API_VERSION,
    kind: envelope.value.kind || 'UiPage',
    metadata: envelope.value.metadata || { name: 'untitled', description: 'edited' },
    spec: value,
  }
  envelope.value = doc
  return formatSchemaAs(doc, sourceFormat.value)
}

function handleManagerChange(value: SchemaObject) {
  lastObject = value
  const text = serialize(value)
  sourceText.value = text
  lastText = text
  emit('change', value)
  if (props.value == null || props.modelValue != null) {
    emit('update:modelValue', typeof props.modelValue === 'string' ? text : value)
  }
}

function onSourceUpdate(text: string) {
  try {
    const parsed = parseInput(text)
    envelope.value = parsed.ir
    manager.setSchema(parsed.root, true)
    sourceError.value = ''
    handleManagerChange(manager.value)
  } catch (error) {
    sourceError.value = error instanceof Error ? error.message : String(error)
  }
}

function rendererByTransfer(event: DragEvent): SubRendererInfo | undefined {
  const id = event.dataTransfer?.getData(PALETTE_MIME) || event.dataTransfer?.getData('text/plain') || ''
  return manager.state.availableRenderers.find((item) => item.id === id || item.rendererName === id)
}

function insertRenderer(renderer: SubRendererInfo, path = selected.value?.path || '', regionKey?: string) {
  const target = manager.getNodeByPath(path) || manager.activeNode
  if (!target) return
  if (canInsertChild(target.schema) || target.info?.regions?.length) {
    const region = regionKey || insertRegion.value || primaryRegionKey(target)
    const schema = cloneSchema(renderer.scaffold || { type: renderer.type || renderer.rendererName })
    manager.addChild(target.id, region, schema, undefined, renderer)
  } else {
    manager.setActiveId(target.id)
    manager.addElem(renderer)
  }
}

function onPaletteClick(renderer: SubRendererInfo) {
  if (!props.readonly) manager.addElem(renderer, { region: insertRegion.value || undefined })
}

function onHighlightSelectRegion(payload: { path: string; region: string }) {
  manager.setActivePath(payload.path)
  insertRegion.value = payload.region
}

function onPaletteDragStart(event: DragEvent, renderer: SubRendererInfo) {
  event.dataTransfer?.setData(PALETTE_MIME, renderer.id)
  event.dataTransfer?.setData('text/plain', renderer.rendererName || renderer.type || renderer.id)
}

function handleTreeDrop(path: string, rendererId: string) {
  const renderer = manager.state.availableRenderers.find(
    (item) => item.id === rendererId || item.rendererName === rendererId,
  )
  if (renderer && !props.readonly) insertRenderer(renderer, path)
}

function moveNodeTo(fromPath: string, toPath: string, position: 'before' | 'after' | 'inside' = 'inside') {
  const source = manager.getNodeByPath(fromPath)
  const target = manager.getNodeByPath(toPath)
  if (!source || !target || props.readonly) return false
  if (position === 'inside' && (canInsertChild(target.schema) || target.info?.regions?.length)) {
    return manager.move(target.id, insertRegion.value || primaryRegionKey(target), source.id)
  }
  if (!target.parent) return false
  const siblings = target.parent.schema[target.region || ''] as SchemaObject[]
  const sibling = position === 'after' ? siblings?.[target.index + 1] : target.schema
  return manager.move(
    target.parent.id,
    target.region || insertKeyFor(target.parent.schema),
    source.id,
    sibling?.$$id,
  )
}

function handleTreeMove(fromPath: string, toPath: string) {
  const target = manager.getNodeByPath(toPath)
  moveNodeTo(fromPath, toPath, target && canInsertChild(target.schema) ? 'inside' : 'after')
}

function onCanvasClick(event: MouseEvent) {
  if (isPreview.value) return
  manager.closeContextMenu()
  const prevented = manager.trigger('prevent-click', { data: event }).prevented
  if (prevented) return
  const thEl = (event.target as HTMLElement | null)?.closest?.('th')
  if (thEl && (thEl.closest('[data-editor-canvas]') || thEl.closest('.vamis-editor-frame-root'))) {
    const tableHost = thEl.closest('[data-editor-path]')
    const tableNode = manager.getNodeByPath(tableHost?.getAttribute('data-editor-path') || '')
    if (
      tableNode &&
      Array.isArray(tableNode.schema.columns) &&
      ['table', 'crud', 'crud2'].includes(String(tableNode.schema.type || ''))
    ) {
      const columns = tableNode.schema.columns as SchemaObject[]
      const tr = thEl.parentElement
      const allThs = tr ? Array.from(tr.querySelectorAll(':scope > th')) : []
      const thPos = allThs.indexOf(thEl as HTMLTableCellElement)
      const thTitle = thEl.querySelector('.vamis-table__th-title')?.textContent || thEl.textContent || ''
      const thText = thTitle.trim()
      const thClean = thText.replace(/[\s↑↓↕]+$/, '')
      let colIdx = columns.findIndex((col) => {
        const label = col?.label == null ? '' : String(col.label)
        const name = col?.name == null ? '' : String(col.name)
        return (label && (label === thText || label === thClean)) || (name && (name === thText || name === thClean))
      })
      if (colIdx < 0) {
        const leadingExtra = Math.max(0, allThs.length - columns.length)
        colIdx = Math.min(columns.length - 1, Math.max(0, (thPos < 0 ? 0 : thPos) - leadingExtra))
      }
      const colPath = `${tableNode.path ? tableNode.path + '.' : ''}columns.${colIdx}`
      const colNode = columns.length ? manager.getNodeByPath(colPath) : undefined
      if (colNode) {
        manager.setActiveId(colNode.id)
        return
      }
    }
  }
  const target = (event.target as HTMLElement | null)?.closest?.('[data-editor-id], [data-editor-path]')
  const clickedRegion = (event.target as HTMLElement | null)?.closest?.('[data-editor-region]')?.getAttribute('data-editor-region')
  if (target) {
    const id = target.getAttribute('data-editor-id')
    const path = target.getAttribute('data-editor-path')
    if ((event.shiftKey || event.metaKey || event.ctrlKey) && id) {
      const targetNode = manager.getNodeById(id)
      if (targetNode) {
        manager.toggleSelection(id)
        return
      }
    }
    selectedRegionNodePath.value = ''
    if (id) manager.setActiveId(id)
    else if (path != null) selectedPath.value = path
  }
  if (clickedRegion) insertRegion.value = clickedRegion
}

function onCanvasDragOver(event: DragEvent) {
  if (isPreview.value || props.readonly) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  const target = (event.target as HTMLElement | null)?.closest?.('[data-editor-path]')
  dropPath.value = target?.getAttribute('data-editor-path') || ''
}

function onCanvasDragLeave(event: DragEvent) {
  const next = event.relatedTarget as Node | null
  if (next && (event.currentTarget as HTMLElement).contains(next)) return
  dropPath.value = ''
}

function onCanvasDrop(event: DragEvent) {
  if (isPreview.value || props.readonly) return
  event.preventDefault()
  event.stopPropagation()
  const from = event.dataTransfer?.getData(TREE_MIME) || ''
  const target = (event.target as HTMLElement | null)?.closest?.('[data-editor-path]')
  const path = target?.getAttribute('data-editor-path') ?? selectedPath.value
  dropPath.value = ''
  const placeholder = (event.target as HTMLElement | null)?.closest?.('[data-editor-region]')
  const placeholderRegion = placeholder?.getAttribute('data-editor-region') || ''
  if (placeholder && placeholderRegion) {
    const parent = manager.getNodeByPath(path)
    if (!parent) return
    if (from) {
      const source = manager.getNodeByPath(from)
      if (source) manager.move(parent.id, placeholderRegion, source.id)
      return
    }
    const renderer = rendererByTransfer(event)
    if (renderer) insertRenderer(renderer, path, placeholderRegion)
    return
  }
  if (from) {
    const rect = target?.getBoundingClientRect()
    const position = rect && event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
    moveNodeTo(from, path, position)
    return
  }
  const renderer = rendererByTransfer(event)
  if (renderer) insertRenderer(renderer, path)
}

function openContextMenu(path: string, event: MouseEvent) {
  if (isPreview.value || props.readonly) return
  event.preventDefault()
  event.stopPropagation()
  const node = manager.getNodeByPath(path)
  if (!node) return
  const point = hostPointFromMouseEvent(event)
  manager.openContextMenu(node.id, '', {
    x: point.x,
    y: point.y,
    clientX: event.clientX,
    clientY: event.clientY,
    target: event.target as HTMLElement,
  })
}

function onCanvasContextMenu(event: MouseEvent) {
  if (isPreview.value || props.readonly) return
  const el = event.target as HTMLElement | null
  const regionEl = el?.closest?.('[data-editor-region]') as HTMLElement | null
  if (regionEl) {
    const regionKey = regionEl.getAttribute('data-editor-region') || ''
    let node: EditorNode | undefined
    let cur: HTMLElement | null = regionEl
    while (cur && !node) {
      const path = cur.getAttribute?.('data-editor-path')
      if (path != null) {
        const candidate = manager.getNodeByPath(path)
        if (
          candidate &&
          ((candidate.info?.regions || []).some((r) => r.key === regionKey) ||
            (regionKey === 'body' && canInsertChild(candidate.schema)))
        ) {
          node = candidate
        }
      }
      cur = cur.parentElement
    }
    if (!node) node = manager.getNodeByPath('') || undefined
    if (node && regionKey) {
      event.preventDefault()
      event.stopPropagation()
      const point = hostPointFromMouseEvent(event)
      manager.openContextMenu(node.id, regionKey, {
        x: point.x,
        y: point.y,
        clientX: event.clientX,
        clientY: event.clientY,
        target: regionEl,
      })
      return
    }
  }
  const target = el?.closest?.('[data-editor-path]')
  if (target) openContextMenu(target.getAttribute('data-editor-path') || '', event)
}

function togglePreview() {
  internalPreview.value = !internalPreview.value
  emit('update:preview', internalPreview.value)
  props.onPreview?.(internalPreview.value)
}

function toggleMobile() {
  setMobile(!internalMobile.value)
}

function setMobile(value: boolean) {
  internalMobile.value = value
  emit('update:isMobile', value)
}

function onKeydown(event: KeyboardEvent) {
  if (props.readonly || isPreview.value) return
  if (event.key === 'Escape') {
    manager.closeContextMenu()
    return
  }
  if (manager.state.contextMenu) return
  const target = event.target as HTMLElement
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return
  if (target.closest('.monaco-editor')) return
  const command = event.metaKey || event.ctrlKey
  if (command && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    event.shiftKey ? manager.redo() : manager.undo()
  } else if (command && event.key.toLowerCase() === 's') {
    event.preventDefault()
    manager.config.onSave?.()
  } else if (command && event.key.toLowerCase() === 'p') {
    event.preventDefault()
    togglePreview()
  } else if (command && event.key === 'ArrowUp') {
    event.preventDefault()
    manager.moveUp()
  } else if (command && event.key === 'ArrowDown') {
    event.preventDefault()
    manager.moveDown()
  } else if ((event.key === 'Backspace' || event.key === 'Delete') && selected.value?.path) {
    event.preventDefault()
    manager.del(selected.value.id)
  }
}

function normalizeToIr() {
  sourceText.value = yamlFromIr({
    ...envelope.value,
    spec: manager.value,
  })
  sourceFormat.value = 'yaml'
  lastText = sourceText.value
  emit('update:modelValue', sourceText.value)
}

const scaffoldValues = ref<SchemaObject>({})
watch(
  () => manager.state.scaffoldRequest,
  (request) => {
    if (!request) return
    scaffoldValues.value = request.form.pipeIn?.(request.value) || cloneSchema(request.value)
  },
)
const scaffoldBody = computed(() => {
  const form = manager.state.scaffoldRequest?.form
  return form?.body || form?.controls || []
})
function patchScaffold(field: string, value: unknown) {
  scaffoldValues.value = setByPathCopy(scaffoldValues.value, field, value)
}

function patchPanel(field: string, value: unknown) {
  if (selected.value) manager.updateField(selected.value.id, field, value)
}

function patchQuickEdit(field: string, value: unknown) {
  if (quickEditNode.value) manager.updateField(quickEditNode.value.id, field, value)
}

function onFrameDragLeave(_event: DragEvent) {
  dropPath.value = ''
}

function resetCanvasSize() {
  canvasWidth.value = null
  canvasHeight.value = null
}

function startPanelResize(side: 'left' | 'right', event: PointerEvent) {
  event.preventDefault()
  event.stopPropagation()
  const startX = event.clientX
  const startWidth = side === 'left' ? leftPanelWidth.value : rightPanelWidth.value
  const previousUserSelect = document.body.style.userSelect
  const previousCursor = document.body.style.cursor
  document.body.style.userSelect = 'none'
  document.body.style.cursor = 'col-resize'
  const onMove = (moveEvent: PointerEvent) => {
    const dx = moveEvent.clientX - startX
    if (side === 'left') {
      leftPanelWidth.value = Math.max(212, Math.min(480, Math.round(startWidth + dx)))
    } else {
      rightPanelWidth.value = Math.max(260, Math.min(600, Math.round(startWidth - dx)))
    }
  }
  const onUp = () => {
    document.body.style.userSelect = previousUserSelect
    document.body.style.cursor = previousCursor
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}

function startResize(kind: 'width' | 'height' | 'both', event: PointerEvent) {
  if (isPreview.value || props.readonly) return
  event.preventDefault()
  event.stopPropagation()
  const canvas = canvasRef.value
  const stage = stageRef.value
  if (!canvas || !stage) return
  resizing.value = kind
  const rect = canvas.getBoundingClientRect()
  const startX = event.clientX
  const startY = event.clientY
  const startWidth = rect.width
  const startHeight = rect.height
  const stageWidth = stage.clientWidth - 24
  const previousUserSelect = document.body.style.userSelect
  const previousCursor = document.body.style.cursor
  document.body.style.userSelect = 'none'
  document.body.style.cursor = kind === 'width' ? 'ew-resize' : kind === 'height' ? 'ns-resize' : 'nwse-resize'
  const onMove = (moveEvent: PointerEvent) => {
    if (kind === 'width' || kind === 'both') {
      const next = Math.round(startWidth + moveEvent.clientX - startX)
      canvasWidth.value = Math.max(320, Math.min(next, Math.max(320, stageWidth)))
    }
    if (kind === 'height' || kind === 'both') {
      const next = Math.round(startHeight + moveEvent.clientY - startY)
      canvasHeight.value = Math.max(240, Math.min(next, 2400))
    }
  }
  const onUp = () => {
    resizing.value = ''
    document.body.style.userSelect = previousUserSelect
    document.body.style.cursor = previousCursor
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}
</script>

<template>
  <div
    class="relative flex h-full min-h-[36rem] overflow-x-auto overflow-y-hidden border bg-card text-card-foreground outline-none"
    :class="props.className"
    tabindex="0"
    @keydown="onKeydown"
    @click="manager.closeContextMenu()"
  >
    <template v-if="!isPreview">
      <aside v-if="!mini" class="flex w-12 shrink-0 flex-col items-center border-r bg-card py-2">
        <button
          type="button"
          class="flex h-12 w-full flex-col items-center justify-center gap-1 border-l-2 text-[11px]"
          :class="leftPanel === 'components' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'"
          title="组件"
          @click="selectLeftPanel('components')"
        >
          <EditorRendererIcon icon="toolbar/renderer" :size="18" /><span>组件</span>
        </button>
        <button
          type="button"
          class="flex h-12 w-full flex-col items-center justify-center gap-1 border-l-2 text-[11px]"
          :class="leftPanel === 'globals' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'"
          title="全局变量"
          aria-label="全局变量"
          @click="selectLeftPanel('globals')"
        >
          <EditorRendererIcon icon="url-plugin" :size="18" /><span class="text-[10px] leading-none">全局变量</span>
        </button>
        <button
          type="button"
          class="flex h-12 w-full flex-col items-center justify-center gap-1 border-l-2 text-[11px]"
          :class="leftPanel === 'outline' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'"
          title="大纲"
          @click="selectLeftPanel('outline')"
        >
          <EditorRendererIcon icon="toolbar/outline" :size="18" /><span>大纲</span>
        </button>
        <button
          type="button"
          class="mt-auto flex h-12 w-full flex-col items-center justify-center gap-1 border-l-2"
          :class="leftPanel === 'source' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-primary'"
          title="源码"
          @click="selectLeftPanel('source')"
        >
          <span class="font-mono text-xs leading-none">&lt;/&gt;</span><span>源码</span>
        </button>
      </aside>

      <aside v-if="!mini && !leftPanelCollapsed" class="relative flex shrink-0 flex-col border-r bg-card" :data-left-panel="leftPanel" :style="{ width: `${leftPanelWidth}px` }">
        <div class="flex h-12 shrink-0 items-center border-b px-4">
          <h2 class="text-sm font-medium">{{ leftPanelTitle }}</h2>
        </div>
        <template v-if="leftPanel === 'components'">
          <div class="grid grid-cols-2 border-b text-sm">
            <button
              type="button"
              class="border-b-2 py-2"
              :class="paletteScope === 'base' ? 'border-primary text-primary' : 'border-transparent'"
              @click="paletteScope = 'base'"
            >系统组件</button>
            <button
              type="button"
              class="border-b-2 py-2"
              :class="paletteScope === 'custom' ? 'border-primary text-primary' : 'border-transparent'"
              @click="paletteScope = 'custom'"
            >自定义组件</button>
          </div>
          <div class="border-b p-3">
            <Input v-model="paletteSearch" placeholder="输入关键字查询组件" aria-label="搜索组件" />
          </div>
          <ScrollArea class="min-h-0 flex-1">
            <div class="vamis-editor-palette-list">
              <section v-for="group in palette" :key="group.title" class="vamis-editor-palette-group">
                <button
                  type="button"
                  class="vamis-editor-palette-group-header"
                  :aria-expanded="!isPaletteGroupCollapsed(group.title)"
                  @click="togglePaletteGroup(group.title)"
                >
                  <span>{{ group.title }}</span>
                  <svg
                    class="vamis-editor-palette-chevron"
                    :class="{ 'is-folded': isPaletteGroupCollapsed(group.title) }"
                    width="12"
                    height="12"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="m5.5 3.5 4.5 4.5-4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
                <div v-show="!isPaletteGroupCollapsed(group.title)" class="vamis-editor-palette-grid">
                  <button
                    v-for="item in group.items"
                    :key="`${group.title}:${item.id}`"
                    type="button"
                    draggable="true"
                    :title="item.description || `点击添加「${item.name}」`"
                    class="vamis-editor-palette-item"
                    @click="onPaletteClick(item)"
                    @dragstart="onPaletteDragStart($event, item)"
                  >
                    <EditorRendererIcon
                      class="vamis-editor-palette-icon"
                      :icon="item.pluginIcon || item.icon"
                      :size="16"
                    />
                    <span class="truncate">{{ item.name }}</span>
                  </button>
                </div>
              </section>
              <p v-if="!palette.length" class="py-8 text-center text-xs text-muted-foreground">没有匹配的组件</p>
            </div>
          </ScrollArea>
        </template>
        <template v-else-if="leftPanel === 'outline'">
          <div class="grid shrink-0 grid-cols-2 border-b text-sm">
            <button
              type="button"
              class="border-b-2 py-2"
              :class="outlineTab === 'outline' ? 'border-primary text-primary' : 'border-transparent'"
              data-outline-tab="outline"
              @click="outlineTab = 'outline'"
            >组件大纲</button>
            <button
              type="button"
              class="border-b-2 py-2"
              :class="outlineTab === 'dialogs' ? 'border-primary text-primary' : 'border-transparent'"
              data-outline-tab="dialogs"
              @click="outlineTab = 'dialogs'"
            >弹窗列表</button>
          </div>
          <template v-if="outlineTab === 'outline'">
            <div class="shrink-0 border-b p-2">
              <Input v-model="outlineSearch" placeholder="查询页面元素" aria-label="查询页面元素" />
            </div>
            <ScrollArea class="min-h-0 flex-1">
              <nav class="p-2 text-sm">
                <SchemaTreeNav
                  :nodes="outlineNodes"
                  :selected-path="selectedPath"
                  :selected-region-path="selectedRegionNodePath"
                  hide-type-badge
                  @select="onOutlineSelect"
                  @select-region="onSelectOutlineRegion"
                  @drop="handleTreeDrop"
                  @move="handleTreeMove"
                  @contextmenu="openContextMenu"
                />
              </nav>
            </ScrollArea>
          </template>
          <ScrollArea v-else class="min-h-0 flex-1">
            <div class="p-2 text-sm">
              <button
                v-for="entry in dialogEntries"
                :key="entry.id"
                type="button"
                class="flex w-full items-center rounded-md px-2 py-1.5 text-left hover:bg-sidebar-accent"
                :class="selectedPath === entry.path ? 'bg-sidebar-accent text-sidebar-accent-foreground' : ''"
                :data-dialog-entry-path="entry.path"
                @click="manager.setActivePath(entry.path)"
              >
                <span class="truncate">{{ entry.label }}</span>
              </button>
              <p v-if="!dialogEntries.length" class="py-8 text-center text-xs text-muted-foreground">暂无弹窗</p>
            </div>
          </ScrollArea>
        </template>
        <ScrollArea v-else-if="leftPanel === 'globals'" class="min-h-0 flex-1">
          <GlobalVariablesPanel :manager="manager" />
        </ScrollArea>
        <div v-else-if="leftPanel === 'source'" class="vamis-editor-embedded-source flex min-h-0 flex-1 flex-col">
          <div class="flex shrink-0 items-center justify-between border-b px-3 py-2">
            <button
              type="button"
              class="text-xs text-primary hover:underline"
              data-source-back-components
              @click="selectLeftPanel('components')"
            >← 组件</button>
            <button
              v-if="typeof modelValue === 'string'"
              type="button"
              class="text-xs text-primary hover:underline disabled:opacity-50"
              :disabled="readonly"
              @click="normalizeToIr"
            >规范化为 IR</button>
          </div>
          <div v-if="sourceError" class="shrink-0 border-b px-3 py-1.5 text-xs text-destructive" data-source-panel-error>{{ sourceError }}</div>
          <div class="vamis-editor-embedded-source-body flex min-h-0 flex-1 flex-col px-2 pb-2">
            <EditorSourcePanel
              :source="sourceText"
              :format="sourceFormat"
              :readonly="readonly"
              @update:source="onSourceUpdate"
              @update:format="sourceFormat = $event"
              @error="sourceError = $event"
            />
          </div>
        </div>
        <div
          class="vamis-editor-panel-resize vamis-editor-panel-resize--left"
          title="拖拽调整左侧面板宽度"
          @pointerdown="startPanelResize('left', $event)"
        />
      </aside>

      <section class="flex min-w-0 flex-1 flex-col bg-muted/30">
        <div class="flex h-12 shrink-0 items-center justify-between gap-2 border-b bg-card px-3">
          <div class="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <span class="font-medium text-foreground">Vamis 可视化编辑器</span>
            <template v-if="selected"><span>/</span><span class="truncate">{{ selected.info?.name || selected.label }}</span></template>
          </div>
          <div class="flex shrink-0 items-center gap-1">
            <Button size="sm" variant="ghost" :disabled="!manager.canUndo" title="撤销" @click="manager.undo()">↶</Button>
            <Button size="sm" variant="ghost" :disabled="!manager.canRedo" title="重做" @click="manager.redo()">↷</Button>
            <div class="mx-2 flex rounded-sm bg-muted p-0.5">
              <button type="button" class="flex items-center justify-center rounded-sm px-2 py-1 text-xs" :class="!internalMobile ? 'bg-primary text-primary-foreground' : ''" title="桌面" aria-label="桌面" @click="setMobile(false)"><EditorRendererIcon icon="toolbar/pc-preview" :size="14" /></button>
              <button type="button" class="flex items-center justify-center rounded-sm px-2 py-1 text-xs" :class="internalMobile ? 'bg-primary text-primary-foreground' : ''" title="移动（iframe 隔离）" aria-label="移动" @click="setMobile(true)"><EditorRendererIcon icon="toolbar/h5-preview" :size="14" /></button>
            </div>
            <span class="hidden text-[11px] text-muted-foreground sm:inline" title="画布尺寸（可拖拽右侧 / 底部 / 右下角手柄）">{{ canvasSizeLabel }}</span>
            <Button v-if="canvasWidth != null || canvasHeight != null" size="sm" variant="ghost" title="重置画布尺寸" @click="resetCanvasSize">自适应</Button>
            <Button size="sm" variant="ghost" @click="selectLeftPanel('source')">&lt;/&gt; 源码</Button>
            <Button size="sm" @click="togglePreview">预览</Button>
          </div>
        </div>
        <div
          class="vamis-editor-breadcrumb flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-b bg-card px-3 text-xs text-muted-foreground"
          data-editor-breadcrumb
        >
          <template v-if="selected">
            <template v-for="(node, index) in breadcrumbNodes" :key="node.id">
              <span v-if="index > 0" class="shrink-0">&gt;</span>
              <button
                type="button"
                class="shrink-0 hover:text-primary"
                :class="node.id === selected?.id ? 'font-medium text-foreground' : 'cursor-pointer'"
                :data-breadcrumb-node-id="node.id"
                @click="manager.setActiveId(node.id)"
              >{{ node.info?.name || node.label }}</button>
            </template>
          </template>
        </div>
        <ScrollArea class="min-h-0 flex-1">
          <div
            ref="stageRef"
            class="vamis-editor-stage min-h-full p-4"
            :style="stageStyle"
            @click.capture="onCanvasClick"
            @dragover="onCanvasDragOver"
            @dragleave="onCanvasDragLeave"
            @drop="onCanvasDrop"
            @contextmenu="onCanvasContextMenu"
          >
            <Alert v-if="sourceError" variant="destructive" class="mb-3">
              <AlertTitle>无法解析</AlertTitle>
              <AlertDescription class="font-mono text-xs">{{ sourceError }}</AlertDescription>
            </Alert>
            <div
              ref="canvasRef"
              class="vamis-editor-canvas mx-auto border bg-card shadow-sm"
              :class="[
                internalMobile ? 'vamis-editor-canvas--mobile max-w-full' : 'w-full',
                resizing ? 'select-none' : '',
              ]"
              :style="canvasStyle"
              data-editor-canvas
              :data-editor-mobile="internalMobile ? 'true' : 'false'"
            >
              <EditorFrame
                v-if="internalMobile"
                :schema="previewWidget"
                :env="previewEnv"
                :selection="selectionApi"
                :class="{ 'pointer-events-none': !!resizing }"
                @frame-click="onCanvasClick"
                @frame-drag-over="onCanvasDragOver"
                @frame-drag-leave="onFrameDragLeave"
                @frame-drop="onCanvasDrop"
                @frame-context-menu="onCanvasContextMenu"
                @frame-keydown="onKeydown"
              />
              <VamisRoot v-else :schema="previewWidget" :env="previewEnv" />
              <div
                class="vamis-editor-resize-handle vamis-editor-resize-handle--width"
                :class="{ 'is-active': resizing === 'width' || resizing === 'both' }"
                title="拖拽调整画布宽度"
                @pointerdown="startResize('width', $event)"
              />
              <div
                class="vamis-editor-resize-handle vamis-editor-resize-handle--height"
                :class="{ 'is-active': resizing === 'height' || resizing === 'both' }"
                title="拖拽调整画布高度"
                @pointerdown="startResize('height', $event)"
              />
              <div
                class="vamis-editor-resize-handle vamis-editor-resize-handle--corner"
                :class="{ 'is-active': resizing === 'both' }"
                title="拖拽同时调整宽高"
                @pointerdown="startResize('both', $event)"
              />
            </div>
          </div>
        </ScrollArea>
      </section>

      <aside v-if="!mini && !rightPanelCollapsed" class="vamis-editor-right-panel relative flex shrink-0 flex-col border-l bg-card" :style="{ width: `${rightPanelWidth}px` }">
        <div
          class="grid h-11 shrink-0 grid-cols-3 border-b text-sm"
          :style="{ gridTemplateColumns: 'repeat(' + panelTabTitles.length + ', minmax(0, 1fr))' }"
        >
          <button
            v-for="tab in panelTabTitles"
            :key="tab"
            type="button"
            class="border-b-2"
            :class="rightTab === tab ? 'border-primary text-primary' : 'border-transparent'"
            @click="rightTab = tab"
          >{{ tab }}</button>
        </div>
        <div v-if="panels.length > 1" class="flex shrink-0 gap-1 border-b px-3 py-2">
          <Button
            v-for="panel in panels"
            :key="panel.key"
            size="sm"
            :variant="currentPanel?.key === panel.key ? 'default' : 'ghost'"
            @click="activePanelKey = panel.key"
          >{{ panel.title || panel.key }}</Button>
        </div>
        <ScrollArea class="min-h-0 flex-1">
          <div v-if="selected" class="vamis-editor-right-panel-content">
            <component :is="panelComponent" v-if="panelComponent && rightTab === (panelTabTitles[0] || '属性')" />
            <SchemaControls
              v-else-if="currentPanelBody.length"
              :nodes="currentPanelBody"
              :value="selected.schema"
              :readonly="readonly"
              @patch="patchPanel"
            />
            <p v-else class="px-4 py-8 text-center text-xs text-muted-foreground">当前组件暂无{{ rightTab }}配置。</p>
          </div>
        </ScrollArea>
        <div
          class="vamis-editor-panel-resize vamis-editor-panel-resize--right"
          title="拖拽调整右侧面板宽度"
          @pointerdown="startPanelResize('right', $event)"
        />
      </aside>
      <EditorNodeToolbar
        :node="selected"
        :manager="manager"
        :readonly="props.readonly || isPreview"
        :stage="stageRef"
        :canvas="canvasRef"
        :insert-region="insertRegion"
        @update:insert-region="insertRegion = $event"
      />
      <EditorRegionHighlight
        v-if="!isPreview && !internalMobile"
        :manager="manager"
        :canvas="canvasRef"
        :selected="selected"
        :readonly="readonly || isPreview"
        :disabled="props.readonly"
        @select-region="onHighlightSelectRegion"
      />
      <button
        v-if="!mini"
        type="button"
        class="vamis-editor-panel-collapse vamis-editor-panel-collapse--left"
        :style="{ left: `${leftPanelCollapsed ? 47 : leftPanelWidth + 47}px` }"
        :aria-label="leftPanelCollapsed ? '展开左侧面板' : '收起左侧面板'"
        :title="leftPanelCollapsed ? '展开左侧面板' : '收起左侧面板'"
        @click.stop="leftPanelCollapsed = !leftPanelCollapsed"
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path :d="leftPanelCollapsed ? 'm6 4 4 4-4 4' : 'm10 4-4 4 4 4'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      <button
        v-if="!mini"
        type="button"
        class="vamis-editor-panel-collapse vamis-editor-panel-collapse--right"
        :style="{ right: `${rightPanelCollapsed ? 0 : rightPanelWidth - 1}px` }"
        :aria-label="rightPanelCollapsed ? '展开右侧面板' : '收起右侧面板'"
        :title="rightPanelCollapsed ? '展开右侧面板' : '收起右侧面板'"
        @click.stop="rightPanelCollapsed = !rightPanelCollapsed"
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path :d="rightPanelCollapsed ? 'm10 4-4 4 4 4' : 'm6 4 4 4-4 4'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </template>
    <div v-else class="relative min-w-0 flex-1 bg-background p-4">
      <Button class="absolute right-6 top-6 z-10" size="sm" variant="outline" @click="togglePreview">退出预览</Button>
      <VamisRoot :schema="previewWidget" :env="previewEnv" />
    </div>

    <EditorContextMenu :menu="manager.state.contextMenu" :manager="manager" />
    <EditorInsertDrawer :request="manager.state.insertPanelRequest" :manager="manager" @close="manager.closeInsertPanel()" />
    <EditorSubRendererPicker :request="manager.state.subRendererPanelRequest" :manager="manager" @close="manager.closeSubRendererPanel()" />

    <Dialog :open="!!manager.state.scaffoldRequest" @update:open="!$event && manager.cancelScaffold()">
      <DialogContent class="max-w-lg">
        <DialogHeader><DialogTitle>{{ manager.state.scaffoldRequest?.form.title || '配置组件' }}</DialogTitle></DialogHeader>
        <SchemaControls :nodes="scaffoldBody" :value="scaffoldValues" @patch="patchScaffold" />
        <DialogFooter>
          <Button variant="outline" @click="manager.cancelScaffold()">取消</Button>
          <Button @click="manager.completeScaffold(scaffoldValues)">确认</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog :open="!!quickEditNode" @update:open="!$event && manager.closeNodePopOverForm()">
      <DialogContent class="max-w-lg">
        <DialogHeader><DialogTitle>{{ quickEditNode?.info?.name || '快速配置' }}</DialogTitle></DialogHeader>
        <SchemaControls v-if="quickEditNode" :nodes="quickEditBody" :value="quickEditNode.schema" @patch="patchQuickEdit" />
        <DialogFooter><Button @click="manager.closeNodePopOverForm()">完成</Button></DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog :open="!!contextDataNode" @update:open="(open) => { if (!open) manager.closeContextData() }">
      <DialogContent class="max-w-lg" data-context-data-dialog>
        <DialogHeader><DialogTitle>上下文数据</DialogTitle></DialogHeader>
        <pre class="max-h-[60vh] overflow-auto rounded-md bg-muted p-3 text-xs leading-relaxed" data-context-data-json>{{ contextDataJson }}</pre>
        <DialogFooter><Button variant="outline" @click="manager.closeContextData()">关闭</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
