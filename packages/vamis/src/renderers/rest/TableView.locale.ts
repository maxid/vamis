import type { LocaleConfig } from '@maxid-open/vamis-core'
import { createTableViewColumnLocalePair } from '../table-column-properties'
import { createDisplayLocalePair } from '../text-display-properties'
import { TABLE_VIEW_GROUPS, TABLE_VIEW_PROPERTY_SPECS } from './TableView.meta'

const base = createDisplayLocalePair('TableView', TABLE_VIEW_PROPERTY_SPECS, TABLE_VIEW_GROUPS)
const capacities = createTableViewColumnLocalePair('TableView')

/** TableView 契约双语词包（属性/列视图能力/宿主鼠标事件；纯资源，不注册 locale）。 */
export const TABLE_VIEW_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...base['zh-CN'],
    ...capacities['zh-CN'],
  },
  'en-US': {
    ...base['en-US'],
    ...capacities['en-US'],
  },
}
