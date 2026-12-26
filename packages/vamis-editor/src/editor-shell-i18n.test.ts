// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import {
  EnvKey,
  makeTranslator,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

import ContractReadonlyPropertyControl from './ContractReadonlyPropertyControl.vue'
import VamisEditor from './VamisEditor.vue'
import type { EditorProps } from './types'
import './builtins'
import './panel-special-controls'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function mountApp(root: () => unknown, configure?: (app: App) => void) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app = createApp(root as never)
  app.use(createPinia())
  configure?.(app)
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return el
}

function rightTabs(el: HTMLElement): HTMLButtonElement[] {
  return Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel > div.grid button.border-b-2'))
}

describe('editor unified translator integration', () => {
  it('makes ContractReadonlyPropertyControl honor provided EnvKey.translate and locale when standalone', async () => {
    const envState = reactive({ locale: 'en-US' })
    const el = mountApp(
      () =>
        h(ContractReadonlyPropertyControl, {
          schema: { type: 'contract-property-readonly', label: 'Field', fieldName: 'field' },
        }),
      (app) => {
        app.provide(EnvKey, {
          get locale() { return envState.locale },
          translate: (str: string) => (str === 'Editor.contractProperty.readonlyHint' ? 'Env custom readonly' : makeTranslator(envState.locale)(str)),
        } as unknown as RendererEnv)
      },
    )
    await flush()
    expect(el.querySelector('p')?.textContent).toBe('Env custom readonly')
    expect(el.querySelector('button')?.textContent?.trim()).toBe('Open source')
  })

  it('lets VamisEditor host vamisEnv.translate reach EventEditorRenderer and updates on locale switch', async () => {
    const vamisEnv = reactive({
      locale: 'en-US',
      translate: (str: string, data?: Record<string, unknown>) => {
        if (str === 'Action.event.click') return 'Host Custom Click'
        return makeTranslator(vamisEnv.locale)(str, data)
      },
    })
    const el = mountApp(() =>
      h(VamisEditor, {
        value: { type: 'button', label: 'BizLabel' } satisfies SchemaObject,
        vamisEnv: vamisEnv as never,
      } satisfies Partial<EditorProps>),
    )
    await flush()

    const eventBtn = rightTabs(el).find((btn) => btn.textContent?.trim() === '事件') || rightTabs(el)[2]
    eventBtn.click()
    await flush()
    expect(el.querySelector('[data-event-name="click"] .vamis-event-item-title')?.textContent?.trim()).toBe('Host Custom Click')

    vamisEnv.translate = (str: string, data?: Record<string, unknown>) => {
      if (str === 'Action.event.click') return '宿主点击'
      return makeTranslator(vamisEnv.locale)(str, data)
    }
    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(el.querySelector('[data-event-name="click"] .vamis-event-item-title')?.textContent?.trim()).toBe('宿主点击')

    vamisEnv.translate = undefined as never
    vamisEnv.locale = 'en-US'
    await flush()
    expect(el.querySelector('[data-event-name="click"] .vamis-event-item-title')?.textContent?.trim()).toBe('Click')
  })
})
