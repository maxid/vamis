import './builtins'

export { default, default as Editor, default as VamisEditor } from './VamisEditor.vue'
export { default as MiniEditor } from './MiniEditor.vue'
export * from './manager'
export * from './plugin'
export * from './types'
export * from './util'
export { BasicToolbarPlugin } from './builtins'
export {
  EDITOR_LOCALES,
  EditorEventTranslateKey,
  EditorTranslateKey,
  registerEditorLocales,
  useEditorTranslate,
} from './editor-i18n'
export { buildSchemaTree } from './tree'
export type { SchemaTreeNode } from './tree'
export { mergeExtraChildCollections, annotateEditorChildPaths } from './child-collections'
export type { ChildCollectionResolver, EditorChildCollection } from './child-collections'
export { createBlockEditorPlugins, collectBlockRenderers, blockDefaultProps } from './block-plugin'
export type { BlockEditorSource, CreateBlockEditorPluginsOptions } from './block-plugin'
export { paletteGroups, snippetByType } from './palette'
export type { PaletteGroup, PaletteItem } from './palette'
export {
  formPanelBody,
  crudPanelBody,
  panelBodyForType,
  fieldsForType,
  panelTabTitlesForBody,
  panelTabDescriptorsForBody,
} from './panels'
export type { PanelTabDescriptor } from './panels'
export {
  ACTION_OPTIONS,
  eventsForType,
  eventOptionFor,
  resolveEditorEvents,
  actionOptionFor,
  actionLabel,
  createAction,
  changeActionType,
  getActionValue,
  setActionValue,
  cloneOnEvent,
  flattenEventVariables,
  localizeEventDataSchema,
} from './event-actions'
export type {
  EditorEventOption,
  EventVariableHint,
  EditorActionField,
  EditorActionOption,
  EditorActionControl,
  ResolveEditorEventsOptions,
  ResolvedEditorEvents,
} from './event-actions'
export {
  CONTRACT_PROPERTY_REF_TYPE,
  OTHER_PROPERTIES_GROUP_ID,
  OTHER_PROPERTIES_GROUP_TITLE,
  composePropertyContractPanel,
  hasContractPropertyReferences,
  localizePropertyContractPanel,
  propertyControlForContract,
  propertyOptionsForContract,
  readonlyPropertyControlForContract,
  resolveEditorProperties,
} from './property-contract'
export {
  CONTRACT_PROPERTY_READONLY_TYPE,
  EditorOpenNodeSourceKey,
} from './contract-readonly'
export {
  CONTRACT_STYLE_REF_TYPE,
  CUSTOM_STYLE_GROUP_LABEL_KEY,
  cloneStyleContract,
  composeStyleContractPanel,
  hasContractStyleReferences,
  localizeStyleContractPanel,
  registerStyleContractLocales,
  resolveEditorStyles,
} from './style-contract'
export type {
  ComposeStyleContractPanelOptions,
  ComposedStylePanel,
  HostStyleSource,
  ResolveEditorStylesOptions,
  ResolvedEditorStyles,
} from './style-contract'
export type {
  ContractPropertyOption,
  ComposePropertyContractPanelOptions,
  ComposedPropertyPanel,
  HostPropertySource,
  ResolveEditorPropertiesOptions,
  ResolvedEditorProperties,
} from './property-contract'
export {
  applyActivePageRegionPlaceholders,
  injectRegionPlaceholders,
  placeholderParentPath,
  stripEditorPlaceholders,
} from './preview'
export type { RegionPlaceholder } from './preview'
