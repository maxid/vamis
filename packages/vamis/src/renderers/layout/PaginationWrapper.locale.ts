import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('PaginationWrapper')

export const PAGINATION_WRAPPER_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'PaginationWrapper.placeholder': '请配置内容',
  },
  'en-US': {
    'PaginationWrapper.placeholder': 'Please configure content',
  },
}

export const PAGINATION_WRAPPER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    'PaginationWrapper.group.paging': '分页与位置',
    'PaginationWrapper.group.data': '数据域映射',
    'PaginationWrapper.group.body': '分页内容',
    ...PAGINATION_WRAPPER_RUNTIME_LOCALES['zh-CN'],
    'PaginationWrapper.property.body': '分页内容',
    'PaginationWrapper.property.perPage': '每页条数',
    'PaginationWrapper.property.position': '分页位置',
    'PaginationWrapper.property.position.option.top': '顶部',
    'PaginationWrapper.property.position.option.bottom': '底部',
    'PaginationWrapper.property.position.option.none': '不显示分页',
    'PaginationWrapper.property.inputName': '输入字段名',
    'PaginationWrapper.property.outputName': '输出字段名',
    'PaginationWrapper.property.showPageInput': '显示跳页输入',
    'PaginationWrapper.property.maxButtons': '最大页码按钮数',
    'PaginationWrapper.property.mode': '分页模式',
    'PaginationWrapper.property.mode.option.normal': '常规分页',
    'PaginationWrapper.property.mode.option.simple': '简约分页',
    'PaginationWrapper.property.ellipsisPageGap': '省略号跳页间隔',
  },
  'en-US': {
    ...hostPair.en,
    'PaginationWrapper.group.paging': 'Paging & position',
    'PaginationWrapper.group.data': 'Data field mapping',
    'PaginationWrapper.group.body': 'Pagination content',
    ...PAGINATION_WRAPPER_RUNTIME_LOCALES['en-US'],
    'PaginationWrapper.property.body': 'Pagination body',
    'PaginationWrapper.property.perPage': 'Items per page',
    'PaginationWrapper.property.position': 'Pagination position',
    'PaginationWrapper.property.position.option.top': 'Top',
    'PaginationWrapper.property.position.option.bottom': 'Bottom',
    'PaginationWrapper.property.position.option.none': 'None',
    'PaginationWrapper.property.inputName': 'Input field name',
    'PaginationWrapper.property.outputName': 'Output field name',
    'PaginationWrapper.property.showPageInput': 'Show page jump input',
    'PaginationWrapper.property.maxButtons': 'Maximum page buttons',
    'PaginationWrapper.property.mode': 'Pagination mode',
    'PaginationWrapper.property.mode.option.normal': 'Normal pagination',
    'PaginationWrapper.property.mode.option.simple': 'Simple pagination',
    'PaginationWrapper.property.ellipsisPageGap': 'Ellipsis page gap',
  },
}
