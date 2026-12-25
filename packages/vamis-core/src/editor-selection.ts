import { inject, provide, type InjectionKey, type Ref } from 'vue'

export const EDITOR_PATH_MIME = 'application/x-vamis-tree-path'

export interface EditorSelection {
  selectedPath: Ref<string | null>
  dropPath?: Ref<string | null>
  select: (path: string) => void
  enabled: boolean | Ref<boolean>
}

export const EditorSelectionKey: InjectionKey<EditorSelection> = Symbol('vamis-editor-selection')

export function provideEditorSelection(api: EditorSelection) {
  provide(EditorSelectionKey, api)
}

export function useEditorSelection(): EditorSelection | undefined {
  return inject(EditorSelectionKey, undefined)
}
