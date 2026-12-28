import type { LocaleConfig } from '@maxid-open/vamis-core'
import {
  CODE_GROUPS,
  CODE_PROPERTY_SPECS,
  createDisplayLocalePair,
} from '../text-display-properties'

export const CODE_LOCALES: Record<string, LocaleConfig> = createDisplayLocalePair(
  'Code',
  CODE_PROPERTY_SPECS,
  CODE_GROUPS,
)
