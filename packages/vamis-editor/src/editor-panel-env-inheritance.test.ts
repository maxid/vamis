// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, shallowReactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import {
  EnvKey,
  createDefaultEnv,
  registerRenderer,
  useEnv,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import InputNumber from '../../vamis/src/renderers/form/InputNumber.vue'
import InputText from '../../vamis/src/renderers/form/InputText.vue'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

import SchemaControls from './SchemaControls.vue'
import MobileDeviceToolbar from './MobileDeviceToolbar.vue'
import EventSchemaForm from './EventSchemaForm.vue'
import VamisEditor from './VamisEditor.vue'
import { BasePlugin } from './plugin'
import type { EditorProps } from './types'

registerRenderer({ type: 'input-number', name: 'InputNumber', isFormItem: true, component: InputNumber })
registerRenderer({ type: 'input-text', name: 'InputText', isFormItem: true, component: InputText })

let lastProbeEnv: RendererEnv | undefined
const EnvProbe = defineComponent({
  setup() {
    const env = useEnv()
    lastProbeEnv = env
    return () =>
      h(
        'div',
        { class: 'env-inherit-probe', 'data-locale': env.locale, 'data-text': env.translate('InputNumber.increase') },
        `${env.locale}|${env.translate('InputNumber.increase')}`,
      )
  },
})
registerRenderer({ type: 'editor-env-probe', component: EnvProbe })

const cleanups: Array<() => void> = []

afterEach(async () => {
  lastProbeEnv = undefined
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function mountApp(root: () => unknown, outerEnv?: RendererEnv): HTMLElement {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app: App = createApp(root as never)
  app.use(createPinia())
  if (outerEnv) app.provide(EnvKey, outerEnv)
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return el
}

describe('editor nested panel env inheritance', () => {
  it('SchemaControls inherits ancestor EnvKey and nested real input-number follows outer locale and translate', async () => {
    const outerEnv = shallowReactive(createDefaultEnv({ locale: 'en-US', parseLocation: false }))
    const el = mountApp(
      () =>
        h(SchemaControls, {
          nodes: [
            { type: 'input-number', name: 'count' },
            { type: 'editor-env-probe' },
          ],
          value: { count: 1 },
        }),
      outerEnv,
    )
    await flush()

    expect(lastProbeEnv).toBe(outerEnv)
    expect(el.querySelector('.env-inherit-probe')?.textContent).toBe('en-US|Increase')
    expect(el.querySelector('button[aria-label="Increase"]')).toBeTruthy()
    expect(el.querySelector('button[aria-label="增加"]')).toBeNull()

    outerEnv.locale = 'zh-CN'
    outerEnv.translate = createDefaultEnv({ locale: 'zh-CN' }).translate
    await flush()
    expect(el.querySelector('.env-inherit-probe')?.textContent).toBe('zh-CN|增加')
    expect(el.querySelector('button[aria-label="增加"]')).toBeTruthy()
  })

  it('VamisEditor panel SchemaControls nested controls follow reactive vamisEnv.locale without losing host env', async () => {
    const vamisEnv = shallowReactive<{ locale: string; fetcher?: RendererEnv['fetcher'] }>({ locale: 'en-US' })
    const fetcher = vi.fn(async () => ({ status: 200, msg: '', data: {} })) as unknown as RendererEnv['fetcher']
    vamisEnv.fetcher = fetcher

    class EnvPanelPlugin extends BasePlugin {
      name = 'env probe'
      rendererName = 'env-panel-probe-type'
      panelBody = [{ type: 'input-number', name: 'amount', label: 'Amount' }] as SchemaObject[]
    }
    registerRenderer({ type: 'env-panel-probe-type', name: 'EnvPanelProbeType', component: { render: () => null } })

    const el = mountApp(() =>
      h(VamisEditor, {
        value: { type: 'env-panel-probe-type', amount: 3 },
        plugins: [EnvPanelPlugin],
        disableBultinPlugin: true,
        vamisEnv: vamisEnv as never,
      } satisfies Partial<EditorProps>),
    )
    await flush()

    const panel = el.querySelector('.vamis-editor-right-panel')!
    expect(panel.querySelector('button[aria-label="Increase"]')).toBeTruthy()
    expect(panel.querySelector('button[aria-label="增加"]')).toBeNull()

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(panel.querySelector('button[aria-label="增加"]')).toBeTruthy()
    expect(panel.querySelector('button[aria-label="Increase"]')).toBeNull()

    vamisEnv.locale = 'en'
    await flush()
    expect(panel.querySelector('button[aria-label="Increase"]')).toBeTruthy()
  })

  it('MobileDeviceToolbar does not override ancestor EnvKey with default Chinese env', async () => {
    registerRenderer({ type: 'editor-mobile-device-toolbar', component: EnvProbe })
    const outerEnv = shallowReactive(createDefaultEnv({ locale: 'en-US', parseLocation: false }))
    const el = mountApp(
      () => h(MobileDeviceToolbar, { value: { device: 'custom', width: 375, height: 667, scale: 100 } as never }),
      outerEnv,
    )
    await flush()
    expect(lastProbeEnv).toBe(outerEnv)
    expect(el.querySelector('.env-inherit-probe')?.textContent).toBe('en-US|Increase')
  })

  it('EventSchemaForm does not override ancestor EnvKey with default Chinese env', async () => {
    const outerEnv = shallowReactive(createDefaultEnv({ locale: 'en-US', parseLocation: false }))
    const el = mountApp(
      () => h(EventSchemaForm, { nodes: [{ type: 'editor-env-probe' }], modelValue: {} }),
      outerEnv,
    )
    await flush()
    expect(lastProbeEnv).toBe(outerEnv)
    expect(el.querySelector('.env-inherit-probe')?.textContent).toBe('en-US|Increase')
  })
})
