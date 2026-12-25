// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { provideData, provideValueHost } from '@maxid-open/vamis-core'
import CssCodeEditor from './CssCodeEditor.vue'

const mocks = vi.hoisted(() => ({
  instances: [] as Array<{
    text: string
    disposed: boolean
    emitChange(text: string): void
    emitBlur(): void
  }>,
}))

vi.mock('@maxid-open/vamis', () => ({
  mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value: string }) => {
    const listeners = new Set<() => void>()
    const blurListeners = new Set<() => void>()
    const inst = {
      text: opts.value || '',
      disposed: false,
      emitChange(text: string) {
        inst.text = text
        listeners.forEach((fn) => fn())
      },
      emitBlur() {
        blurListeners.forEach((fn) => fn())
      },
    }
    mocks.instances.push(inst)
    return {
      editor: {
        getValue: () => inst.text,
        setValue: (value: string) => inst.emitChange(value),
        getModel: () => ({ getFullModelRange: () => ({}) }),
        executeEdits: (_source: string, edits: Array<{ text: string }>) => {
          if (edits[0]) inst.emitChange(edits[0].text)
        },
        onDidChangeModelContent: (cb: () => void) => {
          listeners.add(cb)
          return { dispose: () => listeners.delete(cb) }
        },
        onDidBlurEditorText: (cb: () => void) => {
          blurListeners.add(cb)
          return { dispose: () => blurListeners.delete(cb) }
        },
      },
      dispose: () => {
        inst.disposed = true
      },
    }
  }),
}))

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor(cond: () => boolean, timeout = 2000) {
  const start = Date.now()
  while (!cond()) {
    if (Date.now() - start > timeout) throw new Error('waitFor timeout')
    await sleep(20)
  }
}

describe('CssCodeEditor debounce and stale-props guard', () => {
  let app: ReturnType<typeof createApp> | null = null

  afterEach(() => {
    app?.unmount()
    app = null
    document.body.innerHTML = ''
    mocks.instances.length = 0
  })

  it('debounces typing burst into one write, skips lagging props and accepts external undo', async () => {
    const state = ref<Record<string, unknown>>({ css: '.old { color: red; }' })
    const patches: Array<[string, unknown]> = []
    const el = document.createElement('div')
    document.body.appendChild(el)
    app = createApp(
      defineComponent({
        setup() {
          provideData(state)
          provideValueHost({
            setValue(name, value) {
              patches.push([name, value])
            },
          })
          return () => h(CssCodeEditor, { schema: { name: 'css', valueMode: 'string' } })
        },
      }),
    )
    app.mount(el)
    await waitFor(() => mocks.instances.length > 0)
    const inst = mocks.instances[0]
    expect(inst.text).toBe('.old { color: red; }')

    inst.emitChange('.a { color: b')
    inst.emitChange('.a { color: blue; }')
    await sleep(50)
    expect(patches).toHaveLength(0)

    await sleep(300)
    expect(patches).toEqual([['css', '.a { color: blue; }']])

    // 模拟父级滞后只追上了中间态文本：不得回灌覆盖 Monaco
    state.value = { css: '.a { color: b' }
    await nextTick()
    await sleep(20)
    expect(inst.text).toBe('.a { color: blue; }')

    // 父级追上最终文本后再发生外部撤销：Monaco 同步恢复旧值且不反向写回
    state.value = { css: '.a { color: blue; }' }
    await nextTick()
    await sleep(20)
    state.value = { css: '.old { color: red; }' }
    await nextTick()
    await sleep(350)
    expect(inst.text).toBe('.old { color: red; }')
    expect(patches.at(-1)).toEqual(['css', '.a { color: blue; }'])
  })

  it('flushes pending edit on blur and cancels on unmount without cross-node write', async () => {
    const state = ref<Record<string, unknown>>({ css: '' })
    const patches: Array<[string, unknown]> = []
    const el = document.createElement('div')
    document.body.appendChild(el)
    app = createApp(
      defineComponent({
        setup() {
          provideData(state)
          provideValueHost({
            setValue(name, value) {
              patches.push([name, value])
            },
          })
          return () => h(CssCodeEditor, { schema: { name: 'css', valueMode: 'string' } })
        },
      }),
    )
    app.mount(el)
    await waitFor(() => mocks.instances.length > 0)
    const inst = mocks.instances[0]
    inst.emitChange('.b { color: green; }')
    inst.emitBlur()
    expect(patches.at(-1)).toEqual(['css', '.b { color: green; }'])

    inst.emitChange('.pending { color: black; }')
    app.unmount()
    app = null
    expect(patches).toHaveLength(1)
    expect(inst.disposed).toBe(true)
  })

  it('falls back to vamis-ui Textarea on Monaco failure and writes exact text immediately', async () => {
    const { mountFormEditor } = await import('@maxid-open/vamis')
    vi.mocked(mountFormEditor).mockRejectedValueOnce(new Error('monaco unavailable'))
    const state = ref<Record<string, unknown>>({ css: '.old { color: red; }' })
    const patches: Array<[string, unknown]> = []
    const el = document.createElement('div')
    document.body.appendChild(el)
    app = createApp(
      defineComponent({
        setup() {
          provideData(state)
          provideValueHost({
            setValue(name, value) {
              patches.push([name, value])
            },
          })
          return () => h(CssCodeEditor, { schema: { name: 'css', valueMode: 'string' } })
        },
      }),
    )
    app.mount(el)
    await waitFor(() => !!el.querySelector('[data-field="css-fallback"]'))
    const selectorInput = el.querySelector('[data-field="css-selector"]') as HTMLInputElement
    const fallback = el.querySelector('[data-field="css-fallback"]') as HTMLTextAreaElement
    expect(selectorInput.getAttribute('data-slot')).toBe('input')
    expect(fallback.tagName).toBe('TEXTAREA')
    expect(fallback.getAttribute('data-slot')).toBe('textarea')
    expect(fallback.value).toBe('.old { color: red; }')

    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(fallback), 'value')?.set
    setter?.call(fallback, '.next { color: rgb(12, 34, 56); }')
    fallback.dispatchEvent(new Event('input', { bubbles: true }))
    expect(patches.at(-1)).toEqual(['css', '.next { color: rgb(12, 34, 56); }'])
  })
})
