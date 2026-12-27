import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick, reactive, type App } from 'vue'
import Code from '../../vamis/src/renderers/display/Code.vue'
import type { MountCodeEditorOpts } from '../../vamis/src/renderers/display/code-highlight'

const mountCalls: MountCodeEditorOpts[] = []
const setModelLanguage = vi.fn()
const disposeSpy = vi.fn()

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  registerCustomLang: vi.fn(),
  applyEditorTheme: vi.fn(() => 'vs'),
  editorChrome: vi.fn(() => ({})),
  mountCodeEditor: vi.fn(async (_el: HTMLElement, opts: MountCodeEditorOpts) => {
    mountCalls.push(opts)
    return {
      monaco: { editor: { setModelLanguage } },
      editor: {
        getModel: () => ({ getValue: () => opts.source ?? '' }),
        setValue: vi.fn(),
        updateOptions: vi.fn(),
      },
      fit: vi.fn(),
      dispose: disposeSpy,
    }
  }),
}))

const apps: Array<{ app: App; host: HTMLElement }> = []

beforeEach(() => {
  mountCalls.length = 0
  setModelLanguage.mockClear()
  disposeSpy.mockClear()
})

afterEach(() => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
})

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await nextTick()
}

async function mountCode(schema: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(Code, { schema, data: {} })
  app.mount(host)
  const entry = { app, host }
  apps.push(entry)
  await flush()
  return { ...entry, schema }
}

describe('Code 渲染器语言归一（Markdown 简写 → Monaco 语言 ID）', () => {
  it('ts / js / bash 初始挂载与 data-lang 均使用归一后的 Monaco 语言 ID', async () => {
    const ts = await mountCode(reactive({ type: 'code', language: 'ts', value: 'const a: number = 1' }))
    expect(mountCalls[0]?.language).toBe('typescript')
    expect(ts.host.querySelector('.vamis-code')?.getAttribute('data-lang')).toBe('typescript')

    const js = await mountCode(reactive({ type: 'code', language: 'js', value: 'const b = 2' }))
    expect(mountCalls[1]?.language).toBe('javascript')
    expect(js.host.querySelector('.vamis-code')?.getAttribute('data-lang')).toBe('javascript')

    const bash = await mountCode(reactive({ type: 'code', language: 'bash', value: 'pnpm install' }))
    expect(mountCalls[2]?.language).toBe('shell')
    expect(bash.host.querySelector('.vamis-code')?.getAttribute('data-lang')).toBe('shell')
  })

  it('language 动态切换时 watch 的 setModelLanguage 与 data-lang 同步使用归一语言 ID', async () => {
    const { schema, host } = await mountCode(reactive({ type: 'code', language: 'ts', value: 'let x = 1' }))
    schema.language = 'js'
    await flush()
    expect(setModelLanguage).toHaveBeenCalledWith(expect.anything(), 'javascript')
    expect(host.querySelector('.vamis-code')?.getAttribute('data-lang')).toBe('javascript')
  })

  it('customLang.name 优先且不被别名表改写', async () => {
    const { host } = await mountCode({
      type: 'code',
      language: 'ts',
      customLang: { name: 'my-dsl', tokens: [{ regex: 'let', name: 'keyword' }] },
      value: 'let foo',
    })
    expect(mountCalls.at(-1)?.language).toBe('my-dsl')
    expect(host.querySelector('.vamis-code')?.getAttribute('data-lang')).toBe('my-dsl')
  })
})
