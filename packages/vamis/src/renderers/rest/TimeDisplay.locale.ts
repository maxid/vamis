import type { LocaleConfig } from '@maxid-open/vamis-core'
import {
  DATE_DISPLAY_GROUPS,
  DATE_DISPLAY_PROPERTY_SPECS,
  createDisplayLocalePair,
} from '../text-display-properties'

export const TIME_DISPLAY_LOCALES: Record<string, LocaleConfig> = createDisplayLocalePair(
  'Time',
  DATE_DISPLAY_PROPERTY_SPECS,
  DATE_DISPLAY_GROUPS,
)
