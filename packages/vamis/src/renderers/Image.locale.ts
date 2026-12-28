import type { LocaleConfig } from '@maxid-open/vamis-core'
import { IMAGE_LOCALE_BASE } from './display-media-properties'

/** Image 运行时复用 core 既有 Image.* 键（zoomIn/rotateLeft/...），不重复声明。 */
export const IMAGE_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const IMAGE_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Image.action.preview': '预览图片',
    'Image.action.preview.description': '打开当前图片（或图集）的放大预览层',
    'Image.action.zoom': '缩放图片',
    'Image.action.zoom.description':
      '按 args.scale 百分比缩放当前图片（正放大、负缩小，默认 50；受 minScale/maxScale 限制）',
  },
  'en-US': {
    'Image.action.preview': 'Preview image',
    'Image.action.preview.description': 'Open the enlarge preview for the current image (or gallery)',
    'Image.action.zoom': 'Zoom image',
    'Image.action.zoom.description':
      'Scale the current image by args.scale percent (positive zooms in, negative zooms out, default 50; clamped by minScale/maxScale)',
  },
}

export const IMAGE_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...IMAGE_LOCALE_BASE['zh-CN'],
    ...IMAGE_EXTRA_LOCALES['zh-CN'],
    ...IMAGE_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...IMAGE_LOCALE_BASE['en-US'],
    ...IMAGE_EXTRA_LOCALES['en-US'],
    ...IMAGE_RUNTIME_LOCALES['en-US'],
  },
}
