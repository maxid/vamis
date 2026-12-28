import type { InjectionKey } from 'vue'
import type { EditorManager } from './manager'

export const EditorManagerKey: InjectionKey<EditorManager> = Symbol('vamis-editor-manager')
