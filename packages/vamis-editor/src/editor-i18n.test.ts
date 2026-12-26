// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, computed, defineComponent, h, inject, nextTick } from 'vue'
import {
  EnvKey,
  extendLocale,
  makeTranslator,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import {
  EDITOR_LOCALES,
  EditorEventTranslateKey,
  EditorTranslateKey,
  localizeEditorCommonGroups,
  localizeEditorPanelTabTitle,
  registerEditorLocales,
  useEditorTranslate,
} from './editor-i18n'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await nextTick()
  document.body.innerHTML = ''
})

describe('editor-i18n base', () => {
  it('registers Editor zh-CN/en-US locales through core with host preset and later override priority', () => {
    try {
      extendLocale('en-US', { 'Editor.tab.properties': 'Host Preset Props' })
      registerEditorLocales()
      registerEditorLocales()

      expect(Object.keys(EDITOR_LOCALES['zh-CN']).sort()).toEqual(Object.keys(EDITOR_LOCALES['en-US']).sort())
      const zh = makeTranslator('zh-CN')
      const en = makeTranslator('en-US')
      expect(zh('Editor.tab.properties')).toBe('属性')
      expect(en('Editor.tab.properties')).toBe('Host Preset Props')
      expect(en('Editor.tab.appearance')).toBe('Appearance')

      extendLocale('en-US', { 'Editor.tab.appearance': 'Host Later Style' })
      registerEditorLocales()
      expect(makeTranslator('en-US')('Editor.tab.appearance')).toBe('Host Later Style')

      expect(zh('Editor.tab.api')).toBe('接口')
      expect(makeTranslator('en-US')('Editor.tab.api')).toBe('API')
      expect(zh('Editor.leftPanel.outline')).toBe('视图结构')
      expect(makeTranslator('en-US')('Editor.leftPanel.outline')).toBe('Outline')
      expect(zh('Editor.group.otherProperties')).toBe('其他属性')
      expect(makeTranslator('en-US')('Editor.group.otherProperties')).toBe('Other properties')
    } finally {
      extendLocale('en-US', {
        'Editor.tab.properties': 'Properties',
        'Editor.tab.appearance': 'Appearance',
      })
    }
  })

  it('uses injected EditorTranslateKey first, then EnvKey.translate/locale, then core default; legacy key aliases same slot', async () => {
    expect(EditorEventTranslateKey).toBe(EditorTranslateKey)
    const translateHolder: { current?: TranslateFn } = {}
    const el = document.createElement('div')
    const app = createApp(
      defineComponent({
        setup() {
          const t = useEditorTranslate()
          translateHolder.current = t.value
          return () => h('span', t.value('Editor.tab.properties'))
        },
      }),
    )
    app.provide(EnvKey, {
      locale: 'en-US',
      translate: (str: string) => (str === 'Env.only' ? 'Env Only' : makeTranslator('en-US')(str)),
    } as never)
    app.provide(
      EditorEventTranslateKey,
      computed(() => (str: string) => `Injected:${str}`),
    )
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await nextTick()
    expect(el.textContent).toBe('Injected:Editor.tab.properties')

    const legacyHolder: { current?: TranslateFn } = {}
    const el2 = document.createElement('div')
    const app2 = createApp(
      defineComponent({
        setup() {
          const t = useEditorTranslate()
          legacyHolder.current = t.value
          return () => h('span', t.value('Env.only'))
        },
      }),
    )
    app2.provide(EnvKey, {
      locale: 'en-US',
      translate: (str: string) => (str === 'Env.only' ? 'Env Only' : makeTranslator('en-US')(str)),
    } as never)
    app2.mount(el2)
    cleanups.push(() => {
      app2.unmount()
      el2.remove()
    })
    await nextTick()
    expect(legacyHolder.current!('Env.only')).toBe('Env Only')

    const fallbackHolder: { current?: TranslateFn } = {}
    const el3 = document.createElement('div')
    const app3 = createApp(
      defineComponent({
        setup() {
          const env = inject(EnvKey, undefined)
          const t = useEditorTranslate()
          fallbackHolder.current = t.value
          return () => h('span', String(env?.locale))
        },
      }),
    )
    app3.provide(EnvKey, { locale: 'en' } as never)
    app3.mount(el3)
    cleanups.push(() => {
      app3.unmount()
      el3.remove()
    })
    await nextTick()
    registerEditorLocales()
    expect(fallbackHolder.current!('Editor.tab.appearance')).toBe('Appearance')
  })

  it('maps known tab ids and common group ids to Editor keys on display copies without touching custom titles or source', () => {
    registerEditorLocales()
    const en = makeTranslator('en-US')
    expect(localizeEditorPanelTabTitle('properties', '属性', en)).toBe('Properties')
    expect(localizeEditorPanelTabTitle('general', '常规', en)).toBe('General')
    expect(localizeEditorPanelTabTitle('api', '接口', en)).toBe('API')
    expect(localizeEditorPanelTabTitle('other', '其他', en)).toBe('Other')
    expect(localizeEditorPanelTabTitle('properties', 'Props-EN', en)).toBe('Props-EN')
    expect(localizeEditorPanelTabTitle('定制配置', '定制配置', en)).toBe('定制配置')

    const source = [
      {
        type: 'collapse',
        __editorId: 'basic',
        title: '基本',
        body: [{ type: 'collapse', __editorId: 'state', title: '状态', body: [] }],
      },
      { type: 'collapse', __editorId: 'validation', title: '校验', body: [] },
      { type: 'collapse', __editorId: 'other-properties', title: '其他属性', body: [] },
      { type: 'collapse', __editorId: 'basic', title: '宿主自定义组名', body: [] },
      {
        type: 'tabs',
        tabs: [{ __editorId: 'properties', title: '属性', body: [{ type: 'collapse', __editorId: 'state', title: '状态' }] }],
      },
    ]
    const copy = localizeEditorCommonGroups(source, en)
    expect(copy[0].title).toBe('Basic')
    expect((copy[0].body as typeof source)[0].title).toBe('State')
    expect(copy[1].title).toBe('Validation')
    expect(copy[2].title).toBe('Other properties')
    expect(copy[3].title).toBe('宿主自定义组名')
    expect((copy[4].tabs as Array<{ title: string; body: Array<{ title: string }> }>)[0].title).toBe('属性')
    expect((copy[4].tabs as Array<{ body: Array<{ title: string }> }>)[0].body[0].title).toBe('State')
    expect(copy[0].__editorId).toBe('basic')
    expect(source[0].title).toBe('基本')
  })
})
