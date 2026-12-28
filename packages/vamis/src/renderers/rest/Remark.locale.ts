import type { LocaleConfig } from '@maxid-open/vamis-core'
import {
  REMARK_GROUPS,
  REMARK_PROPERTY_SPECS,
  createDisplayLocalePair,
} from '../text-display-properties'

export const REMARK_LOCALES: Record<string, LocaleConfig> = createDisplayLocalePair(
  'Remark',
  REMARK_PROPERTY_SPECS,
  REMARK_GROUPS,
)
