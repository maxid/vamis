<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, shallowReactive, watch, watchEffect } from 'vue'
import '@maxid-open/vamis'
import { ToastHost, VamisRoot } from '@maxid-open/vamis'
import {
  IR_API_VERSION,
  applyEnvelopeSchema,
  canInsertChild,
  cloneSchema,
  compileIrToWidget,
  createDefaultEnv,
  formatSchemaAs,
  getDefaultLocale,
  insertKeyFor,
  jsonToIr,
  makeTranslator,
  normalizeLocale,
  parseSchemaText,
  parseToIr,
  provideEditorSelection,
  provideEnv,
  setByPathCopy,
  type EnvelopeCodec,
  type IrDocument,
  type RendererEnv,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Input,
  ScrollArea,
} from '@maxid-open/vamis-ui'
import './builtins'
import './editor.css'
import { EditorManager, EditorManagerKey, primaryRegionKey, type EditorNode } from './manager'
import type { PanelItem, SubRendererInfo } from './plugin'
import { buildOutlineNodes, collectDialogEntries, filterOutlineNodes } from './tree'
import { PALETTE_MIME, TREE_MIME, matchesPaletteKeyword, matchesPaletteScope } from './palette'
import SchemaTreeNav from './SchemaTreeNav.vue'
import GlobalVariablesPanel from './GlobalVariablesPanel.vue'
import SchemaControls from './SchemaControls.vue'
import { panelTabDescriptorsForBody } from './panels'
import { localizePropertyContractPanel } from './property-contract'
import { localizeStyleContractPanel } from './style-contract'
import { unwrapEventPanelNodes } from './event-actions'
import EditorSourcePanel from './EditorSourcePanel.vue'
import { EditorOpenNodeSourceKey } from './contract-readonly'
import EditorFrame from './EditorFrame.vue'
import EditorRendererIcon from './EditorRendererIcon.vue'
import EditorNodeToolbar from './EditorNodeToolbar.vue'
import EditorSelectionOverlay from './EditorSelectionOverlay.vue'
import EditorRegionHighlight from './EditorRegionHighlight.vue'
import EditorContextMenu from './EditorContextMenu.vue'
import EditorInsertDrawer from './EditorInsertDrawer.vue'
import EditorSubRendererPicker from './EditorSubRendererPicker.vue'
import { applyActivePageRegionPlaceholders, ensurePreviewNodeIds, injectRegionPlaceholders } from './preview'
import { annotateEditorChildPaths } from './child-collections'
import {
  findOverlayNodeElement,
  isPlaceholderElement,
  resolveOverlayHoverPath,
  toHostViewportRect,
} from './selection-overlay'
import type { PlainRect } from './region-highlight'
import { StageViewportTracker } from './stage-viewport'
import {
  EDITOR_LEFT_RAIL_ITEMS,
  breadcrumbSiblings,
  computeSiblingInsertion,
  toolbarNodeLabel,
  hostPointFromMouseEvent,
  type DropInsertionResult,
  type DropSiblingEntry,
} from './interactions'
import type { EditorProps } from './types'
import EditorPaletteItem from './EditorPaletteItem.vue'
import EditorOutlineDrop from './EditorOutlineDrop.vue'
import EditorQuickEditPopover from './EditorQuickEditPopover.vue'
import ContextDataDialog from './ContextDataDialog.vue'
import EditorScaffoldDialog from './EditorScaffoldDialog.vue'
import MobileDeviceToolbar from './MobileDeviceToolbar.vue'
import type { NodeSourceFormat } from './node-source'
import {
  EditorTranslateKey,
  localizeEditorCommonGroups,
  localizeEditorPanelTabTitle,
  registerEditorLocales,
} from './editor-i18n'
import { EDITOR_SHORTCUTS, isMacPlatform, shortcutDisplayTitle, shortcutKeysFor } from './shortcut-items'
import { EditorTooltipController } from './editor-tooltip'
import { EditorOverlayLayerController } from './editor-overlay'
import { buildLeftPanelHandleStyle, buildLeftPanelStyle } from './left-panel-layout'
import {
  applyMobileCustomDimension,
  applyMobileDevicePreset,
  applyMobileScale,
  computeMobileAutoScale,
  createMobileDeviceState,
  mobileShellBoxStyle,
  mobileShellCanvasStyle,
  rotateMobileDevice,
} from './mobile-device'

const props = withDefaults(defineProps<EditorProps>(), { autoFocus: true })
const emit = defineEmits<{
  change: [value: SchemaObject]
  'update:modelValue': [value: SchemaObject | string]
  'update:preview': [value: boolean]
  'update:isMobile': [value: boolean]
  save: []
}>()

interface ExternalEnvelopeState {
  codec: EnvelopeCodec
  doc: unknown
}

interface ParsedInput {
  root: SchemaObject
  ir: IrDocument
  text?: string
  external?: ExternalEnvelopeState
}

function resolveEditorEnvelopeCodec(input: unknown): { codec: EnvelopeCodec; raw: unknown } | null {
  if (!props.envelopeRegistry && !props.envelopeCodec) return null
  let raw: unknown = input
  if (typeof raw === 'string') {
    try {
      raw = parseSchemaText(raw)
    } catch {
      return null
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const codec = props.envelopeCodec || props.envelopeRegistry?.resolve(raw)
  if (!codec || codec.id === 'vamis.native') return null
  return { codec, raw }
}

function parseInput(input: SchemaObject | string | undefined): ParsedInput {
  const externalMatch = resolveEditorEnvelopeCodec(input)
  if (externalMatch) {
    const plainEnvelope = cloneSchema(externalMatch.raw)
    const root = externalMatch.codec.toSchema(plainEnvelope) as SchemaObject
    const ir = jsonToIr(root)
    return {
      root,
      ir,
      text: typeof input === 'string' ? input : undefined,
      external: { codec: externalMatch.codec, doc: plainEnvelope },
    }
  }
  const ir = typeof input === 'string' ? parseToIr(input) : jsonToIr(input || { type: 'page', body: [] })
  return { root: compileIrToWidget(ir), ir, text: typeof input === 'string' ? input : undefined }
}

const initialInput = props.value ?? props.modelValue
const initial = parseInput(initialInput)
const envelope = ref(initial.ir)
let activeExternalEnvelope: ExternalEnvelopeState | null = initial.external || null
let lastExternalEnvelopeObject: unknown = null
const sourceFormat = ref<'yaml' | 'json'>(
  typeof initialInput === 'string' && initialInput.trim().startsWith('{') ? 'json' : 'yaml',
)
const sourceText = ref(initial.text || formatSchemaAs(initial.external ? initial.external.doc : initial.root, sourceFormat.value))
const sourceError = ref('')
const dropPath = ref<string | null>(null)
const hoverPath = ref<string | null>(null)
const activeRegionState = ref<{ path: string; region: string } | null>(null)
const hoverRegionState = ref<{ path: string; region: string } | null>(null)
const dropRegionState = ref<{ path: string; region: string } | null>(null)
const paletteSearch = ref('')
const leftPanel = ref<'components' | 'outline' | 'source' | 'globals'>('components')
const nodeSourceFormat = ref<NodeSourceFormat>('yaml')
const leftPanelCollapsed = ref(false)
const leftPanelFloating = ref(false)
const rightPanelCollapsed = ref(false)
const leftRailRef = ref<HTMLElement | null>(null)
const editorBodyRef = ref<HTMLElement | null>(null)
const floatingPanelRect = reactive({ left: 48, top: 48, height: 600 })
const shortcutOpen = ref(false)
const openBreadcrumbId = ref<string | null>(null)
const mobileView = reactive(createMobileDeviceState())
const isMac = isMacPlatform()
let disposeEditorTooltip: (() => void) | null = null
let disposeEditorOverlayLayer: (() => void) | null = null
const handledKeyEvents = new WeakSet<KeyboardEvent>()

const paletteScope = ref<'base' | 'custom'>('base')
const collapsedPaletteGroups = ref<Record<string, boolean>>({})
const rightTab = ref<string>('properties')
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
const stageViewportTracker = new StageViewportTracker(
  () => stageRef.value,
  (height) => {
    stageViewportHeight.value = height
  },
)
const resizing = ref<'' | 'width' | 'height' | 'both'>('')
const rootRef = ref<HTMLElement | null>(null)
const stageRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLElement | null>(null)
const internalPreview = ref(!!props.preview)
const internalMobile = ref(!!props.isMobile)
let lastObject: SchemaObject | null = null
let lastText = initial.text || ''

registerEditorLocales()
const editorLocale = computed(() => props.vamisEnv?.locale ?? props.amisEnv?.locale ?? getDefaultLocale())
const editorTranslate = computed<TranslateFn>(() => {
  const hostTranslate = props.vamisEnv?.translate ?? props.amisEnv?.translate
  if (hostTranslate) return hostTranslate
  return makeTranslator(normalizeLocale(editorLocale.value))
})

const manager = new EditorManager(
  {
    ...props,
    translate: (str, data) => editorTranslate.value(str, data),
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
provide(EditorManagerKey, manager)
provide(EditorOpenNodeSourceKey, (nodeId?: string) => {
  if (nodeId && nodeId !== manager.state.activeId) manager.setActiveId(nodeId)
  selectLeftPanel('source')
})
const isPreview = computed(() => internalPreview.value)
const selected = computed(() => {
  void manager.state.version
  return manager.activeNode
})
const selectedPath = computed<string | null>({
  get: () => (manager.state.activeId && selected.value ? selected.value.path : null),
  set: (path: string | null) => {
    if (typeof path === 'string') manager.setActivePath(path)
    else manager.setActiveId('')
  },
})
const selectionApi = {
  selectedPath,
  dropPath,
  select(path: string) {
    if (dragState.active) return
    manager.setActivePath(path)
  },
  enabled: computed(() => !isPreview.value),
}
provideEditorSelection(selectionApi)

const previewWidget = computed(() => {
  void manager.state.version
  void manager.state.activeId
  const context = { activePath: selectedPath.value, dropPath: dropPath.value }
  const cloned = cloneSchema(manager.state.schema)
  const filtered = props.schemaFilter ? props.schemaFilter(cloned, isPreview.value) : cloned
  const resolveCollections = (schema: SchemaObject) => manager.resolveChildCollections(schema)
  annotateEditorChildPaths(filtered, resolveCollections)
  ensurePreviewNodeIds(filtered, resolveCollections)
  if (!isPreview.value) {
    applyActivePageRegionPlaceholders(filtered, context, editorTranslate.value, resolveCollections)
    injectRegionPlaceholders(filtered, manager, context, editorTranslate.value, resolveCollections)
  }
  return filtered
})
const canvasStyle = computed<Record<string, string>>(() => {
  if (internalMobile.value) return mobileShellCanvasStyle(mobileView)
  const style: Record<string, string> = {}
  if (canvasWidth.value != null) style.width = `${canvasWidth.value}px`
  if (canvasHeight.value != null) style.height = `${canvasHeight.value}px`
  else if (stageViewportHeight.value != null) {
    style.minHeight = `${Math.max(320, stageViewportHeight.value - 32)}px`
  }
  return style
})
const stageStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (stageViewportHeight.value != null) style.minHeight = `${stageViewportHeight.value}px`
  return style
})
const mobileSlotStyle = computed(() => mobileShellBoxStyle(mobileView))
const mobileLayoutRevision = computed(
  () => `${mobileView.device}:${mobileView.width}x${mobileView.height}@${mobileView.scale}`,
)
const leftPanelStyle = computed<Record<string, string>>(() =>
  buildLeftPanelStyle({
    width: leftPanelWidth.value,
    floating: leftPanelFloating.value,
    collapsed: leftPanelCollapsed.value,
    floatingRect: floatingPanelRect,
  }),
)
const leftPanelHandleStyle = computed<Record<string, string>>(() =>
  buildLeftPanelHandleStyle({
    width: leftPanelWidth.value,
    floating: leftPanelFloating.value,
    collapsed: leftPanelCollapsed.value,
    floatingRect: floatingPanelRect,
  }),
)
const defaultEnvForJump = createDefaultEnv({ parseLocation: false })
const canvasLocale = computed(() => normalizeLocale(editorLocale.value))
const canvasTranslate: TranslateFn = (str, data) => editorTranslate.value(str, data)
const previewEnv = computed<Partial<RendererEnv>>(() => {
  const base = {
    ...(props.amisEnv || {}),
    ...(props.vamisEnv || {}),
  }
  const baseJumpTo = base.jumpTo || defaultEnvForJump.jumpTo
  return {
    ...base,
    locale: canvasLocale.value,
    translate: canvasTranslate,
    theme: props.theme || props.vamisEnv?.theme || props.amisEnv?.theme,
    parseLocation: false,
    // 画布局部外观：主题/圆角仅作用于画布根节点，不污染编辑器外壳。
    appearanceScope: 'local',
    // 设计态拦截跳转（Nav/Breadcrumb 子项点击直接调 env.jumpTo，DOM preventDefault 拦不住）；预览态正常跳转。
    jumpTo: (to, opts) => {
      if (!isPreview.value) return
      return baseJumpTo(to, opts)
    },
  }
})
provide(EditorTranslateKey, editorTranslate)
const panelFieldTranslate = editorTranslate
const editorPanelEnv = shallowReactive(
  createDefaultEnv({ ...(previewEnv.value as RendererEnv), parseLocation: false }),
) as RendererEnv
editorPanelEnv.translate = (str, data) => editorTranslate.value(str, data)
watchEffect(() => {
  editorPanelEnv.locale = normalizeLocale(editorLocale.value)
})
provideEnv(editorPanelEnv)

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

const shellText = (key: string) => editorTranslate.value(key)
const leftPanelTitle = computed(() => {
  switch (leftPanel.value) {
    case 'outline':
      return editorTranslate.value('Editor.leftPanel.outline')
    case 'globals':
      return editorTranslate.value('Editor.leftPanel.globals')
    case 'source':
      return editorTranslate.value('Editor.leftPanel.source')
    default:
      return editorTranslate.value('Editor.leftPanel.components')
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
const hasMultiSelection = computed(() => {
  void manager.state.version
  return manager.state.selections.length > 0
})
const LEFT_RAIL_TOOLTIP_KEYS: Record<string, string> = {
  components: 'Editor.leftPanel.components',
  globals: 'Editor.leftPanel.globals',
  outline: 'Editor.leftRail.outline',
  source: 'Editor.leftRail.source',
}
const visibleLeftRailItems = computed(() => {
  const items = hasMultiSelection.value
    ? EDITOR_LEFT_RAIL_ITEMS.filter((item) => item.key !== 'source')
    : EDITOR_LEFT_RAIL_ITEMS
  return items.map((item) => ({
    ...item,
    tooltip: editorTranslate.value(LEFT_RAIL_TOOLTIP_KEYS[item.key]),
  }))
})
const shortcutItems = computed(() =>
  EDITOR_SHORTCUTS.map((item) => ({
    ...item,
    title: shortcutDisplayTitle(item.id, item.title, editorTranslate.value),
    letters: shortcutKeysFor(item, isMac),
  })),
)
const sourceTargetNode = computed<EditorNode | undefined>(() => {
  void manager.state.version
  void manager.state.activeId
  return selected.value || manager.getNodeByPath('')
})

watch(hasMultiSelection, (multi) => {
  if (multi && leftPanel.value === 'source') selectLeftPanel('components')
})
watch(
  () => selected.value?.id,
  () => {
    openBreadcrumbId.value = null
  },
)

function selectLeftPanel(key: 'components' | 'outline' | 'source' | 'globals') {
  if (key === 'source' && hasMultiSelection.value) return
  if (key !== leftPanel.value && (key === 'source' || leftPanel.value === 'source')) {
    sourceError.value = ''
    if (key === 'source') nodeSourceFormat.value = 'yaml'
  }
  leftPanel.value = key
  leftPanelCollapsed.value = false
  if (key !== 'outline') selectedRegionNodePath.value = ''
}

function breadcrumbSiblingsFor(node: EditorNode): EditorNode[] {
  return breadcrumbSiblings(node)
}

function selectBreadcrumbNode(id: string) {
  openBreadcrumbId.value = null
  manager.setActiveId(id)
}

function setBreadcrumbOpen(id: string, open: boolean) {
  if (open) openBreadcrumbId.value = id
  else if (openBreadcrumbId.value === id) openBreadcrumbId.value = null
}

function syncFloatingPanelRect() {
  const rail = leftRailRef.value
  const body = editorBodyRef.value
  if (!rail || !body) return
  const railRect = rail.getBoundingClientRect()
  const bodyRect = body.getBoundingClientRect()
  if (railRect.width > 0 && bodyRect.height > 0) {
    floatingPanelRect.left = railRect.right
    floatingPanelRect.top = bodyRect.top
    floatingPanelRect.height = bodyRect.height
  }
}

function toggleLeftPanelFloating() {
  leftPanelFloating.value = !leftPanelFloating.value
  if (leftPanelFloating.value) {
    leftPanelCollapsed.value = false
    syncFloatingPanelRect()
    nextTick(syncFloatingPanelRect)
  }
}

function toggleLeftPanelCollapsed() {
  leftPanelCollapsed.value = !leftPanelCollapsed.value
  nextTick(syncFloatingPanelRect)
}

function onOutlineSelect(path: string) {
  selectedRegionNodePath.value = ''
  activeRegionState.value = null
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
  activeRegionState.value = { path: parentNode.path, region: regionKey }
  selectedRegionNodePath.value = `${parentNode.path}::region:${regionKey}`
}

watch(
  () => selected.value?.id,
  () => {
    if (activeRegionState.value && activeRegionState.value.path !== selected.value?.path) {
      activeRegionState.value = null
    }
    const regions = selectedRegions.value
    insertRegion.value = regions.some((region) => region.key === insertRegion.value)
      ? insertRegion.value
      : selected.value
        ? primaryRegionKey(selected.value)
        : ''
  },
  { immediate: true },
)
const panelTabs = computed(() =>
  panelTabDescriptorsForBody(currentPanel.value?.body).map((tab) => ({
    ...tab,
    title: localizeEditorPanelTabTitle(tab.id, tab.title, panelFieldTranslate.value),
  })),
)
const activePanelTabTitle = computed(
  () => panelTabs.value.find((tab) => tab.id === rightTab.value)?.title || rightTab.value,
)
const currentPanelEmptyText = computed(() =>
  editorTranslate.value('Editor.shell.currentPanelEmpty', { title: activePanelTabTitle.value }),
)
watch(
  [() => selected.value?.id, () => panelTabs.value.map((tab) => tab.id).join('|')],
  () => {
    if (!panelTabs.value.some((tab) => tab.id === rightTab.value)) {
      rightTab.value = panelTabs.value[0]?.id || 'properties'
    }
  },
  { immediate: true },
)
const currentPanelBody = computed(() => {
  const body = currentPanel.value?.body
  if (body == null) return []
  const nodes = Array.isArray(body) ? body : [body]
  for (const node of nodes) {
    if (!node || typeof node !== 'object' || node.type !== 'tabs') continue
    const match = panelTabDescriptorsForBody([node]).find((tab) => tab.id === rightTab.value)
    const tab = match?.tab
    if (tab && typeof tab === 'object') {
      const body = localizeEditorCommonGroups(
        localizeStyleContractPanel(
          localizePropertyContractPanel(
            unwrapEventPanelNodes((Array.isArray(tab.body) ? tab.body : []) as SchemaObject[]) as SchemaObject[],
            panelFieldTranslate.value,
          ),
          panelFieldTranslate.value,
        ),
        panelFieldTranslate.value,
      )
      return props.readonly
        ? body.map((node) => (node.type === 'event-editor' ? { ...node, disabled: true } : node))
        : body
    }
  }
  return rightTab.value === (panelTabs.value[0]?.id ?? 'properties')
    ? localizeEditorCommonGroups(
        localizeStyleContractPanel(
          localizePropertyContractPanel(nodes as SchemaObject[], panelFieldTranslate.value),
          panelFieldTranslate.value,
        ),
        panelFieldTranslate.value,
      )
    : []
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
const contextDataNode = computed(() =>
  manager.state.contextDataNodeId ? manager.getNodeById(manager.state.contextDataNodeId) || null : null,
)

interface EditorDragState {
  active: boolean
  kind: 'palette' | 'move' | null
  sourcePath: string | null
  sourceId: string | null
  rendererId: string | null
  targetPath: string | null
  region: string
  position: 'before' | 'after' | 'inside'
  beforeId: string | undefined
  indicatorRect: { left: number; top: number; width: number } | null
  hoverRowKey: string | null
}

function createIdleDragState(): EditorDragState {
  return {
    active: false,
    kind: null,
    sourcePath: null,
    sourceId: null,
    rendererId: null,
    targetPath: null,
    region: '',
    position: 'inside',
    beforeId: undefined,
    indicatorRect: null,
    hoverRowKey: null,
  }
}

const dragState = reactive<EditorDragState>(createIdleDragState())
const isDragging = computed(() => dragState.active)
const effectiveLeftPanelTitle = computed(() =>
  isDragging.value ? shellText('Editor.leftPanel.outline') : leftPanelTitle.value,
)
const dragIndicatorStyle = computed<Record<string, string>>(() => {
  const rect = dragState.indicatorRect
  return {
    left: `${rect ? rect.left : 0}px`,
    top: `${rect ? rect.top : 0}px`,
    width: `${rect ? rect.width : 0}px`,
    height: '3px',
  }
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
watch(isPreview, (previewing) => {
  hoverPath.value = null
  hoverRegionState.value = null
  if (previewing) {
    dropPath.value = null
    dropRegionState.value = null
    activeRegionState.value = null
  }
})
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
    if (input == null || input === lastObject || input === lastText || input === lastExternalEnvelopeObject) return
    try {
      const parsed = parseInput(input)
      envelope.value = parsed.ir
      activeExternalEnvelope = parsed.external || null
      manager.setSchema(parsed.root)
      sourceText.value = parsed.text || formatSchemaAs(parsed.external ? parsed.external.doc : manager.value, sourceFormat.value)
      sourceError.value = ''
      if (parsed.text) lastText = parsed.text
    } catch (error) {
      sourceError.value = error instanceof Error ? error.message : String(error)
    }
  },
  { deep: false },
)

function onStageWindowResize() {
  stageViewportTracker.sync()
  syncFloatingPanelRect()
}

watch(
  stageRef,
  () => {
    nextTick(() => {
      if (stageRef.value) stageViewportTracker.bind()
      else stageViewportTracker.disconnect()
    })
  },
  { flush: 'post' },
)

onMounted(() => {
  manager.init()
  nextTick(() => {
    manager.rebuild()
    if (!isPreview.value) stageViewportTracker.bind()
  })
  window.addEventListener('resize', onStageWindowResize)
  window.addEventListener('dragend', onGlobalDragEnd, true)
  document.addEventListener('dragend', onGlobalDragEnd, true)
  window.addEventListener('blur', onGlobalDragEnd)
  window.addEventListener('keydown', onGlobalKeydown)
  window.addEventListener('scroll', syncFloatingPanelRect, true)
  disposeEditorTooltip = new EditorTooltipController(document).attach()
  disposeEditorOverlayLayer = new EditorOverlayLayerController(document).attach()
})
onBeforeUnmount(() => {
  disposeEditorTooltip?.()
  disposeEditorTooltip = null
  disposeEditorOverlayLayer?.()
  disposeEditorOverlayLayer = null
  stageViewportTracker.disconnect()
  window.removeEventListener('resize', onStageWindowResize)
  window.removeEventListener('dragend', onGlobalDragEnd, true)
  document.removeEventListener('dragend', onGlobalDragEnd, true)
  window.removeEventListener('blur', onGlobalDragEnd)
  window.removeEventListener('keydown', onGlobalKeydown)
  window.removeEventListener('scroll', syncFloatingPanelRect, true)
  bindFrameDragEvents(null)
  applyDragDecorations(null, null)
  manager.dispose()
})

defineExpose({ manager })

function serialize(value: SchemaObject): string {
  const ext = activeExternalEnvelope
  if (ext) {
    if (ext.codec.roundTrip !== 'projected') {
      const applied = applyEnvelopeSchema(ext.codec, value, ext.doc)
      if (applied.ok) ext.doc = applied.envelope
    }
    envelope.value = jsonToIr(value)
    return formatSchemaAs(ext.doc, sourceFormat.value)
  }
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
    if (activeExternalEnvelope && typeof props.modelValue !== 'string') {
      const envelopeObj = cloneSchema(activeExternalEnvelope.doc) as SchemaObject
      lastExternalEnvelopeObject = envelopeObj
      emit('update:modelValue', envelopeObj)
    } else {
      emit('update:modelValue', typeof props.modelValue === 'string' ? text : value)
    }
  }
}

function onSourcePatch(value: SchemaObject, identity: string) {
  if (props.readonly || !identity) return
  if (!manager.getNodeById(identity)) return
  manager.panelChangeValue(value, undefined, identity)
}

function rendererByTransfer(event: DragEvent): SubRendererInfo | undefined {
  const id = event.dataTransfer?.getData(PALETTE_MIME) || event.dataTransfer?.getData('text/plain') || ''
  return manager.state.availableRenderers.find((item) => item.id === id || item.rendererName === id)
}

function insertRenderer(
  renderer: SubRendererInfo,
  path = selected.value?.path || '',
  regionKey?: string,
  beforeId?: string,
) {
  const target = manager.getNodeByPath(path) || manager.activeNode
  if (!target) return
  if (canInsertChild(target.schema) || target.info?.regions?.length) {
    const region = regionKey || insertRegion.value || primaryRegionKey(target)
    const schema = cloneSchema(renderer.scaffold || { type: renderer.type || renderer.rendererName })
    manager.addChild(target.id, region, schema, beforeId, renderer)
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
  activeRegionState.value = { path: payload.path, region: payload.region }
}

function findRegionOwnerNode(regionEl: Element, regionKey: string): EditorNode | undefined {
  let cur: HTMLElement | null = regionEl as HTMLElement
  while (cur) {
    const path = cur.getAttribute?.('data-editor-path')
    if (path != null) {
      const candidate = manager.getNodeByPath(path)
      if (
        candidate &&
        ((candidate.info?.regions || []).some((r) => r.key === regionKey) ||
          (regionKey === 'body' && canInsertChild(candidate.schema)))
      ) {
        return candidate
      }
    }
    cur = cur.parentElement
  }
  return undefined
}

interface FrameRectLike {
  left: number
  top: number
  width: number
  height: number
  clientWidth: number
  clientHeight: number
}

interface CanvasDropPlan extends DropInsertionResult {
  containerId: string
  containerPath: string
  region: string
  regionEl: HTMLElement | null
}

let boundFrameDragDoc: Document | null = null
let lastDragPlan: CanvasDropPlan | null = null
const decoratedSourceEls = new Set<HTMLElement>()
const decoratedRegionEls = new Set<HTMLElement>()

function setClassFlag(el: HTMLElement, cls: string, on: boolean) {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on)
}

function applyDragDecorations(sourceEl: HTMLElement | null, regionEl: HTMLElement | null) {
  const nextSource = new Set<HTMLElement>(sourceEl ? [sourceEl] : [])
  for (const el of decoratedSourceEls) {
    if (!nextSource.has(el)) {
      setClassFlag(el, 'vamis-editor-node-dragging', false)
      if (el.hasAttribute('data-editor-dragging')) el.removeAttribute('data-editor-dragging')
    }
  }
  decoratedSourceEls.clear()
  for (const el of nextSource) {
    setClassFlag(el, 'vamis-editor-node-dragging', true)
    if (el.getAttribute('data-editor-dragging') !== 'true') el.setAttribute('data-editor-dragging', 'true')
    decoratedSourceEls.add(el)
  }

  const nextRegion = new Set<HTMLElement>(regionEl ? [regionEl] : [])
  for (const el of decoratedRegionEls) {
    if (!nextRegion.has(el)) {
      setClassFlag(el, 'is-dragenter', false)
      setClassFlag(el, 'vamis-editor-dragenter', false)
    }
  }
  decoratedRegionEls.clear()
  for (const el of nextRegion) {
    setClassFlag(el, 'is-dragenter', true)
    setClassFlag(el, 'vamis-editor-dragenter', true)
    decoratedRegionEls.add(el)
  }
}

function canvasFrame() {
  const iframe = canvasRef.value?.querySelector<HTMLIFrameElement>('iframe.vamis-editor-frame')
  if (!iframe?.contentDocument) return null
  const rect = iframe.getBoundingClientRect()
  return {
    iframe,
    doc: iframe.contentDocument,
    rect: {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      clientWidth: iframe.clientWidth,
      clientHeight: iframe.clientHeight,
    } satisfies FrameRectLike,
  }
}

function findDragElementByPath(path: string, id?: string | null): HTMLElement | null {
  const frame = canvasFrame()
  if (frame) {
    const el = findOverlayNodeElement(frame.doc, path, id || undefined)
    if (el) return el
  }
  if (canvasRef.value) {
    const el = findOverlayNodeElement(canvasRef.value, path, id || undefined)
    if (el) return el
  }
  return null
}

function nodeForElement(el: HTMLElement): EditorNode | undefined {
  const id = el.getAttribute('data-editor-id') || ''
  if (id) {
    const byId = manager.getNodeById(id)
    if (byId) return byId
  }
  const path = el.getAttribute('data-editor-path')
  return path != null ? manager.getNodeByPath(path) : undefined
}

function visibleDropRegions(node: EditorNode) {
  const regions = (node.info?.regions || []).filter(
    (region) =>
      region.key !== 'columns' &&
      region.key !== 'tabs' &&
      region.key !== 'header' &&
      !region.hiddenOn?.(node.schema),
  )
  if (regions.length) return regions
  if (canInsertChild(node.schema)) return [{ key: primaryRegionKey(node), label: '内容区' }]
  return []
}

function isExcludedMoveTarget(node: EditorNode): boolean {
  if (dragState.kind !== 'move') return false
  if (dragState.sourceId && node.id === dragState.sourceId) return true
  const sourcePath = dragState.sourcePath
  if (sourcePath) {
    return node.path === sourcePath || node.path.startsWith(`${sourcePath}.`)
  }
  return false
}

function regionAcceptsPayload(
  node: EditorNode,
  regionKey: string,
  payload: SchemaObject | undefined,
  sourceNode?: EditorNode,
): boolean {
  const region = (node.info?.regions || []).find((item) => item.key === regionKey)
  if (region?.accept && payload) {
    try {
      return !!region.accept(payload, node, sourceNode)
    } catch {
      return true
    }
  }
  return true
}

function resolveRegionElement(
  owner: EditorNode,
  ownerEl: HTMLElement,
  regionKey: string,
  siblingEls: HTMLElement[] = [],
): HTMLElement | null {
  const pageClassMap: Record<string, string> = {
    body: '.vamis-page__body',
    aside: '.vamis-page__aside',
    toolbar: '.vamis-page__toolbar',
  }
  const selector = owner.type === 'page' ? pageClassMap[regionKey] : undefined
  if (selector) {
    for (const el of Array.from(ownerEl.querySelectorAll<HTMLElement>(selector))) {
      if (el.closest('[data-editor-path]') === ownerEl) return el
    }
  }
  const sharedParent = siblingEls[0]?.parentElement
  if (sharedParent && ownerEl.contains(sharedParent)) return sharedParent
  return ownerEl
}

function computeCanvasDropPlan(event: DragEvent): CanvasDropPlan | null {
  const canvas = canvasRef.value
  if (!canvas) return null
  const point = hostPointFromMouseEvent(event)
  const canvasRect = canvas.getBoundingClientRect()
  if (
    point.x < canvasRect.left - 8 ||
    point.x > canvasRect.right + 8 ||
    point.y < canvasRect.top - 8 ||
    point.y > canvasRect.bottom + 8
  ) {
    return null
  }

  const frame = canvasFrame()
  let docRoot: Document = document
  let searchRoot: HTMLElement = canvas
  let frameRectInfo: FrameRectLike | null = null
  let localX = point.x
  let localY = point.y
  if (frame && canvasRect.width > 0) {
    const frameOuter = frame.iframe.getBoundingClientRect()
    if (point.x >= frameOuter.left - 4 && point.x <= frameOuter.right + 4 && point.y >= frameOuter.top - 4 && point.y <= frameOuter.bottom + 4) {
      docRoot = frame.doc
      const frameRoot = frame.doc.querySelector<HTMLElement>('.vamis-editor-frame-root')
      if (frameRoot) searchRoot = frameRoot
      frameRectInfo = frame.rect
      localX = (point.x - frameRectInfo.left) / (frameRectInfo.width / (frameRectInfo.clientWidth || frameRectInfo.width || 1) || 1)
      localY = (point.y - frameRectInfo.top) / (frameRectInfo.height / (frameRectInfo.clientHeight || frameRectInfo.height || 1) || 1)
    }
  }

  const toHostBox = (rect: DOMRect): DropSiblingEntry['rect'] =>
    frameRectInfo ? toHostViewportRect(rect, frameRectInfo) : { left: rect.left, top: rect.top, width: rect.width, height: rect.height }

  const stack: Element[] = typeof docRoot.elementsFromPoint === 'function'
    ? docRoot.elementsFromPoint(localX, localY)
    : []
  const fallbackTarget = event.target as Element | null
  if (fallbackTarget && fallbackTarget.nodeType === 1 && !stack.includes(fallbackTarget)) stack.push(fallbackTarget)

  let hitEl: Element | null = null
  for (const el of stack) {
    if (!(el instanceof (docRoot.defaultView?.Element || Element))) continue
    if (!searchRoot.contains(el)) continue
    if (el.classList.contains('vamis-editor-resize-handle') || el.closest('.vamis-editor-resize-handle')) continue
    if (el.closest('[data-editor-path], [data-editor-region]')) {
      hitEl = el
      break
    }
  }
  if (!hitEl) return null

  const sourceNode = dragState.kind === 'move'
    ? (dragState.sourceId ? manager.getNodeById(dragState.sourceId) : undefined) ||
      (dragState.sourcePath ? manager.getNodeByPath(dragState.sourcePath) : undefined)
    : undefined
  const paletteRenderer = dragState.kind === 'palette' && dragState.rendererId
    ? manager.state.availableRenderers.find((item) => item.id === dragState.rendererId)
    : undefined
  const payloadSchema = sourceNode?.schema || paletteRenderer?.scaffold

  const buildPlanFor = (owner: EditorNode, ownerEl: HTMLElement, regionKey: string, excludeIds: Set<string>): CanvasDropPlan | null => {
    const siblingEntries: DropSiblingEntry[] = []
    const siblingEls: HTMLElement[] = []
    for (const child of owner.children || []) {
      if (child.schema.__editorPlaceholder || excludeIds.has(child.id)) continue
      if ((child.region || primaryRegionKey(owner)) !== regionKey) continue
      const childEl = findOverlayNodeElement(docRoot, child.path, child.id)
      if (!childEl || isPlaceholderElement(childEl)) continue
      const rect = toHostBox(childEl.getBoundingClientRect())
      if (rect.width <= 0 || rect.height <= 0) continue
      siblingEntries.push({ id: child.id, path: child.path, region: child.region, rect })
      siblingEls.push(childEl)
    }
    const containerRect = toHostBox(ownerEl.getBoundingClientRect())
    const insertion = computeSiblingInsertion(siblingEntries, point, containerRect)
    return {
      containerId: owner.id,
      containerPath: owner.path,
      region: regionKey,
      regionEl: resolveRegionElement(owner, ownerEl, regionKey, siblingEls),
      ...insertion,
    }
  }

  const placeholderWrap = hitEl.closest('.vamis-editor-region-placeholder-wrap') || hitEl.closest('[data-editor-placeholder="true"]')
  if (placeholderWrap) {
    const ownerPath = placeholderWrap.getAttribute('data-editor-path') || ''
    const owner = manager.getNodeByPath(ownerPath)
    const regionHit = hitEl.closest('[data-editor-region]')
    const regionKey = regionHit?.getAttribute('data-editor-region') || (owner ? primaryRegionKey(owner) : 'body')
    if (owner && !isExcludedMoveTarget(owner) && regionAcceptsPayload(owner, regionKey, payloadSchema, sourceNode)) {
      const ownerEl = findDragElementByPath(owner.path, owner.id) || (placeholderWrap as HTMLElement)
      const excludeIds = new Set<string>(sourceNode ? [sourceNode.id] : [])
      return buildPlanFor(owner, ownerEl, regionKey, excludeIds)
    }
    return null
  }

  const firstWrapper = hitEl.closest('[data-editor-path]')
  if (!firstWrapper) return null
  const wrappers: HTMLElement[] = []
  let cursor = firstWrapper as HTMLElement | null
  while (cursor) {
    if (!isPlaceholderElement(cursor)) wrappers.push(cursor)
    cursor = cursor.parentElement?.closest('[data-editor-path]') || null
  }

  for (const wrapper of wrappers) {
    const owner = nodeForElement(wrapper)
    if (!owner || isExcludedMoveTarget(owner)) continue
    const regions = visibleDropRegions(owner)
    if (!regions.length) continue

    const regionKeys = new Set(regions.map((region) => region.key))
    let regionKey = ''
    let branchChild: EditorNode | undefined
    for (const child of owner.children || []) {
      if (child.schema.__editorPlaceholder) continue
      const childEl = findOverlayNodeElement(docRoot, child.path, child.id)
      if (childEl && (childEl === hitEl || childEl.contains(hitEl))) {
        branchChild = child
        break
      }
    }
    if (branchChild?.region && regionKeys.has(branchChild.region)) {
      regionKey = branchChild.region
    } else if (!branchChild && owner.type === 'page') {
      let matchedRegion = ''
      for (const [key, selector] of [['aside', '.vamis-page__aside'], ['toolbar', '.vamis-page__toolbar']] as const) {
        if (!regionKeys.has(key)) continue
        for (const el of Array.from(wrapper.querySelectorAll<HTMLElement>(selector))) {
          if (el.closest('[data-editor-path]') !== wrapper) continue
          const rect = toHostBox(el.getBoundingClientRect())
          if (point.x >= rect.left && point.x <= rect.left + rect.width && point.y >= rect.top && point.y <= rect.top + rect.height) {
            matchedRegion = key
            break
          }
        }
        if (matchedRegion) break
      }
      regionKey = matchedRegion || (regionKeys.has('body') ? 'body' : regions[0].key)
    } else {
      regionKey = primaryRegionKey(owner)
      if (!regionKeys.has(regionKey)) regionKey = regions[0].key
    }

    if (!regionAcceptsPayload(owner, regionKey, payloadSchema, sourceNode)) {
      const fallbackRegion = regions.find((region) =>
        regionAcceptsPayload(owner, region.key, payloadSchema, sourceNode) && region.key !== 'actions',
      )
      if (!fallbackRegion) continue
      regionKey = fallbackRegion.key
    }

    const excludeIds = new Set<string>(sourceNode ? [sourceNode.id] : [])
    return buildPlanFor(owner, wrapper, regionKey, excludeIds)
  }
  return null
}

function resolveRegionElementForNode(node: EditorNode, regionKey: string): HTMLElement | null {
  const frame = canvasFrame()
  const roots: Array<{ root: ParentNode; iframeRect: FrameRectLike | null }> = []
  if (frame) roots.push({ root: frame.doc, iframeRect: frame.rect })
  if (canvasRef.value) roots.push({ root: canvasRef.value, iframeRect: null })
  for (const { root } of roots) {
    const ownerEl = findOverlayNodeElement(root, node.path, node.id)
    if (ownerEl) return resolveRegionElement(node, ownerEl, regionKey, [])
  }
  return null
}

function onPaletteDragStart(event: DragEvent, renderer: SubRendererInfo) {
  if (props.readonly) {
    event.preventDefault()
    return
  }
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'copy'
    event.dataTransfer.setData(PALETTE_MIME, renderer.id)
    event.dataTransfer.setData('text/plain', renderer.rendererName || renderer.type || renderer.id)
  }
  resetDragState()
  dragState.active = true
  dragState.kind = 'palette'
  dragState.rendererId = renderer.id
  manager.closeNodePopOverForm()
  dropPath.value = null
}

function onInternalNodeDragStartCapture(event: DragEvent) {
  if (isPreview.value || props.readonly) return
  const target = event.target as Element | null
  const tag = target?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
  const wrapper = target?.closest?.('[data-editor-path]') as HTMLElement | null
  if (!wrapper || isPlaceholderElement(wrapper)) return
  const path = wrapper.getAttribute('data-editor-path')
  if (path == null || path === '') return
  const node = nodeForElement(wrapper)
  if (!node || node.schema.__editorPlaceholder) return
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  resetDragState()
  dragState.active = true
  dragState.kind = 'move'
  dragState.sourcePath = node.path
  dragState.sourceId = node.id
  manager.closeNodePopOverForm()
  applyDragDecorations(wrapper, null)
}

function onGlobalDragEnd() {
  resetDragState()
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
  const eventEl = event.target as HTMLElement | null
  const tabLink = eventEl?.closest?.('.vamis-tabs__link') as HTMLElement | null
  if (tabLink && !tabLink.classList.contains('vamis-tabs__more-host')) {
    let tabsHost: HTMLElement | null = tabLink.parentElement
    while (tabsHost) {
      const candidatePath = tabsHost.getAttribute?.('data-editor-path')
      if (candidatePath != null) {
        const candidate = manager.getNodeByPath(candidatePath)
        if (candidate?.schema?.type === 'tabs') {
          const rawIndex = Number(tabLink.getAttribute('data-tab-index'))
          if (Number.isFinite(rawIndex) && rawIndex >= 0) {
            manager.setTabsActiveIndex(candidate.path, rawIndex)
          }
          break
        }
      }
      tabsHost = tabsHost.parentElement
    }
  }
  const placeholderWrap = eventEl?.closest?.('.vamis-editor-region-placeholder-wrap') as HTMLElement | null
  if (placeholderWrap) {
    const ownerPath = placeholderWrap.getAttribute('data-editor-path') || ''
    const owner = manager.getNodeByPath(ownerPath)
    const regionKey =
      eventEl?.closest?.('[data-editor-region]')?.getAttribute('data-editor-region') ||
      placeholderWrap.querySelector('[data-editor-region]')?.getAttribute('data-editor-region') ||
      ''
    if (owner) {
      selectedRegionNodePath.value = ''
      manager.setActiveId(owner.id)
      if (regionKey) {
        insertRegion.value = regionKey
        activeRegionState.value = { path: owner.path, region: regionKey }
      } else {
        activeRegionState.value = null
      }
    }
    return
  }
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
  const target = eventEl?.closest?.('[data-editor-id], [data-editor-path]')
  const clickedRegion = eventEl?.closest?.('[data-editor-region]')?.getAttribute('data-editor-region')
  if (target) {
    const id = target.getAttribute('data-editor-id')
    const path = target.getAttribute('data-editor-path')
    if ((event.shiftKey || event.metaKey || event.ctrlKey) && id) {
      const targetNode = manager.getNodeById(id)
      if (targetNode) {
        activeRegionState.value = null
        manager.toggleSelection(id)
        return
      }
    }
    selectedRegionNodePath.value = ''
    activeRegionState.value = null
    if (id) manager.setActiveId(id)
    else if (path != null) selectedPath.value = path
  } else {
    activeRegionState.value = null
  }
  if (clickedRegion) insertRegion.value = clickedRegion
  else if (target) {
    const p = target.getAttribute('data-editor-path')
    const n = p != null ? manager.getNodeByPath(p) : undefined
    if (n?.schema?.type === 'tabs') insertRegion.value = 'body'
  }
}

function onCanvasMouseOver(event: MouseEvent) {
  if (isPreview.value) return
  const el = event.target as Element | null
  hoverPath.value = resolveOverlayHoverPath(el)
  const regionEl = el?.closest?.('[data-editor-region]')
  const regionKey = regionEl?.getAttribute('data-editor-region') || ''
  if (regionEl && regionKey) {
    const owner = findRegionOwnerNode(regionEl, regionKey)
    hoverRegionState.value = owner ? { path: owner.path, region: regionKey } : null
  } else {
    hoverRegionState.value = null
  }
}

function onCanvasMouseLeave() {
  hoverPath.value = null
  hoverRegionState.value = null
}

function setDropRegionHighlight(value: { path: string; region: string } | null) {
  const prev = dropRegionState.value
  if (prev === value) return
  if (prev && value && prev.path === value.path && prev.region === value.region) return
  dropRegionState.value = value
}

function activeDragSourceElement(): HTMLElement | null {
  if (dragState.kind !== 'move') return null
  if (!dragState.sourcePath && !dragState.sourceId) return null
  return findDragElementByPath(dragState.sourcePath || '', dragState.sourceId)
}

function onCanvasDragOver(event: DragEvent) {
  if (isPreview.value || props.readonly) return
  const types = Array.from(event.dataTransfer?.types || [])
  const kind = dragState.kind ||
    (types.includes(PALETTE_MIME) ? 'palette' : types.includes(TREE_MIME) ? 'move' : null)
  if (!kind) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = kind === 'palette' ? 'copy' : 'move'
  if (!dragState.active) {
    dragState.active = true
    dragState.kind = kind
  }
  const plan = computeCanvasDropPlan(event)
  lastDragPlan = plan
  dragState.hoverRowKey = null
  if (plan) {
    dragState.targetPath = plan.containerPath
    dragState.region = plan.region
    dragState.position = plan.position
    dragState.beforeId = plan.beforeId
    dragState.indicatorRect = plan.indicatorRect
    setDropRegionHighlight({ path: plan.containerPath, region: plan.region })
  } else {
    dragState.indicatorRect = null
    dragState.targetPath = null
    dragState.region = ''
    setDropRegionHighlight(null)
  }
  if (dropPath.value !== null) dropPath.value = null
  applyDragDecorations(activeDragSourceElement(), plan?.regionEl || null)
}

function onCanvasDragLeave(event: DragEvent) {
  const next = event.relatedTarget as Node | null
  if (next && (event.currentTarget as HTMLElement).contains(next)) return
  const canvas = canvasRef.value
  if (canvas) {
    const point = hostPointFromMouseEvent(event)
    const rect = canvas.getBoundingClientRect()
    if (point.x >= rect.left - 4 && point.x <= rect.right + 4 && point.y >= rect.top - 4 && point.y <= rect.bottom + 4) {
      return
    }
  }
  clearDragHoverVisuals()
}

function clearDragHoverVisuals() {
  lastDragPlan = null
  dragState.indicatorRect = null
  dragState.targetPath = null
  dragState.region = ''
  dragState.beforeId = undefined
  dragState.hoverRowKey = null
  if (dropPath.value !== null) dropPath.value = null
  setDropRegionHighlight(null)
  applyDragDecorations(activeDragSourceElement(), null)
}

function resetDragState() {
  const hadDecorations = decoratedSourceEls.size > 0 || decoratedRegionEls.size > 0
  Object.assign(dragState, createIdleDragState())
  lastDragPlan = null
  if (dropPath.value !== null) dropPath.value = null
  setDropRegionHighlight(null)
  if (hadDecorations) applyDragDecorations(null, null)
}

function resolveInternalSourceNode(event: DragEvent): EditorNode | undefined {
  const from = event.dataTransfer?.getData(TREE_MIME) || ''
  if (from) {
    const byPath = manager.getNodeByPath(from)
    if (byPath) return byPath
  }
  return dragState.sourceId ? manager.getNodeById(dragState.sourceId) : undefined
}

function findPaletteRenderer(event: DragEvent): SubRendererInfo | undefined {
  return rendererByTransfer(event) || (dragState.rendererId
    ? manager.state.availableRenderers.find((item) => item.id === dragState.rendererId)
    : undefined)
}

function onCanvasDrop(event: DragEvent) {
  if (isPreview.value || props.readonly) {
    resetDragState()
    return
  }
  event.preventDefault()
  event.stopPropagation()
  const plan = computeCanvasDropPlan(event) || lastDragPlan
  const sourceNode = resolveInternalSourceNode(event)
  const renderer = sourceNode ? undefined : findPaletteRenderer(event)
  if (plan && !props.readonly) {
    if (sourceNode) {
      manager.move(plan.containerId, plan.region, sourceNode.id, plan.beforeId)
    } else if (renderer) {
      insertRenderer(renderer, plan.containerPath, plan.region, plan.beforeId)
    }
  }
  resetDragState()
}

function onDropRowDragover(event: DragEvent, rowKey: string, nodeId: string, region: string) {
  if (props.readonly) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = dragState.kind === 'move' ? 'move' : 'copy'
  dragState.hoverRowKey = rowKey
  dragState.indicatorRect = null
  dragState.beforeId = undefined
  dragState.position = 'inside'
  lastDragPlan = null
  const owner = manager.getNodeById(nodeId)
  dragState.targetPath = owner?.path || null
  dragState.region = region
  if (owner) setDropRegionHighlight({ path: owner.path, region })
  else setDropRegionHighlight(null)
  applyDragDecorations(activeDragSourceElement(), owner ? resolveRegionElementForNode(owner, region) : null)
}

function onDropRowDragleave(event: DragEvent, rowKey: string) {
  const next = event.relatedTarget as Node | null
  if (next && (event.currentTarget as HTMLElement).contains(next)) return
  if (dragState.hoverRowKey !== rowKey) return
  dragState.hoverRowKey = null
  setDropRegionHighlight(null)
  applyDragDecorations(activeDragSourceElement(), null)
}

function onDropRowDrop(event: DragEvent, _rowKey: string, nodeId: string, region: string) {
  event.preventDefault()
  event.stopPropagation()
  const owner = manager.getNodeById(nodeId)
  if (owner && !props.readonly) {
    const sourceNode = resolveInternalSourceNode(event)
    if (sourceNode) {
      manager.move(owner.id, region, sourceNode.id)
    } else {
      const renderer = findPaletteRenderer(event)
      if (renderer) insertRenderer(renderer, owner.path, region, undefined)
    }
  }
  resetDragState()
}

function openContextMenu(path: string, event: MouseEvent, region?: string) {
  if (isPreview.value || props.readonly) return
  event.preventDefault()
  event.stopPropagation()
  const node = manager.getNodeByPath(path)
  if (!node) return
  const point = hostPointFromMouseEvent(event)
  manager.openContextMenu(node.id, region || '', {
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
  const placeholderEl = el?.closest?.('.vamis-editor-region-placeholder') as HTMLElement | null
  if (placeholderEl) {
    const regionKey =
      placeholderEl.getAttribute('data-editor-region') ||
      placeholderEl.closest('[data-editor-region]')?.getAttribute('data-editor-region') ||
      ''
    let node: EditorNode | undefined
    let cur: HTMLElement | null = placeholderEl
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
    if (node && regionKey) {
      event.preventDefault()
      event.stopPropagation()
      const point = hostPointFromMouseEvent(event)
      const nodeEl = findOverlayNodeElement(canvasRef.value, node.path, node.id) || event.target as HTMLElement
      manager.openContextMenu(node.id, regionKey, {
        x: point.x,
        y: point.y,
        clientX: event.clientX,
        clientY: event.clientY,
        target: nodeEl,
      })
      return
    }
  }
  const target = el?.closest?.('[data-editor-path]:not(.vamis-editor-region-placeholder-wrap)')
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
  nextTick(() => {
    stageViewportTracker.sync()
    if (value) onFrameReady()
  })
}

function onMobileFieldPatch(key: 'device' | 'scale' | 'width' | 'height', value: unknown) {
  if (key === 'device') Object.assign(mobileView, applyMobileDevicePreset(mobileView, String(value)))
  else if (key === 'scale') Object.assign(mobileView, applyMobileScale(mobileView, Number(value)))
  else Object.assign(mobileView, applyMobileCustomDimension(mobileView, key, value))
}

function onMobileCommand(command: string) {
  if (command === 'rotate') {
    Object.assign(mobileView, rotateMobileDevice(mobileView))
    return
  }
  if (command === 'auto') {
    const viewport = stageRef.value?.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
    const rect = viewport?.getBoundingClientRect()
    mobileView.scale = computeMobileAutoScale(
      rect?.width || stageRef.value?.clientWidth || 800,
      rect?.height || stageRef.value?.clientHeight || 700,
      mobileView.width,
      mobileView.height,
    )
  }
}

function onGlobalKeydown(event: KeyboardEvent) {
  if (handledKeyEvents.has(event)) return
  const root = rootRef.value
  const target = event.target as Node | null
  if (!root) return
  if (target && target !== document.body && target !== document.documentElement && !root.contains(target)) return
  onKeydown(event)
}

function onKeydown(event: KeyboardEvent) {
  handledKeyEvents.add(event)
  const command = event.metaKey || event.ctrlKey
  const key = event.key.toLowerCase()
  if (shortcutOpen.value) return
  if (command && key === 'p') {
    if (props.readonly) return
    event.preventDefault()
    togglePreview()
    return
  }
  if (isPreview.value) return
  if (event.key === 'Escape') {
    manager.closeContextMenu()
    return
  }
  if (manager.state.contextMenu) return
  const target = event.target as HTMLElement
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return
  if (target.closest('.monaco-editor')) return
  if (command && key === 'z') {
    event.preventDefault()
    event.shiftKey ? manager.redo() : manager.undo()
  } else if (command && key === 's') {
    event.preventDefault()
    manager.config.onSave?.()
  } else if (command && key === 'c' && selected.value) {
    event.preventDefault()
    manager.copy(selected.value.id)
  } else if (command && key === 'x' && selected.value && !props.readonly) {
    event.preventDefault()
    manager.cut(selected.value.id)
  } else if (command && key === 'v' && selected.value && !props.readonly) {
    event.preventDefault()
    manager.paste(selected.value.id)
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

const scaffoldFetcher = computed<RendererEnv['fetcher']>(() => {
  return (
    props.vamisEnv?.fetcher ||
    props.amisEnv?.fetcher ||
    previewEnv.value.fetcher ||
    createDefaultEnv({ parseLocation: false }).fetcher
  )
})

function patchPanel(field: string, value: unknown) {
  if (selected.value) manager.updateField(selected.value.id, field, value)
}

function onFrameDragLeave(event: DragEvent) {
  const frame = canvasFrame()
  if (frame) {
    const rect = frame.iframe.getBoundingClientRect()
    if (event.clientX > 0 && event.clientX < frame.iframe.clientWidth && event.clientY > 0 && event.clientY < frame.iframe.clientHeight) {
      const hostX = rect.left + event.clientX * (rect.width / (frame.iframe.clientWidth || rect.width || 1))
      const hostY = rect.top + event.clientY * (rect.height / (frame.iframe.clientHeight || rect.height || 1))
      const canvasRect = canvasRef.value?.getBoundingClientRect()
      if (canvasRect && hostX > canvasRect.left && hostX < canvasRect.right && hostY > canvasRect.top && hostY < canvasRect.bottom) return
    }
  }
  clearDragHoverVisuals()
}

function bindFrameDragEvents(doc: Document | null) {
  if (boundFrameDragDoc === doc) return
  if (boundFrameDragDoc) {
    boundFrameDragDoc.removeEventListener('dragstart', onInternalNodeDragStartCapture, true)
    boundFrameDragDoc.removeEventListener('dragend', onGlobalDragEnd, true)
  }
  boundFrameDragDoc = doc
  if (boundFrameDragDoc) {
    boundFrameDragDoc.addEventListener('dragstart', onInternalNodeDragStartCapture, true)
    boundFrameDragDoc.addEventListener('dragend', onGlobalDragEnd, true)
  }
}

function onFrameReady() {
  const frame = canvasFrame()
  bindFrameDragEvents(frame?.doc || null)
}

watch(
  internalMobile,
  (mobile) => {
    if (!mobile) bindFrameDragEvents(null)
    else nextTick(onFrameReady)
  },
)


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
    ref="rootRef"
    class="vamis-editor-shell relative flex h-full min-h-[36rem] flex-col overflow-hidden border bg-card text-card-foreground outline-none"
    :class="[props.className, { 'is-preview': isPreview }]"
    tabindex="0"
    @keydown="onKeydown"
    @click="manager.closeContextMenu()"
  >
    <div
      class="vamis-editor-header relative flex h-12 shrink-0 items-center justify-between gap-2 border-b bg-card px-3"
      data-editor-header
    >
      <div class="vamis-editor-header-brand flex min-w-0 items-center text-xs">
        <span class="font-medium text-foreground">{{ shellText('Editor.shell.brand') }}</span>
      </div>
      <div class="vamis-editor-view-mode-group absolute left-1/2 flex -translate-x-1/2 items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          class="vamis-editor-mode-btn h-8 w-8 rounded-[4px]"
          :class="!internalMobile ? 'bg-muted text-primary hover:bg-muted' : 'text-muted-foreground'"
          data-mode="desktop"
          :aria-label="shellText('Editor.shell.desktopAria')"
          :data-tooltip="shellText('Editor.shell.desktopTooltip')"
          data-position="bottom"
          data-editor-tip
          @click="setMobile(false)"
        ><EditorRendererIcon icon="toolbar/pc-preview" :size="16" /></Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          class="vamis-editor-mode-btn h-8 w-8 rounded-[4px]"
          :class="internalMobile ? 'bg-muted text-primary hover:bg-muted' : 'text-muted-foreground'"
          data-mode="mobile"
          :aria-label="shellText('Editor.shell.mobileAria')"
          :data-tooltip="shellText('Editor.shell.mobileTooltip')"
          data-position="bottom"
          data-editor-tip
          @click="setMobile(true)"
        ><EditorRendererIcon icon="toolbar/h5-preview" :size="16" /></Button>
      </div>
      <div class="vamis-editor-header-actions flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          class="shortcut-icon-btn h-8 w-8"
          :aria-label="shellText('Editor.shortcut.title')"
          data-shortcut-trigger
          :data-tooltip="shellText('Editor.shortcut.tooltip')"
          data-position="bottom"
          data-editor-tip
          @click="shortcutOpen = true"
        ><EditorRendererIcon icon="editor-shortcut" :size="18" /></Button>
        <Button
          type="button"
          class="header-action-btn vamis-editor-preview-btn h-8 w-[72px] rounded-[4px] px-0 text-xs"
          :data-preview="isPreview ? 'editing' : 'preview'"
          @click="togglePreview"
        >{{ isPreview ? shellText('Editor.action.edit') : shellText('Editor.action.preview') }}</Button>
      </div>
    </div>

    <div ref="editorBodyRef" class="vamis-editor-body relative flex min-h-0 flex-1 overflow-hidden">
    <template v-if="!isPreview">
      <aside
        v-if="!mini"
        ref="leftRailRef"
        class="vamis-editor-left-rail flex w-12 shrink-0 flex-col items-start border-r bg-card pt-5"
        data-left-rail
      >
        <button
          v-for="rail in visibleLeftRailItems"
          :key="rail.key"
          type="button"
          class="vamis-editor-rail-btn"
          :class="{ 'is-active': leftPanel === rail.key }"
          :data-rail-key="rail.key"
          :data-tooltip="rail.tooltip"
          data-position="right"
          data-editor-tip
          :aria-label="rail.tooltip"
          @click="selectLeftPanel(rail.key)"
        >
          <EditorRendererIcon :icon="rail.icon" :size="18" />
        </button>
      </aside>

      <aside
        v-if="!mini && !leftPanelCollapsed"
        class="vamis-editor-left-panel relative flex shrink-0 flex-col border-r bg-card"
        :class="{ 'vamis-editor-left-panel--floating': leftPanelFloating }"
        :data-left-panel="isDragging ? 'outline' : leftPanel"
        :data-floating="leftPanelFloating ? 'true' : 'false'"
        :style="leftPanelStyle"
      >
        <div class="relative flex h-12 shrink-0 items-center border-b px-4 pr-10">
          <h2 class="text-sm font-medium">{{ effectiveLeftPanelTitle }}</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            class="vamis-editor-panel-pin"
            :aria-label="leftPanelFloating ? shellText('Editor.shell.unpinPanel') : shellText('Editor.shell.pinPanel')"
            :data-pin-icon="leftPanelFloating ? 'editor-fixed' : 'editor-no-fixed'"
            :data-tooltip="leftPanelFloating ? shellText('Editor.shell.unpinPanel') : shellText('Editor.shell.pinPanel')"
            data-position="right"
            data-editor-tip
            @click.stop="toggleLeftPanelFloating"
          >
            <EditorRendererIcon
              :icon="leftPanelFloating ? 'editor-fixed' : 'editor-no-fixed'"
              :size="16"
            />
          </Button>
        </div>
        <template v-if="isDragging">
          <div class="grid shrink-0 grid-cols-2 border-b text-sm">
            <span class="border-b-2 border-primary py-2 text-center text-primary">{{ shellText('Editor.shell.componentOutline') }}</span>
            <span class="border-b-2 border-transparent py-2 text-center text-muted-foreground">{{ shellText('Editor.shell.dialogList') }}</span>
          </div>
          <EditorOutlineDrop
            :manager="manager"
            :source-id="dragState.sourceId"
            :source-path="dragState.sourcePath"
            :active-row-key="dragState.hoverRowKey"
            @row-dragover="onDropRowDragover"
            @row-dragleave="onDropRowDragleave"
            @row-drop="onDropRowDrop"
          />
        </template>
        <div v-if="leftPanel === 'components'" v-show="!isDragging" class="flex min-h-0 flex-1 flex-col">
          <div class="grid shrink-0 grid-cols-2 border-b text-sm">
            <button
              type="button"
              class="border-b-2 py-2"
              :class="paletteScope === 'base' ? 'border-primary text-primary' : 'border-transparent'"
              @click="paletteScope = 'base'"
            >{{ shellText('Editor.palette.systemComponents') }}</button>
            <button
              type="button"
              class="border-b-2 py-2"
              :class="paletteScope === 'custom' ? 'border-primary text-primary' : 'border-transparent'"
              @click="paletteScope = 'custom'"
            >{{ shellText('Editor.palette.customComponents') }}</button>
          </div>
          <div class="border-b p-3">
            <Input v-model="paletteSearch" :placeholder="shellText('Editor.palette.searchPlaceholder')" :aria-label="shellText('Editor.palette.searchAria')" />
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
                  <EditorPaletteItem
                    v-for="item in group.items"
                    :key="`${group.title}:${item.id}`"
                    :item="item"
                    @insert="onPaletteClick"
                    @dragstart="onPaletteDragStart"
                    @dragend="resetDragState"
                  />
                </div>
              </section>
              <p v-if="!palette.length" class="py-8 text-center text-xs text-muted-foreground">{{ shellText('Editor.palette.noMatch') }}</p>
            </div>
          </ScrollArea>
        </div>
        <template v-if="!isDragging && leftPanel === 'outline'">
          <div class="grid shrink-0 grid-cols-2 border-b text-sm">
            <button
              type="button"
              class="border-b-2 py-2"
              :class="outlineTab === 'outline' ? 'border-primary text-primary' : 'border-transparent'"
              data-outline-tab="outline"
              @click="outlineTab = 'outline'"
            >{{ shellText('Editor.shell.componentOutline') }}</button>
            <button
              type="button"
              class="border-b-2 py-2"
              :class="outlineTab === 'dialogs' ? 'border-primary text-primary' : 'border-transparent'"
              data-outline-tab="dialogs"
              @click="outlineTab = 'dialogs'"
            >{{ shellText('Editor.shell.dialogList') }}</button>
          </div>
          <template v-if="outlineTab === 'outline'">
            <div class="shrink-0 border-b p-2">
              <Input v-model="outlineSearch" :placeholder="shellText('Editor.shell.outlineSearchPlaceholder')" :aria-label="shellText('Editor.shell.outlineSearchPlaceholder')" />
            </div>
            <ScrollArea class="min-h-0 flex-1">
              <nav class="p-2 text-sm">
                <SchemaTreeNav
                  :nodes="outlineNodes"
                  :selected-path="selectedPath ?? ''"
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
              <p v-if="!dialogEntries.length" class="py-8 text-center text-xs text-muted-foreground">{{ shellText('Editor.shell.noDialogs') }}</p>
            </div>
          </ScrollArea>
        </template>
        <ScrollArea v-if="!isDragging && leftPanel === 'globals'" class="min-h-0 flex-1">
          <GlobalVariablesPanel :manager="manager" />
        </ScrollArea>
        <div
          v-if="!isDragging && leftPanel === 'source' && !hasMultiSelection"
          class="vamis-editor-embedded-source flex min-h-0 flex-1 flex-col"
          data-source-panel
        >
          <div v-if="sourceError" class="shrink-0 border-b px-3 py-1.5 text-xs text-destructive" data-source-panel-error>{{ sourceError }}</div>
          <div class="vamis-editor-embedded-source-body flex min-h-0 flex-1 flex-col px-2 py-2">
            <EditorSourcePanel
              v-if="sourceTargetNode"
              :schema="sourceTargetNode.schema"
              :identity="sourceTargetNode.id"
              :format="nodeSourceFormat"
              :readonly="readonly"
              @update:format="nodeSourceFormat = $event"
              @patch="onSourcePatch"
              @error="sourceError = $event"
            />
          </div>
        </div>
        <div
          class="vamis-editor-panel-resize vamis-editor-panel-resize--left"
          :data-tooltip="shellText('Editor.shell.resizeLeftPanel')"
          data-position="right"
          data-editor-tip
          @pointerdown="startPanelResize('left', $event)"
        />
      </aside>
    </template>

      <section class="vamis-editor-main flex min-w-0 flex-1 flex-col bg-muted/30" data-editor-main>
        <div
          v-if="!isPreview"
          class="vamis-editor-breadcrumb flex shrink-0 items-center gap-1 overflow-x-auto border-b bg-card px-3 text-xs text-muted-foreground"
          data-editor-breadcrumb
        >
          <template v-if="selected">
            <template v-for="(node, index) in breadcrumbNodes" :key="node.id">
              <span v-if="index > 0" class="shrink-0">&gt;</span>
              <HoverCard
                v-if="breadcrumbSiblingsFor(node).length > 1"
                :open="openBreadcrumbId === node.id"
                :open-delay="80"
                :close-delay="160"
                @update:open="setBreadcrumbOpen(node.id, $event)"
              >
                <HoverCardTrigger as-child>
                  <button
                    type="button"
                    class="vamis-editor-breadcrumb-item shrink-0 hover:text-primary"
                    :class="node.id === selected?.id ? 'font-medium text-foreground' : 'cursor-pointer'"
                    :data-breadcrumb-node-id="node.id"
                    :data-node-id="node.id"
                    @click="selectBreadcrumbNode(node.id)"
                  >{{ toolbarNodeLabel(node) }}</button>
                </HoverCardTrigger>
                <HoverCardContent
                  side="bottom"
                  align="start"
                  :side-offset="1"
                  class="vamis-editor-breadcrumb-siblings-popover z-[2300] w-auto min-w-[120px] max-w-[260px] border bg-popover p-1 text-popover-foreground shadow-md"
                >
                  <ul class="vamis-editor-breadcrumb-siblings max-h-60 overflow-y-auto">
                    <li v-for="sib in breadcrumbSiblingsFor(node)" :key="sib.id">
                      <button
                        type="button"
                        class="vamis-editor-breadcrumb-sibling flex w-full items-center rounded-sm px-2 py-1 text-left text-xs hover:bg-accent"
                        :class="{ 'is-active bg-accent font-medium text-primary': sib.id === node.id }"
                        :data-breadcrumb-sibling-id="sib.id"
                        :data-node-id="sib.id"
                        @click.stop="selectBreadcrumbNode(sib.id)"
                      >{{ toolbarNodeLabel(sib) }}</button>
                    </li>
                  </ul>
                </HoverCardContent>
              </HoverCard>
              <button
                v-else
                type="button"
                class="vamis-editor-breadcrumb-item shrink-0 hover:text-primary"
                :class="node.id === selected?.id ? 'font-medium text-foreground' : 'cursor-pointer'"
                :data-breadcrumb-node-id="node.id"
                :data-node-id="node.id"
                @click="selectBreadcrumbNode(node.id)"
              >{{ toolbarNodeLabel(node) }}</button>
            </template>
          </template>
        </div>
        <MobileDeviceToolbar
          v-if="internalMobile"
          :value="mobileView"
          :readonly="props.readonly || isPreview"
          @patch="onMobileFieldPatch"
          @action="onMobileCommand"
        />
        <ScrollArea class="min-h-0 flex-1">
          <div
            ref="stageRef"
            class="vamis-editor-stage min-h-full p-4"
            :style="stageStyle"
            @click.capture="onCanvasClick"
            @mouseover="onCanvasMouseOver"
            @mouseleave="onCanvasMouseLeave"
            @dragstart.capture="onInternalNodeDragStartCapture"
            @dragover="onCanvasDragOver"
            @dragleave="onCanvasDragLeave"
            @drop="onCanvasDrop"
            @contextmenu="onCanvasContextMenu"
          >
            <div
              :class="internalMobile ? 'vamis-editor-mobile-viewport-slot mx-auto' : ''"
              :style="internalMobile ? mobileSlotStyle : undefined"
            >
            <div
              ref="canvasRef"
              class="vamis-editor-canvas mx-auto border bg-card shadow-sm"
              :class="[
                internalMobile ? 'vamis-editor-canvas--mobile max-w-none shrink-0' : 'w-full',
                resizing ? 'select-none' : '',
              ]"
              :style="canvasStyle"
              data-editor-canvas
              :data-editor-mobile="internalMobile ? 'true' : 'false'"
            >
              <EditorFrame
                v-if="internalMobile"
                :schema="previewWidget"
                :renderers="props.renderers"
                :env="previewEnv"
                :selection="selectionApi"
                :class="{ 'pointer-events-none': !!resizing }"
                @ready="onFrameReady"
                @frame-click="onCanvasClick"
                @frame-drag-over="onCanvasDragOver"
                @frame-drag-leave="onFrameDragLeave"
                @frame-drop="onCanvasDrop"
                @frame-context-menu="onCanvasContextMenu"
                @frame-keydown="onKeydown"
              />
              <VamisRoot v-else :schema="previewWidget" :renderers="props.renderers" :env="previewEnv" :locale="canvasLocale" :translate="canvasTranslate" />
              <div
                v-if="!internalMobile"
                class="vamis-editor-resize-handle vamis-editor-resize-handle--width"
                :class="{ 'is-active': resizing === 'width' || resizing === 'both' }"
                :title="shellText('Editor.shell.resizeCanvasWidth')"
                @pointerdown="startResize('width', $event)"
              />
              <div
                v-if="!internalMobile"
                class="vamis-editor-resize-handle vamis-editor-resize-handle--height"
                :class="{ 'is-active': resizing === 'height' || resizing === 'both' }"
                :title="shellText('Editor.shell.resizeCanvasHeight')"
                @pointerdown="startResize('height', $event)"
              />
              <div
                v-if="!internalMobile"
                class="vamis-editor-resize-handle vamis-editor-resize-handle--corner"
                :class="{ 'is-active': resizing === 'both' }"
                :title="shellText('Editor.shell.resizeCanvasBoth')"
                @pointerdown="startResize('both', $event)"
              />
            </div>
            </div>
          </div>
        </ScrollArea>
      </section>

      <aside v-if="!isPreview && !mini && !rightPanelCollapsed" class="vamis-editor-right-panel relative flex shrink-0 flex-col border-l bg-card" :style="{ width: `${rightPanelWidth}px` }">
        <div
          class="grid h-11 shrink-0 grid-cols-3 border-b text-sm"
          :style="{ gridTemplateColumns: 'repeat(' + panelTabs.length + ', minmax(0, 1fr))' }"
        >
          <button
            v-for="tab in panelTabs"
            :key="tab.id"
            type="button"
            class="border-b-2"
            :class="rightTab === tab.id ? 'border-primary text-primary' : 'border-transparent'"
            @click="rightTab = tab.id"
          >{{ tab.title }}</button>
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
            <component :is="panelComponent" v-if="panelComponent && rightTab === (panelTabs[0]?.id || 'properties')" />
            <SchemaControls
              v-else-if="currentPanelBody.length"
              :nodes="currentPanelBody"
              :value="selected.schema"
              :readonly="readonly"
              @patch="patchPanel"
            />
            <p v-else class="px-4 py-8 text-center text-xs text-muted-foreground">{{ currentPanelEmptyText }}</p>
          </div>
        </ScrollArea>
        <div
          class="vamis-editor-panel-resize vamis-editor-panel-resize--right"
          :title="shellText('Editor.shell.resizeRightPanel')"
          @pointerdown="startPanelResize('right', $event)"
        />
      </aside>
      <EditorNodeToolbar
        v-if="!isPreview && !isDragging"
        :node="selected"
        :manager="manager"
        :readonly="props.readonly || isPreview"
        :stage="stageRef"
        :canvas="canvasRef"
        :insert-region="insertRegion"
        :revision="mobileLayoutRevision"
        @update:insert-region="insertRegion = $event"
      />
      <EditorSelectionOverlay
        v-if="!isPreview"
        :manager="manager"
        :selected-path="selectedPath"
        :hover-path="hoverPath"
        :canvas="canvasRef"
        :readonly="readonly || isPreview"
        :revision="mobileLayoutRevision"
      />
      <EditorRegionHighlight
        v-if="!isPreview && !internalMobile"
        :manager="manager"
        :canvas="canvasRef"
        :selected="selected"
        :readonly="readonly || isPreview"
        :disabled="props.readonly"
        :active-region="activeRegionState"
        :hover-region="hoverRegionState"
        :drop-region="dropRegionState"
        @select-region="onHighlightSelectRegion"
      />
      <button
        v-if="!isPreview && !mini"
        type="button"
        class="vamis-editor-panel-collapse vamis-editor-panel-collapse--left"
        :class="{ 'vamis-editor-panel-collapse--floating': leftPanelFloating && !leftPanelCollapsed }"
        :style="leftPanelHandleStyle"
        :aria-label="leftPanelCollapsed ? shellText('Editor.shell.expandLeftPanel') : shellText('Editor.shell.collapseLeftPanel')"
        :data-tooltip="leftPanelCollapsed ? shellText('Editor.shell.expandLeftPanel') : shellText('Editor.shell.collapseLeftPanel')"
        data-position="right"
        data-editor-tip
        @click.stop="toggleLeftPanelCollapsed"
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path :d="leftPanelCollapsed ? 'm6 4 4 4-4 4' : 'm10 4-4 4 4 4'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      <button
        v-if="!isPreview && !mini"
        type="button"
        class="vamis-editor-panel-collapse vamis-editor-panel-collapse--right"
        :style="{ right: `${rightPanelCollapsed ? 0 : rightPanelWidth - 1}px` }"
        :aria-label="rightPanelCollapsed ? shellText('Editor.shell.expandRightPanel') : shellText('Editor.shell.collapseRightPanel')"
        :data-tooltip="rightPanelCollapsed ? shellText('Editor.shell.expandRightPanel') : shellText('Editor.shell.collapseRightPanel')"
        data-position="left"
        data-editor-tip
        @click.stop="rightPanelCollapsed = !rightPanelCollapsed"
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path :d="rightPanelCollapsed ? 'm10 4-4 4 4 4' : 'm6 4 4 4-4 4'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </div>

    <Dialog v-model:open="shortcutOpen">
      <DialogContent class="vamis-editor-shortcut-dialog">
        <DialogDescription class="sr-only">{{ shellText('Editor.shortcut.description') }}</DialogDescription>
        <DialogHeader class="vamis-editor-shortcut-header">
          <DialogTitle>{{ shellText('Editor.shortcut.title') }}</DialogTitle>
        </DialogHeader>
        <div class="vamis-editor-shortcut-list">
          <div
            v-for="item in shortcutItems"
            :key="item.id"
            class="vamis-shortcut-item shortcut-item"
            data-shortcut-item
            :data-shortcut-id="item.id"
          >
            <span>{{ item.title }}</span>
            <span class="vamis-shortcut-keys">
              <kbd v-for="(letter, keyIndex) in item.letters" :key="keyIndex">{{ letter }}</kbd>
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <EditorContextMenu :menu="manager.state.contextMenu" :manager="manager" />
    <EditorInsertDrawer :request="manager.state.insertPanelRequest" :manager="manager" @close="manager.closeInsertPanel()" />
    <EditorSubRendererPicker :request="manager.state.subRendererPanelRequest" :manager="manager" @close="manager.closeSubRendererPanel()" />

    <EditorScaffoldDialog
      :request="manager.state.scaffoldRequest"
      :manager="manager"
      :fetcher="scaffoldFetcher"
    />
    <ToastHost />

    <EditorQuickEditPopover :node="quickEditNode" :manager="manager" :canvas="canvasRef" />
    <ContextDataDialog :node="contextDataNode" :manager="manager" :canvas="canvasRef" />

    <Teleport to="body">
      <div
        v-if="isDragging && dragState.indicatorRect"
        class="vamis-editor-drag-indicator ae-DragGhost is-ghost use-indicator"
        data-drag-indicator
        :style="dragIndicatorStyle"
        aria-hidden="true"
      />
    </Teleport>
  </div>
</template>
