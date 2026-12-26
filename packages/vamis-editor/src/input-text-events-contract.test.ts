import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as contractsMod from '@maxid-open/vamis/contracts'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { BUILTIN_PLUGIN_EVENTS, eventOptionFor, eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import './builtins'

describe('P-IT InputText events contract resolution', () => {
  it('resolves base input-text events without password review/encrypt and password events with them, dropping legacy lists without polluting input-email', () => {
    const textResolved = resolveEditorEvents({ type: 'input-text', includeGeneric: true })
    expect(textResolved.source).toBe('contract')
    expect(textResolved.canonicalType).toBe('input-text')
    expect(textResolved.diagnostics).toEqual([])
    expect(textResolved.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'clear'])
    expect(BUILTIN_PLUGIN_EVENTS['input-text']).toBeUndefined()

    const passwordResolved = resolveEditorEvents({ type: 'input-password', includeGeneric: true })
    expect(passwordResolved.source).toBe('contract')
    expect(passwordResolved.canonicalType).toBe('input-text')
    expect(passwordResolved.events?.map((e) => e.eventName)).toEqual([
      'change',
      'focus',
      'blur',
      'clear',
      'review',
      'encrypt',
    ])

    const menuZh = eventsForType('input-text', makeTranslator('zh-CN'))
    expect(menuZh.map((item) => [item.name, item.label])).toEqual([
      ['change', '值变化'],
      ['focus', '获取焦点'],
      ['blur', '失去焦点'],
      ['clear', '清空'],
    ])
    const menuEn = eventsForType('input-password', makeTranslator('en-US'))
    expect(menuEn.map((item) => item.label)).toEqual([
      'Value change',
      'Focus',
      'Blur',
      'Clear',
      'Reveal password',
      'Hide password',
    ])
    expect(eventOptionFor('review', 'input-text', makeTranslator('zh-CN')).label).not.toBe('查看密码')

    const email = resolveEditorEvents({ type: 'input-email', includeGeneric: true })
    expect(email.source).toBe('generic')
    expect(email.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    for (const key of ['submit', 'reset']) {
      expect(resolveEditorEvents({ type: key, includeGeneric: true }).source).not.toBe('contract')
    }

    const contract = (contractsMod as Record<string, any>).INPUT_TEXT_CONTRACT
    expect(Array.isArray(contract?.events)).toBe(true)
  })

  it('declares click only in suggest mode and enter only in suggest+creatable mode, never on plain non-suggest input', () => {
    const suggestSchema: SchemaObject = { type: 'input-text', options: [{ label: '甲', value: 'a' }] }
    const plain = resolveEditorEvents({ type: 'input-text', schema: { type: 'input-text' }, includeGeneric: true })
    expect(plain.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'clear'])
    const emptyOptions = resolveEditorEvents({
      type: 'input-text',
      schema: { type: 'input-text', options: [] },
      includeGeneric: true,
    })
    expect(emptyOptions.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'clear'])

    const suggest = resolveEditorEvents({ type: 'input-text', schema: suggestSchema, includeGeneric: true })
    expect(suggest.source).toBe('contract')
    expect(suggest.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'enter', 'clear'])

    const nonCreatable = resolveEditorEvents({
      type: 'input-text',
      schema: { ...suggestSchema, creatable: false },
      includeGeneric: true,
    })
    expect(nonCreatable.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'clear'])

    const autoCompleteOff = resolveEditorEvents({
      type: 'input-text',
      schema: { type: 'input-text', options: [{ label: '甲', value: 'a' }], autoComplete: false },
      includeGeneric: true,
    })
    expect(autoCompleteOff.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'clear'])

    const apiComplete = resolveEditorEvents({
      type: 'input-text',
      schema: { type: 'input-text', autoComplete: '/api/mock2/suggest' },
      includeGeneric: true,
    })
    expect(apiComplete.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'enter', 'clear'])

    const passwordSuggestMenu = eventsForType('input-password', makeTranslator('zh-CN'), suggestSchema)
    expect(passwordSuggestMenu.map((item) => item.name)).toEqual([
      'change',
      'focus',
      'blur',
      'click',
      'enter',
      'clear',
      'review',
      'encrypt',
    ])
    expect(passwordSuggestMenu.map((item) => item.label)).toEqual([
      '值变化',
      '获取焦点',
      '失去焦点',
      '点击',
      '回车',
      '清空',
      '查看密码',
      '隐藏密码',
    ])
    expect((contractsMod as Record<string, any>).INPUT_TEXT_CONTRACT.events).toHaveLength(8)
  })
})

describe('P-IT InputText Manager and host event overrides', () => {
  it('resolves Manager getPluginEvents per scenario schema and honors host events, canonical host events and explicit [] overrides', () => {
    const builtin = new EditorManager({ autoFocus: false }, { type: 'input-text' })
    expect(builtin.pluginEvents['input-text']).toBeUndefined()
    expect(builtin.getPluginEvents('input-text', { type: 'input-text' })?.map((e) => e.eventName)).toEqual([
      'change',
      'focus',
      'blur',
      'clear',
    ])
    expect(builtin.getPluginEvents('input-password', { type: 'input-password' })?.map((e) => e.eventName)).toEqual([
      'change',
      'focus',
      'blur',
      'clear',
      'review',
      'encrypt',
    ])
    expect(
      builtin
        .getPluginEvents('input-password', {
          type: 'input-password',
          options: [{ label: 'A', value: 'a' }],
        })
        ?.map((e) => e.eventName),
    ).toEqual(['change', 'focus', 'blur', 'click', 'enter', 'clear', 'review', 'encrypt'])
    expect(builtin.getEventContractDiagnostics()).toEqual([])

    class CanonicalHostEventsPlugin extends BasePlugin {
      rendererName = 'input-text'
      events = (schema: SchemaObject) => [{ eventName: 'hostCanonicalEvt', eventLabel: `Host:${String(schema.mode || 'none')}` }]
    }
    const canonicalHost = new EditorManager(
      { autoFocus: false, disableBultinPlugin: true, plugins: [CanonicalHostEventsPlugin] },
      { type: 'input-password' },
    )
    expect(canonicalHost.getPluginEvents('input-text', { type: 'input-text', mode: 'm1' })?.map((e) => e.eventName)).toEqual([
      'hostCanonicalEvt',
    ])
    expect(canonicalHost.getPluginEvents('input-password', { type: 'input-password' })?.map((e) => e.eventName)).toEqual([
      'hostCanonicalEvt',
    ])

    class PasswordHostEmptyPlugin extends BasePlugin {
      rendererName = 'input-password'
      events: never[] = []
    }
    const explicitEmpty = new EditorManager(
      { autoFocus: false, plugins: [PasswordHostEmptyPlugin] },
      { type: 'input-password' },
    )
    expect(explicitEmpty.getPluginEvents('input-password', { type: 'input-password' })).toEqual([])
    expect(explicitEmpty.getPluginEvents('input-password')).toEqual([])
    expect(resolveEditorEvents({
      type: 'input-password',
      includeGeneric: true,
      getHostEvents: (type) => (type === 'input-password' ? [] : undefined),
    })).toMatchObject({ source: 'host', events: [] })

    class PasswordHostCustomPlugin extends BasePlugin {
      rendererName = 'input-password'
      events = [{ eventName: 'pwdOnlyHost', eventLabel: 'Only password host' }]
    }
    const customHost = new EditorManager(
      { autoFocus: false, plugins: [CanonicalHostEventsPlugin, PasswordHostCustomPlugin] },
      { type: 'input-password' },
    )
    expect(customHost.getPluginEvents('input-password', { type: 'input-password' })?.map((e) => e.eventName)).toEqual([
      'pwdOnlyHost',
    ])
  })
})
