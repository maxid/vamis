export const bl01MountedEditors: Array<{ language: string; value: string; getValue: () => string }> = []

function createFakeSession(initialValue: string) {
  let current = initialValue
  const disposable = { dispose() {} }
  const editor = {
    getValue: () => current,
    setValue: (next: string) => {
      current = next
    },
    getModel: () => null,
    layout() {},
    fit() {},
    focus() {},
    updateOptions() {},
    onDidLayoutChange: () => disposable,
    onDidChangeModelContent: () => disposable,
    onDidFocusEditorWidget: () => disposable,
    onDidBlurEditorWidget: () => disposable,
    getLayoutInfo: () => ({ contentLeft: 0, contentWidth: 200, verticalScrollbarWidth: 0 }),
    getTopForLineNumber: () => 0,
    getOption: () => 12,
    getDomNode: () => null,
  }
  return {
    editor,
    monaco: { editor: { defineTheme() {}, setTheme() {}, setModelLanguage() {} } },
    dispose() {},
  }
}

export function bl01CodeHighlightMock() {
  return {
    applyEditorTheme: () => 'vamis-vs',
    editorChrome: () => ({}),
    editorHeight: () => '100%',
    normalizeEditorValue: (value: unknown) => (value == null ? '' : String(value)),
    registerCustomLang: () => undefined,
    syncEditorPlaceholder: () => undefined,
    syncOverflowHostTheme: () => undefined,
    mountCodeEditor: async (_el: HTMLElement, opts: { value?: string }) => createFakeSession(String(opts?.value ?? '')),
    mountFormEditor: async (_el: HTMLElement, opts: { value?: string; language?: string }) => {
      const language = String(opts?.language || 'yaml')
      if (language === 'css') throw new Error('bl01-force-css-fallback')
      const session = createFakeSession(String(opts?.value ?? ''))
      bl01MountedEditors.push({
        language,
        value: String(opts?.value ?? ''),
        getValue: () => session.editor.getValue(),
      })
      return session
    },
    mountDiffEditor: async (_el: HTMLElement, opts: { value?: string }) => createFakeSession(String(opts?.value ?? '')),
  }
}
