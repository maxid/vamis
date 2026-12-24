import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import ListItemsEditor from './ListItemsEditor.vue'

export interface ListItemFieldConfig {
  key: string
  label: string
  placeholder?: string
  type?: 'text' | 'number'
}

export interface ListItemsFieldOptions {
  addText?: string
  itemDefaults?: Record<string, unknown>
  fields: ListItemFieldConfig[]
  showMove?: boolean
  emptyText?: string
}

export function listItemsField(
  name: string,
  label: string,
  options: ListItemsFieldOptions,
): SchemaObject {
  return {
    type: 'list-items-editor',
    name,
    label,
    panelCustomControl: true,
    addText: options.addText || '新增',
    itemDefaults: options.itemDefaults ? JSON.parse(JSON.stringify(options.itemDefaults)) : {},
    fields: options.fields.map((field) => ({ ...field })),
    ...(options.showMove !== undefined ? { showMove: options.showMove } : {}),
    ...(options.emptyText ? { emptyText: options.emptyText } : {}),
  }
}

export function registerListItemsControl(): void {
  registerRenderer({
    type: 'list-items-editor',
    name: '列表项编辑器',
    component: ListItemsEditor,
  })
}
