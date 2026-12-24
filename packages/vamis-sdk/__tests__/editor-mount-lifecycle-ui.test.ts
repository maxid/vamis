import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createDiffEditorSession,
  createFormEditorSession,
} from '../../vamis/src/renderers/display/code-highlight'

const mocked = vi.hoisted(() => {
  const makeSub = () => ({ dispose: vi.fn() })
  const EditorOption = {
    fontSize: 'fontSize',
    lineHeight: 'lineHeight',
    fontFamily: 'fontFamily',
    fontWeight: 'fontWeight',
  }
  const created = {
    formEditors: [] as any[],
    diffEditors: [] as any[],
    models: [] as any[],
  }
  const makeTextEditor = (dom: HTMLElement, initial: string) => {
    let value = initial
    return {
      getValue: vi.fn(() => value),
      setValue: vi.fn((next: string) => {
        value = next
      }),
      getModel: vi.fn(() => ({ getValue: () => value, getLineCount: () => 1, dispose: vi.fn() })),
      getDomNode: vi.fn(() => dom),
      getOption: vi.fn((option: string) => {
        if (option === EditorOption.fontSize) return 12
        if (option === EditorOption.lineHeight) return 18
        if (option === EditorOption.fontFamily) return 'monospace'
        if (option === EditorOption.fontWeight) return 'normal'
        return undefined
      }),
      onDidChangeConfiguration: vi.fn(() => makeSub()),
      onDidLayoutChange: vi.fn(() => makeSub()),
      dispose: vi.fn(),
    }
  }
  const monaco = {
    editor: {
      EditorOption,
      defineTheme: vi.fn(),
      setTheme: vi.fn(),
      create: vi.fn((dom: HTMLElement, options: Record<string, any>) => {
        const editor = {
          ...makeTextEditor(dom, String(options?.value ?? '')),
          updateOptions: vi.fn(),
          layout: vi.fn(),
        }
        created.formEditors.push(editor)
        return editor
      }),
      createDiffEditor: vi.fn((dom: HTMLElement, options: Record<string, any>) => {
        const originalEditor = makeTextEditor(dom, String(options?.original ?? ''))
        const modifiedEditor = makeTextEditor(dom, String(options?.modified ?? ''))
        const diffEditor = {
          getOriginalEditor: () => originalEditor,
          getModifiedEditor: () => modifiedEditor,
          setModel: vi.fn(),
          dispose: vi.fn(),
          originalEditor,
          modifiedEditor,
        }
        created.diffEditors.push(diffEditor)
        return diffEditor
      }),
      createModel: vi.fn((value: string, language: string) => {
        const model = {
          value,
          language,
          getValue: vi.fn(() => value),
          getLineCount: vi.fn(() => 1),
          dispose: vi.fn(),
        }
        created.models.push(model)
        return model
      }),
    },
    languages: {
      setMonarchTokensProvider: vi.fn(),
      register: vi.fn(),
    },
  }
  return { monaco, created }
})

afterEach(() => {
  document.body.innerHTML = ''
  mocked.created.formEditors.length = 0
  mocked.created.diffEditors.length = 0
  mocked.created.models.length = 0
  mocked.monaco.editor.create.mockClear()
  mocked.monaco.editor.createDiffEditor.mockClear()
  mocked.monaco.editor.createModel.mockClear()
  vi.restoreAllMocks()
})

function host() {
  const el = document.createElement('div')
  document.body.appendChild(el)
  return el
}

const formBase = {
  value: 'hello',
  language: 'javascript',
  theme: 'vs',
  readOnly: false,
}

const diffBase = {
  original: 'old',
  modified: 'new',
  language: 'javascript',
  theme: 'vs',
  readOnly: false,
}

describe('shared Monaco lifecycle editorDidMount', () => {
  it('calls form editorDidMount after creation with editor/monaco and runs its cleanup once before disposes', async () => {
    const events: string[] = []
    const cleanup = vi.fn(() => {
      events.push('cleanup')
    })
    const hook = vi.fn((editor: any, monaco: any) => {
      events.push('hook')
      expect(monaco).toBe(mocked.monaco)
      expect(editor).toBe(mocked.created.formEditors.at(-1))
      expect(mocked.monaco.editor.create).toHaveBeenCalledTimes(1)
      expect(editor.getValue()).toBe('hello')
      return cleanup
    })
    const session = await createFormEditorSession(host(), mocked.monaco as any, {
      ...formBase,
      editorDidMount: hook,
    })
    expect(hook).toHaveBeenCalledTimes(1)
    expect(hook).toHaveBeenCalledWith(session.editor, mocked.monaco)
    expect(cleanup).not.toHaveBeenCalled()
    ;(session.editor.dispose as any).mockImplementationOnce(() => {
      events.push('editor.dispose')
    })

    session.dispose()
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(session.editor.dispose).toHaveBeenCalledTimes(1)
    expect(events).toEqual(['hook', 'cleanup', 'editor.dispose'])

    session.dispose()
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(session.editor.dispose).toHaveBeenCalledTimes(1)
  })

  it('ignores non-function cleanup results and still allows normal disposal', async () => {
    const hook = vi.fn(() => ({ not: 'a function' }) as any)
    const session = await createFormEditorSession(host(), mocked.monaco as any, {
      ...formBase,
      editorDidMount: hook,
    })
    expect(hook).toHaveBeenCalledTimes(1)
    expect(() => session.dispose()).not.toThrow()
    expect(session.editor.dispose).toHaveBeenCalledTimes(1)
  })

  it('disposes the form editor and rethrows when editorDidMount throws', async () => {
    const hook = vi.fn(() => {
      throw new Error('did mount failed')
    })
    await expect(
      createFormEditorSession(host(), mocked.monaco as any, {
        ...formBase,
        editorDidMount: hook,
      }),
    ).rejects.toThrow('did mount failed')
    const editor = mocked.created.formEditors.at(-1)
    expect(editor.dispose).toHaveBeenCalledTimes(1)
  })

  it('keeps disposing if a returned cleanup throws, then skips it on repeated dispose', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const cleanup = vi.fn(() => {
      throw new Error('cleanup failed')
    })
    const session = await createFormEditorSession(host(), mocked.monaco as any, {
      ...formBase,
      editorDidMount: () => cleanup,
    })
    expect(() => session.dispose()).not.toThrow()
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(session.editor.dispose).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalled()
    session.dispose()
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('calls diff editorDidMount after setting models and runs cleanup on dispose', async () => {
    const cleanup = vi.fn()
    let sawModels = false
    const hook = vi.fn((editor: any, monaco: any) => {
      expect(monaco).toBe(mocked.monaco)
      const diffEditor = mocked.created.diffEditors.at(-1)
      expect(editor).toBe(diffEditor)
      expect(mocked.created.models).toHaveLength(2)
      expect(editor.setModel).toHaveBeenCalledWith({
        original: mocked.created.models[0],
        modified: mocked.created.models[1],
      })
      sawModels = true
      return cleanup
    })
    const session = createDiffEditorSession(host(), mocked.monaco as any, {
      ...diffBase,
      editorDidMount: hook,
    })
    expect(sawModels).toBe(true)
    expect(hook).toHaveBeenCalledTimes(1)
    expect(cleanup).not.toHaveBeenCalled()
    session.dispose()
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(session.editor.setModel).toHaveBeenLastCalledWith(null)
    expect(session.original.dispose as any).toHaveBeenCalledTimes(1)
    expect(session.modified.dispose as any).toHaveBeenCalledTimes(1)
    expect(session.editor.dispose).toHaveBeenCalledTimes(1)
    session.dispose()
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('disposes diff editor resources and rethrows when editorDidMount throws', async () => {
    await expect(
      Promise.resolve().then(() =>
        createDiffEditorSession(host(), mocked.monaco as any, {
        ...diffBase,
        editorDidMount: () => {
          throw new Error('diff hook failed')
        },
        }),
      ),
    ).rejects.toThrow('diff hook failed')
    const diffEditor = mocked.created.diffEditors.at(-1)
    expect(diffEditor.setModel).toHaveBeenLastCalledWith(null)
    expect(diffEditor.dispose).toHaveBeenCalledTimes(1)
    expect(mocked.created.models.at(-1).dispose).toHaveBeenCalledTimes(1)
  })
})
