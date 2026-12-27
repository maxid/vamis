import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  createOptionReadOnlyProperties,
  createOptionValueProperties,
  optionCommonNonPropertyFields,
  optionsValueDataSchema,
} from '../options-contract-shared'

export const RADIOS_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const RADIOS_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'columnsCount', labelKey: 'Radios.property.columnsCount', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  {
    name: 'optionType',
    labelKey: 'Radios.property.optionType',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Radios.property.optionType.option.default', value: 'default' },
      { labelKey: 'Radios.property.optionType.option.button', value: 'button' },
    ],
  },
  { name: 'optionClassName', labelKey: 'Radios.property.optionClassName', valueType: 'string', edit: 'auto' },
  { name: 'itemClassName', labelKey: 'Radios.property.itemClassName', valueType: 'string', edit: 'auto' },
  ...createOptionReadOnlyProperties('Radios'),
  ...createOptionValueProperties('Radios'),
]

export const RADIOS_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createOptionsBaseProperties({ exclude: ['autoComplete', 'multiple', 'delimiter', 'creatable', 'clearable'] }),
  createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
  RADIOS_OWN_PROPERTIES,
])

export const RADIOS_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'radiosControlClassName',
    labelKey: 'Radios.style.radiosControlClassName',
    states: ['default', 'hover', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding'],
    selectors: [
      { labelKey: 'Radios.style.selector.root', selector: '.vamis-radios', isRoot: true },
      { labelKey: 'Radios.style.selector.option', selector: '.vamis-radio-option' },
    ],
  },
  {
    className: 'radiosClassName',
    labelKey: 'Radios.style.radiosClassName',
    states: ['default', 'hover', 'disabled'],
    capabilities: ['background', 'border', 'radius'],
  },
  {
    className: 'radiosCheckedInnerClassName',
    labelKey: 'Radios.style.radiosCheckedInnerClassName',
    states: ['default', 'hover', 'disabled'],
    capabilities: ['font', 'background'],
  },
  {
    className: 'radiosShowClassName',
    labelKey: 'Radios.style.radiosShowClassName',
    states: ['default'],
    capabilities: ['font', 'background'],
  },
]

export const RADIOS_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: RADIOS_EVENT.change,
    eventLabel: 'Radios.event.change',
    description: 'Radios.event.change.description',
    defaultShow: true,
    dataSchema: optionsValueDataSchema('Radios'),
  },
  ...createHostMouseEvents('Radios'),
]

export interface RadiosNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const RADIOS_NON_PROPERTY_FIELDS: Record<string, RadiosNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('Radios', 'change 由共享 useOptionsControl 在 radio input @change 派发；click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。'),
  placeholder: { owner: 'Radios.vue 未读取或渲染 placeholder', reason: '单选框组无占位输入框，G4 片段已剔除 placeholder。' },
  multiple: { owner: 'Radios 单选语义（optionsMultiple 对非 true 返回 false）', reason: 'Radios.vue 以原生 type=radio 单选呈现，不把 multiple 多选开关声明为契约属性。' },
  delimiter: { owner: 'core dumpOptionsValue 多选拼接分支', reason: '单选 Radios 默认 multiple false 不走分隔符拼接，不声明 delimiter。' },
  autoComplete: { owner: 'optionsControl 补全接口（Radios 无输入补全框）', reason: 'Radios 无补全输入 UI，不声明 autoComplete。' },
  clearable: { owner: 'optionsControl.toggleOption 单选清空分支', reason: '原生 radio input 对当前已选 radio 点击不再派发 change，UI 无法触发再次点击清空；清空由 doAction clear 完成。' },
  creatable: { owner: 'optionsControl 新增选项配置（Radios 无新增按钮）', reason: 'Radios 模板不渲染新增入口，不声明 creatable。' },
  searchable: { owner: 'optionsControl filteredCandidates（Radios 渲染 ctl.options）', reason: 'Radios 不消费 ctl.filtered 列表且无搜索框，不声明 searchable。' },
  searchApi: { owner: 'optionsControl searchApi（依赖 keyword）', reason: 'Radios 无搜索输入绑定，不声明 searchApi。' },
  filterOption: { owner: 'optionsControl 自定义过滤（作用于 filtered）', reason: 'Radios 渲染 ctl.options 不受 filterOption 影响，不声明 filterOption。' },
  checkAll: { owner: 'Amis/Radios 非多选全选能力（Vamis Radios 模板未读取 checkAll）', reason: 'Radios.vue 模板未读取 schema.checkAll，无全选行 UI，不声明 checkAll。' },
  checkAllBySearch: { owner: 'optionsControl.toggleAll 检索全选分支', reason: 'Radios 无全选与搜索 UI，不声明 checkAllBySearch。' },
  hideSelected: { owner: 'optionsControl filtered omitSelectedOptions', reason: 'Radios 渲染全部 ctl.options，不消费 hideSelected。' },
  defaultCheckAll: { owner: 'optionsControl.applyDefaultSelection 多选分支', reason: 'Radios multiple 为 false 时 defaultCheckAll 分支不触发，不声明 defaultCheckAll。' },
  themeCss: { owner: 'RADIOS_STYLES 4 个真实 useCustomStyle 区域（CONTROL_CLASSES 共 6 键中的 4 个直接可编辑键）', reason: 'themeCss 对象经 contract-style 区域编辑，不建重复顶层对象属性；selectors 经 wrapperCustomStyle 编辑。' },
  'themeCss.radiosControlCheckedClassName': { owner: 'Radios.vue formateCheckThemeCss 由 themeCss.radiosControlClassName 的 checked-* 键派生', reason: 'formateCheckThemeCss 返回对象无条件覆盖 radiosControlCheckedClassName，直接写同名 themeCss 键无效；选中态控件样式通过 radiosControlClassName 内 checked-* 键或 wrapperCustomStyle 源码维护，不建假编辑区。' },
  'themeCss.radiosCheckedClassName': { owner: 'Radios.vue formateCheckThemeCss 由 themeCss.radiosClassName 的 checked-* 键派生', reason: '直接写 themeCss.radiosCheckedClassName 会被 formateCheckThemeCss 覆盖，选中态圆点外框样式走 checked-* 键或 wrapperCustomStyle，不建假编辑区。' },
  wrapperCustomStyle: { owner: 'Radios.vue useCustomStyle wrapperClass（挂 .vamis-radios 根）与 RADIOS_STYLES[0].selectors', reason: 'RADIOS_STYLES[0] 的 selectors 通过 wrapperCustomStyle[root] 与 wrapperCustomStyle[.vamis-radio-option] 编辑，其余原值透传。' },
}

export const RADIOS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'radios',
  properties: RADIOS_PROPERTIES,
  styles: RADIOS_STYLES,
  events: RADIOS_EVENTS,
}
