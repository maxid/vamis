import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('Grid2D')

export const GRID_2D_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    'Grid2D.property.gap': '格子间距',
    'Grid2D.property.rowHeight': '默认行高',
    'Grid2D.property.width': '容器宽度',
    'Grid2D.property.gapRow': '行间距',
    'Grid2D.property.grids': '格子集合',
    'Grid2D.property.rowGap': '行间距别名',
    'Grid2D.property.cols': '列数',
  },
  'en-US': {
    ...hostPair.en,
    'Grid2D.property.gap': 'Grid gap',
    'Grid2D.property.rowHeight': 'Default row height',
    'Grid2D.property.width': 'Container width',
    'Grid2D.property.gapRow': 'Row gap',
    'Grid2D.property.grids': 'Grid cells',
    'Grid2D.property.rowGap': 'Row gap alias',
    'Grid2D.property.cols': 'Column count',
  },
}
