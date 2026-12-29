import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const fake = vi.hoisted(() => ({
  formSessions: [] as any[],
  diffSessions: [] as any[],
}))

vi.mock('../../vamis/src/renderers/display/code-highlight', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../vamis/src/renderers/display/code-highlight')>()
  type Handler = (...args: any[]) => void
  const makeEvents = () => {
    const handlers: Record<string, Handler[]> = {}
    return {
      on(name: string, fn: Handler) {
        ;(handlers[name] ||= []).push(fn)
        return { dispose() {} }
      },
      emit(name: string, ...args: any[]) {
        for (const fn of handlers[name] || []) fn(...args)
      },
    }
  }
  const makeEditor = (getValue: () => string, setValue: (next: string) => void, events: ReturnType<typeof makeEvents>) => ({
    getValue,
    setValue,
    getModel: () => ({ getValue, dispose() {} }),
    focus: vi.fn(),
    getPosition: () => ({ lineNumber: 1, column: 1 }),
    setPosition: vi.fn(),
    onDidLayoutChange: () => ({ dispose() {} }),
    onDidChangeModelContent: (fn: Handler) => events.on('change', fn),
    onDidFocusEditorWidget: (fn: Handler) => events.on('focus', fn),
    onDidBlurEditorWidget: (fn: Handler) => events.on('blur', fn),
    updateOptions: vi.fn(),
    layout: vi.fn(),
    dispose: vi.fn(),
  })
  return {
    ...actual,
    applyEditorTheme: vi.fn(() => 'vamis-vs'),
    syncOverflowHostTheme: vi.fn(),
    syncEditorPlaceholder: vi.fn(),
    mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value?: unknown }) => {
      let value = String(opts.value ?? '')
      const events = makeEvents()
      const editor = makeEditor(
        () => value,
        (next: string) => {
          value = next
          events.emit('change')
        },
        events,
      )
      const session: any = {
        monaco: { editor: { setModelLanguage: vi.fn(), defineTheme: vi.fn(), setTheme: vi.fn() } },
        editor,
        dispose: vi.fn(),
        type(next: string) {
          value = next
          events.emit('change')
        },
        focus() {
          events.emit('focus')
        },
        blur() {
          events.emit('blur')
        },
      }
      fake.formSessions.push(session)
      return session
    }),
    mountDiffEditor: vi.fn(
      async (_el: HTMLElement, opts: any) => {
        let originalValue = String(opts.original ?? '')
        let modifiedValue = String(opts.modified ?? '')
        const originalEvents = makeEvents()
        const modifiedEvents = makeEvents()
        const originalEditor = makeEditor(
          () => originalValue,
          (next: string) => {
            originalValue = next
            originalEvents.emit('change')
          },
          originalEvents,
        )
        const modifiedEditor = makeEditor(
          () => modifiedValue,
          (next: string) => {
            modifiedValue = next
            modifiedEvents.emit('change')
          },
          modifiedEvents,
        )
        const original = {
          getValue: () => originalValue,
          setValue: (next: string) => {
            originalValue = next
          },
          dispose: vi.fn(),
        }
        const modified = {
          getValue: () => modifiedValue,
          setValue: (next: string) => {
            modifiedValue = next
            modifiedEvents.emit('change')
          },
          dispose: vi.fn(),
        }
        const editor = {
          getModifiedEditor: () => modifiedEditor,
          getOriginalEditor: () => originalEditor,
          updateOptions: vi.fn(),
          layout: vi.fn(),
          setModel: vi.fn(),
          dispose: vi.fn(),
        }
        const session: any = {
          opts,
          monaco: { editor: { setModelLanguage: vi.fn(), defineTheme: vi.fn(), setTheme: vi.fn() } },
          editor,
          original,
          modified,
          dispose: vi.fn(),
          type(next: string) {
            modifiedValue = next
            modifiedEvents.emit('change')
          },
        }
        fake.diffSessions.push(session)
        return session
      },
    ),
  }
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  fake.formSessions.length = 0
  fake.diffSessions.length = 0
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function clickLabel(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.textContent?.trim() === label,
  )
  if (!button) throw new Error(`missing button ${label}`)
  button.click()
}

function toasts(notify: ReturnType<typeof vi.fn>, prefix: string) {
  return notify.mock.calls
    .filter(([, msg]) => typeof msg === 'string' && msg.startsWith(prefix))
    .map(([, msg]) => msg)
}

function editorSchema() {
  return {
    type: 'form',
    id: 'editor-form',
    actions: [],
    data: { code: 'hello' },
    body: [
      {
        type: 'editor',
        id: 'editor-1',
        name: 'code',
        label: '代码',
        value: 'hello',
        onEvent: {
          change: { actions: [{ actionType: 'toast', msg: 'change:${event.data.value}' }] },
        },
      },
      {
        type: 'button',
        label: '改值',
        onEvent: {
          click: { actions: [{ actionType: 'setValue', componentId: 'editor-1', args: { value: 'changed' } }] },
        },
      },
      {
        type: 'button',
        label: '清空',
        onEvent: { click: { actions: [{ actionType: 'clear', componentId: 'editor-1' }] } },
      },
      {
        type: 'button',
        label: '重置',
        onEvent: { click: { actions: [{ actionType: 'reset', componentId: 'editor-1' }] } },
      },
      {
        type: 'button',
        label: '聚焦',
        onEvent: { click: { actions: [{ actionType: 'focus', componentId: 'editor-1' }] } },
      },
    ],
  }
}

describe('Editor component actions', () => {
  it('supports setValue / clear / reset / focus without double-dispatching change', async () => {
    const notify = vi.fn()
    const { host, scoped } = mount(editorSchema(), { notify })
    await nextTick()
    await nextTick()
    const form = scoped.getComponentByName('editor-form') as {
      getData?: () => Record<string, unknown>
    }
    const session = fake.formSessions.at(-1)!
    expect(form.getData?.().code).toBe('hello')

    clickLabel(host, '改值')
    await vi.waitFor(() => expect(form.getData?.().code).toBe('changed'))
    expect(session.editor.getValue()).toBe('changed')
    expect(toasts(notify, 'change:')).toEqual([])

    clickLabel(host, '清空')
    await vi.waitFor(() => expect(form.getData?.().code).toBe(''))
    expect(session.editor.getValue()).toBe('')

    clickLabel(host, '重置')
    await vi.waitFor(() => expect(form.getData?.().code).toBe('hello'))
    expect(session.editor.getValue()).toBe('hello')

    clickLabel(host, '聚焦')
    await vi.waitFor(() => expect(session.editor.focus).toHaveBeenCalledTimes(1))
    expect(toasts(notify, 'change:')).toEqual([])

    // User edit: Monaco emits one change event -> exactly one dispatch.
    session.type('typed')
    await vi.waitFor(() => expect(form.getData?.().code).toBe('typed'))
    expect(toasts(notify, 'change:')).toEqual(['change:typed'])
  })

  it('writes through the field name target as well as componentId', async () => {
    const notify = vi.fn()
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'target-form',
        actions: [],
        data: { code: 'hello' },
        body: [
          { type: 'editor', id: 'editor-1', name: 'code', label: '代码', value: 'hello' },
          {
            type: 'button',
            label: '按名字赋值',
            onEvent: {
              click: { actions: [{ actionType: 'setValue', target: 'code', args: { value: 'by-name' } }] },
            },
          },
        ],
      },
      { notify },
    )
    await nextTick()
    await nextTick()
    const form = scoped.getComponentByName('target-form') as { getData?: () => Record<string, unknown> }
    clickLabel(host, '按名字赋值')
    await vi.waitFor(() => expect(form.getData?.().code).toBe('by-name'))
    expect(fake.formSessions.at(-1)!.editor.getValue()).toBe('by-name')
  })

  it('blocks the field write when onEvent.change prevents default, still dispatching once', async () => {
    const notify = vi.fn()
    const { scoped } = mount(
      {
        type: 'form',
        id: 'blocked-form',
        actions: [],
        data: { code: 'hello' },
        body: [
          {
            type: 'editor',
            id: 'editor-1',
            name: 'code',
            value: 'hello',
            onEvent: {
              change: { actions: [{ actionType: 'toast', msg: 'blocked', preventDefault: true }] },
            },
          },
        ],
      },
      { notify },
    )
    await nextTick()
    await nextTick()
    const form = scoped.getComponentByName('blocked-form') as { getData?: () => Record<string, unknown> }
    const session = fake.formSessions.at(-1)!
    session.type('blocked')
    await vi.waitFor(() => expect(toasts(notify, 'blocked')).toEqual(['blocked']))
    expect(form.getData?.().code).toBe('hello')
  })
})

function diffSchema() {
  return {
    type: 'form',
    id: 'diff-form',
    actions: [],
    data: { diff: 'hello' },
    body: [
      {
        type: 'diff-editor',
        id: 'diff-1',
        name: 'diff',
        label: 'Diff',
        diffValue: 'original',
        value: 'hello',
        onEvent: {
          change: { actions: [{ actionType: 'toast', msg: 'diff-change:${event.data.value}' }] },
        },
      },
      {
        type: 'button',
        label: '改值',
        onEvent: {
          click: { actions: [{ actionType: 'setValue', componentId: 'diff-1', args: { value: 'changed' } }] },
        },
      },
      {
        type: 'button',
        label: '清空',
        onEvent: { click: { actions: [{ actionType: 'clear', componentId: 'diff-1' }] } },
      },
      {
        type: 'button',
        label: '重置',
        onEvent: { click: { actions: [{ actionType: 'reset', componentId: 'diff-1' }] } },
      },
      {
        type: 'button',
        label: '聚焦',
        onEvent: { click: { actions: [{ actionType: 'focus', componentId: 'diff-1' }] } },
      },
    ],
  }
}

describe('DiffEditor component actions', () => {
  it('supports setValue / clear / reset / focus on the modified side only', async () => {
    const notify = vi.fn()
    const { host, scoped } = mount(diffSchema(), { notify })
    await nextTick()
    await nextTick()
    const form = scoped.getComponentByName('diff-form') as { getData?: () => Record<string, unknown> }
    const session = fake.diffSessions.at(-1)!
    expect(form.getData?.().diff).toBe('hello')
    expect(session.original.getValue()).toBe('original')

    clickLabel(host, '改值')
    await vi.waitFor(() => expect(form.getData?.().diff).toBe('changed'))
    expect(session.modified.getValue()).toBe('changed')
    expect(session.original.getValue()).toBe('original')
    expect(toasts(notify, 'diff-change:')).toEqual([])

    clickLabel(host, '清空')
    await vi.waitFor(() => expect(form.getData?.().diff).toBe(''))
    expect(session.modified.getValue()).toBe('')

    clickLabel(host, '重置')
    await vi.waitFor(() => expect(form.getData?.().diff).toBe('hello'))
    expect(session.modified.getValue()).toBe('hello')
    expect(session.original.getValue()).toBe('original')

    clickLabel(host, '聚焦')
    await vi.waitFor(() =>
      expect(session.editor.getModifiedEditor().focus).toHaveBeenCalledTimes(1),
    )
    expect(toasts(notify, 'diff-change:')).toEqual([])

    session.type('typed')
    await vi.waitFor(() => expect(form.getData?.().diff).toBe('typed'))
    expect(toasts(notify, 'diff-change:')).toEqual(['diff-change:typed'])
    expect(session.original.getValue()).toBe('original')
  })

  it('reacts to disabledOn readOnly, ${} language variable and diffValue template updates', async () => {
    const { scoped } = mount({
      type: 'form',
      id: 'diff-reactive-form',
      actions: [],
      data: { isDisabled: true, lang: 'json', source: 'old-origin' },
      body: [
        {
          type: 'diff-editor',
          id: 'diff-r',
          name: 'diff',
          diffValue: '${source}',
          language: '${lang}',
          value: '{"a":1}',
          disabledOn: 'this.isDisabled',
        },
        { type: 'switch', name: 'isDisabled', label: '禁用' },
      ],
    })
    await nextTick()
    await nextTick()
    const form = scoped.getComponentByName('diff-reactive-form') as {
      setValue?: (name: string, value: unknown) => void
      getData?: () => Record<string, unknown>
    }
    const session = fake.diffSessions.at(-1)!
    expect(session.opts.readOnly).toBe(true)
    expect(session.opts.language).toBe('json')
    expect(session.opts.original).toBe('old-origin')

    form.setValue?.('isDisabled', false)
    await vi.waitFor(() =>
      expect(session.editor.updateOptions).toHaveBeenCalledWith(
        expect.objectContaining({ readOnly: false, originalEditable: false }),
      ),
    )
    form.setValue?.('lang', 'xml')
    await vi.waitFor(() =>
      expect(session.monaco.editor.setModelLanguage).toHaveBeenCalledWith(session.modified, 'xml'),
    )
    expect(session.monaco.editor.setModelLanguage).toHaveBeenCalledWith(session.original, 'xml')
    form.setValue?.('source', 'new-origin')
    await vi.waitFor(() => expect(session.original.getValue()).toBe('new-origin'))
    // modified 侧仍绑定字段值
    expect(form.getData?.().diff).toBe('{"a":1}')
  })

  it('blocks the modified write when change prevents default', async () => {
    const notify = vi.fn()
    const { scoped } = mount(
      {
        type: 'form',
        id: 'diff-blocked-form',
        actions: [],
        data: { diff: 'hello' },
        body: [
          {
            type: 'diff-editor',
            id: 'diff-1',
            name: 'diff',
            diffValue: 'original',
            value: 'hello',
            onEvent: {
              change: { actions: [{ actionType: 'toast', msg: 'blocked', preventDefault: true }] },
            },
          },
        ],
      },
      { notify },
    )
    await nextTick()
    await nextTick()
    const form = scoped.getComponentByName('diff-blocked-form') as { getData?: () => Record<string, unknown> }
    fake.diffSessions.at(-1)!.type('blocked')
    await vi.waitFor(() => expect(toasts(notify, 'blocked')).toEqual(['blocked']))
    expect(form.getData?.().diff).toBe('hello')
  })
})
