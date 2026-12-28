import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { createDateLocalePair } from './date-properties'

export const INPUT_YEAR_LOCALES: Record<string, LocaleConfig> = createDateLocalePair('InputYear', FORM_ITEM_LOCALES)
