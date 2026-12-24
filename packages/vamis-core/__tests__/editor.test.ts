import { afterEach, describe, expect, it, vi } from 'vitest'
import { compileEditorDidMount } from '../src/utils/editor'
import { TYPE_CATALOGS } from '../src/schema-type-catalogs'

afterEach(() => {
  delete (globalThis as Record<string, unknown>).__vamisEditorDidMountProbe
})

describe('compileEditorDidMount', () => {
  it('uses function values directly without requiring env.trusted', () => {
    const hook = vi.fn(() => () => {})
    const compiled = compileEditorDidMount(hook, false)
    expect(compiled).toBe(hook)
    const editor = { value: 'hello' }
    const monaco = { editor: {} }
    compiled?.(editor, monaco)
    expect(hook).toHaveBeenCalledWith(editor, monaco)
  })

  it('compiles string bodies as function body (editor, monaco) only when trusted', () => {
    const untrusted = compileEditorDidMount(
      'globalThis.__vamisEditorDidMountProbe = editor.value; return () => { globalThis.__vamisEditorDidMountProbe = "cleaned" }',
      false,
    )
    expect(untrusted).toBeNull()
    expect((globalThis as Record<string, unknown>).__vamisEditorDidMountProbe).toBeUndefined()

    const compiled = compileEditorDidMount<
      { value: string; setValue: (next: string) => void }
    >(
      'editor.setValue(monaco.prefix + editor.value); return () => { globalThis.__vamisEditorDidMountProbe = "cleaned" }',
      true,
    )
    expect(compiled).toBeTypeOf('function')
    let value = 'world'
    const editor = {
      get value() {
        return value
      },
      setValue(next: string) {
        value = next
      },
    }
    const cleanup = compiled?.(editor, { prefix: 'hello ' })
    expect(value).toBe('hello world')
    expect((globalThis as Record<string, unknown>).__vamisEditorDidMountProbe).toBeUndefined()
    expect(cleanup).toBeTypeOf('function')
    cleanup?.()
    expect((globalThis as Record<string, unknown>).__vamisEditorDidMountProbe).toBe('cleaned')
  })

  it('ignores empty, non-string and syntactically invalid bodies', () => {
    expect(compileEditorDidMount(undefined, true)).toBeNull()
    expect(compileEditorDidMount(null, true)).toBeNull()
    expect(compileEditorDidMount(42, true)).toBeNull()
    expect(compileEditorDidMount('   ', true)).toBeNull()
    expect(compileEditorDidMount('return (', true)).toBeNull()
  })

  it('documents editorDidMount in the editor schema catalog with its trust boundary', () => {
    const field = TYPE_CATALOGS.editor?.properties?.editorDidMount
    expect(field?.title).toBe('editorDidMount')
    expect(field?.description).toMatch(/\(editor, monaco\)/)
    expect(field?.description).toMatch(/env\.trusted/)
    expect(field?.description).toMatch(/清理/)
  })
})
