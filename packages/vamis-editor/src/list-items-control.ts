import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import ListItemsEditor from './ListItemsEditor.vue'

export interface ListItemFieldOption {
  label: string
  value: string
}

export interface ListItemFieldConfig {
  key: string
  label: string
  /** 可选翻译键；ListItemsEditor 在存在时按当前编辑器语言翻译显示。 */
  labelKey?: string
  placeholder?: string
  ariaLabel?: string
  type?: 'text' | 'number' | 'select'
  options?: ListItemFieldOption[]
  defaultValue?: string
}

export type ListItemsLayout = 'stacked' | 'table' | 'inline'
export type ListItemsRowActions = 'full' | 'add-remove' | 'remove' | 'none'

export interface ListItemsFieldOptions {
  addText?: string
  addPrefix?: string
  itemDefaults?: Record<string, unknown>
  fields: ListItemFieldConfig[]
  showMove?: boolean
  emptyText?: string
  layout?: ListItemsLayout
  showHeader?: boolean
  rowActions?: ListItemsRowActions
  addButtonPrimary?: boolean
  horizontalLabel?: boolean
  addClassName?: string
}

export function listItemsField(
  name: string,
  label: string | false,
  options: ListItemsFieldOptions,
): SchemaObject {
  return {
    type: 'list-items-editor',
    name,
    label,
    panelCustomControl: true,
    addText: options.addText || '新增',
    addPrefix: options.addPrefix !== undefined ? options.addPrefix : '+ ',
    itemDefaults: options.itemDefaults ? JSON.parse(JSON.stringify(options.itemDefaults)) : {},
    fields: options.fields.map((field) => ({ ...field })),
    ...(options.showMove !== undefined ? { showMove: options.showMove } : {}),
    ...(options.emptyText ? { emptyText: options.emptyText } : {}),
    ...(options.layout ? { layout: options.layout } : {}),
    ...(options.showHeader !== undefined ? { showHeader: options.showHeader } : {}),
    ...(options.rowActions ? { rowActions: options.rowActions } : {}),
    ...(options.addButtonPrimary !== undefined ? { addButtonPrimary: options.addButtonPrimary } : {}),
    ...(options.horizontalLabel !== undefined ? { horizontalLabel: options.horizontalLabel } : {}),
    ...(options.addClassName ? { addClassName: options.addClassName } : {}),
  }
}

export function registerListItemsControl(): void {
  registerRenderer({
    type: 'list-items-editor',
    name: '列表项编辑器',
    component: ListItemsEditor,
  })
}

registerListItemsControl()
