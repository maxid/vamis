import type { LocaleConfig } from '@maxid-open/vamis-core'
import { STATUS_LOCALE_BASE } from './display-badge-properties'

export const STATUS_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Status.runtime.success': '成功',
    'Status.runtime.pending': '运行中',
    'Status.runtime.fail': '失败',
    'Status.runtime.queue': '排队中',
    'Status.runtime.schedule': '调度中',
  },
  'en-US': {
    'Status.runtime.success': 'Success',
    'Status.runtime.pending': 'Running',
    'Status.runtime.fail': 'Failed',
    'Status.runtime.queue': 'Queued',
    'Status.runtime.schedule': 'Scheduling',
  },
}

export const STATUS_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...STATUS_LOCALE_BASE['zh-CN'], ...STATUS_RUNTIME_LOCALES['zh-CN'] },
  'en-US': { ...STATUS_LOCALE_BASE['en-US'], ...STATUS_RUNTIME_LOCALES['en-US'] },
}
