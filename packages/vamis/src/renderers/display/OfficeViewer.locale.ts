import type { LocaleConfig } from '@maxid-open/vamis-core'
import { OFFICE_VIEWER_LOCALE_BASE } from '../display-media-properties'

export const OFFICE_VIEWER_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'OfficeViewer.runtime.defaultName': 'office 文档',
    'OfficeViewer.runtime.notConnected': '未接入预览',
  },
  'en-US': {
    'OfficeViewer.runtime.defaultName': 'Office document',
    'OfficeViewer.runtime.notConnected': 'Preview not connected',
  },
}

export const OFFICE_VIEWER_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const OFFICE_VIEWER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...OFFICE_VIEWER_LOCALE_BASE['zh-CN'],
    ...OFFICE_VIEWER_EXTRA_LOCALES['zh-CN'],
    ...OFFICE_VIEWER_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...OFFICE_VIEWER_LOCALE_BASE['en-US'],
    ...OFFICE_VIEWER_EXTRA_LOCALES['en-US'],
    ...OFFICE_VIEWER_RUNTIME_LOCALES['en-US'],
  },
}
