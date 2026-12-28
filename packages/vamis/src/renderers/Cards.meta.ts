import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { CARDS_PROPERTIES } from './display-card-properties'
export { CARDS_PROPERTIES }

export const CARDS_EVENT = {
  selected: 'selected',
  selectedChange: 'selectedChange',
  rowClick: 'rowClick',
  orderChange: 'orderChange',
  quickEditSubmit: 'quickEditSubmit',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CardsEventName = (typeof CARDS_EVENT)[keyof typeof CARDS_EVENT]

export const CARDS_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'Cards.style.baseControlClassName',
    states: ['default', 'hover', 'active'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'Cards.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'Cards.style.selector.child', selector: '.vamis-node' },
    ],
  },
]

function cardsSelectedSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Cards.event.data.data',
          properties: {
            selectItems: { type: 'array', title: 'Cards.event.data.selectItems' },
            unSelectItems: { type: 'array', title: 'Cards.event.data.unSelectItems' },
          },
        },
      },
    },
  ]
}

function cardsSelectedChangeSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Cards.event.data.data',
          properties: {
            item: { type: 'object', title: 'Cards.event.data.item' },
          },
        },
      },
    },
  ]
}

function cardsRowClickSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Cards.event.data.data',
          properties: {
            item: { type: 'object', title: 'Cards.event.data.item' },
            index: { type: 'number', title: 'Cards.event.data.index' },
          },
        },
        context: {
          type: 'object',
          title: 'Cards.event.data.context',
          properties: {
            nativeEvent: { type: 'object', title: 'Cards.event.data.nativeEvent' },
          },
        },
      },
    },
  ]
}

function cardsOrderChangeSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Cards.event.data.data',
          properties: {
            movedItems: { type: 'array', title: 'Cards.event.data.movedItems' },
          },
        },
      },
    },
  ]
}

function cardsQuickEditSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Cards.event.data.data',
          properties: {
            rows: { type: 'array', title: 'Cards.event.data.rows' },
            rowsDiff: { type: 'array', title: 'Cards.event.data.rowsDiff' },
            rowsOrigin: { type: 'array', title: 'Cards.event.data.rowsOrigin' },
            indexes: { type: 'array', title: 'Cards.event.data.indexes' },
            unModifiedItems: { type: 'array', title: 'Cards.event.data.unModifiedItems' },
          },
        },
      },
    },
  ]
}

export const CARDS_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CARDS_EVENT.selected,
    eventLabel: 'Cards.event.selected',
    description: 'Cards.event.selected.description',
    dataSchema: cardsSelectedSchema(),
  },
  {
    eventName: CARDS_EVENT.selectedChange,
    eventLabel: 'Cards.event.selectedChange',
    description: 'Cards.event.selectedChange.description',
    dataSchema: cardsSelectedChangeSchema(),
  },
  {
    eventName: CARDS_EVENT.rowClick,
    eventLabel: 'Cards.event.rowClick',
    description: 'Cards.event.rowClick.description',
    dataSchema: cardsRowClickSchema(),
  },
  {
    eventName: CARDS_EVENT.orderChange,
    eventLabel: 'Cards.event.orderChange',
    description: 'Cards.event.orderChange.description',
    dataSchema: cardsOrderChangeSchema(),
  },
  {
    eventName: CARDS_EVENT.quickEditSubmit,
    eventLabel: 'Cards.event.quickEditSubmit',
    description: 'Cards.event.quickEditSubmit.description',
    dataSchema: cardsQuickEditSchema(),
  },
  ...createHostMouseEvents('Cards'),
]

export const CARDS_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'select',
    actionLabel: 'Cards.action.select',
    description: 'Cards.action.select.description',
  },
  {
    actionType: 'selectAll',
    actionLabel: 'Cards.action.selectAll',
    description: 'Cards.action.selectAll.description',
  },
  {
    actionType: 'clearAll',
    actionLabel: 'Cards.action.clearAll',
    description: 'Cards.action.clearAll.description',
  },
  {
    actionType: 'initDrag',
    actionLabel: 'Cards.action.initDrag',
    description: 'Cards.action.initDrag.description',
  },
  {
    actionType: 'cancelDrag',
    actionLabel: 'Cards.action.cancelDrag',
    description: 'Cards.action.cancelDrag.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'Cards.action.setValue',
    description: 'Cards.action.setValue.description',
  },
  {
    actionType: 'submitQuickEdit',
    actionLabel: 'Cards.action.submitQuickEdit',
    description: 'Cards.action.submitQuickEdit.description',
  },
]

export interface CardsNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CARDS_NON_PROPERTY_FIELDS: Record<string, CardsNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS cards',
    reason: '节点 type 保持 cards。',
  },
  id: {
    owner: 'SchemaRenderer nodeId / Cards.vue cardsApi.id',
    reason: '组件 id 用于动作 componentId 定位（select/selectAll 等），由节点通用 id 承载。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass（Cards.vue 根 div 未消费 schema.className）',
    reason: '通用节点 class 由外观通用 className 槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle（Cards.vue 未消费 schema.style）',
    reason: '通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: 'CARDS_STYLES baseControlClassName 区域与 Cards.vue useCustomStyle 注入',
    reason: 'themeCss 控制键由对应 contract-style 区域编辑，不建顶层字符串属性。',
  },
  wrapperCustomStyle: {
    owner: 'Cards.vue useCustomStyle wrapperClass 挂 .vamis-cards-wrap 根 + CSS 注入',
    reason: 'wrapperCustomStyle 由契约 selector 槽位编辑并随 Schema 深等保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + CARDS_EVENTS（selected/selectedChange/rowClick/orderChange/quickEditSubmit + 3 宿主鼠标）',
    reason: '5 个专有事件由 Cards.vue eventCtx/runOnEvent 真实派发；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发。',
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
    owner: '运行时未消费 schema.defaultValue：cards 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  data: {
    owner: 'core table2Source 的静态 rows 兜底（source 命中为空时读取 rec.data）',
    reason: '数据主入口是 source/card 组合；data 为 table2Source 通用兜底，不是 cards 专有编辑属性。',
  },
  itemCheckableOn: {
    owner: 'Vamis Cards.vue 未消费 schema.itemCheckableOn',
    reason: '逐项可勾选表达式尚未实现，不虚报能力。',
  },
  itemDraggableOn: {
    owner: 'Vamis Cards.vue 未消费 schema.itemDraggableOn',
    reason: '逐项可拖拽表达式尚未实现，不虚报能力。',
  },
  valueField: {
    owner: 'Vamis Cards.vue 未消费 schema.valueField（选中态以整行对象维护）',
    reason: '不虚报值字段能力。',
  },
  showHeader: {
    owner: 'Vamis Cards.vue 未消费 schema.showHeader（header 有节点即渲染）',
    reason: '不虚报显示开关。',
  },
  showFooter: {
    owner: 'Vamis Cards.vue 未消费 schema.showFooter（footer 有节点即渲染）',
    reason: '不虚报显示开关。',
  },
  affixHeader: {
    owner: 'Vamis Cards.vue 未消费 schema.affixHeader',
    reason: '不虚报固顶能力。',
  },
  affixFooter: {
    owner: 'Vamis Cards.vue 未消费 schema.affixFooter',
    reason: '不虚报固底能力。',
  },
  'card.*': {
    owner: 'cardsCardSchema 读取 schema.card 作为每项 card Schema；嵌套字段由 Card 契约消费',
    reason: '卡片模板作为顶层 card（object custom JSON）整体编辑。',
  },
  'header.*': {
    owner: 'cardsHeader 读取 schema.header 作为 Schema 节点集合；嵌套字段归对应渲染器',
    reason: '区域节点作为顶层 header（schema custom JSON）整体编辑。',
  },
  'footer.*': {
    owner: 'cardsFooter 读取 schema.footer 作为 Schema 节点集合；嵌套字段归对应渲染器',
    reason: '区域节点作为顶层 footer（schema custom JSON）整体编辑。',
  },
}

export const CARDS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'cards',
  properties: CARDS_PROPERTIES,
  styles: CARDS_STYLES,
  events: CARDS_EVENTS,
  actions: CARDS_ACTIONS,
}
