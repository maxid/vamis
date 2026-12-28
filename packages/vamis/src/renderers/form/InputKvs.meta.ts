import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import {
  INPUT_KVS_TOTAL_SPECS,
  createKeyValueActions,
  createKeyValueEvents,
  createKeyValueProperties,
} from './key-value-properties'

export const INPUT_KVS_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  createKeyValueProperties('InputKVS', INPUT_KVS_TOTAL_SPECS),
])

/** InputKvs.vue / Combo.vue 未调用 useCustomStyle：显式空样式，不伪造 themeCss 区域。 */
export const INPUT_KVS_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_KVS_EVENTS: readonly ComponentEventContract[] = createKeyValueEvents('InputKVS')

export const INPUT_KVS_ACTIONS: readonly ComponentActionContract[] = createKeyValueActions('InputKVS')

export interface InputKvsNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_KVS_NON_PROPERTY_FIELDS: Record<string, InputKvsNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS input-kvs', reason: '节点 type 由渲染器注册体系持有；委托 Combo 时由 inputKvsComboSchema（core form-extra.ts）改写为 combo。' },
  id: { owner: 'SchemaRenderer 节点 id 与 scoped registry', reason: '通用节点标识，用于组件动作定位，不作为 KV 业务属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node 与外观通用 className 槽位', reason: '通用节点类名；行/按钮类名由 itemClassName/itemsWrapperClassName/addButtonClassName 自有属性编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联样式作用于外层节点，不重复声明 style 对象。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputKvs.vue / Combo.vue', reason: 'INPUT_KVS_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass', reason: 'InputKvs.vue / Combo.vue 不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_KVS_EVENTS（add/delete/dragEnd + 3 宿主鼠标）', reason: '三个专有事件由 Combo.vue emitComboEvent 经 createVamisEvent/runOnEvent 真实派发，onEvent 经 comboSchema 透传；宿主鼠标由外层 .vamis-node 派发。' },
  desc: { owner: 'FormItem.vue description ?? desc 回退别名', reason: 'FormItem 兼容别名，编辑入口统一收敛到 description 避免双写。' },
  addBtnText: { owner: 'Combo.vue addLabel 的 addButtonText 回退别名', reason: 'schema.addButtonText ?? schema.addBtnText，编辑入口统一收敛到 addButtonText 避免双写。' },
  items: { owner: 'inputKvsComboSchema（core form-extra.ts）', reason: 'inputKvsComboSchema 固定生成 [keyItem 派生 _key, ...valueItems] 并覆盖 schema.items，顶层 items 不生效。' },
  columns: { owner: 'inputKvsComboSchema 固定生成 items', reason: 'Combo fields 优先取 items；input-kvs 行由 _key 与 valueItems 构成，columns 无对应语义。' },
  multiple: { owner: 'inputKvsComboSchema（core form-extra.ts）', reason: 'inputKvsComboSchema 硬编码 multiple:true，顶层 schema.multiple 不生效。' },
  flat: { owner: 'inputKvsComboSchema 生成的 items 数量', reason: 'Combo flat 仅在 multiple 且只一个子项时生效；input-kvs 的扁平值由单个 valueItems[].name="_value" 的 flatValue 模式处理，不是顶层 flat。' },
  joinValues: { owner: 'Combo flat 模式字段', reason: 'input-kvs 的扁平值模式由 core inputKvsPipeOut 处理，joinValues 不参与键值对象序列化。' },
  delimiter: { owner: 'Combo flat 模式字段', reason: 'input-kvs 的扁平值模式由 core inputKvsPipeOut 处理，delimiter 不参与键值对象序列化。' },
  valueComponent: { owner: 'Amis input-kv 兼容字段；Vamis inputKvsComboSchema 未消费', reason: 'Vamis input-kvs 的值区域由 valueItems 配置，不读取 schema.valueComponent。' },
  valueType: { owner: 'input-kv 专属字段（valueType）', reason: 'input-kvs 只用 valueItems 配置值控件，不读取 valueType。' },
  keyPlaceholder: { owner: 'input-kv 专属字段（keyPlaceholder）', reason: 'input-kvs 的键控件由 keyItem 配置占位，不读取 keyPlaceholder。' },
  valuePlaceholder: { owner: 'input-kv 专属字段（valuePlaceholder）', reason: 'input-kvs 的值控件由 valueItems 配置占位，不读取 valuePlaceholder。' },
  keySchema: { owner: 'input-kv 专属字段（keySchema）', reason: 'input-kvs 的键控件由 keyItem 配置，不读取 keySchema。' },
  valueSchema: { owner: 'input-kv 专属字段（valueSchema）', reason: 'input-kvs 的值控件由 valueItems 配置，不读取 valueSchema。' },
  defaultValue: { owner: 'input-kv 专属字段（每行值回退）', reason: 'inputKvsPipeOut 不使用 schema.defaultValue 作为行值回退。' },
  autoParseJSON: { owner: 'input-kv 专属字段（JSON 字符串自动解析）', reason: 'inputKvsPipeOut 不解析 JSON 字符串，不读取 autoParseJSON。' },
  resetValue: { owner: 'Combo.vue resetCombo 动作回退', reason: 'reset 动作在 pristine 缺失时读取 schema.resetValue；KV 文档不把 resetValue 作为顶层属性，保留原始字段透传。' },
}

export const INPUT_KVS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-kvs',
  properties: INPUT_KVS_PROPERTIES,
  styles: INPUT_KVS_STYLES,
  events: INPUT_KVS_EVENTS,
  actions: INPUT_KVS_ACTIONS,
}
