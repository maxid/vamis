import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { OPTIONS_LOCALES } from '../Options.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { optionDataSchemaLocalePair } from '../options-contract-shared'

const hostPair = hostMouseEventLocalePair('ChartRadios')
const dataPair = optionDataSchemaLocalePair('ChartRadios', '点选扇区后的值（默认 valueField 值）', 'Value after picking a pie slice (valueField by default)')

export const CHART_RADIOS_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...OPTIONS_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...dataPair.zh,
    'ChartRadios.event.change': '值变化',
    'ChartRadios.event.change.description': '点击饼图扇区（非 legend、非禁用扇区、非锁定态）经 ctl.toggle 在写值前派发一次 change（value/options/items/selectedItems 与同名字段，context 无 nativeEvent）；preventDefault 阻止写值；clearable:true 时重击已选扇区清空为 resetValue',
    'ChartRadios.group.basic': '基本',
    'ChartRadios.group.options': '选项数据',
    'ChartRadios.group.behavior': '选择行为与值',
    'ChartRadios.group.chart': '图表配置',
    'ChartRadios.group.layout': '表单布局与静态',
    'ChartRadios.group.state': '状态',
    'ChartRadios.group.validation': '校验',
    'ChartRadios.group.appearance': '基本样式',
    'ChartRadios.property.chartValueField': '饼图数值字段',
    'ChartRadios.property.config': 'ECharts 配置覆盖',
    'ChartRadios.property.showTooltipOnHighlight': '高亮时显示提示框',
    'ChartRadios.property.readOnly': '只读',
    'ChartRadios.property.value': '初始值',
    'ChartRadios.property.resetValue': '清空回退值',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...OPTIONS_LOCALES['en-US'],
    ...hostPair.en,
    ...dataPair.en,
    'ChartRadios.event.change': 'Value change',
    'ChartRadios.event.change.description': 'Dispatched once before store write via ctl.toggle on pie series click (non-legend, non-disabled, unlocked; value/options/items/selectedItems and same-name key, context has no nativeEvent); preventDefault blocks write; with clearable:true re-clicking selected slice clears to resetValue',
    'ChartRadios.group.basic': 'Basic',
    'ChartRadios.group.options': 'Options data',
    'ChartRadios.group.behavior': 'Selection & value',
    'ChartRadios.group.chart': 'Chart config',
    'ChartRadios.group.layout': 'Form layout & static',
    'ChartRadios.group.state': 'State',
    'ChartRadios.group.validation': 'Validation',
    'ChartRadios.group.appearance': 'Basic styles',
    'ChartRadios.property.chartValueField': 'Chart value field',
    'ChartRadios.property.config': 'ECharts config override',
    'ChartRadios.property.showTooltipOnHighlight': 'Show tooltip on highlight',
    'ChartRadios.property.readOnly': 'Read-only',
    'ChartRadios.property.value': 'Initial value',
    'ChartRadios.property.resetValue': 'Reset value on clear',
  },
}
