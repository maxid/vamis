import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { valueEventDataSchema } from '../host-mouse-events'
import { CALENDAR_PROPERTIES } from '../display-chart-properties'
export { CALENDAR_PROPERTIES }

export const CALENDAR_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CalendarEventName = (typeof CALENDAR_EVENT)[keyof typeof CALENDAR_EVENT]

export const CALENDAR_STYLES: readonly ComponentStyleContract[] = []

export const CALENDAR_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CALENDAR_EVENT.change,
    eventLabel: 'Calendar.event.change',
    description: 'Calendar.event.change.description',
    dataSchema: valueEventDataSchema('Calendar', false),
  },
  {
    eventName: CALENDAR_EVENT.click,
    eventLabel: 'Calendar.event.click',
    description: 'Calendar.event.click.description',
    defaultShow: true,
    dataSchema: valueEventDataSchema('Calendar', true),
  },
  {
    eventName: CALENDAR_EVENT.mouseenter,
    eventLabel: 'Calendar.event.mouseenter',
    description: 'Calendar.event.mouseenter.description',
    dataSchema: valueEventDataSchema('Calendar', true),
  },
  {
    eventName: CALENDAR_EVENT.mouseleave,
    eventLabel: 'Calendar.event.mouseleave',
    description: 'Calendar.event.mouseleave.description',
    dataSchema: valueEventDataSchema('Calendar', true),
  },
]

export const CALENDAR_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'clear',
    actionLabel: 'Calendar.action.clear',
    description: 'Calendar.action.clear.description',
  },
  {
    actionType: 'reset',
    actionLabel: 'Calendar.action.reset',
    description: 'Calendar.action.reset.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'Calendar.action.setValue',
    description: 'Calendar.action.setValue.description',
  },
]

export interface CalendarNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CALENDAR_NON_PROPERTY_FIELDS: Record<string, CalendarNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS calendar',
    reason: '节点 type 保持 calendar，是 Amis Calendar 的 canonical 类型。',
  },
  id: {
    owner: 'Calendar.vue scoped API 注册与 SchemaRenderer nodeId',
    reason: '通用节点标识，Calendar.vue 仅用于 API 注册，不进入业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: '通用节点 class 由外观通用槽位编辑；Calendar.vue 不自行消费顶层 className。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle',
    reason: '内联 style 落外层宿主节点，由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Calendar.vue 与 calendar/* 子件均未调用 useCustomStyle',
    reason: 'CALENDAR_STYLES 显式 []，不伪造 Amis 主题区域；日程色走 scheduleClassNames / className。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Calendar.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + CALENDAR_EVENTS（change/click/mouseenter/mouseleave 自派）与 CALENDAR_ACTIONS',
    reason:
      '4 个事件由 Calendar.vue dispatchDateEvent 派发（change 无 nativeEvent，click/mouseenter/mouseleave 带原生事件），prevented 语义由 runOnEvent 处理；actions 由 scoped doAction 的 clear/reset/setValue 消费。',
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
    owner: '运行时未消费 schema.defaultValue：calendarRawValue 仅读 value/name',
    reason: '不虚报默认值属性，面板以 value / name 表达初值来源。',
  },
  embed: {
    owner: 'Amis Calendar 继承 InputDate 的 embed；Vamis Calendar.vue 不读取',
    reason: 'Vamis calendar 始终以内嵌日历面板渲染，不声明未消费的 embed 开关。',
  },
  'schedules.*': {
    owner: 'schedules 数组元素（startTime/endTime/content/className）由 core calendarSchedules / eventsOnDay 消费',
    reason: '嵌套日程项整体经 schedules JSON 编辑，不建顶层重复键。',
  },
  'scheduleAction.*': {
    owner: 'scheduleAction 对象经 calendarScheduleAction 消费；缺省为 translate 化的日程 Dialog',
    reason: '复杂 SchemaNode 以 custom 只读卡展示源码入口，不字符串化、不拆嵌套字段。',
  },
  'todayActiveStyle.*': {
    owner: 'todayActiveStyle 对象整体交给 DateCalendarPanel applyTodayStyle 生成 inline style',
    reason: '样式记录作为整体 JSON custom 编辑，不拆顶层键。',
  },
}

export const CALENDAR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'calendar',
  properties: CALENDAR_PROPERTIES,
  styles: CALENDAR_STYLES,
  events: CALENDAR_EVENTS,
  actions: CALENDAR_ACTIONS,
}
