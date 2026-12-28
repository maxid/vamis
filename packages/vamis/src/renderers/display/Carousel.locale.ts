import type { LocaleConfig } from '@maxid-open/vamis-core'
import { CAROUSEL_LOCALE_BASE } from '../display-card-properties'

export const CAROUSEL_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const CAROUSEL_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Carousel.event.change': '轮播切换',
    'Carousel.event.change.description':
      '切换轮播项前触发（prevented 阻止切换）；data.activeIndex 为目标索引、data.prevIndex 为原索引，无原生事件',
    'Carousel.event.data.data': '事件数据',
    'Carousel.event.data.activeIndex': '目标索引',
    'Carousel.event.data.prevIndex': '原索引',
    'Carousel.action.next': '下一张',
    'Carousel.action.next.description': '切换到下一张轮播项',
    'Carousel.action.prev': '上一张',
    'Carousel.action.prev.description': '切换到上一张轮播项',
    'Carousel.action.goto-image': '切换到指定轮播项',
    'Carousel.action.goto-image.description':
      '按 args.activeIndex（或上下文 activeIndex，1 起）切换轮播项',
  },
  'en-US': {
    'Carousel.event.change': 'Carousel change',
    'Carousel.event.change.description':
      'Fired before switching items (prevented blocks the switch); data.activeIndex is the target index and data.prevIndex the previous index, without a native event',
    'Carousel.event.data.data': 'Event data',
    'Carousel.event.data.activeIndex': 'Target index',
    'Carousel.event.data.prevIndex': 'Previous index',
    'Carousel.action.next': 'Next slide',
    'Carousel.action.next.description': 'Switch to the next carousel item',
    'Carousel.action.prev': 'Previous slide',
    'Carousel.action.prev.description': 'Switch to the previous carousel item',
    'Carousel.action.goto-image': 'Go to slide',
    'Carousel.action.goto-image.description':
      'Switch to args.activeIndex (or context activeIndex, 1-based)',
  },
}

export const CAROUSEL_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...CAROUSEL_LOCALE_BASE['zh-CN'],
    ...CAROUSEL_EXTRA_LOCALES['zh-CN'],
    ...CAROUSEL_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...CAROUSEL_LOCALE_BASE['en-US'],
    ...CAROUSEL_EXTRA_LOCALES['en-US'],
    ...CAROUSEL_RUNTIME_LOCALES['en-US'],
  },
}
