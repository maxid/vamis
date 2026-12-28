import type { LocaleConfig } from '@maxid-open/vamis-core'
import { VIDEO_LOCALE_BASE } from '../display-media-properties'

export const VIDEO_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Video.runtime.loadFailed': '视频加载失败',
    'Video.runtime.poster': '封面',
    'Video.runtime.posterTooSmall': '封面尺寸小于',
    'Video.runtime.durationTooShort': '视频时长小于 {{seconds}} 秒',
  },
  'en-US': {
    'Video.runtime.loadFailed': 'Video failed to load',
    'Video.runtime.poster': 'Poster',
    'Video.runtime.posterTooSmall': 'Poster size is smaller than',
    'Video.runtime.durationTooShort': 'Video duration is less than {{seconds}} seconds',
  },
}

export const VIDEO_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Video.event.play': '开始播放',
    'Video.event.play.description': '原生 video play 事件触发；data 为上下文数据与 currentTime/duration/src',
    'Video.event.pause': '暂停播放',
    'Video.event.pause.description': '原生 video pause 事件触发（不含 ended）；data 为上下文数据与 currentTime/duration/src',
    'Video.event.ended': '播放结束',
    'Video.event.ended.description': '原生 video ended 事件触发；data 为上下文数据与 duration',
    'Video.event.data.data': '事件数据',
    'Video.event.data.currentTime': '当前播放时间（秒）',
    'Video.event.data.duration': '视频时长（秒）',
    'Video.event.data.src': '视频地址',
  },
  'en-US': {
    'Video.event.play': 'Play',
    'Video.event.play.description':
      'Fired by the native video play event; data holds the scope data plus currentTime/duration/src',
    'Video.event.pause': 'Pause',
    'Video.event.pause.description':
      'Fired by the native video pause event (not ended); data holds the scope data plus currentTime/duration/src',
    'Video.event.ended': 'Ended',
    'Video.event.ended.description': 'Fired by the native video ended event; data holds the scope data plus duration',
    'Video.event.data.data': 'Event data',
    'Video.event.data.currentTime': 'Current playback time (seconds)',
    'Video.event.data.duration': 'Video duration (seconds)',
    'Video.event.data.src': 'Video URL',
  },
}

export const VIDEO_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...VIDEO_LOCALE_BASE['zh-CN'],
    ...VIDEO_EXTRA_LOCALES['zh-CN'],
    ...VIDEO_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...VIDEO_LOCALE_BASE['en-US'],
    ...VIDEO_EXTRA_LOCALES['en-US'],
    ...VIDEO_RUNTIME_LOCALES['en-US'],
  },
}
