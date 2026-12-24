import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import KvDataEditor from './KvDataEditor.vue'
import ApiConfigControl from './ApiConfigControl.vue'

let registered = false

export function kvDataField(name = 'data', label = '组件静态数据'): SchemaObject {
  return {
    type: 'kv-data-editor',
    name,
    label,
    panelCustomControl: true,
  }
}

export function apiConfigField(
  name: string,
  label: string,
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'api-config-control',
    name,
    label,
    panelCustomControl: true,
    placeholder: 'http://',
    ...extra,
  }
}

export function registerPanelSpecialControls(): void {
  if (registered) return
  registerRenderer({
    type: 'kv-data-editor',
    name: '组件静态数据键值对编辑器',
    component: KvDataEditor,
  })
  registerRenderer({
    type: 'api-config-control',
    name: '接口配置',
    component: ApiConfigControl,
  })
  registered = true
}

registerPanelSpecialControls()
