import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import {
  UPLOAD_FILE_ACTIONS,
  createUploadEvents,
  createUploadOwnProperties,
} from './upload-properties'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'

export const INPUT_FILE_EVENT = {
  change: 'change',
  remove: 'remove',
  success: 'success',
  fail: 'fail',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type InputFileEventName = (typeof INPUT_FILE_EVENT)[keyof typeof INPUT_FILE_EVENT]

export const INPUT_FILE_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createUploadOwnProperties('InputFile', 'file'),
])

export const INPUT_FILE_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_FILE_EVENTS: readonly ComponentEventContract[] = createUploadEvents('InputFile')

export interface InputFileNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_FILE_NON_PROPERTY_FIELDS: Record<string, InputFileNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS input-file',
    reason: '节点 type 由通用渲染器注册体系持有，不进入属性编辑。',
  },
  id: {
    owner: 'InputFile.vue makeApi 注册 scoped API 的 id',
    reason: '通用节点标识，用于组件动作定位，不作为 input-file 业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与外观通用 className 槽位',
    reason: '通用节点类名，由外观通用槽位编辑；按钮类名走 btnClassName/btnUploadClassName。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle 与外观通用 style.* 槽位',
    reason: '内联样式作用于外层节点，不重复声明 style 对象。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：InputFile.vue',
    reason: 'INPUT_FILE_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue vamis-form-item 包装与通用节点 class',
    reason: 'InputFile.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_FILE_EVENTS（change/remove/success/fail + 3 宿主鼠标）',
    reason: '四个上传事件由 InputFile.vue emitEvent 真实派发；宿主鼠标由外层 .vamis-node 派发。',
  },
  placeholder: {
    owner: '无运行时消费：InputFile.vue 与 FormItem.vue 均不读取 schema.placeholder',
    reason: '表单文件控件无文本占位输入，FormItem G4 属性片段显式 exclude placeholder，避免假占位编辑。',
  },
  stateTextMap: {
    owner: 'Amis FileControl 状态文案扩展；Vamis 使用 core/utils/input-file.ts 固定 FILE_STATE_TEXT',
    reason: 'InputFile.vue/input-file.ts 未读取 schema.stateTextMap，不声明未生效属性。',
  },
}

export const INPUT_FILE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-file',
  properties: INPUT_FILE_PROPERTIES,
  styles: INPUT_FILE_STYLES,
  events: INPUT_FILE_EVENTS,
  actions: UPLOAD_FILE_ACTIONS,
}
