import type { LocaleConfig } from '@maxid-open/vamis-core'
import { TPL_GROUPS, TPL_PROPERTY_SPECS, createDisplayLocalePair } from './text-display-properties'

export const TPL_LOCALES: Record<string, LocaleConfig> = createDisplayLocalePair(
  'Tpl',
  TPL_PROPERTY_SPECS,
  TPL_GROUPS,
)
