import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { createDateLocalePair } from './date-properties'

export const INPUT_MONTH_LOCALES: Record<string, LocaleConfig> = createDateLocalePair('InputMonth', FORM_ITEM_LOCALES)
