import type { LocaleConfig } from '@maxid-open/vamis-core'
import {
  MAPPING_GROUPS,
  MAPPING_PROPERTY_SPECS,
  createDisplayLocalePair,
} from './text-display-properties'

export const MAPPING_LOCALES: Record<string, LocaleConfig> = createDisplayLocalePair(
  'Mapping',
  MAPPING_PROPERTY_SPECS,
  MAPPING_GROUPS,
)
