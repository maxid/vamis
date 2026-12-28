import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const VAMIS_EMBED_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type VamisEmbedEventName = (typeof VAMIS_EMBED_EVENT)[keyof typeof VAMIS_EMBED_EVENT]

export const VAMIS_EMBED_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'VamisEmbed.property.value', valueType: 'schema', edit: 'custom' },
  { name: 'name', labelKey: 'VamisEmbed.property.name', valueType: 'string', edit: 'auto' },
  { name: 'defaultValue', labelKey: 'VamisEmbed.property.defaultValue', valueType: 'schema', edit: 'custom' },
  { name: 'schema', labelKey: 'VamisEmbed.property.schema', valueType: 'schema', edit: 'custom' },
  { name: 'body', labelKey: 'VamisEmbed.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'props', labelKey: 'VamisEmbed.property.props', valueType: 'object', edit: 'custom' },
]

export const VAMIS_EMBED_STYLES: readonly ComponentStyleContract[] = []

export const VAMIS_EMBED_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('VamisEmbed')

export interface VamisEmbedNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const VAMIS_EMBED_NON_PROPERTY_FIELDS: Record<string, VamisEmbedNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS vamis（alias amis）',
    reason: '节点 type 保持 vamis 或兼容别名 amis；契约规范 type 为 vamis，面板不回写 type。',
  },
  amis: {
    owner: 'RENDERER_DEFS vamis alias amis 与契约 scenarioTypes amis',
    reason: '兼容别名由注册表与 scenarioTypes 继承同一契约，不另建 amis 契约。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，VamisEmbed.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 nodeClass',
    reason: 'VamisEmbed.vue 不读取 schema.className；通用节点 class 由外观通用槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'VamisEmbed.vue 不读取 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：VamisEmbed.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'VAMIS_EMBED_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：VamisEmbed.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + VAMIS_EMBED_EVENTS（click/mouseenter/mouseleave 宿主鼠标；amis 别名经 scenarioTypes 继承）',
    reason:
      'VamisEmbed.vue 无 runOnEvent 与专有事件；内层 SchemaRenderer 的节点事件归内层组件自身，外层三事件由 .vamis-node 派发并带 context.nativeEvent。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  data: {
    owner: 'VamisEmbed.vue props.data 当前数据域（name 路径取值、defaultValue 表达式求值与 props 覆盖）',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  'props.*': {
    owner: 'resolveVamisEmbed 把 props 对象浅合并进内层 Schema（数组内每项合并），整体由顶层 props（object custom JSON）编辑',
    reason: '覆盖键动态来自内层 Schema，不拆为固定顶层属性。',
  },
  'value.*': {
    owner: 'resolveVamisEmbed 读取 value 为内层 Schema 对象或 JSON 字符串，整体由顶层 value（schema custom JSON）编辑',
    reason: '内嵌 Schema 字段不拆为顶层属性。',
  },
  'schema.*': {
    owner: 'resolveVamisEmbed 读取 schema 作为 value/name/defaultValue 缺失时的内层 Schema 后备，整体由顶层 schema（schema custom JSON）编辑',
    reason: '内嵌 Schema 字段不拆为顶层属性。',
  },
  'body.*': {
    owner: 'resolveVamisEmbed 读取 body 作为内层 Schema 后备（与 schema 同优先级末位），整体由顶层 body（schema custom JSON）编辑',
    reason: '内嵌 Schema 字段不拆为顶层属性。',
  },
  'defaultValue.*': {
    owner: 'resolveVamisEmbed 读取 defaultValue 作为 name 缺失时的表达式/内嵌 Schema 回退，整体由顶层 defaultValue（schema custom JSON）编辑',
    reason: '内嵌 Schema 字段不拆为顶层属性；打开面板不写 defaultValue。',
  },
  invalid: {
    owner: 'VamisEmbed.vue resolution 内部诊断状态（invalid/error/raw），不是 schema 字段',
    reason: '解析失败经 console.warn 与 reportDiagnostic 上报，不建伪属性。',
  },
  parseDiagnostic: {
    owner: 'VamisEmbed.vue reportDiagnostic（D8 诊断日志通道）与 Amis 对齐的 console.warn("amis value must be json string")',
    reason: '无可见界面固定文案；诊断 message 按 D8 中文诊断规范保留，不伪造运行时词包键。',
  },
}

export const VAMIS_EMBED_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'vamis',
  scenarioTypes: ['amis'],
  properties: VAMIS_EMBED_PROPERTIES,
  styles: VAMIS_EMBED_STYLES,
  events: VAMIS_EMBED_EVENTS,
}
