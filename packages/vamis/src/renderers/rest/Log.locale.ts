import type { LocaleConfig } from '@maxid-open/vamis-core'
import { LOG_LOCALE_BASE } from '../display-media-properties'

/** Log 复用 core 既有 loading/stop/reload/clear/Log.mustHaveSource/showLineNumber/notShowLineNumber 键。 */
export const LOG_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Log.runtime.stopped': '日志已经停止刷新',
    'Log.runtime.filterPlaceholder': '过滤词',
  },
  'en-US': {
    'Log.runtime.stopped': 'Log refresh stopped',
    'Log.runtime.filterPlaceholder': 'Filter',
  },
}

export const LOG_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const LOG_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...LOG_LOCALE_BASE['zh-CN'],
    ...LOG_EXTRA_LOCALES['zh-CN'],
    ...LOG_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...LOG_LOCALE_BASE['en-US'],
    ...LOG_EXTRA_LOCALES['en-US'],
    ...LOG_RUNTIME_LOCALES['en-US'],
  },
}
