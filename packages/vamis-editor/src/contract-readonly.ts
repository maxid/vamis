import type { InjectionKey } from 'vue'

export const CONTRACT_PROPERTY_READONLY_TYPE = 'contract-property-readonly'
export const EDITOR_CONTRACT_READONLY_HINT_KEY = 'Editor.contractProperty.readonlyHint'
export const EDITOR_CONTRACT_READONLY_OPEN_SOURCE_KEY = 'Editor.contractProperty.openSource'

export const EditorOpenNodeSourceKey: InjectionKey<(nodeId?: string) => void> = Symbol(
  'vamis-editor-open-node-source',
)
