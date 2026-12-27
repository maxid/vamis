import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { composeContractProperties, createFormItemBasicProperties, createFormItemLayoutProperties, createFormItemRemarkProperties } from './FormItem.meta'
import { createHostMouseEvents } from './host-mouse-events'

const GROUP_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'body', labelKey: 'Group.property.body', valueType: 'array', edit: 'custom' },
  {
    name: 'direction',
    labelKey: 'Group.property.direction',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Group.property.direction.option.horizontal', value: 'horizontal' },
      { labelKey: 'Group.property.direction.option.vertical', value: 'vertical' },
    ],
  },
  {
    name: 'gap',
    labelKey: 'Group.property.gap',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Group.property.gap.option.xs', value: 'xs' },
      { labelKey: 'Group.property.gap.option.sm', value: 'sm' },
      { labelKey: 'Group.property.gap.option.normal', value: 'normal' },
    ],
  },
  {
    name: 'subFormMode',
    labelKey: 'Group.property.subFormMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Group.property.subFormMode.option.normal', value: 'normal' },
      { labelKey: 'Group.property.subFormMode.option.inline', value: 'inline' },
      { labelKey: 'Group.property.subFormMode.option.horizontal', value: 'horizontal' },
    ],
  },
]

export interface GroupNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const GROUP_NON_PROPERTY_FIELDS: Record<string, GroupNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS', reason: '节点类型标识归 SchemaRenderer。' },
  id: { owner: 'SchemaRenderer nodeId', reason: '节点 id 归通用节点管道。' },
  name: { owner: 'FormItem(container) data-name 与错误查找兼容；Group 本身非具名取值字段', reason: '子列字段名归 body[i].name，避免把子列属性伪造成 Group 取值属性。' },
  controls: { owner: 'Group.vue body || controls 回退别名', reason: 'controls 是 body 的兼容别名，编辑统一收敛到 body 避免双写。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: '通用外层类名由外观基本样式槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联样式由通用外观槽位编辑，非 themeCss 键。' },
  themeCss: { owner: '无（Group.vue 未调用 useCustomStyle）', reason: 'Group 运行时无 themeCss 挂载，styles 显式为空，不伪造样式区域。' },
  wrapperCustomStyle: { owner: '无（Group.vue 未调用 useCustomStyle）', reason: 'Group 不注入 wrapperCustomStyle CSS 类；不得伪造可注入假槽位。' },
  onEvent: { owner: '事件页 EventEditor + GROUP_CONTRACT.events', reason: '事件监听与动作链归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件表达式。' },
  disabled: { owner: 'FormItem(container) .is-disabled 类与 SchemaRenderer disabled 计算', reason: 'Group.vue 不声明 disabled prop 且不向子项透传 disabled；不伪造顶层禁用能力。' },
  subFormHorizontal: { owner: 'Amis 预留字段，当前 Vamis Group.vue 未读取', reason: '源码核实 Group.vue 与 group helpers 均未读取 subFormHorizontal，不虚报属性。' },
  columnRatio: { owner: '子列 body[i].columnRatio（Group.vue ratioStyle）', reason: 'columnRatio 是 body 子项字段而非 Group 顶层属性。' },
  columnClassName: { owner: '子列字段：FormRow.vue colClass（Form mode=row）读取，Group.vue 未读取', reason: '列 class 属子列 schema/外层通用 className，不伪造成 Group 顶层列宽配置。' },
}

const GROUP_FORM_ITEM_SUBSET = new Set([
  'label',
  'description',
  'labelRemark',
  'remark',
  'mode',
  'labelAlign',
  'labelWidth',
  'labelOverflow',
  'labelClassName',
  'inputClassName',
])

const GROUP_FORM_ITEM_PROPERTIES = composeContractProperties([
  createFormItemBasicProperties(),
  createFormItemRemarkProperties(),
  createFormItemLayoutProperties(),
]).filter((prop) => GROUP_FORM_ITEM_SUBSET.has(prop.name))

export const GROUP_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  GROUP_OWN_PROPERTIES,
  GROUP_FORM_ITEM_PROPERTIES,
])

export const GROUP_STYLES: readonly ComponentStyleContract[] = []

export const GROUP_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Group')

export const GROUP_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'group',
  properties: GROUP_PROPERTIES,
  styles: GROUP_STYLES,
  events: GROUP_EVENTS,
}
