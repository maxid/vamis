import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import {
  DRAWER_STYLE_REGIONS,
  createOverlayStyles,
  overlayProperty,
} from './overlay-properties'
import { createHostMouseEvents } from './host-mouse-events'

export const DRAWER_EVENT = {
  confirm: 'confirm',
  cancel: 'cancel',
} as const

export type DrawerEventName = (typeof DRAWER_EVENT)[keyof typeof DRAWER_EVENT]

export const DRAWER_PROPERTIES: readonly ComponentPropertyContract[] = [
  overlayProperty('Drawer', 'title', 'schema', 'custom'),
  overlayProperty('Drawer', 'body', 'schema', 'custom'),
  {
    name: 'position',
    labelKey: 'Drawer.property.position',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Drawer.property.position.option.left', value: 'left' },
      { labelKey: 'Drawer.property.position.option.right', value: 'right' },
      { labelKey: 'Drawer.property.position.option.top', value: 'top' },
      { labelKey: 'Drawer.property.position.option.bottom', value: 'bottom' },
    ],
  },
  {
    name: 'size',
    labelKey: 'Drawer.property.size',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Drawer.property.size.option.xs', value: 'xs' },
      { labelKey: 'Drawer.property.size.option.sm', value: 'sm' },
      { labelKey: 'Drawer.property.size.option.md', value: 'md' },
      { labelKey: 'Drawer.property.size.option.lg', value: 'lg' },
      { labelKey: 'Drawer.property.size.option.xl', value: 'xl' },
    ],
  },
  overlayProperty('Drawer', 'width', 'string', 'custom'),
  overlayProperty('Drawer', 'height', 'string', 'custom'),
  overlayProperty('Drawer', 'confirm', 'boolean', 'auto'),
  overlayProperty('Drawer', 'actions', 'array', 'custom'),
  {
    name: 'overlay',
    labelKey: 'Drawer.property.overlay',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'showCloseButton',
    labelKey: 'Drawer.property.showCloseButton',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'closeOnEsc',
    labelKey: 'Drawer.property.closeOnEsc',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'closeOnOutside',
    labelKey: 'Drawer.property.closeOnOutside',
    valueType: 'boolean',
    edit: 'auto',
  },
  overlayProperty('Drawer', 'headerClassName', 'string', 'auto'),
  overlayProperty('Drawer', 'bodyClassName', 'string', 'auto'),
  overlayProperty('Drawer', 'footerClassName', 'string', 'auto'),
  overlayProperty('Drawer', 'data', 'object', 'custom'),
  overlayProperty('Drawer', 'name', 'string', 'auto'),
]

export const DRAWER_STYLES: readonly ComponentStyleContract[] = createOverlayStyles(
  'Drawer',
  DRAWER_STYLE_REGIONS,
)

export const DRAWER_EVENTS: readonly ComponentEventContract[] = [
  ...createHostMouseEvents('Drawer'),
  {
    eventName: DRAWER_EVENT.confirm,
    eventLabel: 'Drawer.event.confirm',
    description: 'Drawer.event.confirm.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: { type: 'object', title: 'Drawer.event.data.data' },
        },
      },
    ],
  },
  {
    eventName: DRAWER_EVENT.cancel,
    eventLabel: 'Drawer.event.cancel',
    description: 'Drawer.event.cancel.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: { type: 'object', title: 'Drawer.event.data.data' },
        },
      },
    ],
  },
]

export const DRAWER_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'confirm',
    actionLabel: 'Drawer.action.confirm',
    description: 'Drawer.action.confirm.description',
  },
  {
    actionType: 'cancel',
    actionLabel: 'Drawer.action.cancel',
    description: 'Drawer.action.cancel.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'Drawer.action.setValue',
    description: 'Drawer.action.setValue.description',
  },
]

export interface DrawerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const DRAWER_NON_PROPERTY_FIELDS: Record<string, DrawerNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS drawer 与 actionType=drawer 的 drawer 子 Schema',
    reason: '节点 type 保持 drawer；真实弹层由 OverlayHost 渲染。',
  },
  id: {
    owner: 'SchemaRenderer nodeId、OverlayHost.setThemeClassName/useCustomStyle 与 closeById/setValue 定位',
    reason: '节点级标识由通用 id 与样式注入管道承载，不重复建属性。',
  },
  className: {
    owner: 'OverlayHost.drawerClass resolveClassName(layer.schema.className) + 内嵌 Drawer.vue 外层 SchemaRenderer',
    reason: '通用外观 className 槽位编辑，真实抽屉根与内嵌节点都消费。',
  },
  style: {
    owner: 'OverlayHost SheetContent 合并 resolveInlineStyle(layer.schema.style) + 内嵌 SchemaRenderer nodeStyle',
    reason: '通用外观 style.* 槽位编辑，浮层根样式继续由 overlayFrameStyle 控制尺寸。',
  },
  themeCss: {
    owner: 'DRAWER_STYLES 六个 themeCss 区域 + OverlayHost CustomStyle/Drawer.vue useCustomStyle 注入',
    reason: 'themeCss 由契约样式区域编辑，不建手写顶层字符串属性。',
  },
  wrapperCustomStyle: {
    owner: 'OverlayHost SheetContent wrapperClass/Drawer.vue useCustomStyle wrapperClass + selector 槽位',
    reason: 'wrapperCustomStyle 由契约 root selector 编辑并随 Schema 深等保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + DRAWER_EVENTS（confirm/cancel）',
    reason: 'confirm/cancel 由 OverlayHost.dispatchDrawerEvent 与 core actions 真实派发，payload 为抽屉数据。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible（内嵌节点）',
    reason: '抽屉打开状态由 action 流程控制，通用状态组保留给内嵌节点。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible（内嵌节点）',
    reason: '抽屉打开状态由 action 流程控制，通用状态组保留给内嵌节点。',
  },
  resizable: {
    owner: 'Amis Drawer resizable 拖拽改宽；Vamis Drawer 未实现缩放手柄',
    reason: '运行时没有 resizable 消费，不伪造可写属性。',
  },
  header: {
    owner: 'Amis Drawer header 插槽；Vamis Drawer 仅消费 title',
    reason: '未接 header 子 Schema 插槽。',
  },
  footer: {
    owner: 'Amis Drawer footer 插槽；Vamis Drawer 仅消费 actions',
    reason: '底部按钮由 actions 承载，不重复 footer 槽位。',
  },
  inputParams: {
    owner: 'Amis Drawer inputParams（JSONSchema 参数）',
    reason: 'Vamis 抽屉直接使用 body 内 schema/data，不消费 inputParams。',
  },
  showErrorMsg: {
    owner: 'Amis Drawer showErrorMsg；Vamis OverlayHost 抽屉未渲染底部错误条',
    reason: '当前运行时无消费，不伪造布尔属性。',
  },
  showLoading: {
    owner: 'Amis Drawer showLoading；Vamis OverlayHost 抽屉未渲染底部 loading 条',
    reason: '当前运行时无消费，不伪造布尔属性。',
  },
  disabled: {
    owner: 'Amis Drawer/Modal disabled；Vamis Drawer 仅 Dialog 有 disabled，抽屉未消费',
    reason: '当前运行时无消费，不伪造布尔属性。',
  },
  draggable: {
    owner: 'Amis Drawer 未提供 draggable；Vamis 仅 Dialog 支持标题栏拖拽',
    reason: '抽屉方向与自定义宽高已通过 position/size/width/height 控制。',
  },
  onConfirm: {
    owner: 'DRAWER_EVENTS.confirm（Amis 回调式 onConfirm 在 Vamis 统一为 onEvent.confirm）',
    reason: 'Drawer 渲染器不读取 schema.onConfirm 回调。',
  },
  onClose: {
    owner: 'DRAWER_EVENTS.cancel（Amis 回调式 onClose 在 Vamis 统一为 onEvent.cancel）',
    reason: 'Drawer 渲染器不读取 schema.onClose 回调。',
  },
}

export const DRAWER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'drawer',
  properties: DRAWER_PROPERTIES,
  styles: DRAWER_STYLES,
  events: DRAWER_EVENTS,
  actions: DRAWER_ACTIONS,
}
