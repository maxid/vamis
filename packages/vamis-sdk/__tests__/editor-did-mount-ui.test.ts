import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const fake = vi.hoisted(() => ({
  formSessions: [] as any[],
  mountOptions: [] as any[],
}))

vi.mock('../../vamis/src/renderers/display/code-highlight', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../vamis/src/renderers/display/code-highlight')>()
  const makeEvents = () => ({
    on: () => ({ dispose() {} }),
  })
  return {
    ...actual,
    applyEditorTheme: vi.fn(() => 'vamis-vs'),
    syncOverflowHostTheme: vi.fn(),
    syncEditorPlaceholder: vi.fn(),
    mountFormEditor: vi.fn(async (_el: HTMLElement, opts: Record<string, any>) => {
      fake.mountOptions.push(opts)
      let value = String(opts.value ?? '')
      const events = makeEvents()
      const editor: any = {
        getValue: () => value,
        setValue: (next: string) => {
          value = next
        },
        getModel: () => ({ getValue: () => value, dispose() {} }),
        focus: vi.fn(),
        getPosition: () => ({ lineNumber: 1, column: 1 }),
        setPosition: vi.fn(),
        onDidLayoutChange: () => events.on(),
        onDidChangeModelContent: () => events.on(),
        onDidFocusEditorWidget: () => events.on(),
        onDidBlurEditorWidget: () => events.on(),
        updateOptions: vi.fn(),
        layout: vi.fn(),
        dispose: vi.fn(),
      }
      const cleanups: Array<() => void> = []
      const session: any = {
        monaco: {
          editor: { setModelLanguage: vi.fn(), defineTheme: vi.fn(), setTheme: vi.fn() },
        },
        editor,
        cleanups,
        dispose: vi.fn(() => {
          for (const fn of cleanups.splice(0)) fn()
          editor.dispose()
        }),
      }
      if (typeof opts.editorDidMount === 'function') {
        const cleanup = opts.editorDidMount(editor, session.monaco)
        if (typeof cleanup === 'function') cleanups.push(cleanup)
      }
      fake.formSessions.push(session)
      return session
    }),
  }
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) {
    const scoped = mounts.pop()
    try {
      scoped?.unmount()
    } catch {
      /* already unmounted by a test */
    }
  }
  document.body.innerHTML = ''
  fake.formSessions.length = 0
  fake.mountOptions.length = 0
  delete (globalThis as Record<string, unknown>).__vamisDidMountExecuted
  vi.restoreAllMocks()
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function editorSchema(editorDidMount: unknown) {
  return {
    type: 'form',
    id: 'did-mount-form',
    actions: [],
    body: [
      {
        type: 'editor',
        id: 'code-editor',
        name: 'code',
        label: '代码',
        value: 'hello',
        editorDidMount,
      },
    ],
  }
}

function unmount(scoped: ReturnType<typeof embed>) {
  scoped.unmount()
  const index = mounts.indexOf(scoped)
  if (index >= 0) mounts.splice(index, 1)
}

describe('Editor schema editorDidMount', () => {
  it('passes function values to the shared mount lifecycle and runs returned cleanup on unmount', async () => {
    const cleanup = vi.fn()
    const hook = vi.fn(() => cleanup)
    const { scoped } = mount(editorSchema(hook))
    await flush()

    const opts = fake.mountOptions.at(-1)
    expect(typeof opts.editorDidMount).toBe('function')
    const session = fake.formSessions.at(-1)!
    expect(hook).toHaveBeenCalledTimes(1)
    expect(hook).toHaveBeenCalledWith(session.editor, session.monaco)
    expect(cleanup).not.toHaveBeenCalled()

    unmount(scoped)
    expect(session.dispose).toHaveBeenCalledTimes(1)
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('compiles string bodies only for env.trusted and runs their cleanup on unmount', async () => {
    const trustedSchema = editorSchema(
      "editor.updateOptions({ lineNumbers: 'off' }); return () => editor.updateOptions({ lineNumbers: 'on' })",
    )
    const { scoped } = mount(trustedSchema, { trusted: true })
    await flush()
    const session = fake.formSessions.at(-1)!
    expect(session.editor.updateOptions).toHaveBeenCalledWith({ lineNumbers: 'off' })
    unmount(scoped)
    expect(session.editor.updateOptions).toHaveBeenLastCalledWith({ lineNumbers: 'on' })
  })

  it('keeps string bodies inert when env.trusted is not enabled and reports a diagnostic', async () => {
    const onDiagnostic = vi.fn()
    const { host, scoped } = mount(
      editorSchema('globalThis.__vamisDidMountExecuted = true'),
      { onDiagnostic },
    )
    await flush()
    expect((globalThis as Record<string, unknown>).__vamisDidMountExecuted).toBeUndefined()
    expect(fake.mountOptions.at(-1).editorDidMount).toBeUndefined()
    expect(host.querySelector('.vamis-monaco')).toBeTruthy()
    expect(onDiagnostic).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'renderer',
        message: expect.stringContaining('env.trusted'),
        detail: expect.objectContaining({ component: 'editor', id: 'code-editor', name: 'code' }),
      }),
    )
    unmount(scoped)
  })

  it('reports a trusted string syntax error without breaking the editor', async () => {
    const onDiagnostic = vi.fn()
    const { host, scoped } = mount(editorSchema('return ('), { trusted: true, onDiagnostic })
    await flush()
    expect(fake.mountOptions.at(-1).editorDidMount).toBeUndefined()
    expect(host.querySelector('.vamis-monaco')).toBeTruthy()
    expect(onDiagnostic).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'renderer', message: 'editorDidMount 函数体无法编译' }),
    )
    unmount(scoped)
  })

  it('catches hook exceptions, reports diagnostics and keeps the editor mounted', async () => {
    const onDiagnostic = vi.fn()
    const boom = new Error('hook boom')
    const hook = vi.fn(() => {
      throw boom
    })
    const { host, scoped } = mount(editorSchema(hook), { onDiagnostic })
    await flush()
    expect(hook).toHaveBeenCalledTimes(1)
    expect(host.querySelector('.vamis-monaco')).toBeTruthy()
    expect(onDiagnostic).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'renderer',
        message: 'editorDidMount 执行失败',
        error: expect.objectContaining({ name: 'Error', message: 'hook boom' }),
        detail: expect.objectContaining({ component: 'editor', id: 'code-editor', name: 'code' }),
      }),
    )
    unmount(scoped)
  })
})
