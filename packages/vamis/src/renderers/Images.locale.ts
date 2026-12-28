import type { LocaleConfig } from '@maxid-open/vamis-core'
import { IMAGES_LOCALE_BASE } from './display-media-properties'

export const IMAGES_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Images.runtime.empty': '暂无图片',
  },
  'en-US': {
    'Images.runtime.empty': 'No image',
  },
}

export const IMAGES_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const IMAGES_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...IMAGES_LOCALE_BASE['zh-CN'],
    ...IMAGES_EXTRA_LOCALES['zh-CN'],
    ...IMAGES_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...IMAGES_LOCALE_BASE['en-US'],
    ...IMAGES_EXTRA_LOCALES['en-US'],
    ...IMAGES_RUNTIME_LOCALES['en-US'],
  },
}
