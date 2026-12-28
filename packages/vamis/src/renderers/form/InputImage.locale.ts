import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { UPLOAD_SHARED_RUNTIME_LOCALES, createUploadLocales } from './upload-properties'

export const INPUT_IMAGE_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...UPLOAD_SHARED_RUNTIME_LOCALES['zh-CN'],
    'InputImage.runtime.upload': '图片上传',
    'InputImage.runtime.draggableTip': '拖拽排序',
  },
  'en-US': {
    ...UPLOAD_SHARED_RUNTIME_LOCALES['en-US'],
    'InputImage.runtime.upload': 'Upload image',
    'InputImage.runtime.draggableTip': 'Drag to sort',
  },
}

const base = createUploadLocales('InputImage', 'image', FORM_ITEM_LOCALES)

export const INPUT_IMAGE_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...base['zh-CN'],
    ...INPUT_IMAGE_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...base['en-US'],
    ...INPUT_IMAGE_RUNTIME_LOCALES['en-US'],
  },
}
