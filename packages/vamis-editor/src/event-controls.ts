import { registerRenderer } from '@maxid-open/vamis-core'
import EventJsonFieldControl from './EventJsonFieldControl.vue'

let registered = false

export function registerEventControls(): void {
  if (registered) return
  registered = true
  registerRenderer({
    type: 'event-json-field',
    name: '事件动作 JSON 参数编辑器',
    isFormItem: true,
    component: EventJsonFieldControl,
  })
}
