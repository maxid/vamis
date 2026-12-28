import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const HOST = hostMouseEventLocalePair('Audio')

export const AUDIO_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...HOST.zh,
    'Audio.property.src': '音频地址',
    'Audio.property.autoPlay': '自动播放',
    'Audio.property.loop': '循环播放',
    'Audio.property.inline': '内联模式',
    'Audio.property.rates': '倍速列表',
    'Audio.property.controls': '内部控件',
    'Audio.property.progressInterval': '进度刷新间隔（毫秒）',
    'Audio.group.source': '音频来源',
    'Audio.group.playback': '播放行为',
    'Audio.group.controls': '控件与倍速',
  },
  'en-US': {
    ...HOST.en,
    'Audio.property.src': 'Audio URL',
    'Audio.property.autoPlay': 'Auto play',
    'Audio.property.loop': 'Loop playback',
    'Audio.property.inline': 'Inline mode',
    'Audio.property.rates': 'Playback rates',
    'Audio.property.controls': 'Built-in controls',
    'Audio.property.progressInterval': 'Progress interval (ms)',
    'Audio.group.source': 'Audio source',
    'Audio.group.playback': 'Playback',
    'Audio.group.controls': 'Controls & rates',
  },
}
