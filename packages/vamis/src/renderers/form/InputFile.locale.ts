import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { UPLOAD_SHARED_RUNTIME_LOCALES, createUploadLocales } from './upload-properties'

export const INPUT_FILE_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...UPLOAD_SHARED_RUNTIME_LOCALES['zh-CN'],
    'InputFile.runtime.upload': '文件上传',
  },
  'en-US': {
    ...UPLOAD_SHARED_RUNTIME_LOCALES['en-US'],
    'InputFile.runtime.upload': 'Upload file',
  },
}

const base = createUploadLocales('InputFile', 'file', FORM_ITEM_LOCALES)

export const INPUT_FILE_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...base['zh-CN'],
    ...INPUT_FILE_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...base['en-US'],
    ...INPUT_FILE_RUNTIME_LOCALES['en-US'],
  },
}
