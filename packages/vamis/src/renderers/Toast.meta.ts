import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'

export const TOAST_EVENT = {} as const

export const TOAST_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'items', labelKey: 'Toast.property.items', valueType: 'array', edit: 'custom' },
  {
    name: 'position',
    labelKey: 'Toast.property.position',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Toast.property.position.option.topRight', value: 'top-right' },
      { labelKey: 'Toast.property.position.option.topCenter', value: 'top-center' },
      { labelKey: 'Toast.property.position.option.topLeft', value: 'top-left' },
      { labelKey: 'Toast.property.position.option.bottomCenter', value: 'bottom-center' },
      { labelKey: 'Toast.property.position.option.bottomLeft', value: 'bottom-left' },
      { labelKey: 'Toast.property.position.option.bottomRight', value: 'bottom-right' },
      { labelKey: 'Toast.property.position.option.center', value: 'center' },
    ],
  },
  {
    name: 'timeout',
    labelKey: 'Toast.property.timeout',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'closeButton', labelKey: 'Toast.property.closeButton', valueType: 'boolean', edit: 'auto' },
  {
    name: 'showIcon',
    labelKey: 'Toast.property.showIcon',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'level',
    labelKey: 'Toast.property.level',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Toast.property.level.option.info', value: 'info' },
      { labelKey: 'Toast.property.level.option.success', value: 'success' },
      { labelKey: 'Toast.property.level.option.warning', value: 'warning' },
      { labelKey: 'Toast.property.level.option.error', value: 'error' },
    ],
  },
  { name: 'title', labelKey: 'Toast.property.title', valueType: 'schema', edit: 'custom' },
  {
    name: 'allowHtml',
    labelKey: 'Toast.property.allowHtml',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'msg', labelKey: 'Toast.property.msg', valueType: 'string', edit: 'auto' },
]

export const TOAST_STYLES: readonly ComponentStyleContract[] = []

export const TOAST_EVENTS: readonly ComponentEventContract[] = []

export interface ToastNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TOAST_NON_PROPERTY_FIELDS: Record<string, ToastNonPropertyFieldMeta> = {
  type: {
    owner: 'Action actionType toast / core toastNotices（toast 非独立 RENDERER_DEFS renderer）',
    reason: 'Vamis 无 toast 渲染器，不注册 SFC/调色板/PANEL_BUILDERS；展示由 ToastHost 承担。',
  },
  id: {
    owner: '宿主 Action/按钮节点 id 与 SchemaRenderer 节点管道',
    reason: 'toast 配置对象自身不读取 id。',
  },
  toast: {
    owner: '宿主 schema.toast 配置对象根（Action 契约 property toast / event-actions toast 动作字段）',
    reason: '本契约描述该对象内部字段；宿主面板以 bindPath toast.* 写回，根对象整体属于宿主 Action/Btn。',
  },
  className: {
    owner: '宿主 Action/按钮节点 className 通道',
    reason: 'ToastHost/ToastMessage 不读取 schema.className。',
  },
  style: {
    owner: '宿主 Action/按钮节点 style 通道',
    reason: 'ToastHost/ToastMessage 不读取 schema.style；单条样式无独立字段。',
  },
  themeCss: {
    owner: '无运行时挂载：ToastHost.vue / ToastMessage.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'TOAST_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：ToastHost.vue / ToastMessage.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: 'ToastHost.vue / ToastMessage.vue 无 runOnEvent / rendererApi.dispatch；TOAST_EVENTS 显式 []',
    reason: 'toast 是全局通知宿主配置，运行时无专有事件，不伪造独立 onEvent 契约。',
  },
  visible: {
    owner: '宿主 Action/按钮节点可见性通道',
    reason: 'toast 配置对象不读取 visible。',
  },
  visibleOn: {
    owner: '宿主 Action/按钮节点可见性通道',
    reason: 'toast 配置对象不读取 visibleOn；单条提示显隐由 items 内数据或调用方控制。',
  },
  mobileUI: {
    owner: '宿主/环境 isMobileToast（core utils/toast isMobileToast 按 matchMedia 计算）',
    reason: 'core toastNotices 忽略 action.toast.mobileUI；移动端由 isMobileToast 决定。',
  },
  args: {
    owner: '宿主 Action.args（Action 契约 property args）',
    reason: 'toastNotices 把 args.* 合并进 parent 配置；不属于 toast 对象内部路径。',
  },
  message: {
    owner: '单条 item.message（toastNotices 的 parent.message 只读 action.message，顶层 toast.message 被覆盖不读取）',
    reason: '单条提示用 items[].message；顶层 message 不进入契约属性，避免伪造可编辑能力。',
  },
  msgType: {
    owner: '单条 item.msgType（noticeFrom 合并 item 后读 merged.msgType）与 Action.args.msgType',
    reason: '顶层 toast.msgType 不被 toastNotices 读取；级别用 toast.level，单条用 items[].msgType。',
  },
  body: {
    owner: '单条 item.body（noticeFrom 只读 item.body，不读 parent.body；无 items 时用 toast.msg/Action.msg）',
    reason: '单条提示用 items[].body；顶层 toast.body 不进入契约属性，避免伪造可编辑能力。',
  },
  'toast.items[]': {
    owner: 'ToastItem 列表项（title/body/level/position/closeButton/showIcon/timeout/allowHtml/msg/msgType）',
    reason: '列表项由 toast.items 数组 JSON custom 整体编辑，不拆成顶层散键。',
  },
}

export const TOAST_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'toast',
  properties: TOAST_PROPERTIES,
  styles: TOAST_STYLES,
  events: TOAST_EVENTS,
}
