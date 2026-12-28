import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { LIST_PROPERTIES } from './display-card-properties'
export { LIST_PROPERTIES }

export const LIST_EVENT = {
  itemClick: 'itemClick',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ListEventName = (typeof LIST_EVENT)[keyof typeof LIST_EVENT]

export const LIST_STYLES: readonly ComponentStyleContract[] = []

function listItemClickSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'List.event.data.data',
          properties: {
            item: {
              type: 'object',
              title: 'List.event.data.item',
              properties: {
                data: { type: 'object', title: 'List.event.data.itemData' },
                index: { type: 'number', title: 'List.event.data.itemIndex' },
              },
            },
            index: { type: 'number', title: 'List.event.data.index' },
          },
        },
        context: {
          type: 'object',
          title: 'List.event.data.context',
          properties: {
            nativeEvent: { type: 'object', title: 'List.event.data.nativeEvent' },
          },
        },
      },
    },
  ]
}

export const LIST_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: LIST_EVENT.itemClick,
    eventLabel: 'List.event.itemClick',
    description: 'List.event.itemClick.description',
    defaultShow: true,
    dataSchema: listItemClickSchema(),
  },
  ...createHostMouseEvents('List'),
]

export const LIST_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'select',
    actionLabel: 'List.action.select',
    description: 'List.action.select.description',
  },
  {
    actionType: 'selectAll',
    actionLabel: 'List.action.selectAll',
    description: 'List.action.selectAll.description',
  },
  {
    actionType: 'clearAll',
    actionLabel: 'List.action.clearAll',
    description: 'List.action.clearAll.description',
  },
  {
    actionType: 'initDrag',
    actionLabel: 'List.action.initDrag',
    description: 'List.action.initDrag.description',
  },
  {
    actionType: 'cancelDrag',
    actionLabel: 'List.action.cancelDrag',
    description: 'List.action.cancelDrag.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'List.action.setValue',
    description: 'List.action.setValue.description',
  },
  {
    actionType: 'submitQuickEdit',
    actionLabel: 'List.action.submitQuickEdit',
    description: 'List.action.submitQuickEdit.description',
  },
]

export interface ListNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const LIST_NON_PROPERTY_FIELDS: Record<string, ListNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS list',
    reason: '节点 type 保持 list。',
  },
  id: {
    owner: 'SchemaRenderer nodeId / List.vue listApi.id',
    reason: '组件 id 用于动作 componentId 定位（select/selectAll 等），由节点通用 id 承载。',
  },
  className: {
    owner: 'List.vue 根 div[data-vamis-list] :class="[schema.className, ...]" 与 SchemaRenderer 外层 nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑（根节点与 .vamis-node 同时消费）。',
  },
  style: {
    owner: 'List.vue 根 div :style="schema.style" 与 SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑，未调用 useCustomStyle。',
  },
  themeCss: {
    owner: '无运行时挂载：List.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'LIST_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：List.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + LIST_EVENTS（itemClick 自派 + 3 宿主鼠标）',
    reason: 'itemClick 仅在 onEvent.itemClick.actions 非空时由 emitItemClick → runOnEvent 派发（payload 合并行数据 + index + item，带原生事件）；click/mouseenter/mouseleave 由外层 .vamis-node 派发。',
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
    owner: '运行时未消费 schema.defaultValue：list 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  data: {
    owner: 'core table2Source 的静态 rows 兜底（rec.value/source/name 全缺省时读取 rec.data）',
    reason: '数据主入口是 source/value/name（eachList）；data 为 table2Source 通用兜底，不单列为 list 属性。',
  },
  hideCheckToggler: {
    owner: 'Vamis List.vue 未消费 schema.hideCheckToggler（selectable 即渲染勾选框）',
    reason: '不虚报隐藏勾选框能力。',
  },
  draggable: {
    owner: 'Vamis List.vue 拖拽由 scoped doAction initDrag/cancelDrag 内部状态控制，不读取 schema.draggable',
    reason: '不虚报 schema 级拖拽开关。',
  },
  size: {
    owner: 'Vamis List.vue 未消费 schema.size',
    reason: '不虚报尺寸枚举。',
  },
  'listItem.*': {
    owner: 'List.vue 读取 schema.listItem 作为单行 Schema，传给 SchemaRenderer 渲染 type list-item（rest/ListItem.vue）',
    reason: '单项模板由顶层 listItem（schema custom JSON）整体编辑，嵌套字段归 ListItem 渲染器。',
  },
  'value[].*': {
    owner: 'List.vue rows 经 eachList(value) 读取对象数组或对象映射；行字段由 listItem 渲染',
    reason: '列表数据作为顶层 value（array custom JSON）整体编辑。',
  },
  'header.*': {
    owner: 'List.vue headerNodes 把 schema.header 节点经 SchemaRenderer 渲染',
    reason: '区域节点作为顶层 header（schema custom JSON）整体编辑。',
  },
  'footer.*': {
    owner: 'List.vue footerNodes 把 schema.footer 节点经 SchemaRenderer 渲染',
    reason: '区域节点作为顶层 footer（schema custom JSON）整体编辑。',
  },
  'itemAction.*': {
    owner: 'List.vue onRowClick 把 schema.itemAction 交给 runHostAction',
    reason: '整行点击动作作为顶层 itemAction（schema custom 只读源码卡）整体维护。',
  },
}

export const LIST_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'list',
  properties: LIST_PROPERTIES,
  styles: LIST_STYLES,
  events: LIST_EVENTS,
  actions: LIST_ACTIONS,
}
