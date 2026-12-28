import type { LocaleConfig } from '@maxid-open/vamis-core'
import { PDF_VIEWER_LOCALE_BASE } from '../display-media-properties'

export const PDF_VIEWER_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'PdfViewer.runtime.defaultName': 'pdf 文档',
    'PdfViewer.runtime.notConnected': '未接入预览',
  },
  'en-US': {
    'PdfViewer.runtime.defaultName': 'PDF document',
    'PdfViewer.runtime.notConnected': 'Preview not connected',
  },
}

export const PDF_VIEWER_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const PDF_VIEWER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...PDF_VIEWER_LOCALE_BASE['zh-CN'],
    ...PDF_VIEWER_EXTRA_LOCALES['zh-CN'],
    ...PDF_VIEWER_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...PDF_VIEWER_LOCALE_BASE['en-US'],
    ...PDF_VIEWER_EXTRA_LOCALES['en-US'],
    ...PDF_VIEWER_RUNTIME_LOCALES['en-US'],
  },
}
