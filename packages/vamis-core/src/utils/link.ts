import type { EventTrack, PlainObject } from '../types'

/**
 * 对齐 Amis `Link.handleClick`：点击发 `eventType: 'url'`。
 * `url` / `label` 用 schema 原值（未插值），`blank` 默认 true。
 */
export function linkTrackEvent(schema: PlainObject): EventTrack {
  return {
    eventType: 'url',
    eventData: {
      url: schema.href,
      blank: schema.blank !== false,
      label: schema.body,
    },
  }
}
