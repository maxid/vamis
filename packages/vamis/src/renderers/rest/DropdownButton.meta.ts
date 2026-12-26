import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { ACTION_PROPERTIES } from '../Action.meta'
import { createButtonCollectionProperties } from '../ButtonGroup.meta'
import { cloneSharedProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

export const DROPDOWN_BUTTON_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type DropdownButtonEventName = (typeof DROPDOWN_BUTTON_EVENT)[keyof typeof DROPDOWN_BUTTON_EVENT]

export interface DropdownButtonNonPropertyFieldMeta {
  owner: string
  reason: string
}

function cloneActionPropForDropdown(name: string): ComponentPropertyContract {
  const source = ACTION_PROPERTIES.find((p) => p.name === name)
  if (!source) throw new Error(`Action shared property missing: ${name}`)
  const [cloned] = cloneSharedProperties([source])
  const prefix = `DropdownButton.property.${name}`
  const copy: ComponentPropertyContract = { ...cloned, labelKey: prefix }
  delete copy.defaultValue
  if (source.options) {
    copy.options = source.options.map((option) => ({
      value: option.value,
      labelKey: `${prefix}.option.${String(option.value)}`,
    }))
  }
  return copy
}

export const DROPDOWN_BUTTON_PROPERTIES: readonly ComponentPropertyContract[] = [
  ...createButtonCollectionProperties('DropdownButton'),
  cloneActionPropForDropdown('label'),
  cloneActionPropForDropdown('level'),
  cloneActionPropForDropdown('size'),
  cloneActionPropForDropdown('icon'),
  cloneActionPropForDropdown('rightIcon'),
  cloneActionPropForDropdown('block'),
  cloneActionPropForDropdown('iconOnly'),
  { name: 'hideCaret', labelKey: 'DropdownButton.property.hideCaret', valueType: 'boolean', edit: 'auto' },
  {
    name: 'trigger',
    labelKey: 'DropdownButton.property.trigger',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'DropdownButton.property.trigger.option.click', value: 'click' },
      { labelKey: 'DropdownButton.property.trigger.option.hover', value: 'hover' },
    ],
  },
  {
    name: 'align',
    labelKey: 'DropdownButton.property.align',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'DropdownButton.property.align.option.left', value: 'left' },
      { labelKey: 'DropdownButton.property.align.option.right', value: 'right' },
    ],
  },
  { name: 'defaultIsOpened', labelKey: 'DropdownButton.property.defaultIsOpened', valueType: 'boolean', edit: 'auto' },
  { name: 'closeOnClick', labelKey: 'DropdownButton.property.closeOnClick', valueType: 'boolean', edit: 'auto' },
  { name: 'closeOnOutside', labelKey: 'DropdownButton.property.closeOnOutside', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'btnClassName', labelKey: 'DropdownButton.property.btnClassName', valueType: 'string', edit: 'auto' },
  { name: 'menuClassName', labelKey: 'DropdownButton.property.menuClassName', valueType: 'string', edit: 'auto' },
  { name: 'tooltip', labelKey: 'DropdownButton.property.tooltip', valueType: 'schema', edit: 'custom' },
  { name: 'disabledTip', labelKey: 'DropdownButton.property.disabledTip', valueType: 'schema', edit: 'custom' },
  { name: 'title', labelKey: 'DropdownButton.property.title', valueType: 'string', edit: 'custom' },
  {
    name: 'tooltipPlacement',
    labelKey: 'DropdownButton.property.tooltipPlacement',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'DropdownButton.property.tooltipPlacement.option.top', value: 'top' },
      { labelKey: 'DropdownButton.property.tooltipPlacement.option.bottom', value: 'bottom' },
      { labelKey: 'DropdownButton.property.tooltipPlacement.option.left', value: 'left' },
      { labelKey: 'DropdownButton.property.tooltipPlacement.option.right', value: 'right' },
    ],
  },
  {
    name: 'placement',
    labelKey: 'DropdownButton.property.placement',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'DropdownButton.property.placement.option.top', value: 'top' },
      { labelKey: 'DropdownButton.property.placement.option.bottom', value: 'bottom' },
      { labelKey: 'DropdownButton.property.placement.option.left', value: 'left' },
      { labelKey: 'DropdownButton.property.placement.option.right', value: 'right' },
    ],
  },
  { name: 'tooltipTrigger', labelKey: 'DropdownButton.property.tooltipTrigger', valueType: 'schema', edit: 'custom' },
  { name: 'tooltipRootClose', labelKey: 'DropdownButton.property.tooltipRootClose', valueType: 'boolean', edit: 'auto' },
  { name: 'popOverContainerSelector', labelKey: 'DropdownButton.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
  { name: 'vendor', labelKey: 'DropdownButton.property.vendor', valueType: 'string', edit: 'auto' },
  { name: 'mobileUI', labelKey: 'DropdownButton.property.mobileUI', valueType: 'boolean', edit: 'auto' },
]

export const DROPDOWN_BUTTON_STYLES = [] as const

export const DROPDOWN_BUTTON_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('DropdownButton')

export const DROPDOWN_BUTTON_NON_PROPERTY_FIELDS: Record<string, DropdownButtonNonPropertyFieldMeta> = {
  disabled: { owner: '属性页公共状态组 stateGroup（DISABLED_PANEL_TYPES 含 dropdown-button）+ SFC props.disabled 传给 Button/setOpen/tooltipConfig', reason: '公共状态组已提供 disabled 开关，不重复入契约。' },
  activeLevel: { owner: '未消费（Action 激活态字段）', reason: 'DropdownButton.vue 只调 levelToVariant(schema.level)，不读 activeLevel/active。' },
  actionType: { owner: '下拉项子按钮 Schema（buttons[i].actionType）与 Action 契约；DropdownButton 根按钮不执行动作', reason: 'DropdownButton 根按钮只开关本地菜单，混入 Action ajax/dialog/actionType 会伪造根能力。' },
  api: { owner: '下拉项子按钮 Schema（buttons[i].api）与 Action 契约', reason: 'DropdownButton 根组件无 requestApi/runOnEvent 自有接口逻辑，菜单项动作由子 SchemaRenderer 自己消费。' },
  enterable: { owner: 'tooltip 对象内部字段（actionTooltipConfig 展开 TooltipObject）或顶层 tooltipTrigger/tooltipPlacement/tooltipRootClose', reason: 'dropdownButtonTooltipConfig 走 actionTooltipConfig：顶层只把 tooltipPlacement/tooltipTrigger/tooltipRootClose 作默认，enterable/showArrow/mouseEnterDelay 等在 tooltip 对象内才读取。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: 'DropdownButton.vue 内层根 div 只绑 relative inline-block 与 block 的 w-full，顶层 className 落外层 .vamis-node；按钮本身用 btnClassName。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位', reason: '内层根不绑 schema.style，落外层宿主节点。' },
  themeCss: { owner: '无运行时挂载：DropdownButton.vue 未调用 useCustomStyle（Amis 插件的 buttonStateFunc/themeCss 区域在 Vamis 未接）', reason: '不声明 Amis buttonStateFunc 对应 themeCss.baseControlClassName 伪区域，styles 显式 []；btnClassName/menuClassName 作者类名已入属性。' },
  wrapperCustomStyle: { owner: '无运行时挂载：DropdownButton.vue 未注入 wrapperCustomStyle', reason: '不声明 selectors，原值透传保真。' },
  onEvent: { owner: '事件页 EventEditor + DROPDOWN_BUTTON_CONTRACT.events', reason: 'DropdownButton.vue 无专有 dispatch/runOnEvent；按钮 click 与根 mouseenter/leave 冒泡/触发外层 .vamis-node 宿主事件各一次。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  type: { owner: 'SchemaRenderer / RENDERER_DEFS', reason: '节点 type 保持 dropdown-button。' },
  id: { owner: 'SchemaRenderer 外层 .vamis-node nodeId', reason: '组件无 useCustomStyle。' },
}

export const DROPDOWN_BUTTON_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'dropdown-button',
  properties: DROPDOWN_BUTTON_PROPERTIES,
  styles: DROPDOWN_BUTTON_STYLES,
  events: DROPDOWN_BUTTON_EVENTS,
}
