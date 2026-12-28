import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import {
  DIALOG_STYLE_REGIONS,
  createOverlayStyles,
  overlayProperty,
} from './overlay-properties'
import { createHostMouseEvents } from './host-mouse-events'

export const DIALOG_EVENT = {
  confirm: 'confirm',
  cancel: 'cancel',
} as const

export type DialogEventName = (typeof DIALOG_EVENT)[keyof typeof DIALOG_EVENT]

export const DIALOG_PROPERTIES: readonly ComponentPropertyContract[] = [
  overlayProperty('Dialog', 'title', 'schema', 'custom'),
  overlayProperty('Dialog', 'body', 'schema', 'custom'),
  {
    name: 'size',
    labelKey: 'Dialog.property.size',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Dialog.property.size.option.xs', value: 'xs' },
      { labelKey: 'Dialog.property.size.option.sm', value: 'sm' },
      { labelKey: 'Dialog.property.size.option.md', value: 'md' },
      { labelKey: 'Dialog.property.size.option.lg', value: 'lg' },
      { labelKey: 'Dialog.property.size.option.xl', value: 'xl' },
      { labelKey: 'Dialog.property.size.option.full', value: 'full' },
      { labelKey: 'Dialog.property.size.option.custom', value: 'custom' },
    ],
  },
  overlayProperty('Dialog', 'width', 'string', 'custom'),
  overlayProperty('Dialog', 'height', 'string', 'custom'),
  overlayProperty('Dialog', 'confirm', 'boolean', 'auto'),
  overlayProperty('Dialog', 'actions', 'array', 'custom'),
  {
    name: 'showCloseButton',
    labelKey: 'Dialog.property.showCloseButton',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'closeOnEsc',
    labelKey: 'Dialog.property.closeOnEsc',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'closeOnOutside',
    labelKey: 'Dialog.property.closeOnOutside',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'showErrorMsg',
    labelKey: 'Dialog.property.showErrorMsg',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'showLoading',
    labelKey: 'Dialog.property.showLoading',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'disabled',
    labelKey: 'Dialog.property.disabled',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'draggable',
    labelKey: 'Dialog.property.draggable',
    valueType: 'boolean',
    edit: 'auto',
  },
  overlayProperty('Dialog', 'headerClassName', 'string', 'auto'),
  overlayProperty('Dialog', 'bodyClassName', 'string', 'auto'),
  overlayProperty('Dialog', 'footerClassName', 'string', 'auto'),
  overlayProperty('Dialog', 'data', 'object', 'custom'),
  overlayProperty('Dialog', 'name', 'string', 'auto'),
]

export const DIALOG_STYLES: readonly ComponentStyleContract[] = createOverlayStyles(
  'Dialog',
  DIALOG_STYLE_REGIONS,
)

export const DIALOG_EVENTS: readonly ComponentEventContract[] = [
  ...createHostMouseEvents('Dialog'),
  {
    eventName: DIALOG_EVENT.confirm,
    eventLabel: 'Dialog.event.confirm',
    description: 'Dialog.event.confirm.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: { type: 'object', title: 'Dialog.event.data.data' },
        },
      },
    ],
  },
  {
    eventName: DIALOG_EVENT.cancel,
    eventLabel: 'Dialog.event.cancel',
    description: 'Dialog.event.cancel.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: { type: 'object', title: 'Dialog.event.data.data' },
        },
      },
    ],
  },
]

export const DIALOG_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'confirm',
    actionLabel: 'Dialog.action.confirm',
    description: 'Dialog.action.confirm.description',
  },
  {
    actionType: 'cancel',
    actionLabel: 'Dialog.action.cancel',
    description: 'Dialog.action.cancel.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'Dialog.action.setValue',
    description: 'Dialog.action.setValue.description',
  },
]

export interface DialogNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const DIALOG_NON_PROPERTY_FIELDS: Record<string, DialogNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS dialog 与 actionType=dialog 的 dialog 子 Schema',
    reason: '节点 type 保持 dialog；真实弹层由 OverlayHost 渲染。',
  },
  id: {
    owner: 'SchemaRenderer nodeId、OverlayHost.setThemeClassName/useCustomStyle 与 closeById/setValue 定位',
    reason: '节点级标识由通用 id 与样式注入管道承载，不重复建属性。',
  },
  className: {
    owner: 'OverlayHost.dialogClass resolveClassName(layer.schema.className) + 内嵌 Dialog.vue 外层 SchemaRenderer',
    reason: '通用外观 className 槽位编辑，真实弹层与内嵌节点都消费。',
  },
  style: {
    owner: 'OverlayHost.dialogStyle 合并 resolveInlineStyle(layer.schema.style) + 内嵌 SchemaRenderer nodeStyle',
    reason: '通用外观 style.* 槽位编辑，浮层根样式继续由 overlayFrameStyle 控制尺寸。',
  },
  themeCss: {
    owner: 'DIALOG_STYLES 六个 themeCss 区域 + OverlayHost CustomStyle/Dialog.vue useCustomStyle 注入',
    reason: 'themeCss 由契约样式区域编辑，不建手写顶层字符串属性。',
  },
  wrapperCustomStyle: {
    owner: 'OverlayHost DialogContent wrapperClass/Dialog.vue useCustomStyle wrapperClass + selector 槽位',
    reason: 'wrapperCustomStyle 由契约 root selector 编辑并随 Schema 深等保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + DIALOG_EVENTS（confirm/cancel）',
    reason: 'confirm/cancel 由 OverlayHost.dispatchDialogEvent 与 core actions 真实派发，payload 为弹层数据。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible（内嵌节点）',
    reason: '弹层打开状态由 action 流程控制，通用状态组保留给内嵌节点。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible（内嵌节点）',
    reason: '弹层打开状态由 action 流程控制，通用状态组保留给内嵌节点。',
  },
  overlay: {
    owner: 'Amis AMISDialogSchemaBase.overlay；Vamis OverlayHost 始终渲染遮罩',
    reason: 'Vamis Dialog 弹层当前不支持无遮罩模式，不伪造可写属性。',
  },
  header: {
    owner: 'Amis Dialog header 插槽；Vamis Dialog 仅消费 title/body/actions',
    reason: '未接 header 子 Schema 插槽，Tpl/SchemaNode 标题由 title 承载。',
  },
  footer: {
    owner: 'Amis Dialog footer 插槽；Vamis Dialog 仅消费 actions',
    reason: '底部按钮由 actions 承载，不重复 footer 槽位。',
  },
  inputParams: {
    owner: 'Amis Dialog inputParams（JSONSchema 参数）',
    reason: 'Vamis 弹层表单直接使用 body 内 schema/data，不消费 inputParams。',
  },
  msg: {
    owner: 'confirmDialog 动作参数；Dialog 弹层标题/内容由 title/body 承载',
    reason: 'Dialog 渲染器不读取 schema.msg。',
  },
  confirmText: {
    owner: 'confirmDialog 动作参数；Dialog 默认确认按钮使用通用 confirm 文案',
    reason: 'Dialog 渲染器不读取 schema.confirmText；需要定制文案请在 actions 里给 button.label。',
  },
  cancelText: {
    owner: 'confirmDialog 动作参数；Dialog 默认取消按钮使用通用 cancel 文案',
    reason: 'Dialog 渲染器不读取 schema.cancelText；需要定制文案请在 actions 里给 button.label。',
  },
  confirmBtnLevel: {
    owner: 'confirmDialog 动作参数；Dialog 默认确认按钮固定 primary',
    reason: 'Dialog 渲染器不读取 schema.confirmBtnLevel。',
  },
  cancelBtnLevel: {
    owner: 'confirmDialog 动作参数；Dialog 默认取消按钮使用默认 level',
    reason: 'Dialog 渲染器不读取 schema.cancelBtnLevel。',
  },
  dialogType: {
    owner: 'Amis Dialog dialogType=confirm 内部标记',
    reason: 'Vamis 无 confirm 专用弹层类型，不暴露伪属性。',
  },
  allowFullscreen: {
    owner: 'Amis Dialog allowFullscreen 全屏切换',
    reason: 'Vamis Dialog 未实现全屏切换按钮，不伪造属性。',
  },
  onConfirm: {
    owner: 'DIALOG_EVENTS.confirm（Amis 回调式 onConfirm 在 Vamis 统一为 onEvent.confirm）',
    reason: 'Dialog 渲染器不读取 schema.onConfirm 回调。',
  },
  onClose: {
    owner: 'DIALOG_EVENTS.cancel（Amis 回调式 onClose 在 Vamis 统一为 onEvent.cancel）',
    reason: 'Dialog 渲染器不读取 schema.onClose 回调。',
  },
}

export const DIALOG_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'dialog',
  properties: DIALOG_PROPERTIES,
  styles: DIALOG_STYLES,
  events: DIALOG_EVENTS,
  actions: DIALOG_ACTIONS,
}
