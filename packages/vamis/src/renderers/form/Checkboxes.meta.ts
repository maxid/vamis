import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  createOptionReadOnlyProperties,
  createOptionValueProperties,
  optionCommonNonPropertyFields,
  optionConfirmDataSchema,
  optionsValueDataSchema,
} from '../options-contract-shared'

export const CHECKBOXES_EVENT = {
  change: 'change',
  addConfirm: 'addConfirm',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const CHECKBOXES_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'checkAllText', labelKey: 'Checkboxes.property.checkAllText', valueType: 'string', edit: 'auto' },
  { name: 'defaultCheckAll', labelKey: 'Checkboxes.property.defaultCheckAll', valueType: 'boolean', edit: 'auto' },
  { name: 'columnsCount', labelKey: 'Checkboxes.property.columnsCount', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  {
    name: 'optionType',
    labelKey: 'Checkboxes.property.optionType',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Checkboxes.property.optionType.option.default', value: 'default' },
      { labelKey: 'Checkboxes.property.optionType.option.button', value: 'button' },
    ],
  },
  { name: 'menuTpl', labelKey: 'Checkboxes.property.menuTpl', valueType: 'schema', edit: 'custom' },
  { name: 'itemClassName', labelKey: 'Checkboxes.property.itemClassName', valueType: 'string', edit: 'auto' },
  ...createOptionReadOnlyProperties('Checkboxes'),
  ...createOptionValueProperties('Checkboxes'),
  { name: 'addApi', labelKey: 'Checkboxes.property.addApi', valueType: 'object', edit: 'custom' },
  { name: 'addControls', labelKey: 'Checkboxes.property.addControls', valueType: 'array', edit: 'custom' },
]

export const CHECKBOXES_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createOptionsBaseProperties({ exclude: ['autoComplete', 'multiple', 'clearable'] }),
  createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAllBySearch', 'hideSelected'] }),
  CHECKBOXES_OWN_PROPERTIES,
])

export const CHECKBOXES_STYLES: readonly ComponentStyleContract[] = []

export const CHECKBOXES_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CHECKBOXES_EVENT.change,
    eventLabel: 'Checkboxes.event.change',
    description: 'Checkboxes.event.change.description',
    defaultShow: true,
    dataSchema: optionsValueDataSchema('Checkboxes'),
  },
  {
    eventName: CHECKBOXES_EVENT.addConfirm,
    eventLabel: 'Checkboxes.event.addConfirm',
    description: 'Checkboxes.event.addConfirm.description',
    dataSchema: optionConfirmDataSchema('Checkboxes'),
  },
  ...createHostMouseEvents('Checkboxes'),
]

export interface CheckboxesNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CHECKBOXES_NON_PROPERTY_FIELDS: Record<string, CheckboxesNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('Checkboxes', 'change 由共享状态机派发；addConfirm 在新增弹窗确认后派发；focus/blur 因模板不改 ctl.open 而从不触发故未声明。'),
  placeholder: { owner: 'Checkboxes.vue 空态使用 placeholder.noOption 词包', reason: 'Checkboxes.vue 未读取或渲染 schema.placeholder，G4 基本片段已剔除。' },
  multiple: { owner: 'core options.ts optionsMultiple 对 type === checkbox(es) 恒返回 true', reason: 'Checkboxes 强制多选，schema.multiple:false 运行时被忽略，不能提供无效开关。' },
  clearable: { owner: 'optionsControl.clear 与 doAction clear；toggleOption 多选分支不读 clearable', reason: 'Checkboxes 无 clearable 清除按钮且多选 toggle 不看 clearable，避免假开关。' },
  autoComplete: { owner: 'optionsControl 补全状态机（无 Checkboxes 补全输入 UI）', reason: 'Checkboxes 不渲染 autoComplete 补全输入框，不强加该属性。' },
  searchable: { owner: 'optionsControl keyword/filtered（Checkboxes 未绑定搜索框且直接渲染 ctl.options）', reason: 'Checkboxes 模板遍历 ctl.options 而非 ctl.filtered，searchable 不改变其显示列表。' },
  searchApi: { owner: 'optionsControl searchApi（依赖 ctl.keyword）', reason: 'Checkboxes 未绑定 ctl.keyword 搜索输入，不声明 searchApi。' },
  filterOption: { owner: 'optionsControl filteredCandidates（仅作用于 ctl.filtered）', reason: 'Checkboxes 不消费 ctl.filtered 列表，自定义过滤函数不影响其渲染项。' },
  checkAllBySearch: { owner: 'optionsControl.toggleAll（依赖 keyword 非空）', reason: 'Checkboxes 无搜索输入使 keyword 恒空，检索范围全选开关不生效。' },
  hideSelected: { owner: 'optionsControl filtered（omitSelectedOptions）', reason: 'Checkboxes 直接渲染 ctl.options，不消费 hideSelected 过滤。' },
  editApi: { owner: 'optionsControl.editOption（Checkboxes 模板未调用）', reason: 'Checkboxes 仅调用 openAddDialog，无编辑选项按钮入口，不声明 editApi。' },
  editControls: { owner: 'optionsControl.editOption（Checkboxes 模板未调用）', reason: '无编辑弹窗入口，不声明 editControls。' },
  editDialog: { owner: 'optionsControl.editOption（Checkboxes 模板未调用）', reason: '无编辑弹窗入口，不声明 editDialog。' },
  deleteApi: { owner: 'optionsControl.deleteOption（Checkboxes 模板未调用）', reason: 'Checkboxes 无选项删除按钮，不声明 deleteApi。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Checkboxes.vue', reason: 'CHECKBOXES_STYLES 显式 []，不伪造 Amis checkboxes themeCss 区域；原值透传保真。' },
  'themeCss.checkboxesControlClassName': { owner: 'Amis Checkboxes themeCss 区域在 Vamis Checkboxes.vue 未挂载', reason: 'Checkboxes.vue 无 useCustomStyle 管道，不声明伪样式区域。' },
  'themeCss.checkboxesClassName': { owner: 'Amis Checkboxes themeCss 区域在 Vamis Checkboxes.vue 未挂载', reason: 'Checkboxes.vue 无 useCustomStyle 管道，不声明伪样式区域。' },
  'themeCss.checkboxesShowClassName': { owner: 'Amis Checkboxes themeCss 隐藏勾选框键在 Vamis 未挂载', reason: 'Checkboxes.vue 无 useCustomStyle 管道，不声明伪样式区域。' },
  wrapperCustomStyle: { owner: 'Checkboxes.vue 未调用 useCustomStyle（FormItem 子壳为 inject:false）', reason: '不声明 selectors，wrapperCustomStyle 原值随 Schema 深等透传。' },
}

export const CHECKBOXES_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'checkboxes',
  properties: CHECKBOXES_PROPERTIES,
  styles: CHECKBOXES_STYLES,
  events: CHECKBOXES_EVENTS,
}
