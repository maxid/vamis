import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import {
  UPLOAD_IMAGE_ACTIONS,
  createUploadEvents,
  createUploadOwnProperties,
} from './upload-properties'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'

export const INPUT_IMAGE_EVENT = {
  change: 'change',
  remove: 'remove',
  success: 'success',
  fail: 'fail',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type InputImageEventName = (typeof INPUT_IMAGE_EVENT)[keyof typeof INPUT_IMAGE_EVENT]

export const INPUT_IMAGE_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createUploadOwnProperties('InputImage', 'image'),
])

export const INPUT_IMAGE_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_IMAGE_EVENTS: readonly ComponentEventContract[] = createUploadEvents('InputImage')

export interface InputImageNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_IMAGE_NON_PROPERTY_FIELDS: Record<string, InputImageNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS input-image',
    reason: '节点 type 由通用渲染器注册体系持有；InputFile.vue 以 type === input-image 进入图片模式。',
  },
  id: {
    owner: 'InputFile.vue makeApi 注册 scoped API 的 id',
    reason: '通用节点标识，用于组件动作定位，不作为 input-image 业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与外观通用 className 槽位',
    reason: '通用节点类名，由外观通用槽位编辑；图片/固定尺寸类名走 imageClassName/fixedSizeClassName。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle 与外观通用 style.* 槽位',
    reason: '内联样式作用于外层节点，不重复声明 style 对象。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：InputFile.vue',
    reason: 'INPUT_IMAGE_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue vamis-form-item 包装与通用节点 class',
    reason: 'InputFile.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_IMAGE_EVENTS（change/remove/success/fail + 3 宿主鼠标）',
    reason: '四个上传事件由 InputFile.vue emitEvent 真实派发；图片模式同样监听，宿主鼠标由外层 .vamis-node 派发。',
  },
  placeholder: {
    owner: '无运行时消费：InputFile.vue 与 FormItem.vue 均不读取 schema.placeholder',
    reason: '图片模式按钮文案由 uploadBtnText 控制，FormItem G4 属性片段显式 exclude placeholder。',
  },
  stateTextMap: {
    owner: 'Amis FileControl 状态文案扩展；Vamis 使用 core/utils/input-file.ts 固定 FILE_STATE_TEXT',
    reason: 'InputFile.vue/input-file.ts 未读取 schema.stateTextMap，不声明未生效属性。',
  },
  btnClassName: {
    owner: 'input-file 专属上传按钮类名；InputFile.vue 图片分支不渲染 file 按钮',
    reason: 'Amis InputImage 接口含该字段，但 Vamis 图片模式模板不读取 schema.btnClassName，不虚报生效。',
  },
  btnUploadClassName: {
    owner: 'input-file 专属上传操作按钮类名；InputFile.vue 图片分支 class 绑定恒为 undefined',
    reason: '图片模式不消费 btnUploadClassName（模板 imageMode ? undefined），不虚报生效。',
  },
  src: {
    owner: 'Amis InputImage 队列图片地址字段；Vamis 改用表单 value 回显',
    reason: 'InputFile.vue 不读取 schema.src，图片回显来自字段值/FileValue，不声明未消费属性。',
  },
  allowInput: {
    owner: 'Amis InputImage 剪贴板/输入 URL 扩展；Vamis 未实现',
    reason: 'InputFile.vue 不读取 schema.allowInput，不声明未消费属性。',
  },
  compress: {
    owner: 'Amis InputImage 压缩扩展；Vamis 未实现',
    reason: 'InputFile.vue 不读取 schema.compress，不声明未消费属性。',
  },
  compressOptions: {
    owner: 'Amis InputImage 压缩参数扩展；Vamis 未实现',
    reason: 'InputFile.vue 不读取 schema.compressOptions，不声明未消费属性。',
  },
  showCompressOptions: {
    owner: 'Amis InputImage 压缩选项扩展（Amis 已标记 deprecated）；Vamis 未实现',
    reason: 'InputFile.vue 不读取 schema.showCompressOptions，不声明未消费属性。',
  },
  thumbMode: {
    owner: 'Amis InputImage 缩略图展示模式；Vamis 未实现',
    reason: 'InputFile.vue 不读取 schema.thumbMode，固定 img 预览，不声明未消费属性。',
  },
  thumbRatio: {
    owner: 'Amis InputImage 缩略图比例；Vamis 未实现',
    reason: 'InputFile.vue 不读取 schema.thumbRatio，固定 img 预览，不声明未消费属性。',
  },
  showErrorModal: {
    owner: 'Amis InputImage 错误弹窗开关；Vamis 使用内联 error 文本',
    reason: 'InputFile.vue 不读取 schema.showErrorModal，错误展示在 item 内联与 tooltip，不声明未消费属性。',
  },
}

export const INPUT_IMAGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-image',
  properties: INPUT_IMAGE_PROPERTIES,
  styles: INPUT_IMAGE_STYLES,
  events: INPUT_IMAGE_EVENTS,
  actions: UPLOAD_IMAGE_ACTIONS,
}
