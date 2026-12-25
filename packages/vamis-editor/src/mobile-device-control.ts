import { registerRenderer } from '@maxid-open/vamis-core'
import MobileDeviceToolbarControl from './MobileDeviceToolbarControl.vue'

export function registerMobileDeviceToolbarControl() {
  registerRenderer({
    type: 'editor-mobile-device-toolbar',
    name: '移动预览设备工具条',
    component: MobileDeviceToolbarControl,
  })
}

registerMobileDeviceToolbarControl()
