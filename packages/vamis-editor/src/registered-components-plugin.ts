import { getRenderers, hasRuntimeComponentContract, resolveRenderer, type RendererConfig, type SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract, selectContractProperties, type ComponentContract, type ComponentPropertyContract, type ComponentSlotContract } from '@maxid-open/vamis/contracts'
import { BasePlugin, type BasicRendererInfo, type BasicSubRenderInfo, type RegionConfig, type RendererInfoResolveEventContext } from './plugin'
import { paletteGroups } from './palette'
import { commonStateGroup } from './panel-metadata'
import { registerComponentContractLocales } from './event-locale'
import type { EditorChildCollection } from './child-collections'

/**
 * 内建 155 物料（`paletteGroups`）由原有 PalettePlugin / 专用插件与轨道 A 面板接管，本插件绝不接管或重复上架。
 */
const BUILTIN_PALETTE_TYPES = new Set(
  paletteGroups.flatMap((group) =>
    group.items.flatMap((item) => [item.type, item.snippet?.type].filter(Boolean).map((t) => String(t).toLowerCase())),
  ),
)

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function hasRendererSelfDescription(renderer?: RendererConfig | null): boolean {
  const s = renderer?.schema
  if (!s) return false
  return Boolean(
    (s.properties && Object.keys(s.properties).length) ||
      (s.events && Object.keys(s.events).length) ||
      (s.actions && Object.keys(s.actions).length) ||
      (s.slots && s.slots.length),
  )
}

/**
 * 判断是否为「经 Vamis 注册机制扩充、且未由内建物料/面板插件接管的组件」：
 * - 显式经 `registerComponentContract` 或 `registerRenderer({ contract })` 登记过运行时契约的组件（如 `watermark` 与宿主扩充组件）；
 * - 或带 `RendererSchema` 自述、且不在内建 `paletteGroups` 的类型；
 * - 内建 `paletteGroups` 与静态 CCP 非物料内建类型（如 `input-email`）一律不接管，保证轨道 A 行为零变化。
 */
export function isContractRegisteredComponentType(type?: string, renderer?: RendererConfig | null): boolean {
  const key = String(type || '').toLowerCase()
  if (!key || key.startsWith('__') || key === 'table-column') return false
  if (BUILTIN_PALETTE_TYPES.has(key)) return false
  const r = renderer ?? resolveRenderer(key)
  if (!r) return false
  if (hasRuntimeComponentContract(key)) return true
  return hasRendererSelfDescription(r)
}

function propertiesFromSelfDescription(type: string, schema?: RendererConfig['schema']): ComponentPropertyContract[] {
  const out: ComponentPropertyContract[] = []
  for (const [key, input] of Object.entries(schema?.properties || {})) {
    if (!key || key === 'type' || key === 'body') continue
    const spec = typeof input === 'string' ? { title: input } : isPlainObject(input) ? input : {}
    const title = typeof spec.title === 'string' && spec.title ? spec.title : key
    const rawType = (spec as Record<string, unknown>).type
    const kind = typeof rawType === 'string' ? rawType.toLowerCase() : ''
    const valueType: ComponentPropertyContract['valueType'] = /bool|switch/.test(kind)
      ? 'boolean'
      : /number|int|float/.test(kind)
        ? 'number'
        : /object|map/.test(kind)
          ? 'object'
          : /array|list/.test(kind)
            ? 'array'
            : 'string'
    out.push({ name: key, labelKey: title, valueType, edit: 'auto', types: [type] })
  }
  return out
}

function slotRegion(slot: ComponentSlotContract, label: string, placeholder: string): RegionConfig {
  const region: RegionConfig = {
    key: slot.key,
    label,
    placeholder,
  }
  if (slot.acceptTypes?.length || slot.maxItems !== undefined) {
    region.accept = (json, target, sourceNode) => {
      if (slot.acceptTypes?.length && typeof json.type === 'string') {
        const lower = json.type.toLowerCase()
        if (!slot.acceptTypes.some((allowed) => String(allowed).toLowerCase() === lower)) return false
      }
      if (slot.maxItems !== undefined) {
        const raw = target.schema?.[slot.key]
        const list = Array.isArray(raw) ? raw : raw != null ? [raw] : []
        const movingWithin = sourceNode && Array.isArray(raw) && raw.includes(sourceNode.schema)
        if (list.length + (movingWithin ? 0 : 1) > slot.maxItems) return false
      }
      return true
    }
  }
  return region
}

/**
 * 设计器内建通用插件：让「通过 Vamis 标准组件注册机制注册的生产级组件」注册即可在设计器中使用。
 * - 排序在内建/宿主专属插件（默认 order 0）之后、FallbackMetadataPlugin（100000）之前：已有专属插件的组件完全尊重原插件；
 * - 属性面板：走标准 `contractPanelLayout` + `contract-property` 引用，由 `composePropertyContractPanel` 统一生成控件；
 * - 样式契约与事件契约：由标准 `composeStyleContractPanel` / `resolveEditorEvents`（底层 `getComponentContract`）自动解析；
 * - 插槽：由契约 `slots` 生成 `regions` 与 `extraChildCollections`（子节点索引、大纲与预览 `__editorPath` 自动覆盖插槽子树）。
 */
export class RegisteredComponentsPlugin extends BasePlugin {
  static id = 'VamisRegisteredComponentsPlugin'
  static order = 90000
  order = 90000

  constructor(manager: BasePlugin['manager']) {
    super(manager)
    this.contractPanelLayout = true
    this.isBaseComponent = false
  }

  private t(key: string, fallback: string): string {
    const tr = this.manager.config.translate
    if (!tr) return fallback
    return tr(key) || fallback
  }

  private label(keyOrText: string | undefined, fallback: string): string {
    if (!keyOrText) return fallback
    const tr = this.manager.config.translate
    return (tr ? tr(keyOrText) : '') || keyOrText || fallback
  }

  private contractFor(type: string): ComponentContract | undefined {
    const lookup = getComponentContract(type)
    if (lookup.status !== 'found') return undefined
    registerComponentContractLocales(lookup.canonicalType)
    return lookup.contract
  }

  private propertiesFor(type: string, schema?: SchemaObject): readonly ComponentPropertyContract[] {
    const contract = this.contractFor(type)
    if (contract) return selectContractProperties(contract, type, schema || { type })
    return propertiesFromSelfDescription(type, resolveRenderer(type)?.schema)
  }

  private slotsFor(type: string): readonly ComponentSlotContract[] {
    return this.contractFor(type)?.slots || []
  }

  private categoryLabel(type: string): string {
    const contract = this.contractFor(type)
    return contract?.category
      ? this.label(contract.category, contract.category)
      : this.t('Editor.registered.category', 'Extended Components')
  }

  private displayName(type: string, renderer?: RendererConfig | null): string {
    const contract = this.contractFor(type)
    if (contract?.labelKey) return this.label(contract.labelKey, contract.labelKey)
    if (renderer?.name) return this.label(renderer.name, renderer.name)
    return type
  }

  private regionsFor(type: string): RegionConfig[] {
    const placeholder = this.t('Editor.registered.dropPlaceholder', 'Drop components here')
    return this.slotsFor(type).map((slot) =>
      slotRegion(
        slot,
        this.label(slot.labelKey, slot.label || this.t('Editor.registered.slotLabel', 'Slot')),
        placeholder,
      ),
    )
  }

  /** 是否已被其他插件实例（含内建 PanelOnlyPlugin / 专属业务插件）认领；本插件只兜底未认领的注册组件。 */
  private isClaimedByOtherPlugin(type: string): boolean {
    const key = String(type || '').toLowerCase()
    return this.manager.plugins.some(
      (plugin) =>
        plugin !== this &&
        plugin.rendererName &&
        plugin.rendererName.toLowerCase() === key,
    )
  }

  getRendererInfo(context: RendererInfoResolveEventContext): BasicRendererInfo | undefined {
    if (context.renderer?.type === '__table-column' || context.schema?.type === '__table-column') return undefined
    const type = String(context.schema?.type || context.renderer?.type || '')
    if (!isContractRegisteredComponentType(type, context.renderer)) return undefined
    if (this.isClaimedByOtherPlugin(type)) return undefined
    return {
      name: this.displayName(type, context.renderer),
      icon: 'card-plugin',
      description: this.contractFor(type)?.descriptionKey
        ? this.label(this.contractFor(type)!.descriptionKey, '')
        : context.renderer.description,
      tags: [this.categoryLabel(type)],
      isBaseComponent: false,
      regions: this.regionsFor(type),
      editable: true,
      removable: true,
      draggable: true,
      movable: true,
      replaceable: true,
      duplicatable: true,
    }
  }

  extraChildCollections = (schema: SchemaObject): EditorChildCollection[] | undefined => {
    if (!schema?.type) return undefined
    const slots = this.slotsFor(schema.type)
    if (!slots.length) return undefined
    const out: EditorChildCollection[] = []
    for (const slot of slots) {
      const raw = schema[slot.key]
      if (Array.isArray(raw) && raw.length) out.push({ key: slot.key, nodes: raw })
      else if (raw && typeof raw === 'object') out.push({ key: slot.key, nodes: [raw] })
    }
    return out.length ? out : undefined
  }

  panelBodyCreator = (context: { schema?: SchemaObject }) => {
    const schema = context.schema || {}
    const type = String(schema.type || '')
    const renderer = resolveRenderer(type)
    this.manager.pluginProperties[type] = (s: SchemaObject) => this.propertiesFor(type, s)
    this.panelTitle = this.displayName(type, renderer)
    const props = this.propertiesFor(type, schema)
    const propRefs: SchemaObject[] = props.map((prop) => ({ type: 'contract-property', name: prop.name }))
    const propertiesBody: SchemaObject[] = []
    if (propRefs.length) {
      propertiesBody.push({
        type: 'collapse',
        __editorId: 'basic',
        title: this.t('Editor.group.basic', 'Basic'),
        collapsed: false,
        body: propRefs,
      })
    }
    propertiesBody.push(commonStateGroup(type))

    return [
      {
        type: 'tabs',
        tabsMode: 'line',
        tabs: [
          {
            __editorId: 'properties',
            title: this.t('Editor.tab.properties', 'Properties'),
            body: propertiesBody,
          },
          {
            __editorId: 'appearance',
            title: this.t('Editor.tab.appearance', 'Appearance'),
            body: [
              {
                type: 'collapse',
                __editorId: 'registered-basic-style',
                title: this.t('Editor.registered.appearanceBasic', 'Basic Style'),
                collapsed: false,
                body: [
                  { type: 'input-text', name: 'className', label: this.t('Editor.registered.className', 'CSS Class') },
                  { type: 'input-text', name: 'style.width', label: this.t('Editor.registered.width', 'Width') },
                  { type: 'input-text', name: 'style.height', label: this.t('Editor.registered.height', 'Height') },
                ],
              },
            ],
          },
          {
            __editorId: 'events',
            title: this.t('Editor.tab.events', 'Events'),
            body: [
              { type: 'event-editor', name: 'onEvent', label: this.t('Editor.registered.eventConfig', 'Event Handlers') },
            ],
          },
        ],
      },
    ]
  }

  buildSubRenderers(): BasicSubRenderInfo[] {
    const out: BasicSubRenderInfo[] = []
    for (const renderer of getRenderers()) {
      const type = renderer.type
      if (!isContractRegisteredComponentType(type, renderer)) continue
      if (this.isClaimedByOtherPlugin(type)) continue
      const contract = this.contractFor(type)
      const scaffold = contract?.scaffold ? clonePlain(contract.scaffold) : { type }
      if (!scaffold.type) scaffold.type = type
      out.push({
        name: this.displayName(type, renderer),
        type,
        rendererName: type,
        description: contract?.descriptionKey
          ? this.label(contract.descriptionKey, '')
          : renderer.description || '',
        icon: 'card-plugin',
        pluginIcon: 'card-plugin',
        searchKeywords: `${this.displayName(type, renderer)} ${type}`,
        tags: [this.categoryLabel(type)],
        scaffold,
        previewSchema: clonePlain(scaffold),
        isBaseComponent: false,
        order: 20,
      })
    }
    return out
  }
}
