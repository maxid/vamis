import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import {
  INPUT_KV_TOTAL_SPECS,
  createKeyValueActions,
  createKeyValueEvents,
  createKeyValueProperties,
} from './key-value-properties'

export const INPUT_KV_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  createKeyValueProperties('InputKV', INPUT_KV_TOTAL_SPECS),
])

/** InputKV.vue / Combo.vue 未调用 useCustomStyle：显式空样式，不伪造 themeCss 区域。 */
export const INPUT_KV_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_KV_EVENTS: readonly ComponentEventContract[] = createKeyValueEvents('InputKV')

export const INPUT_KV_ACTIONS: readonly ComponentActionContract[] = createKeyValueActions('InputKV')

export interface InputKvNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_KV_NON_PROPERTY_FIELDS: Record<string, InputKvNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS input-kv', reason: '节点 type 由渲染器注册体系持有；委托 Combo 时由 inputKvComboSchema（core form-extra.ts）改写为 combo。' },
  id: { owner: 'SchemaRenderer 节点 id 与 scoped registry', reason: '通用节点标识，用于组件动作定位，不作为 KV 业务属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node 与外观通用 className 槽位', reason: '通用节点类名；行/按钮类名由 itemClassName/itemsWrapperClassName/addButtonClassName 自有属性编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联样式作用于外层节点，不重复声明 style 对象。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputKv.vue / Combo.vue', reason: 'INPUT_KV_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass', reason: 'InputKv.vue / Combo.vue 不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_KV_EVENTS（add/delete/dragEnd + 3 宿主鼠标）', reason: '三个专有事件由 Combo.vue emitComboEvent 经 createVamisEvent/runOnEvent 真实派发，onEvent 经 comboSchema 透传；宿主鼠标由外层 .vamis-node 派发。' },
  desc: { owner: 'FormItem.vue description ?? desc 回退别名', reason: 'FormItem 兼容别名，编辑入口统一收敛到 description 避免双写。' },
  addBtnText: { owner: 'Combo.vue addLabel 的 addButtonText 回退别名', reason: 'schema.addButtonText ?? schema.addBtnText，编辑入口统一收敛到 addButtonText 避免双写。' },
  items: { owner: 'inputKvComboSchema（core form-extra.ts）', reason: 'inputKvComboSchema 固定生成 [keySchema, valueSchema] 两项并覆盖 schema.items，顶层 items 不生效。' },
  columns: { owner: 'Combo.vue fields = asArray(items || columns)', reason: 'KV 行固定由 key/value 两个生成项构成，columns 无对应 KV 语义。' },
  multiple: { owner: 'inputKvComboSchema（core form-extra.ts）', reason: 'inputKvComboSchema 硬编码 multiple:true，顶层 schema.multiple 不生效。' },
  flat: { owner: 'inputKvComboSchema 生成固定双项 items', reason: 'Combo flat 仅在 multiple 且只一个子项时生效；KV 固定 key/value 两项故 flat 不生效。' },
  joinValues: { owner: 'Combo flat 模式字段', reason: 'KV 固定两项、flat 不生效，joinValues 仅对 flat 串拼接有效。' },
  delimiter: { owner: 'Combo flat 模式字段', reason: 'KV 固定两项、flat 不生效，delimiter 仅对 flat 串拼接有效。' },
  valueComponent: { owner: 'Amis input-kv 兼容字段；Vamis inputKvComboSchema 未消费', reason: 'Vamis 运行时只用 valueType/valueSchema 构建值控件，不读取 schema.valueComponent。' },
  keyItem: { owner: 'input-kvs 专属字段（keyItem）', reason: 'input-kv 只用 keySchema/keyPlaceholder，不消费 keyItem。' },
  valueItems: { owner: 'input-kvs 专属字段（valueItems）', reason: 'input-kv 只用 valueSchema/valueType/valuePlaceholder，不消费 valueItems。' },
  valueIsArray: { owner: 'input-kvs 专属字段（valueIsArray）', reason: 'input-kv 输出始终是对象，不消费 valueIsArray。' },
  multiLine: { owner: 'Combo 布局透传字段', reason: 'inputKvComboSchema 未强制 multiLine，但 KV 面板不提供该 Combo 布局配置；显式 schema 仍透传 Combo。' },
  resetValue: { owner: 'Combo.vue resetCombo 动作回退', reason: 'reset 动作在 pristine 缺失时读取 schema.resetValue；KV 文档不把 resetValue 作为顶层属性，保留原始字段透传。' },
}

export const INPUT_KV_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-kv',
  properties: INPUT_KV_PROPERTIES,
  styles: INPUT_KV_STYLES,
  events: INPUT_KV_EVENTS,
  actions: INPUT_KV_ACTIONS,
}
