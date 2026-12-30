import {
  paramsToFormSchema,
  type BlockContract,
  type LocalRendererEntry,
  type PlainObject,
  type SchemaNode,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { BasePlugin } from './plugin'
import type {
  BasicRendererInfo,
  ContextMenuEntry,
  ContextMenuEventContext,
  DeleteEventContext,
  InsertEventContext,
  PluginEvent,
  RegionConfig,
  RendererPluginAction,
  RendererPluginEvent,
} from './plugin'
import type { PluginRegistration } from './manager'
import { registerBlockEditorLocales } from './block-plugin.locale'

type BlockTextFn = (key: string, fallback: string, data?: Record<string, unknown>) => string

function createBlockTextFn(manager: BasePlugin['manager']): BlockTextFn {
  return (key, fallback, data) => {
    const tr = manager.config.translate
    if (!tr) return fallback
    const out = tr(key, data)
    return out && out !== key ? out : fallback
  }
}

/**
 * 宿主自定义 Block 注册进设计器的输入：`defineVamisBlock` 的返回值 `{ renderer, contract }` 结构兼容。
 * `renderer` 可选：只提供 `contract` 时也可上架物料与面板（画布渲染由宿主另行传 `:renderers` 或 `env.rendererResolver`）。
 */
export interface BlockEditorSource {
  contract: BlockContract
  renderer?: LocalRendererEntry
  /** 物料默认 `props`（未提供时从 `propsSchema.properties.*.default` 提取）。 */
  defaultProps?: PlainObject
  /** 物料分组标签（对应左侧「自定义组件」页签内的分组标题）。 */
  group?: string
  /** 额外搜索关键词。 */
  searchKeywords?: string
}

export interface CreateBlockEditorPluginsOptions {
  /** 默认分组标签，默认 `'自定义积木'`。 */
  defaultGroup?: string
  /** 插件顺序（越小越靠前），默认 `40`（早于 `FallbackMetadataPlugin` 的 `100000`）。 */
  order?: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** 收集各 Block 的局部渲染表（传给 `<VamisEditor :renderers>` 或 `<VamisRoot :renderers>`）。 */
export function collectBlockRenderers(sources: readonly BlockEditorSource[]): Record<string, LocalRendererEntry> {
  const out: Record<string, LocalRendererEntry> = {}
  for (const item of sources) {
    const type = item?.contract?.type
    if (type && item.renderer) out[type] = item.renderer
  }
  return out
}

export function blockDefaultProps(contract: BlockContract, explicit?: PlainObject): PlainObject {
  if (explicit && typeof explicit === 'object') return clonePlain(explicit)
  const out: PlainObject = {}
  const props = isRecord(contract.propsSchema?.properties) ? contract.propsSchema.properties : {}
  for (const [key, def] of Object.entries(props)) {
    if (isRecord(def) && def.default !== undefined) out[key] = clonePlain(def.default)
  }
  return out
}

function mapPropsPanelNodes(nodes: unknown): SchemaObject[] {
  if (!Array.isArray(nodes)) return []
  const out: SchemaObject[] = []
  for (const raw of nodes) {
    if (!isRecord(raw)) continue
    const node: SchemaObject = { ...raw }
    if (node.type === 'fieldset') {
      out.push({
        type: 'fieldset',
        title: node.title,
        body: mapPropsPanelNodes(node.body),
      })
      continue
    }
    if (Array.isArray(node.body)) {
      node.body = mapPropsPanelNodes(node.body)
    }
    if (typeof node.name === 'string' && node.name && node.type !== 'event-editor') {
      node.name = node.name.startsWith('props.') ? node.name : `props.${node.name}`
      if (node.type === 'input-tag') {
        // Block 数组 props 必须保持数组（`input-tag` 默认 joinValues 会拼成逗号字符串）。
        node.joinValues = false
      }
      delete node.required
      delete node.pipeIn
      delete node.pipeOut
    }
    out.push(node)
  }
  return out
}

function buildBlockPanelBody(contract: BlockContract, t: BlockTextFn): SchemaObject[] {
  const form = paramsToFormSchema(contract.propsSchema || { type: 'object', properties: {} })
  const propControls = mapPropsPanelNodes(form.body)
  const hasSlots = Boolean(contract.slots && Object.keys(contract.slots).length)

  const propGroupBody: SchemaObject[] = propControls.length
    ? propControls
    : [{ type: 'divider', label: t('Editor.block.noProps', 'No configurable props') }]

  const propTabBody: SchemaObject[] = [
    {
      type: 'collapse',
      __editorId: `block-${contract.type}-props`,
      title: `${contract.name} · ${t('Editor.block.params', 'Parameters')}`,
      body: propGroupBody,
      collapsed: false,
    },
  ]
  if (hasSlots) {
    propTabBody.push({
      type: 'divider',
      label: t('Editor.block.slotsHint', 'Slot children can be selected, dragged, and replaced'),
    })
  }

  return [
    {
      type: 'tabs',
      tabsMode: 'line',
      tabs: [
        { __editorId: 'properties', title: t('Editor.tab.properties', 'Properties'), body: propTabBody },
        {
          __editorId: 'appearance',
          title: t('Editor.tab.appearance', 'Appearance'),
          body: [
            {
              type: 'collapse',
              __editorId: `block-${contract.type}-style`,
              title: t('Editor.block.styleGroup', 'Style & Layout'),
              collapsed: false,
              body: [
                { type: 'input-text', name: 'className', label: t('Editor.block.className', 'CSS class') },
                { type: 'json', name: 'cssVars', label: t('Editor.block.cssVars', 'CSS variables (cssVars JSON)') },
                { type: 'input-text', name: 'style.width', label: t('Editor.block.width', 'Width') },
                { type: 'input-text', name: 'style.height', label: t('Editor.block.height', 'Height') },
              ],
            },
          ],
        },
        {
          __editorId: 'events',
          title: t('Editor.tab.events', 'Events'),
          body: [
            {
              type: 'collapse',
              __editorId: `block-${contract.type}-events`,
              title: t('Editor.block.eventsGroup', 'Events & Actions'),
              collapsed: false,
              body: [{ type: 'event-editor', name: 'onEvent', label: t('Editor.block.eventConfig', 'Event handlers') }],
            },
          ],
        },
      ],
    },
  ]
}

class BlockRendererPlugin extends BasePlugin {
  readonly blockContract: BlockContract
  private readonly singleObjectSlots: Set<string>

  constructor(manager: BasePlugin['manager'], rawOptions?: Record<string, unknown>) {
    super(manager)
    registerBlockEditorLocales()
    const t = createBlockTextFn(manager)
    const options = (rawOptions || {}) as unknown as BlockEditorSource & { pluginOrder?: number }
    const contract = options.contract
    this.blockContract = contract
    this.order = options.pluginOrder ?? 40
    this.name = contract.name || contract.type
    this.description = contract.description || contract.name
    this.rendererName = contract.type
    this.type = contract.type
    this.tags = [options.group || t('Editor.block.defaultGroup', 'Custom blocks')]
    this.searchKeywords = `${this.name} ${contract.type} ${options.searchKeywords || ''}`.trim()
    this.scaffold = {
      type: contract.type,
      props: blockDefaultProps(contract, options.defaultProps),
    }
    this.previewSchema = this.scaffold
    this.isBaseComponent = false
    this.panelTitle = this.name

    const slots = contract.slots || {}
    this.singleObjectSlots = new Set(
      Object.entries(slots)
        .filter(([, cfg]) => cfg.multiple === false)
        .map(([key]) => key),
    )

    this.regions = Object.entries(slots).map(([slotKey, cfg]): RegionConfig => {
      const region: RegionConfig = {
        key: slotKey,
        label: cfg.label || slotKey,
        placeholder: cfg.label
          ? t('Editor.block.slotDropTo', 'Drop a block into {{label}}', { label: cfg.label })
          : t('Editor.block.slotPlaceholder', 'Drop a block'),
      }
      if (cfg.acceptTypes?.length || cfg.maxItems !== undefined) {
        region.accept = (json, target, sourceNode) => {
          if (cfg.acceptTypes?.length && typeof json.type === 'string') {
            const t = json.type.toLowerCase()
            if (!cfg.acceptTypes.some((allowed) => allowed.toLowerCase() === t)) return false
          }
          if (cfg.maxItems !== undefined) {
            const raw = target.schema?.[slotKey]
            const currentList = Array.isArray(raw) ? raw : raw != null ? [raw] : []
            const movingWithin = sourceNode && Array.isArray(raw) && raw.includes(sourceNode.schema)
            const nextCount = currentList.length + (movingWithin ? 0 : 1)
            if (nextCount > cfg.maxItems) return false
          }
          return true
        }
      }
      return region
    })

    // Block 插槽子树参与节点索引与 __editorPath 标注，保证插槽里的原生/Block 积木可在大纲与画布点选。
    if (Object.keys(slots).length) {
      this.extraChildCollections = (schema: SchemaObject) => {
        if (schema?.type !== contract.type) return undefined
        const extra: Array<{ key: string; nodes: SchemaNode[] }> = []
        for (const slotKey of Object.keys(slots)) {
          const raw = schema[slotKey]
          if (Array.isArray(raw) && raw.length) extra.push({ key: slotKey, nodes: raw as SchemaNode[] })
          else if (raw && typeof raw === 'object') extra.push({ key: slotKey, nodes: [raw as SchemaNode] })
        }
        return extra
      }
    }

    if (contract.events && Object.keys(contract.events).length) {
      this.events = Object.entries(contract.events).map(([eventName, cfg]): RendererPluginEvent => ({
        eventName,
        eventLabel: cfg.label || eventName,
        description: cfg.description,
        defaultShow: true,
      }))
    }
    if (contract.actions && Object.keys(contract.actions).length) {
      this.actions = Object.entries(contract.actions).map(([actionType, cfg]): RendererPluginAction => ({
        actionType,
        actionLabel: cfg.label || actionType,
        description: cfg.description,
      }))
    }

    this.panelBodyCreator = () => buildBlockPanelBody(this.blockContract, createBlockTextFn(this.manager))
  }

  beforeInsert(event: PluginEvent<InsertEventContext>): false | void {
    const { node, region, data } = event.context
    if (node.schema?.type !== this.blockContract.type) return
    if (!this.singleObjectSlots.has(region)) return
    const child = clonePlain(data)
    event.preventDefault()
    // `multiple: false` 插槽写入单个 Schema 对象而非数组，并走一次正常更新提交。
    this.manager.updateField(node.id, region, child)
    return false
  }

  beforeDelete(event: PluginEvent<DeleteEventContext>): false | void {
    const ids = event.context.data?.length ? event.context.data : [event.context.node.id]
    for (const id of ids) {
      const target = this.manager.getNodeById(id)
      if (!target?.parent) continue
      const region = target.region || ''
      if (!this.singleObjectSlots.has(region)) continue
      const raw = target.parent.schema?.[region]
      if (raw !== undefined && raw !== null && !Array.isArray(raw)) {
        event.preventDefault()
        return false
      }
    }
  }

  // 右键菜单保留原生项（选中层级/插入/复制等），无需额外定制。
  buildEditorContextMenu(_context: ContextMenuEventContext, _menus: ContextMenuEntry[]): void {}
}

/**
 * 把宿主 `defineVamisBlock` 列表转成可直接传给 `<VamisEditor :plugins>` 的插件注册项。
 * 纯通用桥：不包含任何特定业务积木或后端约定，也不依赖 `vamis` 或 `vamis-pro`。
 */
export function createBlockEditorPlugins(
  blocks: readonly BlockEditorSource[],
  options: CreateBlockEditorPluginsOptions = {},
): PluginRegistration[] {
  registerBlockEditorLocales()
  const baseOrder = options.order ?? 40
  return blocks.map((block, index): PluginRegistration => {
    const source: Record<string, unknown> = {
      contract: block.contract,
      renderer: block.renderer,
      defaultProps: block.defaultProps,
      ...(block.group || options.defaultGroup ? { group: block.group || options.defaultGroup } : {}),
      searchKeywords: block.searchKeywords,
      pluginOrder: baseOrder + index,
    }
    return [BlockRendererPlugin, source]
  })
}
