import type { LocaleConfig } from '@maxid-open/vamis-core'
import { CHART_LOCALE_BASE } from './display-chart-properties'

export const CHART_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Chart.runtime.echartsMissing': '未安装 echarts，无法绘制图表。已保留 chart 类型占位。',
    'Chart.runtime.configMissing': 'chart 需要 spec.config 或 spec.api 返回 ECharts option，当前未配置。',
    'Chart.runtime.renderFailed': 'chart 渲染失败',
    'Chart.runtime.apiFailed': 'chart api 加载失败',
    'Chart.runtime.baiduMapFailed': '百度地图加载失败',
  },
  'en-US': {
    'Chart.runtime.echartsMissing':
      'ECharts is not installed, unable to render the chart. A chart placeholder is kept.',
    'Chart.runtime.configMissing':
      'Chart requires spec.config or an ECharts option returned by spec.api, but none is configured.',
    'Chart.runtime.renderFailed': 'Chart rendering failed',
    'Chart.runtime.apiFailed': 'Failed to load chart API',
    'Chart.runtime.baiduMapFailed': 'Failed to load Baidu Map',
  },
}

export const CHART_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Chart.event.init': '初始化',
    'Chart.event.init.description': '组件实例创建并挂载后派发（在拉取 api 或渲染配置之前）',
    'Chart.event.click': '点击',
    'Chart.event.click.description': '点击 ECharts 图形时触发；data 为数据域与 ECharts 点击参数（componentType/seriesType/seriesIndex/seriesName/name/dataIndex/data/dataType/value/color）',
    'Chart.event.mouseover': '鼠标悬浮',
    'Chart.event.mouseover.description': '鼠标悬浮 ECharts 图形时触发；data 为数据域与 ECharts 悬浮参数（componentType/seriesType/seriesIndex/seriesName/name/dataIndex/data/dataType/value/color）',
    'Chart.event.legendselectchanged': '图例选中变化',
    'Chart.event.legendselectchanged.description': '切换图例选中状态时触发；data.name 为图例名称，data.selected 为选中状态映射',
    'Chart.event.finished': '图表绘制完成',
    'Chart.event.finished.description': 'ECharts finished 回调触发；data.echarts 为 ECharts 实例（非枚举，JSON 不序列化）',
    'Chart.event.data.data': '事件数据',
    'Chart.event.data.componentType': '组件类型',
    'Chart.event.data.seriesType': '系列类型',
    'Chart.event.data.seriesIndex': '系列索引',
    'Chart.event.data.seriesName': '系列名称',
    'Chart.event.data.name': '名称',
    'Chart.event.data.dataIndex': '数据索引',
    'Chart.event.data.itemData': '数据项',
    'Chart.event.data.dataType': '数据类型',
    'Chart.event.data.value': '数据值',
    'Chart.event.data.color': '颜色',
    'Chart.event.data.selected': '图例选中状态',
    'Chart.event.data.echarts': 'ECharts 实例',
    'Chart.action.reload': '刷新',
    'Chart.action.reload.description': '重新请求 api 并刷新图表',
    'Chart.action.setValue': '更新数据',
    'Chart.action.setValue.description': '通过 args.value 更新图表依赖的数据域并重新渲染（setValue/setData 语义）',
    'Chart.style.baseControlClassName': '图表容器样式',
    'Chart.style.selector.root': '根容器',
    'Chart.style.selector.child': '外层节点',
  },
  'en-US': {
    'Chart.event.init': 'Init',
    'Chart.event.init.description':
      'Fired after the component is mounted, before fetching api or rendering the config',
    'Chart.event.click': 'Click',
    'Chart.event.click.description':
      'Fired when an ECharts shape is clicked; data contains the data scope plus ECharts click params (componentType/seriesType/seriesIndex/seriesName/name/dataIndex/data/dataType/value/color)',
    'Chart.event.mouseover': 'Mouse over',
    'Chart.event.mouseover.description':
      'Fired when hovering an ECharts shape; data contains the data scope plus ECharts hover params (componentType/seriesType/seriesIndex/seriesName/name/dataIndex/data/dataType/value/color)',
    'Chart.event.legendselectchanged': 'Legend selection change',
    'Chart.event.legendselectchanged.description':
      'Fired when the legend selection changes; data.name is the legend name and data.selected is the selection map',
    'Chart.event.finished': 'Render finished',
    'Chart.event.finished.description':
      'Fired by the ECharts finished callback; data.echarts is the ECharts instance (non-enumerable, omitted from JSON)',
    'Chart.event.data.data': 'Event data',
    'Chart.event.data.componentType': 'Component type',
    'Chart.event.data.seriesType': 'Series type',
    'Chart.event.data.seriesIndex': 'Series index',
    'Chart.event.data.seriesName': 'Series name',
    'Chart.event.data.name': 'Name',
    'Chart.event.data.dataIndex': 'Data index',
    'Chart.event.data.itemData': 'Data item',
    'Chart.event.data.dataType': 'Data type',
    'Chart.event.data.value': 'Value',
    'Chart.event.data.color': 'Color',
    'Chart.event.data.selected': 'Legend selection',
    'Chart.event.data.echarts': 'ECharts instance',
    'Chart.action.reload': 'Reload',
    'Chart.action.reload.description': 'Request the api again and refresh the chart',
    'Chart.action.setValue': 'Set value',
    'Chart.action.setValue.description':
      'Update the data scope the chart depends on from args.value and re-render (setValue/setData semantics)',
    'Chart.style.baseControlClassName': 'Chart container style',
    'Chart.style.selector.root': 'Root container',
    'Chart.style.selector.child': 'Outer node',
  },
}

export const CHART_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...CHART_LOCALE_BASE['zh-CN'],
    ...CHART_EXTRA_LOCALES['zh-CN'],
    ...CHART_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...CHART_LOCALE_BASE['en-US'],
    ...CHART_EXTRA_LOCALES['en-US'],
    ...CHART_RUNTIME_LOCALES['en-US'],
  },
}
