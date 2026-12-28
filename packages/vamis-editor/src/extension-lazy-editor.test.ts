// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { createEnvelopeRegistry, provideEnvelopeRegistry, type EnvelopeCodec } from '@maxid-open/vamis-core/envelope'
import { VamisLazyEditor } from './lazy'
import type { EditorManager } from './manager'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  for (let i = 0; i < 6; i += 1) await nextTick()
}

async function flushUntilEditor(el: HTMLElement) {
  await vi.waitFor(() => {
    expect(el.querySelector('.vamis-editor-shell')).toBeTruthy()
  }, { timeout: 20000, interval: 50 })
  await flush()
}

describe('[vamis-extension] M6 第 2 档 VamisLazyEditor 懒加载完整编辑器', () => {
  it('先显示 loading 占位再异步挂载真实 VamisEditor，透传 v-model 并暴露 manager', async () => {
    const state = reactive({ model: { type: 'page', title: '懒加载原题', body: [] } as SchemaObject })
    let lazyExposed: unknown = null
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      render: () =>
        h(VamisLazyEditor, {
          ref: (inst: unknown) => {
            lazyExposed = inst as { manager?: EditorManager | null } | null
          },
          modelValue: state.model,
          'onUpdate:modelValue': (v: SchemaObject | string) => {
            state.model = v as SchemaObject
          },
        }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })

    expect(el.querySelector('[data-vamis-lazy-editor-loading]')).toBeTruthy()
    await flushUntilEditor(el)

    expect(el.querySelector('.vamis-editor-shell')).toBeTruthy()
    const manager = (lazyExposed as { manager?: EditorManager | null } | null)?.manager
    expect(manager).toBeTruthy()
    const rootId = manager!.getNodeByPath('')!.id
    manager!.updateField(rootId, 'title', '懒加载改后')
    await flush()
    expect(state.model.title).toBe('懒加载改后')
  })

  it('支持通过 provideEnvelopeRegistry 注入信封注册表（不传 prop 也生效）并处理自定义信封 v-model', async () => {
    const codec: EnvelopeCodec<Record<string, unknown>> = {
      id: 'acme.lazy-screen',
      match: { apiVersion: 'acme.ir/v1', kind: 'Screen' },
      roundTrip: 'lossless',
      schemaPointer: '/payload/view',
      toSchema: (env) => structuredClone(((env as Record<string, unknown>).payload as { view: SchemaObject }).view),
    }
    const reg = createEnvelopeRegistry({ includeBuiltins: false })
    reg.register(codec)

    const inputEnv = {
      apiVersion: 'acme.ir/v1',
      kind: 'Screen',
      meta: { id: 'lazy-1' },
      acl: ['admin'],
      payload: { view: { type: 'page', title: '信封懒加载标题', body: [] } },
    }
    const state = reactive({ text: JSON.stringify(inputEnv) })
    let lazyExposed: unknown = null

    const Host = defineComponent({
      setup() {
        provideEnvelopeRegistry(reg)
        return () =>
          h(VamisLazyEditor, {
            ref: (inst: unknown) => {
              lazyExposed = inst as { manager?: EditorManager | null } | null
            },
            modelValue: state.text,
            'onUpdate:modelValue': (v: SchemaObject | string) => {
              state.text = String(v)
            },
          })
      },
    })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp(Host)
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flushUntilEditor(el)

    const manager = (lazyExposed as { manager?: EditorManager | null } | null)?.manager
    expect(manager).toBeTruthy()
    expect((manager!.schema as SchemaObject).title).toBe('信封懒加载标题')
    const rootId = manager!.getNodeByPath('')!.id
    manager!.updateField(rootId, 'title', '信封懒加载新标题')
    await flush()

    expect(JSON.parse(state.text)).toEqual({
      ...inputEnv,
      payload: { view: { type: 'page', title: '信封懒加载新标题', body: [] } },
    })
  })
})
