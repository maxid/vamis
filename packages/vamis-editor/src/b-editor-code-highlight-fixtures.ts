import { bl01MountedEditors } from './bl01-code-highlight-fixtures'

export interface BEditorFakeSession {
  monaco: {
    editor: {
      defineTheme: () => void
      setTheme: () => void
      setModelLanguage: () => void
    }
  }
  editor: any
  original?: { getValue: () => string; setValue: (next: string) => void; dispose: () => void }
  modified?: { getValue: () => string; setValue: (next: string) => void; dispose: () => void }
  dispose: () => void
  type?: (next: string) => void
  typeOriginal?: (next: string) => void
  focus?: () => void
  blur?: () => void
}

export const bEditorFakeSessions: { form: BEditorFakeSession[]; diff: BEditorFakeSession[] } = {
  form: [],
  diff: [],
}

type Handler = (...args: any[]) => void

function makeEvents() {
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

function makeEditor(
  getValue: () => string,
  setValue: (next: string) => void,
  events: ReturnType<typeof makeEvents>,
) {
  const disposable = { dispose() {} }
  return {
    getValue,
    setValue,
    getModel: () => ({ getValue, setValue, dispose() {} }),
    focus: () => undefined,
    getPosition: () => ({ lineNumber: 1, column: 1 }),
    setPosition: () => undefined,
    onDidLayoutChange: () => disposable,
    onDidChangeModelContent: (fn: Handler) => events.on('change', fn),
    onDidFocusEditorWidget: (fn: Handler) => events.on('focus', fn),
    onDidBlurEditorWidget: (fn: Handler) => events.on('blur', fn),
    updateOptions: () => undefined,
    layout: () => undefined,
    dispose: () => undefined,
    getLayoutInfo: () => ({ contentLeft: 0, contentWidth: 200, verticalScrollbarWidth: 0 }),
    getTopForLineNumber: () => 0,
    getOption: () => 12,
    getDomNode: () => null,
  }
}

function makeMonaco() {
  return { editor: { defineTheme: () => undefined, setTheme: () => undefined, setModelLanguage: () => undefined } }
}

export function bEditorCodeHighlightMock() {
  return {
    applyEditorTheme: () => 'vamis-vs',
    editorChrome: () => ({}),
    editorHeight: (size?: unknown) => {
      if (size === 'full') return '100%'
      return { sm: 100, md: 250, lg: 300, xl: 400, xxl: 500 }[String(size || 'md')] ?? 250
    },
    normalizeEditorValue: (value: unknown) => {
      if (value == null) return ''
      return typeof value === 'string' ? value : JSON.stringify(value, null, 2)
    },
    registerCustomLang: () => undefined,
    syncEditorPlaceholder: () => undefined,
    syncOverflowHostTheme: () => undefined,
    mountCodeEditor: async (_el: HTMLElement, opts: { source?: string }) => {
      let value = String(opts?.source ?? '')
      const events = makeEvents()
      const editor = makeEditor(() => value, (next) => (value = next), events)
      return { monaco: makeMonaco(), editor, dispose: () => undefined }
    },
    mountFormEditor: async (
      _el: HTMLElement,
      opts: { value?: unknown; language?: string; editorDidMount?: (...args: any[]) => unknown },
    ) => {
      let value = String(opts?.value ?? '')
      const events = makeEvents()
      const editor = makeEditor(
        () => value,
        (next) => {
          value = next
          events.emit('change')
        },
        events,
      )
      const monaco = makeMonaco()
      opts?.editorDidMount?.(editor, monaco)
      const session: BEditorFakeSession = {
        monaco,
        editor,
        dispose: () => undefined,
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
      bEditorFakeSessions.form.push(session)
      bl01MountedEditors.push({
        language: String(opts?.language || 'javascript'),
        value: String(opts?.value ?? ''),
        getValue: () => editor.getValue(),
      })
      return session
    },
    mountDiffEditor: async (
      _el: HTMLElement,
      opts: { original?: unknown; modified?: unknown; editorDidMount?: (...args: any[]) => unknown },
    ) => {
      let originalValue = String(opts?.original ?? '')
      let modifiedValue = String(opts?.modified ?? '')
      const originalEvents = makeEvents()
      const modifiedEvents = makeEvents()
      const originalEditor = makeEditor(() => originalValue, (next) => (originalValue = next), originalEvents)
      const modifiedEditor = makeEditor(
        () => modifiedValue,
        (next) => {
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
        dispose: () => undefined,
      }
      const modified = {
        getValue: () => modifiedValue,
        setValue: (next: string) => {
          modifiedValue = next
          modifiedEvents.emit('change')
        },
        dispose: () => undefined,
      }
      const editor = {
        getModifiedEditor: () => modifiedEditor,
        getOriginalEditor: () => originalEditor,
        updateOptions: () => undefined,
        layout: () => undefined,
        setModel: () => undefined,
        dispose: () => undefined,
      }
      const monaco = makeMonaco()
      opts?.editorDidMount?.(editor, monaco)
      const session: BEditorFakeSession = {
        monaco,
        editor,
        original,
        modified,
        dispose: () => undefined,
        type(next: string) {
          modifiedValue = next
          modifiedEvents.emit('change')
        },
        typeOriginal(next: string) {
          originalValue = next
          originalEvents.emit('change')
        },
        focus() {
          modifiedEvents.emit('focus')
        },
        blur() {
          modifiedEvents.emit('blur')
        },
      }
      bEditorFakeSessions.diff.push(session)
      return session
    },
  }
}
