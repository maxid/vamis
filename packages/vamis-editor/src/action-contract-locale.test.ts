import { afterEach, describe, expect, it } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, removeLocaleData } from '@maxid-open/vamis-core'
import {
  ACTION_EVENT,
  ACTION_EVENTS,
  ACTION_EVENT_LOCALES,
  localizeActionEvents,
} from '@maxid-open/vamis/contracts'
import { registerActionEventLocales } from './event-locale'

afterEach(() => {
  extendLocale('en-US', ACTION_EVENT_LOCALES['en-US'])
  removeLocaleData('fr-CA', ['Action.event.click', 'Action.event.mouseenter'])
})

describe('action event contract i18n', () => {
  it('localizes contract labels, descriptions and dataSchema titles to default zh-CN without mutating keys or metadata', () => {
    expect(makeTranslator('en-US')('Action.event.click')).toBe('Action.event.click')

    registerActionEventLocales()
    const snapshot = JSON.parse(JSON.stringify(ACTION_EVENTS))
    const localized = localizeActionEvents(ACTION_EVENTS, makeTranslator('zh-CN'))

    expect(ACTION_EVENT).toEqual({ click: 'click', mouseenter: 'mouseenter', mouseleave: 'mouseleave' })
    expect(localized.map((item) => [item.eventName, item.eventLabel, item.description])).toEqual([
      ['click', '点击', '点击时触发'],
      ['mouseenter', '鼠标移入', '鼠标移入时触发'],
      ['mouseleave', '鼠标移出', '鼠标移出时触发'],
    ])
    const rootSchema = localized[0].dataSchema?.[0] as {
      properties: { context: { title: string; properties: { nativeEvent: { title: string } } } }
    }
    expect(rootSchema.properties.context.title).toBe('上下文')
    expect(rootSchema.properties.context.properties.nativeEvent.title).toBe('鼠标事件对象')
    expect(ACTION_EVENTS).toEqual(snapshot)
    expect(ACTION_EVENTS[0].eventLabel).toBe('Action.event.click')
  })

  it('localizes contract labels, descriptions and dataSchema titles to en-US while keeping event identifiers and source metadata unchanged', () => {
    const snapshot = JSON.parse(JSON.stringify(ACTION_EVENTS))
    const localized = localizeActionEvents(ACTION_EVENTS, makeTranslator('en-US'))

    expect(localized.map((item) => [item.eventName, item.eventLabel, item.description])).toEqual([
      ['click', 'Click', 'Triggered on click'],
      ['mouseenter', 'Mouse enter', 'Triggered when the mouse enters'],
      ['mouseleave', 'Mouse leave', 'Triggered when the mouse leaves'],
    ])
    const rootSchema = localized[1].dataSchema?.[0] as {
      properties: { context: { title: string; properties: { nativeEvent: { title: string } } } }
    }
    expect(rootSchema.properties.context.title).toBe('Context')
    expect(rootSchema.properties.context.properties.nativeEvent.title).toBe('Mouse event object')
    expect(ACTION_EVENTS).toEqual(snapshot)
    expect(ACTION_EVENTS.map((item) => item.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
  })

  it('prioritizes later host extendLocale/registerLocale overrides and uses core fallback for missing keys', () => {
    extendLocale('en-US', { 'Action.event.click': '宿主覆盖 Click' })
    removeLocaleData('en-US', 'Action.event.mouseleave')
    registerLocale('fr-CA', { 'Action.event.click': 'Cliquer' })

    const en = localizeActionEvents(ACTION_EVENTS, makeTranslator('en-US'))
    expect(en.map((item) => item.eventLabel)).toEqual(['宿主覆盖 Click', 'Mouse enter', '鼠标移出'])

    const fr = localizeActionEvents(ACTION_EVENTS, makeTranslator('fr-CA'))
    expect(fr.map((item) => item.eventLabel)).toEqual(['Cliquer', '鼠标移入', '鼠标移出'])
    expect(fr.map((item) => item.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
  })
})
