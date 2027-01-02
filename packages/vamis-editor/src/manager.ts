import { reactive } from 'vue'
import {
  canInsertChild,
  cloneSchema,
  ensureArray,
  getNodeAt,
  getParentInfo,
  getRenderers,
  insertKeyFor,
  isAncestorPath,
  joinPath,
  listRuntimeComponentContracts,
  lookupLocalRendererMap,
  moveAt,
  pushToast,
  removeAt,
  resolveRenderer,
  setByPathCopy,
  type ComponentContract,
  type LocalRendererEntry,
  type RendererConfig,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import {
  BasePlugin,
  createEvent,
  type ActiveEventContext,
  type BaseEventContext,
  type BuildPanelEventContext,
  type ChangeEventContext,
  type ContextMenuEntry,
  type ContextMenuEventContext,
  type DeleteEventContext,
  type DragEventContext,
  type InsertEventContext,
  type MoveEventContext,
  type PanelItem,
  type PluginClass,
  type PluginEvent,
  type PluginEventListener,
  type PluginInterface,
  type PluginActions,
  type PluginEvents,
  type RegionConfig,
  type RendererInfo,
  type RendererPluginAction,
  type RendererPluginEvent,
  type RendererInfoResolveEventContext,
  type ReplaceEventContext,
  type ScaffoldForm,
  type SelectionEventContext,
  type SubRendererInfo,
  type ToolbarItem,
} from './plugin'
import type { SchemaNode } from '@maxid-open/vamis-core'
import type { ComponentContractDiagnostic, ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import type { EditorActionField } from './event-actions'
import { mergeExtraChildCollections, slotsChildCollections, type EditorChildCollection } from './child-collections'
import {
  composePropertyContractPanel,
  hasContractPropertyReferences,
  resolveEditorProperties,
  type HostPropertySource,
} from './property-contract'
import {
  composeStyleContractPanel,
  hasContractStyleReferences,
  resolveEditorStyles,
  type HostStyleSource,
} from './style-contract'
import { JSONPipeIn, JSONPipeOut, camelize, guid, reGenerateID, schemaLabel } from './util'
import { isBuiltinPluginEventDefaults, resolveEditorEvents } from './event-actions'

export type PluginRegistration =
  | PluginClass
  | [PluginClass, Record<string, unknown> | (() => Record<string, unknown>)]

const builtInPlugins: PluginRegistration[] = []
export const TABLE_COLUMN_RENDERER = { type: '__table-column', name: 'table-column' } as unknown as RendererConfig

export function registerEditorPlugin(klass: PluginClass) {
  klass.scene = Array.from(new Set(['global', ...(klass.scene || ['global'])]))
  klass.id = klass.id || klass.name || guid()
  const index = builtInPlugins.findIndex((entry) => {
    const current = Array.isArray(entry) ? entry[0] : entry
    return current === klass || current.id === klass.id
  })
  if (index < 0) {
    builtInPlugins.push(klass)
    return
  }
  const current = Array.isArray(builtInPlugins[index]) ? builtInPlugins[index][0] : builtInPlugins[index]
  if ((klass.priority || 0) > (current.priority || 0)) builtInPlugins.splice(index, 1, klass)
}

export function unRegisterEditorPlugin(id: string) {
  const index = builtInPlugins.findIndex((entry) => (Array.isArray(entry) ? entry[0] : entry).id === id)
  if (index >= 0) builtInPlugins.splice(index, 1)
}

export function getEditorPlugins(options: { scene?: string } = {}): PluginRegistration[] {
  const scene = options.scene || 'global'
  return builtInPlugins.filter((entry) => (Array.isArray(entry) ? entry[0] : entry).scene?.includes(scene))
}

export interface EditorManagerConfig extends PluginEventListener {
  onChange?: (value: SchemaObject) => void
  preview?: boolean
  autoFocus?: boolean
  isMobile?: boolean
  theme?: string
  scene?: string
  disableBultinPlugin?: boolean
  disableBuiltinPlugin?: boolean
  disablePluginList?: string[] | ((id: string, plugin: PluginClass) => boolean)
  plugins?: PluginRegistration[]
  /** 宿主级额外子集合解析（与插件 `extraChildCollections` 叠加，用于自定义容器/壳插槽子节点索引）。 */
  extraChildCollections?: (schema: SchemaObject) => EditorChildCollection[] | undefined | void
  /** 实例级局部渲染表（与 `<VamisRoot :renderers>` 同源）：让仅局部注册的自定义积木/Block 也能被节点索引与面板识别。 */
  renderers?: Record<string, LocalRendererEntry>
  isHiddenProps?: (key: string) => boolean
  translate?: TranslateFn
}

export interface EditorNode {
  id: string
  path: string
  schemaPath: string
  schema: SchemaObject
  label: string
  type: string
  info?: RendererInfo
  parent?: EditorNode
  region?: string
  index: number
  children: EditorNode[]
  removable: boolean
  draggable: boolean
  moveable: boolean
  duplicatable: boolean
  replaceable: boolean
}

export interface ScaffoldRequest {
  form: ScaffoldForm
  value: SchemaObject
  subRenderer?: SubRendererInfo | RendererInfo
  targetId: string
  region: string
  beforeId?: string
  mode: 'insert' | 'replace'
}

export interface InsertPanelRequest {
  mode: 'insert' | 'replace'
  targetId: string
  region: string
  beforeId?: string
}

export interface SubRendererPanelRequest {
  mode: 'insert' | 'replace'
  targetId: string
  originId?: string
  region: string
  beforeId?: string
}

interface ManagerState {
  schema: SchemaObject
  activeId: string
  selections: string[]
  availableRenderers: SubRendererInfo[]
  panels: PanelItem[]
  toolbars: ToolbarItem[]
  contextMenu: { id: string; region: string; x: number; y: number; menus: ContextMenuEntry[] } | null
  insertPanelRequest: InsertPanelRequest | null
  subRendererPanelRequest: SubRendererPanelRequest | null
  hasClipboard: boolean
  scaffoldRequest: ScaffoldRequest | null
  quickEditId: string
  contextDataNodeId: string
  version: number
}

function registrationParts(registration: PluginRegistration): [PluginClass, Record<string, unknown>] {
  if (!Array.isArray(registration)) return [registration, {}]
  const options = typeof registration[1] === 'function' ? registration[1]() : registration[1]
  return [registration[0], options || {}]
}

function defaultRegion(schema: SchemaObject): RegionConfig {
  return { key: insertKeyFor(schema), label: '内容区' }
}

const REGION_PRIORITY = ['body', 'items', 'buttons', 'tabs', 'steps', 'columns']

export function resolveTabsActiveBodyInsert(
  tabsSchema: SchemaObject,
  activeTabIndex = 0,
): { tabIndex: number; relativePath: string; region: string } {
  const list = Array.isArray(tabsSchema?.tabs) ? tabsSchema.tabs : []
  const tabIndex = list.length
    ? Math.min(list.length - 1, Math.max(0, Math.floor(Number(activeTabIndex) || 0)))
    : 0
  return {
    tabIndex,
    relativePath: list.length ? `tabs.${tabIndex}.body` : 'tabs',
    region: list.length ? 'body' : 'tabs',
  }
}

function isValidRootDataKey(key: string): boolean {
  return (
    typeof key === 'string' &&
    /^[\w$\u4e00-\u9fa5][\w$\u4e00-\u9fa5]*$/.test(key) &&
    key !== '__proto__' &&
    key !== 'constructor' &&
    key !== 'prototype'
  )
}

/** 新增组件优先落到内容区，而不是 Page 的工具栏 / 边栏。 */
export function primaryRegionKey(target: EditorNode): string {
  if (target.schema?.type === 'tabs') return 'body'
  const regions = target.info?.regions || []
  for (const key of REGION_PRIORITY) {
    if (regions.some((region) => region.key === key)) return key
  }
  return regions[0]?.key || insertKeyFor(target.schema)
}

/** 从子节点路径（如 body.0.tabs.1.body.0）解析所属 tabs 容器路径与激活 tab 索引。 */
export function tabsIndexFromChildPath(
  tabsPath: string,
  candidatePath: string | undefined,
): number | undefined {
  if (!candidatePath) return undefined
  const prefix = `${tabsPath ? `${tabsPath}.` : ''}tabs.`
  if (!candidatePath.startsWith(prefix)) return undefined
  const rest = candidatePath.slice(prefix.length)
  const match = /^(\d+)(?:\.|$)/.exec(rest)
  return match ? Number(match[1]) : undefined
}

export { EditorManagerKey } from './manager-key'

export class EditorManager {
  readonly id = guid()
  readonly plugins: PluginInterface[] = []
  readonly pluginEvents: PluginEvents = {}
  readonly pluginActions: PluginActions = {}
  readonly pluginProperties: Record<string, HostPropertySource> = {}
  readonly pluginStyles: Record<string, HostStyleSource> = {}
  private readonly builtinPluginEventSources: Record<string, RendererPluginEvent[]> = {}
  private readonly eventContractDiagnostics: ComponentContractDiagnostic[] = []
  private readonly propertyContractDiagnostics: ComponentContractDiagnostic[] = []
  private readonly styleContractDiagnostics: ComponentContractDiagnostic[] = []
  readonly state: ManagerState
  readonly config: EditorManagerConfig
  private nodes = new Map<string, EditorNode>()
  private undoStack: SchemaObject[] = []
  private redoStack: SchemaObject[] = []
  private clipboardData: SchemaObject | null = null
  private tabsActiveIndices = new Map<string, number>()
  private listeners: Array<{ type: string; fn: (event: PluginEvent<any>) => unknown }> = []

  constructor(config: EditorManagerConfig = {}, schema: SchemaObject = { type: 'page', body: [] }) {
    this.config = config
    const registrations = [
      ...(config.disableBultinPlugin || config.disableBuiltinPlugin ? [] : getEditorPlugins({ scene: config.scene })),
      ...(config.plugins || []),
    ]
    for (const registration of registrations) {
      const [Plugin, options] = registrationParts(registration)
      const id = Plugin.id || Plugin.name
      if (
        Array.isArray(config.disablePluginList)
          ? config.disablePluginList.includes(id)
          : config.disablePluginList?.(id, Plugin)
      ) {
        continue
      }
      const plugin = new Plugin(this, options)
      Object.assign(plugin, options)
      this.plugins.push(plugin)
      if (plugin.rendererName) {
        if (plugin.events !== undefined) {
          if (isBuiltinPluginEventDefaults(plugin.events)) {
            this.builtinPluginEventSources[plugin.rendererName] = plugin.events
          } else {
            this.pluginEvents[plugin.rendererName] = plugin.events
          }
        }
        if (plugin.actions !== undefined) this.pluginActions[plugin.rendererName] = plugin.actions
        if (plugin.properties !== undefined) this.pluginProperties[plugin.rendererName] = plugin.properties
        if (plugin.styles !== undefined) this.pluginStyles[plugin.rendererName] = plugin.styles
      }
    }
    this.plugins.sort((a, b) => (a.order || 0) - (b.order || 0))
    this.state = reactive({
      schema: JSONPipeIn(cloneSchema(schema)),
      activeId: '',
      selections: [],
      availableRenderers: [],
      panels: [],
      toolbars: [],
      contextMenu: null,
      insertPanelRequest: null,
      subRendererPanelRequest: null,
      hasClipboard: false,
      scaffoldRequest: null,
      quickEditId: '',
      contextDataNodeId: '',
      version: 0,
    }) as ManagerState
    this.refreshNodes()
    this.buildRenderers()
    if (config.autoFocus !== false && this.state.schema.$$id) this.setActiveId(this.state.schema.$$id)
  }

  get schema(): SchemaObject {
    return this.state.schema
  }

  getPluginEvents(rendererName: string, schema: SchemaObject = { type: rendererName }): RendererPluginEvent[] | undefined {
    const resolved = resolveEditorEvents({
      type: rendererName,
      schema,
      getHostEvents: (type) => this.pluginEvents[type],
      legacyPluginEvents: this.builtinPluginEventSources[rendererName],
      includeGeneric: false,
    })
    for (const diagnostic of resolved.diagnostics) {
      if (
        !this.eventContractDiagnostics.some(
          (item) => item.type === diagnostic.type && item.path === diagnostic.path && item.reason === diagnostic.reason,
        )
      ) {
        this.eventContractDiagnostics.push({ ...diagnostic })
      }
    }
    return resolved.events ? resolved.events.map((item) => ({ ...item })) : undefined
  }

  getEventContractDiagnostics(): ComponentContractDiagnostic[] {
    return this.eventContractDiagnostics.map((item) => ({ ...item }))
  }

  getPluginProperties(rendererName: string, schema: SchemaObject = { type: rendererName }): ComponentPropertyContract[] | undefined {
    const resolved = this.resolvePropertiesForType(rendererName, schema)
    return resolved.source === 'none' ? undefined : resolved.properties
  }

  getPropertyContractDiagnostics(): ComponentContractDiagnostic[] {
    return this.propertyContractDiagnostics.map((item) => ({ ...item }))
  }

  private resolvePropertiesForType(type: string, schema?: SchemaObject) {
    const resolved = resolveEditorProperties({
      type,
      schema,
      getHostProperties: (key) => this.pluginProperties[key] ?? this.pluginProperties[key.toLowerCase()],
    })
    this.recordPropertyContractDiagnostics(resolved.diagnostics)
    return resolved
  }

  private recordPropertyContractDiagnostics(diagnostics: readonly ComponentContractDiagnostic[]) {
    for (const diagnostic of diagnostics) {
      if (
        !this.propertyContractDiagnostics.some(
          (item) => item.type === diagnostic.type && item.path === diagnostic.path && item.reason === diagnostic.reason,
        )
      ) {
        this.propertyContractDiagnostics.push({ ...diagnostic })
      }
    }
  }

  getPluginStyles(rendererName: string, schema: SchemaObject = { type: rendererName }): ComponentStyleContract[] | undefined {
    const resolved = this.resolveStylesForType(rendererName, schema)
    return resolved.source === 'none' ? undefined : resolved.styles
  }

  getStyleContractDiagnostics(): ComponentContractDiagnostic[] {
    return this.styleContractDiagnostics.map((item) => ({ ...item }))
  }

  private resolveStylesForType(type: string, schema?: SchemaObject) {
    const resolved = resolveEditorStyles({
      type,
      schema,
      getHostStyles: (key) => this.pluginStyles[key] ?? this.pluginStyles[key.toLowerCase()],
    })
    this.recordStyleContractDiagnostics(resolved.diagnostics)
    return resolved
  }

  private recordStyleContractDiagnostics(diagnostics: readonly ComponentContractDiagnostic[]) {
    for (const diagnostic of diagnostics) {
      if (
        !this.styleContractDiagnostics.some(
          (item) => item.type === diagnostic.type && item.path === diagnostic.path && item.reason === diagnostic.reason,
        )
      ) {
        this.styleContractDiagnostics.push({ ...diagnostic })
      }
    }
  }

  getPluginActions(rendererName: string): RendererPluginAction[] | undefined {
    const list = this.pluginActions[rendererName]
    if (Array.isArray(list)) return list.map((item) => ({ ...item }))
    // 回退标准组件契约 actions（含运行时注册契约）：带契约注册的生产级组件无需写编辑器插件也能出专有动作。
    const lookup = getComponentContract(rendererName)
    if (lookup.status !== 'found' || !Array.isArray(lookup.contract.actions)) return undefined
    const items = this.contractActionsToPluginActions(lookup.contract, rendererName)
    return items.length ? items : undefined
  }

  /** 汇总运行时契约注册组件的专有动作（供按钮等组件在设计器事件面板通过 `componentId` 跨组件调用）。 */
  getComponentContractActions(excludeActionTypes?: Iterable<string>): RendererPluginAction[] {
    const excluded = new Set<string>(excludeActionTypes ? Array.from(excludeActionTypes, (t) => String(t)) : [])
    const seen = new Set<string>()
    const out: RendererPluginAction[] = []
    for (const entry of listRuntimeComponentContracts()) {
      for (const item of this.contractActionsToPluginActions(entry.contract)) {
        const type = String(item.actionType || '')
        if (!type || excluded.has(type) || seen.has(type)) continue
        seen.add(type)
        out.push(item)
      }
    }
    return out
  }

  private contractActionsToPluginActions(contract: ComponentContract, filterKey?: string): RendererPluginAction[] {
    if (!Array.isArray(contract.actions)) return []
    const key = String(filterKey || contract.type || '').toLowerCase()
    const tr = (value: string) => (this.config.translate ? this.config.translate(value) || value : value)
    return contract.actions
      .filter((action) => !action.types || action.types.some((t: string) => String(t).toLowerCase() === key))
      .map((action): RendererPluginAction => {
        const fields: EditorActionField[] = []
        if (action.targetable !== false) {
          fields.push({
            key: 'componentId',
            label: tr('Editor.actionField.targetComponent.label'),
            control: 'text',
            placeholder: tr('Editor.actionField.placeholder.componentId'),
          })
        }
        for (const field of action.fields || []) {
          fields.push({
            key: field.key,
            label: field.labelKey ? tr(field.labelKey) : field.label || field.key,
            control: (field.control || 'text') as EditorActionField['control'],
            ...(field.options
              ? { options: field.options.map((opt: { label: string; value: string }) => ({ label: opt.label, value: opt.value })) }
              : {}),
            ...(field.placeholderKey
              ? { placeholder: tr(field.placeholderKey) }
              : field.placeholder !== undefined
                ? { placeholder: field.placeholder }
                : {}),
            ...(field.defaultValue !== undefined ? { defaultValue: field.defaultValue } : {}),
            ...(field.min !== undefined ? { min: field.min } : {}),
            ...(field.max !== undefined ? { max: field.max } : {}),
            ...(field.descriptionKey
              ? { description: tr(field.descriptionKey) }
              : field.description !== undefined
                ? { description: field.description }
                : {}),
          })
        }
        return {
          actionType: action.actionType,
          actionLabel: tr(action.actionLabel) || action.actionType,
          fields,
          ...(action.description ? { description: tr(action.description) } : {}),
        }
      })
  }

  get activeId(): string {
    return this.state.activeId
  }

  get activeNode(): EditorNode | undefined {
    return this.getNodeById(this.state.activeId)
  }

  get canUndo(): boolean {
    void this.state.version
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    void this.state.version
    return this.redoStack.length > 0
  }

  get hasClipboard(): boolean {
    return this.state.hasClipboard
  }

  get value(): SchemaObject {
    return JSONPipeOut(this.state.schema, this.config.isHiddenProps)
  }

  on(type: string, fn: (event: PluginEvent<any>) => unknown): () => void {
    this.listeners.push({ type, fn })
    return () => this.off(type, fn)
  }

  off(type: string, fn: (event: PluginEvent<any>) => unknown) {
    this.listeners = this.listeners.filter((listener) => listener.type !== type || listener.fn !== fn)
  }

  trigger<T extends { data?: any; [key: string]: any }>(type: string, context: T): PluginEvent<T> {
    const event = createEvent(type, context)
    const method = camelize(/^(?:before|after)/.test(type) ? type : `on-${type}`)
    const listeners = this.listeners.filter((listener) => listener.type === type).map((listener) => listener.fn)
    for (const plugin of this.plugins) {
      const handler = (plugin as unknown as Record<string, unknown>)[method]
      if (typeof handler === 'function') listeners.push(handler.bind(plugin))
    }
    const configured = (this.config as unknown as Record<string, unknown>)[method]
    if (typeof configured === 'function') listeners.push(configured as (event: PluginEvent<T>) => unknown)

    const promises: Promise<unknown>[] = []
    for (const listener of listeners) {
      const result = listener(event)
      if (result === false) {
        event.preventDefault()
        event.stopPropagation()
      } else if (result && typeof (result as Promise<unknown>).then === 'function') {
        promises.push(result as Promise<unknown>)
      } else if (result !== undefined) {
        event.setData(result)
      }
      if (event.stoped) break
    }
    if (promises.length) event.pending = Promise.all(promises)
    return event
  }

  init() {
    this.trigger('init', { data: this })
  }

  setSchema(schema: SchemaObject, record = false) {
    if (record) this.pushHistory()
    this.state.schema = JSONPipeIn(cloneSchema(schema))
    this.refreshNodes()
    if (this.state.activeId && !this.nodes.has(this.state.activeId)) {
      this.state.activeId = this.state.schema.$$id || ''
    }
    this.rebuild()
    this.state.version += 1
    this.state.insertPanelRequest = null
    this.state.subRendererPanelRequest = null
    this.state.contextDataNodeId = ''
  }

  private pushHistory() {
    this.undoStack.push(cloneSchema(this.state.schema))
    if (this.undoStack.length > 100) this.undoStack.shift()
    this.redoStack = []
    this.state.version += 1
  }

  private commit(next: SchemaObject, activeId?: string) {
    this.pushHistory()
    this.state.schema = next
    this.refreshNodes()
    if (activeId !== undefined) this.state.activeId = activeId
    if (this.state.activeId && !this.nodes.has(this.state.activeId)) {
      this.state.activeId = this.state.schema.$$id || ''
    }
    this.rebuild()
    this.emitChange()
  }

  private emitChange() {
    this.state.version += 1
    this.config.onChange?.(this.value)
  }

  undo() {
    if (this.config.onUndo) {
      this.config.onUndo()
      return
    }
    const previous = this.undoStack.pop()
    if (!previous) return
    this.redoStack.push(cloneSchema(this.state.schema))
    this.state.schema = previous
    this.refreshNodes()
    if (this.state.activeId && !this.nodes.has(this.state.activeId)) this.state.activeId = this.state.schema.$$id || ''
    this.rebuild()
    this.emitChange()
  }

  redo() {
    if (this.config.onRedo) {
      this.config.onRedo()
      return
    }
    const next = this.redoStack.pop()
    if (!next) return
    this.undoStack.push(cloneSchema(this.state.schema))
    this.state.schema = next
    this.refreshNodes()
    if (this.state.activeId && !this.nodes.has(this.state.activeId)) this.state.activeId = this.state.schema.$$id || ''
    this.rebuild()
    this.emitChange()
  }

  getNodeById(id: string): EditorNode | undefined {
    return this.nodes.get(id)
  }

  getNodeByPath(path: string): EditorNode | undefined {
    const schema = getNodeAt(this.state.schema, path)
    return schema.$$id ? this.nodes.get(schema.$$id) : undefined
  }

  getSchema(id: string): SchemaObject {
    const node = this.getNodeById(id)
    if (!node) throw new Error(`Unknown editor node: ${id}`)
    return node.schema
  }

  resolveChildCollections(schema: SchemaObject): EditorChildCollection[] {
    return mergeExtraChildCollections(schema, [
      (target) => {
        if (!target?.type) return undefined
        const lookup = getComponentContract(target.type)
        return lookup.status === 'found' ? slotsChildCollections(target, lookup.contract.slots) : undefined
      },
      ...this.plugins.map((plugin) =>
        plugin.extraChildCollections ? plugin.extraChildCollections.bind(plugin) : undefined,
      ),
      this.config.extraChildCollections,
    ])
  }

  /** 位于父节点非数组单对象 `schema` 属性槽（如路由项 `schema`）的子根：不可经集合 splice 删除/移动/替换。 */
  private isSingleObjectSchemaSlot(node: EditorNode): boolean {
    const raw = node.parent?.schema?.schema
    return (
      node.region === 'schema' &&
      !!node.parent &&
      !Array.isArray(raw) &&
      !!raw &&
      typeof raw === 'object'
    )
  }

  /** 组件契约 `slots` 声明 `multiple: false` 的单对象插槽：以单对象存储而非数组。 */
  private isContractSingleSlot(parentSchema: SchemaObject | undefined, region: string): boolean {
    if (!parentSchema?.type || !region) return false
    const lookup = getComponentContract(parentSchema.type)
    if (lookup.status !== 'found') return false
    return Boolean(lookup.contract.slots?.some((slot) => slot.key === region && slot.multiple === false))
  }

  private isContractSingleSlotChild(node: EditorNode): boolean {
    if (!node.parent || !node.region) return false
    const raw = node.parent.schema[node.region]
    return raw != null && !Array.isArray(raw) && this.isContractSingleSlot(node.parent.schema, node.region)
  }

  /** 解析节点渲染器：实例 `:renderers` 优先于全局注册表；仅有 Block 插件声明契约时兜底为可索引配置。 */
  private resolveNodeRenderer(schema: SchemaObject): RendererConfig | null {
    const type = schema.type
    if (type) {
      const local = lookupLocalRendererMap(this.config.renderers, type)
      if (local) return local
    }
    const globalRenderer = resolveRenderer(type, schema)
    if (globalRenderer) return globalRenderer
    if (
      type &&
      this.plugins.some(
        (plugin) =>
          !plugin.disabledRendererPlugin &&
          plugin.rendererName &&
          String(plugin.rendererName).toLowerCase() === String(type).toLowerCase(),
      )
    ) {
      return { type, component: {} as RendererConfig['component'] }
    }
    return null
  }

  private refreshNodes() {
    this.nodes.clear()
    const visit = (schema: SchemaObject, path: string, parent?: EditorNode, region = '', index = 0) => {
      const id = String(schema.$$id || '')
      if (!id) return
      const renderer = this.resolveNodeRenderer(schema)
      const node: EditorNode = {
        id,
        path,
        schemaPath: path,
        schema,
        label: schemaLabel(schema),
        type: schema.type || 'object',
        parent,
        region,
        index,
        children: [],
        removable: path !== '',
        draggable: path !== '',
        moveable: path !== '',
        duplicatable: path !== '',
        replaceable: true,
      }
      const isTableColumn =
        region === 'columns' &&
        !!parent &&
        ['table', 'crud', 'crud2'].includes(String(parent.schema?.type || ''))
      if (isTableColumn) {
        node.info =
          this.getEditorInfo(TABLE_COLUMN_RENDERER, path, schema) ||
          (renderer ? this.getEditorInfo(renderer, path, schema) : undefined) ||
          undefined
      } else if (renderer) {
        node.info = this.getEditorInfo(renderer, path, schema) || undefined
      }
      if (node.info) {
        node.removable = node.info.removable ?? node.removable
        node.draggable = node.info.draggable ?? node.draggable
        node.moveable = node.info.movable ?? node.moveable
        node.duplicatable = node.info.duplicatable ?? node.duplicatable
        node.replaceable = node.info.replaceable ?? node.replaceable
      }
      if (isTableColumn) {
        node.label = `${schema.label || schema.name || '列'}列`
        node.replaceable = false
      }
      this.nodes.set(id, node)
      parent?.children.push(node)
      if (this.isSingleObjectSchemaSlot(node)) {
        node.removable = false
        node.draggable = false
        node.moveable = false
        node.duplicatable = false
        node.replaceable = false
      }
      for (const collection of this.resolveChildCollections(schema)) {
        collection.nodes.forEach((child, childIndex) => {
          if (child && typeof child === 'object') {
            visit(child as SchemaObject, joinPath(path, collection.key, childIndex), node, collection.key, childIndex)
          }
        })
      }
    }
    visit(this.state.schema, '')
  }

  getEditorInfo(
    renderer: RendererConfig,
    path: string,
    schema: SchemaObject,
  ): RendererInfo | null | undefined {
    const context: RendererInfoResolveEventContext = {
      renderer,
      path,
      schemaPath: path,
      schema,
      data: null,
    }
    const before = this.trigger('before-resolve-editor-info', context)
    if (before.prevented) return before.context.data
    let info: RendererInfo | null = null
    for (const plugin of this.plugins) {
      const result = plugin.getRendererInfo?.(context)
      if (!result || !result.name) continue
      info = {
        ...result,
        name: result.name,
        id: String(schema.$$id),
        type: schema.type || renderer.type,
        plugin,
        renderer,
        schemaPath: path,
      }
      break
    }
    const after = this.trigger('after-resolve-editor-info', { ...context, data: info })
    return after.context.data
  }

  buildEventContext(idOrNode: string | EditorNode): BaseEventContext {
    const node = typeof idOrNode === 'string' ? this.getNodeById(idOrNode) : idOrNode
    if (!node) throw new Error(`Unknown editor node: ${String(idOrNode)}`)
    return {
      node,
      id: node.id,
      info: node.info as RendererInfo,
      path: node.path,
      schemaPath: node.schemaPath,
      schema: node.schema,
      data: '',
    }
  }

  setActiveId(id: string) {
    if (this.state.activeId === id) {
      if (this.state.selections.length > 0) {
        this.state.selections = []
        this.rebuild()
      }
      return
    }
    this.state.activeId = id
    this.state.selections = []
    this.rebuild()
    const node = this.getNodeById(id)
    if (node) {
      let ancestor: EditorNode | undefined = node
      while (ancestor) {
        if (ancestor.schema?.type === 'tabs') {
          const idx = tabsIndexFromChildPath(ancestor.path, node.path)
          if (idx !== undefined) this.tabsActiveIndices.set(ancestor.path, idx)
          break
        }
        ancestor = ancestor.parent
      }
      const context: ActiveEventContext = { ...this.buildEventContext(node), active: true }
      this.trigger('active', context)
    }
  }

  setActivePath(path: string) {
    const node = this.getNodeByPath(path)
    if (node) this.setActiveId(node.id)
  }

  toggleSelection(id: string) {
    const selections = this.state.selections.length
      ? [...this.state.selections]
      : this.state.activeId
        ? [this.state.activeId]
        : []
    const index = selections.indexOf(id)
    if (index >= 0) selections.splice(index, 1)
    else selections.push(id)
    this.setSelection(selections, id)
  }

  setSelection(selections: string[], id = selections[0]) {
    if (!id || !this.getNodeById(id)) return
    const context: SelectionEventContext = {
      ...this.buildEventContext(id),
      selections: selections.filter((item) => this.getNodeById(item)).map((item) => this.buildEventContext(item)),
      data: [...selections],
    }
    const event = this.trigger('selection-change', context)
    if (event.prevented) return
    if (event.context.data.length <= 1) this.setActiveId(event.context.data[0] || id)
    else {
      this.state.selections = event.context.data
      this.rebuild()
    }
  }

  buildToolbars(): ToolbarItem[] {
    const toolbars: ToolbarItem[] = []
    const node = this.activeNode
    if (node) {
      const context = this.buildEventContext(node)
      for (const plugin of this.plugins) plugin.buildEditorToolbar?.(context, toolbars)
      this.trigger('build-toolbars', { ...context, data: toolbars })
    }
    this.state.toolbars = toolbars.sort((a, b) => (a.order || 0) - (b.order || 0))
    return this.state.toolbars
  }

  buildPanels(id = this.state.activeId): PanelItem[] {
    let panels: PanelItem[] = []
    const node = this.getNodeById(id)
    if (node) {
      const context: BuildPanelEventContext = {
        ...this.buildEventContext(node),
        data: panels,
        selections: this.state.selections.map((item) => this.buildEventContext(item)),
      }
      const owners = new Map<PanelItem, PluginInterface>()
      for (const plugin of this.plugins) {
        const before = panels.length
        plugin.buildEditorPanel?.(context, panels)
        for (let index = before; index < panels.length; index += 1) owners.set(panels[index], plugin)
      }
      this.trigger('build-panels', context)
      panels = context.data || panels
      panels = panels.map((panel) => {
        const owner = owners.get(panel)
        const rawBody = (panel.body == null ? [] : Array.isArray(panel.body) ? panel.body : [panel.body]) as SchemaObject[]
        const isContractLayout = owner?.contractPanelLayout === true
        const hasPropRefs = hasContractPropertyReferences(rawBody)
        const hasStyleRefs = hasContractStyleReferences(rawBody)
        if (!isContractLayout && !hasPropRefs && !hasStyleRefs) return panel
        const type = String(node.schema.type || owner?.rendererName || '')
        let body = rawBody
        if (isContractLayout || hasPropRefs) {
          const resolved = this.resolvePropertiesForType(type, node.schema)
          const composed = composePropertyContractPanel(body, resolved.properties, {
            type,
            schema: node.schema,
            translate: this.config.translate,
            autoCollect: isContractLayout,
            enabled: resolved.source === 'contract' || resolved.source === 'host',
            strict: false,
          })
          this.recordPropertyContractDiagnostics(composed.diagnostics)
          body = composed.body
        }
        if (isContractLayout || hasStyleRefs) {
          const resolvedStyles = this.resolveStylesForType(type, node.schema)
          const composedStyles = composeStyleContractPanel(body, resolvedStyles.styles, {
            type,
            schema: node.schema,
            translate: this.config.translate,
            autoCollect: isContractLayout,
            enabled: resolvedStyles.source === 'contract' || resolvedStyles.source === 'host',
            strict: false,
          })
          this.recordStyleContractDiagnostics(composedStyles.diagnostics)
          body = composedStyles.body
        }
        return { ...panel, body }
      })
    }
    this.state.panels = panels.sort((a, b) => (a.order || 0) - (b.order || 0))
    return this.state.panels
  }

  buildRenderers(): SubRendererInfo[] {
    const renderers: SubRendererInfo[] = []
    const active = this.activeNode || this.getNodeById(String(this.state.schema.$$id))
    const context = active ? { ...this.buildEventContext(active), region: '' } : null
    for (const plugin of this.plugins) {
      const result = plugin.buildSubRenderers?.(
        context as BaseEventContext & { region?: string },
        renderers,
        getRenderers(),
      )
      if (!result) continue
      for (const [index, item] of (Array.isArray(result) ? result : [result]).entries()) {
        if (!item.name || item.disabledRendererPlugin) continue
        const pluginKey = String((plugin.constructor as { id?: string }).id || plugin.name || index)
        const stableId = `${pluginKey}:${item.name}:${item.type || item.rendererName || ''}:${index}`
        renderers.push({
          ...item,
          name: item.name,
          id: stableId,
          plugin,
          parent: this.activeNode?.info,
          order: item.order || plugin.order || 0,
        } as SubRendererInfo)
      }
    }
    this.state.availableRenderers = renderers.sort((a, b) => a.order - b.order)
    return this.state.availableRenderers
  }

  getRenderersForRegion(targetId: string, regionKey: string): SubRendererInfo[] {
    const target = this.getNodeById(targetId)
    if (!target) return []
    if (!canInsertChild(target.schema) && !target.info?.regions?.length) return []

    const context = { ...this.buildEventContext(target), region: '' }
    const collected: SubRendererInfo[] = []
    for (const plugin of this.plugins) {
      const result = plugin.buildSubRenderers?.(
        context as BaseEventContext & { region?: string },
        collected,
        getRenderers(),
      )
      if (!result) continue
      for (const [index, item] of (Array.isArray(result) ? result : [result]).entries()) {
        if (!item.name || item.disabledRendererPlugin) continue
        const pluginKey = String((plugin.constructor as { id?: string }).id || plugin.name || index)
        const stableId = `${pluginKey}:${item.name}:${item.type || item.rendererName || ''}:${index}`
        collected.push({
          ...item,
          name: item.name,
          id: stableId,
          plugin,
          parent: target.info,
          order: item.order || plugin.order || 0,
        } as SubRendererInfo)
      }
    }
    let candidates = collected.sort((a, b) => a.order - b.order)

    const regionConfig = target.info?.regions?.find((item) => item.key === regionKey)
    if (regionConfig?.hiddenOn?.(target.schema)) return []
    if (regionConfig?.accept) {
      const accept = regionConfig.accept
      candidates = candidates.filter((item) => {
        const candidate = cloneSchema(
          (item.scaffold || { type: item.type || item.rendererName || 'tpl' }) as SchemaObject,
        )
        if (item.type && !candidate.type) candidate.type = item.type
        return accept(candidate, target)
      })
    }

    const preferTag =
      regionConfig?.preferTag ||
      (regionKey === 'actions' || regionKey === 'buttons'
        ? '按钮'
        : regionKey === 'toolbar'
          ? '工具栏'
          : '')
    if (!preferTag) return candidates
    return candidates
      .map((item, index) => {
        const tags = Array.isArray(item.tags) ? item.tags : item.tags ? [item.tags] : []
        return { item, index, weight: tags.includes(preferTag) || item.name === preferTag ? 0 : 1 }
      })
      .sort((a, b) => a.weight - b.weight || a.index - b.index)
      .map((entry) => entry.item)
  }

  rebuild() {
    this.buildRenderers()
    this.buildToolbars()
    this.buildPanels()
  }

  panelChangeValue(value: SchemaObject, _diff?: unknown[], id = this.state.activeId) {
    const node = this.getNodeById(id)
    if (!node) return false
    const context: ChangeEventContext = { ...this.buildEventContext(node), value, diff: _diff }
    const event = this.trigger('before-update', context)
    if (event.prevented) return false
    const next = cloneSchema(this.state.schema)
    const target = getNodeAt(next, node.path)
    for (const key of Object.keys(target)) delete target[key]
    Object.assign(target, cloneSchema(event.context.value))
    this.commit(next, id)
    this.trigger('after-update', { ...context, schema: this.getSchema(id) })
    return true
  }

  updateField(id: string, field: string, value: unknown) {
    const schema = cloneSchema(this.getSchema(id))
    if (field.includes('.') || field.includes('[')) {
      const next = setByPathCopy(schema, field, value)
      return this.panelChangeValue(next, undefined, id)
    }
    if (value === undefined) delete schema[field]
    else schema[field] = value
    return this.panelChangeValue(schema, undefined, id)
  }

  replaceRootData(nextData: Record<string, unknown>): void {
    const next = cloneSchema(this.state.schema)
    const data: Record<string, unknown> = {}
    for (const key of Object.keys(nextData || {})) {
      if (!isValidRootDataKey(key)) continue
      const value = nextData[key]
      if (value === undefined) continue
      data[key] = value !== null && typeof value === 'object' ? cloneSchema(value) : value
    }
    next.data = data
    this.commit(next, this.state.activeId)
  }

  setRootDataValue(key: string, value: unknown): void {
    if (!isValidRootDataKey(key)) return
    const nextData = this.currentRootDataCopy()
    if (value === undefined) delete nextData[key]
    else nextData[key] = value
    this.replaceRootData(nextData)
  }

  removeRootDataValue(key: string): void {
    const current = this.state.schema.data
    if (!current || typeof current !== 'object' || Array.isArray(current)) return
    if (!Object.prototype.hasOwnProperty.call(current, key)) return
    const nextData = this.currentRootDataCopy()
    delete nextData[key]
    this.replaceRootData(nextData)
  }

  private currentRootDataCopy(): Record<string, unknown> {
    const current = this.state.schema.data
    const copy: Record<string, unknown> = {}
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      for (const key of Object.keys(current)) copy[key] = (current as Record<string, unknown>)[key]
    }
    return copy
  }

  private accept(target: EditorNode, region: string, json: SchemaObject, sourceId = ''): boolean {
    const config = target.info?.regions?.find((item) => item.key === region)
    const source = sourceId ? this.getNodeById(sourceId) : undefined
    if (config?.accept && !config.accept(json, target, source)) return false
    const context: DragEventContext = {
      mode: sourceId ? 'move' : 'copy',
      sourceType: sourceId ? 'schema' : 'subrenderer',
      sourceId,
      data: json,
      targetId: target.id,
      targetRegion: region,
    }
    return !this.trigger('dnd-accept', context).prevented
  }

  setTabsActiveIndex(tabsPath: string, index: number): void {
    if (Number.isFinite(index) && index >= 0) {
      this.tabsActiveIndices.set(tabsPath, Math.floor(index))
    }
  }

  getTabsActiveIndex(tabsNode: EditorNode): number {
    const list = Array.isArray(tabsNode.schema.tabs) ? tabsNode.schema.tabs : []
    const max = Math.max(0, list.length - 1)
    const stored = this.tabsActiveIndices.get(tabsNode.path)
    if (stored !== undefined) return Math.min(max, Math.max(0, stored))
    const fromChild = tabsIndexFromChildPath(tabsNode.path, this.activeNode?.path)
    return fromChild !== undefined ? Math.min(max, Math.max(0, fromChild)) : 0
  }

  /** Tabs 容器的内容插入落到当前激活 tab 的 body 数组，toolbar 显式指定时才写 toolbar。 */
  resolveTabsInsertLocation(
    target: EditorNode,
    region?: string,
  ): { id: string; path: string; region: string } | null {
    if (target.schema?.type !== 'tabs') return null
    if (region === 'toolbar') return { id: target.id, path: target.path, region: 'toolbar' }
    const list = Array.isArray(target.schema.tabs) ? target.schema.tabs : []
    if (!list.length) return { id: target.id, path: target.path, region: 'tabs' }
    const { tabIndex: index } = resolveTabsActiveBodyInsert(target.schema, this.getTabsActiveIndex(target))
    const tabPath = joinPath(target.path, 'tabs', index)
    const tabNode = this.getNodeByPath(tabPath)
    if (tabNode) return { id: tabNode.id, path: tabPath, region: 'body' }
    const schemaTarget = getNodeAt(this.state.schema, tabPath)
    if (schemaTarget && typeof schemaTarget === 'object' && schemaTarget.$$id) {
      return { id: String(schemaTarget.$$id), path: tabPath, region: 'body' }
    }
    return { id: target.id, path: target.path, region: 'tabs' }
  }

  addChild(
    id: string,
    region: string,
    json: SchemaObject,
    beforeId?: string,
    subRenderer?: SubRendererInfo | RendererInfo,
  ): EditorNode | null {
    let target = this.getNodeById(id)
    if (!target) return null
    const resolvedTabs = this.resolveTabsInsertLocation(target, region)
    if (resolvedTabs) {
      const resolvedNode = this.getNodeById(resolvedTabs.id)
      if (resolvedNode) {
        target = resolvedNode
        id = resolvedNode.id
        region = resolvedTabs.region
      }
    }
    const child = JSONPipeIn(cloneSchema(json), true)
    if (!this.accept(target, region, child)) return null
    const rawCollection = target.schema[region]
    const collection = Array.isArray(rawCollection) ? rawCollection : rawCollection != null ? [rawCollection] : []
    const beforeIndex = beforeId
      ? collection.findIndex((item) => item && typeof item === 'object' && item.$$id === beforeId)
      : -1
    const context: InsertEventContext = {
      ...this.buildEventContext(target),
      region,
      beforeId,
      index: beforeIndex,
      data: child,
      subRenderer,
    }
    const event = this.trigger('before-insert', context)
    if (event.prevented) return null
    const next = cloneSchema(this.state.schema)
    const nextTarget = getNodeAt(next, target.path)
    if (this.isContractSingleSlot(target.schema, region)) {
      nextTarget[region] = event.context.data
      const childId = String(event.context.data.$$id || '')
      this.commit(next, childId)
      this.trigger('after-insert', context)
      return this.getNodeById(childId) || null
    }
    const nextCollection = ensureArray(nextTarget, region)
    const index = beforeIndex < 0 ? nextCollection.length : beforeIndex
    nextCollection.splice(index, 0, event.context.data)
    const childId = String(event.context.data.$$id || '')
    this.commit(next, childId)
    this.trigger('after-insert', context)
    return this.getNodeById(childId) || null
  }

  addElem(
    rendererOrSchema: string | SchemaObject | SubRendererInfo,
    options: { skipScaffold?: boolean; activeChild?: boolean; region?: string } = {},
  ) {
    const subRenderer =
      typeof rendererOrSchema === 'string'
        ? this.state.availableRenderers.find((item) => item.id === rendererOrSchema || item.rendererName === rendererOrSchema)
        : 'plugin' in rendererOrSchema && 'id' in rendererOrSchema
          ? (rendererOrSchema as SubRendererInfo)
          : undefined
    const schema = cloneSchema(
      (subRenderer?.scaffold || (typeof rendererOrSchema === 'object' ? rendererOrSchema : { type: rendererOrSchema })) as SchemaObject,
    )
    if (subRenderer?.type && !schema.type) schema.type = subRenderer.type

    let target = this.activeNode
    if (!target) target = this.getNodeById(String(this.state.schema.$$id))
    if (!target) return null
    let beforeId: string | undefined
    if (!canInsertChild(target.schema) && !target.info?.regions?.length && target.parent) {
      const siblings = ensureArray(target.parent.schema, target.region || insertKeyFor(target.parent.schema))
      const next = siblings[target.index + 1]
      beforeId = next && typeof next === 'object' ? next.$$id : undefined
      target = target.parent
    }
    const region = options.region || primaryRegionKey(target) || defaultRegion(target.schema).key
    if (subRenderer?.scaffoldForm && !subRenderer.scaffoldForm.canSkip && !options.skipScaffold) {
      this.state.scaffoldRequest = {
        form: subRenderer.scaffoldForm,
        value: schema,
        subRenderer,
        targetId: target.id,
        region,
        beforeId,
        mode: 'insert',
      }
      return null
    }
    return this.addChild(target.id, region, schema, beforeId, subRenderer)
  }

  completeScaffold(values: Record<string, unknown>) {
    const request = this.state.scaffoldRequest
    if (!request) return
    const schema = cloneSchema(request.form.pipeOut?.(values) || ({ ...request.value, ...values } as SchemaObject))
    if (!schema.$$id && request.value.$$id) schema.$$id = request.value.$$id
    this.state.scaffoldRequest = null
    if (request.mode === 'replace') this.replaceChild(request.targetId, schema, request.subRenderer)
    else this.addChild(request.targetId, request.region, schema, request.beforeId, request.subRenderer)
  }

  cancelScaffold() {
    this.state.scaffoldRequest = null
  }

  reScaffold(id = this.state.activeId) {
    const node = this.getNodeById(id)
    const form = node?.info?.scaffoldForm || node?.info?.plugin.scaffoldForm
    if (!node || !form) return
    this.state.scaffoldRequest = {
      form,
      value: cloneSchema(node.schema),
      subRenderer: node.info,
      targetId: id,
      region: node.region || '',
      mode: 'replace',
    }
  }

  openNodePopOverForm(id: string) {
    if (this.getNodeById(id)) this.state.quickEditId = id
  }

  closeNodePopOverForm() {
    this.state.quickEditId = ''
  }

  moveUp(id = this.state.activeId) {
    return this.moveBy(-1, id)
  }

  moveDown(id = this.state.activeId) {
    return this.moveBy(1, id)
  }

  private moveBy(direction: -1 | 1, id: string) {
    const node = this.getNodeById(id)
    if (!node?.parent || !node.moveable || this.isSingleObjectSchemaSlot(node) || this.isContractSingleSlotChild(node)) return false
    const siblings = ensureArray(node.parent.schema, node.region || '')
    if (node.index + direction < 0 || node.index + direction >= siblings.length) return false
    const target = siblings[node.index + direction]
    const context: MoveEventContext = {
      ...this.buildEventContext(node.parent),
      sourceId: node.id,
      direction: direction === -1 ? 'up' : 'down',
      beforeId: target && typeof target === 'object' ? target.$$id : undefined,
      region: node.region || '',
    }
    const event = this.trigger('before-move', context)
    if (event.prevented) return false
    const next = cloneSchema(this.state.schema)
    moveAt(next, node.path, direction)
    this.commit(next, node.id)
    this.trigger('after-move', context)
    this.trigger('after-update', context)
    return true
  }

  move(id: string, region: string, sourceId: string, beforeId?: string): boolean {
    const target = this.getNodeById(id)
    const source = this.getNodeById(sourceId)
    if (!target || !source || source.id === target.id || isAncestorPath(source.path, target.path)) return false
    if (this.isSingleObjectSchemaSlot(source) || this.isContractSingleSlotChild(source)) return false
    if (!this.accept(target, region, source.schema, sourceId)) return false
    const context: MoveEventContext = {
      ...this.buildEventContext(target),
      region,
      sourceId,
      beforeId,
    }
    const event = this.trigger('before-move', context)
    if (event.prevented) return false

    const next = cloneSchema(this.state.schema)
    const nextSource = getNodeAt(next, source.path)
    const sourceInfo = getParentInfo(next, source.path)
    if (!sourceInfo) return false
    const sourceCollection = ensureArray(sourceInfo.parent, sourceInfo.key)
    sourceCollection.splice(sourceInfo.index, 1)
    const nextTarget = getNodeAt(next, target.path)
    const targetCollection = ensureArray(nextTarget, region)
    const index = beforeId
      ? targetCollection.findIndex((item) => item && typeof item === 'object' && item.$$id === beforeId)
      : -1
    targetCollection.splice(index < 0 ? targetCollection.length : index, 0, nextSource)
    this.commit(next, sourceId)
    this.trigger('after-move', context)
    return true
  }

  moveTo(id: string, region: string, sourceId: string, beforeId?: string): boolean {
    return this.move(id, region, sourceId, beforeId)
  }

  del(ids: string | string[]) {
    const list = (Array.isArray(ids) ? ids : [ids]).filter((id) => {
      const node = this.getNodeById(id)
      return !!node?.path && !this.isSingleObjectSchemaSlot(node) && !this.isContractSingleSlotChild(node)
    })
    if (!list.length) return false
    const first = this.getNodeById(list[0])!
    const context: DeleteEventContext = {
      ...this.buildEventContext(first),
      data: Array.isArray(ids) ? [...list] : [],
    }
    const event = this.trigger('before-delete', context)
    if (event.prevented) return false
    const targets = event.context.data?.length ? event.context.data : list
    const next = cloneSchema(this.state.schema)
    const paths = targets
      .map((id) => this.getNodeById(id)?.path)
      .filter((path): path is string => !!path)
      .sort((a, b) => b.localeCompare(a))
    let selected = first.parent?.id || ''
    for (const path of paths) selected = removeAt(next, path) ? selected : selected
    this.commit(next, selected)
    this.trigger('after-delete', context)
    return true
  }

  duplicate(ids: string | string[]) {
    const list = Array.isArray(ids) ? ids : [ids]
    let duplicated: EditorNode | null = null
    for (const id of list) {
      const node = this.getNodeById(id)
      if (!node?.parent || !node.duplicatable || this.isSingleObjectSchemaSlot(node) || this.isContractSingleSlotChild(node)) continue
      const siblings = ensureArray(node.parent.schema, node.region || '')
      const next = siblings[node.index + 1]
      duplicated = this.addChild(
        node.parent.id,
        node.region || insertKeyFor(node.parent.schema),
        reGenerateID(node.schema),
        next && typeof next === 'object' ? next.$$id : undefined,
      )
    }
    return duplicated
  }

  private writeClipboard(id: string): boolean {
    const node = this.getNodeById(id)
    if (!node) return false
    this.clipboardData = JSONPipeOut(cloneSchema(node.schema), false)
    this.state.hasClipboard = true
    return true
  }

  private notifyText(key: string, fallback: string): string {
    return this.config.translate ? this.config.translate(key) : fallback
  }

  copy(id = this.state.activeId) {
    if (!this.writeClipboard(id)) return false
    pushToast('info', this.notifyText('Editor.notify.copied', '配置项已复制'))
    return true
  }

  cut(id = this.state.activeId) {
    const node = this.getNodeById(id)
    if (!node?.parent || !node.removable) return false
    if (!this.writeClipboard(id)) return false
    if (!this.del(id)) return false
    pushToast('info', this.notifyText('Editor.notify.cut', '配置项已剪切'))
    return true
  }

  paste(id = this.state.activeId, region?: string) {
    if (!this.clipboardData) {
      pushToast('warning', this.notifyText('Editor.notify.clipboardEmpty', '剪切板内容为空'))
      return null
    }
    const node = this.getNodeById(id)
    if (!node) return null
    const schema = reGenerateID(this.clipboardData)
    if (region) return this.addChild(id, region, schema)
    if (!node.replaceable) return null
    if (node.parent) {
      const parentRegion = node.region || insertKeyFor(node.parent.schema)
      if (!Array.isArray(node.parent.schema[parentRegion]) && !this.isContractSingleSlot(node.parent.schema, parentRegion)) return null
    }
    return this.replaceChild(id, schema) ? this.getNodeById(this.state.activeId) || null : null
  }

  replaceChild(id: string, json: SchemaObject, subRenderer?: SubRendererInfo | RendererInfo): boolean {
    const node = this.getNodeById(id)
    if (!node?.replaceable || this.isSingleObjectSchemaSlot(node)) return false
    const replacement = JSONPipeIn(cloneSchema(json), true)
    const context: ReplaceEventContext = {
      ...this.buildEventContext(node),
      data: replacement,
      subRenderer,
      region: node.region,
    }
    const event = this.trigger('before-replace', context)
    if (event.prevented || !event.context.data) return false
    const next = cloneSchema(this.state.schema)
    if (!node.path) {
      this.commit(event.context.data, String(event.context.data.$$id || ''))
    } else {
      const info = getParentInfo(next, node.path)
      if (!info) return false
      if (info.parent[info.key] != null && !Array.isArray(info.parent[info.key])) {
        // 非数组单对象插槽（如 Block `multiple: false` 插槽）：原位替换对象，保持非数组形态。
        info.parent[info.key] = event.context.data
      } else {
        ensureArray(info.parent, info.key)[info.index] = event.context.data
      }
      this.commit(next, String(event.context.data.$$id || ''))
    }
    this.trigger('after-replace', context)
    return true
  }

  emptyRegion(id: string, region: string) {
    const node = this.getNodeById(id)
    if (!node) return
    const resolvedTabs = this.resolveTabsInsertLocation(node, region)
    const next = cloneSchema(this.state.schema)
    if (resolvedTabs && resolvedTabs.region !== 'tabs') {
      const targetPath = resolvedTabs.path
      getNodeAt(next, targetPath)[resolvedTabs.region] = []
      this.commit(next, resolvedTabs.id)
      return
    }
    getNodeAt(next, node.path)[region] = []
    this.commit(next, id)
  }

  openContextMenu(id: string, region: string, position: { x: number; y: number; clientX?: number; clientY?: number; target?: HTMLElement }) {
    const node = this.getNodeById(id)
    if (!node) return
    const context: ContextMenuEventContext = {
      ...this.buildEventContext(node),
      region,
      selections: this.state.selections.map((item) => this.buildEventContext(item)),
      data: [],
      clientX: position.clientX,
      clientY: position.clientY,
      target: position.target,
    }
    const menus = this.buildContextMenus(context)
    if (!menus.length) return
    this.state.contextMenu = { id, region, x: position.x, y: position.y, menus }
  }

  buildContextMenus(context: ContextMenuEventContext): ContextMenuEntry[] {
    for (const plugin of this.plugins) plugin.buildEditorContextMenu?.(context, context.data)
    this.trigger('build-context-menus', context)
    return context.data
  }

  closeContextMenu() {
    this.state.contextMenu = null
  }

  openContextData(id: string) {
    this.closeContextMenu()
    this.state.contextDataNodeId = id
  }

  closeContextData() {
    this.state.contextDataNodeId = ''
  }

  openInsertPanel(request: InsertPanelRequest) {
    this.closeContextMenu()
    this.state.subRendererPanelRequest = null
    const target = this.getNodeById(request.targetId)
    let region = request.region
    if (target?.schema.type === 'tabs' && region !== 'toolbar') region = 'body'
    this.state.insertPanelRequest = { ...request, region }
  }

  closeInsertPanel() {
    this.state.insertPanelRequest = null
  }

  openSubRendererPanel(request: SubRendererPanelRequest) {
    this.closeContextMenu()
    this.state.insertPanelRequest = null
    this.state.subRendererPanelRequest = { ...request }
  }

  closeSubRendererPanel() {
    this.state.subRendererPanelRequest = null
  }

  dispose() {
    for (const plugin of this.plugins) plugin.dispose?.()
    this.listeners = []
    this.trigger('dispose', { data: this })
  }
}
