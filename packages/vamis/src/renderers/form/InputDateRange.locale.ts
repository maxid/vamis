import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { createDateRangeLocalePair } from './date-range-properties'

export const INPUT_DATE_RANGE_LOCALES: Record<string, LocaleConfig> = createDateRangeLocalePair(
  'InputDateRange',
  FORM_ITEM_LOCALES,
)
