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

export const CHART_RADIOS_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const CHART_RADIOS_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'chartValueField', labelKey: 'ChartRadios.property.chartValueField', valueType: 'string', edit: 'auto' },
  { name: 'config', labelKey: 'ChartRadios.property.config', valueType: 'object', edit: 'custom' },
  { name: 'showTooltipOnHighlight', labelKey: 'ChartRadios.property.showTooltipOnHighlight', valueType: 'boolean', edit: 'auto' },
  ...createOptionReadOnlyProperties('ChartRadios', false),
  ...createOptionValueProperties('ChartRadios'),
]

export const CHART_RADIOS_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createOptionsBaseProperties({ exclude: ['autoComplete', 'multiple', 'joinValues', 'extractValue', 'delimiter', 'creatable'] }),
  createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
  CHART_RADIOS_OWN_PROPERTIES,
])

export const CHART_RADIOS_STYLES: readonly ComponentStyleContract[] = []

export const CHART_RADIOS_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CHART_RADIOS_EVENT.change,
    eventLabel: 'ChartRadios.event.change',
    description: 'ChartRadios.event.change.description',
    defaultShow: true,
    dataSchema: optionsValueDataSchema('ChartRadios'),
  },
  ...createHostMouseEvents('ChartRadios'),
]

export interface ChartRadiosNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CHART_RADIOS_NON_PROPERTY_FIELDS: Record<string, ChartRadiosNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('ChartRadios', 'change 由 ECharts 饼图 series click 处理器调 ctl.toggle 经 useOptionsControl emitChange 派发（组件未把 MouseEvent 传给 createVamisEvent，context 无 nativeEvent）；外层 .vamis-node 的 click/mouseenter/mouseleave 由宿主 DOM 冒泡/监听派发。'),
  placeholder: { owner: 'ChartRadios.vue 未读取或渲染 placeholder（静态空态固定 "-"）', reason: '图表无占位输入框，G4 片段剔除 placeholder。' },
  multiple: { owner: 'ChartRadios 单选饼图语义（selectedIndex 取 selected[0]）', reason: '图表只高亮 selected[0] 扇区，不声明 multiple 多选开关。' },
  joinValues: { owner: 'core optionsValueConfig 默认 joinValues !== false', reason: '默认序列化已返回单选 item.value；图表单选契约不额外暴露多选拼接组合开关。' },
  extractValue: { owner: 'core optionsValueConfig 默认 extractValue === false', reason: '默认序列化已满足单选 value 提取，不重复暴露组合开关。' },
  delimiter: { owner: 'core dumpOptionsValue 多选拼接分支', reason: '单选图表不走分隔符拼接，不声明 delimiter。' },
  autoComplete: { owner: 'optionsControl 补全接口（图表无补全输入）', reason: 'ChartRadios 无补全输入 UI，不声明 autoComplete。' },
  creatable: { owner: 'optionsControl 新增配置（图表无新增按钮）', reason: 'ChartRadios 模板无新增选项入口，不声明 creatable。' },
  searchable: { owner: 'optionsControl filteredCandidates（图表渲染全部 ctl.options）', reason: 'ChartRadios dataset 直接取 ctl.options，不消费 searchable。' },
  searchApi: { owner: 'optionsControl searchApi（依赖 keyword）', reason: 'ChartRadios 无搜索输入绑定，不声明 searchApi。' },
  filterOption: { owner: 'optionsControl 自定义过滤（作用于 filtered）', reason: 'ChartRadios dataset 取 ctl.options 不受 filterOption 影响。' },
  checkAll: { owner: 'ChartRadios.vue 未读取 checkAll', reason: '饼图无全选框 UI，不声明 checkAll。' },
  checkAllBySearch: { owner: 'optionsControl.toggleAll（无全选 UI）', reason: '饼图无全选入口，不声明 checkAllBySearch。' },
  hideSelected: { owner: 'optionsControl filtered omitSelectedOptions', reason: 'ChartRadios dataset 使用 ctl.options 全部项，不消费 hideSelected。' },
  readOnlyOn: { owner: 'ChartRadios.vue locked 未读 readOnlyOn', reason: 'ChartRadios.vue locked 仅看 props.disabled 与 schema.readOnly，不读 readOnlyOn，不伪造条件只读开关。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：ChartRadios.vue', reason: 'CHART_RADIOS_STYLES 显式 []；图表颜色通过 config.color 或配置项映射而非 themeCss，不伪造样式区域。' },
  wrapperCustomStyle: { owner: 'ChartRadios.vue 未调用 useCustomStyle（FormItem 子壳为 inject:false）', reason: '不声明 selectors，wrapperCustomStyle 原值透传。' },
}

export const CHART_RADIOS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'chart-radios',
  properties: CHART_RADIOS_PROPERTIES,
  styles: CHART_RADIOS_STYLES,
  events: CHART_RADIOS_EVENTS,
}
