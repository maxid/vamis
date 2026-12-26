import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import {
  SchemaRenderer,
  VamisRoot,
  extendLocale,
  makeTranslator,
  registerRenderer,
  removeLocaleData,
  useEnv,
} from '@maxid-open/vamis-core'
import {
  registerComponentRuntimeLocales,
  translateComponentRuntime,
} from '../../vamis/src/component-runtime-locale'

const KEYS = [
  'G3Helper.test.label',
  'G3Helper.test.greet',
  'G3Helper.test.custom',
  'G3Helper.test.fallbackKeyTarget',
  'G3Helper.test.missing',
  'G3Helper.test.fallbackTextOnly',
  'G3Helper.hostFixture.status',
]

afterEach(() => {
  removeLocaleData('zh-CN', KEYS)
  removeLocaleData('en-US', KEYS)
})

describe('generic component runtime locale helper', () => {
  it('deduplicates by resource pack identity and normalized locale, keeps host presets and later extendLocale overrides', () => {
    extendLocale('en-US', { 'G3Helper.test.label': 'Host preset EN' })
    const pack = {
      zh_CN: { 'G3Helper.test.label': '内置中文' },
      en: {
        'G3Helper.test.label': 'Built-in EN',
        'G3Helper.test.greet': 'Hello {{user.name}}',
      },
    }

    registerComponentRuntimeLocales(pack)
    expect(makeTranslator('zh-CN')('G3Helper.test.label')).toBe('内置中文')
    expect(makeTranslator('en-US')('G3Helper.test.label')).toBe('Host preset EN')
    expect(makeTranslator('en-US')('G3Helper.test.greet', { user: { name: 'Zed' } })).toBe('Hello Zed')

    extendLocale('en-US', { 'G3Helper.test.label': 'Host later EN' })
    removeLocaleData('en-US', 'G3Helper.test.greet')
    registerComponentRuntimeLocales(pack)
    expect(makeTranslator('en-US')('G3Helper.test.label')).toBe('Host later EN')
    expect(makeTranslator('en-US')('G3Helper.test.greet')).toBe('G3Helper.test.greet')

    registerComponentRuntimeLocales({
      'en-US': { 'G3Helper.test.greet': 'Second pack greet {{user.name}}' },
    })
    expect(makeTranslator('en-US')('G3Helper.test.greet', { user: { name: 'Zed' } })).toBe('Second pack greet Zed')
  })

  it('resolves through explicit env.translate first with data interpolation and falls back on missing keys', () => {
    const pack = {
      'zh-CN': {
        'G3Helper.test.greet': '你好 {{user.name}}',
        'G3Helper.test.fallbackKeyTarget': '目标文案 {{count}}',
      },
      'en-US': {
        'G3Helper.test.greet': 'Hello {{user.name}}',
        'G3Helper.test.fallbackKeyTarget': 'Target {{count}}',
      },
    }
    registerComponentRuntimeLocales(pack)

    const baseEn = makeTranslator('en-US')
    const explicitEnv = {
      locale: 'zh-CN',
      translate: (key: string, data?: Record<string, unknown>) => {
        if (key === 'G3Helper.test.custom') return `Host custom ${String(data?.suffix)}`
        return baseEn(key, data)
      },
    }
    expect(translateComponentRuntime(explicitEnv, 'G3Helper.test.custom', { data: { suffix: '42' } })).toBe('Host custom 42')
    expect(
      translateComponentRuntime(explicitEnv, 'G3Helper.test.greet', { data: { user: { name: 'Ada' } } }),
    ).toBe('Hello Ada')

    const identityTranslateEnv = { locale: 'en-US', translate: (key: string) => key }
    expect(
      translateComponentRuntime(identityTranslateEnv, 'G3Helper.test.greet', { data: { user: { name: 'Bob' } } }),
    ).toBe('Hello Bob')

    const zhEnv = { locale: 'zh-CN', translate: makeTranslator('zh-CN') }
    expect(
      translateComponentRuntime(zhEnv, 'G3Helper.test.missing', {
        data: { count: 3 },
        fallbackKey: 'G3Helper.test.fallbackKeyTarget',
      }),
    ).toBe('目标文案 3')

    expect(
      translateComponentRuntime(
        { locale: 'en-US', translate: makeTranslator('en-US') },
        'G3Helper.test.missing',
        { fallbackKey: 'G3Helper.test.fallbackTextOnly', data: { count: 5 }, fallback: 'Fallback {{count}}' },
      ),
    ).toBe('Fallback 5')
    expect(translateComponentRuntime(zhEnv, 'G3Helper.test.missing')).toBe('G3Helper.test.missing')
  })

})

describe('generic runtime locale host behavior without Action', () => {
  it('lets two VamisRoot hosts with different locales coexist and follows locale updates on the same instance', async () => {
    const pack = {
      'zh-CN': { 'G3Helper.hostFixture.status': '组件状态：就绪' },
      'en-US': { 'G3Helper.hostFixture.status': 'Component status: ready' },
    }
    const RuntimeLabel = defineComponent({
      props: { type: { type: String, required: true } },
      setup() {
        registerComponentRuntimeLocales(pack)
        const env = useEnv()
        return () => h('span', { class: 'runtime-fixture-text' }, translateComponentRuntime(env, 'G3Helper.hostFixture.status'))
      },
    })
    registerRenderer({ type: 'g3-runtime-locale-host-probe', component: RuntimeLabel })

    const state = reactive({ zhLocale: 'zh-CN', enLocale: 'en-US' })
    const el = document.createElement('div')
    document.body.appendChild(el)
    let app: App | null = createApp(
      defineComponent({
        setup() {
          return () =>
            h('div', [
              h(VamisRoot, { schema: { type: 'g3-runtime-locale-host-probe' }, locale: state.zhLocale, key: 'zh' }),
              h(VamisRoot, { schema: { type: 'g3-runtime-locale-host-probe' }, locale: state.enLocale, key: 'en' }),
            ])
        },
      }),
    )
    app.use(createPinia())
    app.mount(el)
    try {
      for (let i = 0; i < 4; i += 1) await nextTick()
      const texts = () => Array.from(el.querySelectorAll('.runtime-fixture-text')).map((n) => n.textContent)
      expect(texts()).toEqual(['组件状态：就绪', 'Component status: ready'])

      state.zhLocale = 'en-US'
      state.enLocale = 'zh-CN'
      for (let i = 0; i < 4; i += 1) await nextTick()
      expect(texts()).toEqual(['Component status: ready', '组件状态：就绪'])
    } finally {
      app?.unmount()
      app = null
      el.remove()
    }
  })
})
