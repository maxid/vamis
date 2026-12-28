import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const TASKS_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TasksEventName = (typeof TASKS_EVENT)[keyof typeof TASKS_EVENT]

export const TASKS_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'items', labelKey: 'Tasks.property.items', valueType: 'array', edit: 'custom' },
  { name: 'name', labelKey: 'Tasks.property.name', valueType: 'string', edit: 'auto' },
  { name: 'checkApi', labelKey: 'Tasks.property.checkApi', valueType: 'string', edit: 'custom' },
  {
    name: 'interval',
    labelKey: 'Tasks.property.interval',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 3000,
    editorPrecision: 0,
  },
  { name: 'submitApi', labelKey: 'Tasks.property.submitApi', valueType: 'string', edit: 'custom' },
  { name: 'reSubmitApi', labelKey: 'Tasks.property.reSubmitApi', valueType: 'string', edit: 'custom' },
  { name: 'taskNameLabel', labelKey: 'Tasks.property.taskNameLabel', valueType: 'string', edit: 'auto' },
  { name: 'operationLabel', labelKey: 'Tasks.property.operationLabel', valueType: 'string', edit: 'auto' },
  { name: 'statusLabel', labelKey: 'Tasks.property.statusLabel', valueType: 'string', edit: 'auto' },
  { name: 'remarkLabel', labelKey: 'Tasks.property.remarkLabel', valueType: 'string', edit: 'auto' },
  { name: 'btnText', labelKey: 'Tasks.property.btnText', valueType: 'string', edit: 'auto' },
  { name: 'retryBtnText', labelKey: 'Tasks.property.retryBtnText', valueType: 'string', edit: 'auto' },
  { name: 'statusTextMap', labelKey: 'Tasks.property.statusTextMap', valueType: 'array', edit: 'custom' },
  { name: 'statusLabelMap', labelKey: 'Tasks.property.statusLabelMap', valueType: 'array', edit: 'custom' },
  {
    name: 'initialStatusCode',
    labelKey: 'Tasks.property.initialStatusCode',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 0,
    editorPrecision: 0,
  },
  {
    name: 'readyStatusCode',
    labelKey: 'Tasks.property.readyStatusCode',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 1,
    editorPrecision: 0,
  },
  {
    name: 'loadingStatusCode',
    labelKey: 'Tasks.property.loadingStatusCode',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 2,
    editorPrecision: 0,
  },
  {
    name: 'errorStatusCode',
    labelKey: 'Tasks.property.errorStatusCode',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 3,
    editorPrecision: 0,
  },
  {
    name: 'finishStatusCode',
    labelKey: 'Tasks.property.finishStatusCode',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 4,
    editorPrecision: 0,
  },
  {
    name: 'canRetryStatusCode',
    labelKey: 'Tasks.property.canRetryStatusCode',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 5,
    editorPrecision: 0,
  },
  { name: 'tableClassName', labelKey: 'Tasks.property.tableClassName', valueType: 'string', edit: 'auto' },
  { name: 'btnClassName', labelKey: 'Tasks.property.btnClassName', valueType: 'string', edit: 'auto' },
  {
    name: 'retryBtnClassName',
    labelKey: 'Tasks.property.retryBtnClassName',
    valueType: 'string',
    edit: 'auto',
  },
]

export const TASKS_STYLES: readonly ComponentStyleContract[] = []

export const TASKS_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Tasks')

export interface TasksNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TASKS_NON_PROPERTY_FIELDS: Record<string, TasksNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS tasks',
    reason: '节点 type 保持 tasks。',
  },
  id: {
    owner: 'SchemaRenderer nodeId 与 Tasks.vue scoped API id',
    reason: '通用节点标识，同时用于 scoped reload 定位。',
  },
  className: {
    owner: 'Tasks.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑；表格/按钮类名走各专用属性。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑，Tasks.vue 自身不读取 schema.style。',
  },
  themeCss: {
    owner: '无运行时挂载：Tasks.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'TASKS_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Tasks.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + TASKS_EVENTS（click/mouseenter/mouseleave 宿主鼠标）',
    reason:
      'Tasks.vue 无 runOnEvent 与专有事件；三事件由外层 .vamis-node 的 SchemaRenderer 派发并带 context.nativeEvent。scoped reload/getData 不是 onEvent 事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：tasks 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  data: {
    owner: 'Tasks.vue props.data 当前数据域（name 数据数组与 interface 请求合并来源）',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  retriable: {
    owner: '设计/种子旧字段，Tasks.vue 与 tasks.ts 均未读取 schema.retriable',
    reason: '是否可重试由行 status === canRetryStatusCode 决定，不虚报开关。',
  },
  loadingConfig: {
    owner: 'Amis 插件有 loadingConfig 控件，Vamis Tasks.vue 未读取 schema.loadingConfig',
    reason: 'loading 行使用 VamisSpinnerMark，不接受额外加载配置。',
  },
  disabled: {
    owner: 'Tasks.vue defineProps 声明 disabled 但模板与逻辑未消费（SchemaRenderer disabled 仅透传）',
    reason: '不虚报行/按钮禁用能力。',
  },
  'items[].*': {
    owner: 'Tasks.vue items 数组逐项读取 label/key/status/remark，整体由顶层 items（array custom JSON）编辑',
    reason: '行对象字段不拆为顶层属性；remark 可为 HTML 字符串或 schema 对象。',
  },
  'statusTextMap[].*': {
    owner: 'taskStatusText 读取 statusTextMap 数组下标，整体由顶层 statusTextMap（array custom JSON）编辑',
    reason: '数字数组项不拆为独立属性。',
  },
  'statusLabelMap[].*': {
    owner: 'taskStatusClass 读取 statusLabelMap 数组下标，整体由顶层 statusLabelMap（array custom JSON）编辑',
    reason: '字符串数组项不拆为独立属性。',
  },
  reload: {
    owner: 'Tasks.vue scoped API reload（action=reload 可命中组件），不是 onEvent 事件或顶层 schema 属性',
    reason: 'scoped API 通过组件注册提供，不建伪属性。',
  },
  getData: {
    owner: 'Tasks.vue scoped API getData，不是 onEvent 事件或顶层 schema 属性',
    reason: 'scoped API 通过组件注册提供，不建伪属性。',
  },
}

export const TASKS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'tasks',
  properties: TASKS_PROPERTIES,
  styles: TASKS_STYLES,
  events: TASKS_EVENTS,
}
