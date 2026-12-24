/**
 * Editor `editorDidMount` 解析。
 *
 * Amis 6.13.0 `amis/src/renderers/Form/Editor.tsx` `handleEditorMounted(editor, monaco)`：
 * - 函数值直接调用；
 * - 字符串值作为函数体 `new Function('editor', 'monaco', raw)`（无条件编译）。
 *
 * Vamis 信任边界：函数值由 JS 宿主直接传入，原样使用；字符串函数体只在
 * `env.trusted === true` 时编译，避免 JSON/YAML schema 隐式执行任意 JS。
 */

export type EditorDidMountCleanup = () => void

export type EditorDidMountFn<TEditor = unknown> = (
  editor: TEditor,
  monaco: any,
) => void | EditorDidMountCleanup

export function compileEditorDidMount<TEditor = unknown>(
  raw: unknown,
  trusted = false,
): EditorDidMountFn<TEditor> | null {
  if (typeof raw === 'function') return raw as EditorDidMountFn<TEditor>
  if (typeof raw !== 'string' || !raw.trim() || !trusted) return null
  try {
    return new Function('editor', 'monaco', raw) as EditorDidMountFn<TEditor>
  } catch {
    return null
  }
}
