import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createDateEvents, createDateProperties } from './date-properties'

export const INPUT_QUARTER_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const INPUT_QUARTER_PROPERTIES: readonly ComponentPropertyContract[] = createDateProperties('InputQuarter')

export const INPUT_QUARTER_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_QUARTER_EVENTS: readonly ComponentEventContract[] = createDateEvents('InputQuarter')

export interface InputQuarterNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_QUARTER_NON_PROPERTY_FIELDS: Record<string, InputQuarterNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS 节点类型（input-quarter）',
    reason: '节点 type 决定 viewMode=quarters、placeholder 与 displayFormat 默认，不进入业务属性编辑。',
  },
  id: { owner: 'InputDate.vue makeApi 注册 scoped API 的标识', reason: '通用节点标识，不作为业务属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: '通用节点 class 由外观通用 className 槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹节点。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputDate.vue', reason: 'INPUT_QUARTER_STYLES 显式 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputDate.vue 不调用 useCustomStyle 注入 wrapperCustomStyle。' },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_QUARTER_EVENTS（change/focus/blur + 3 宿主鼠标）',
    reason: 'change 在写值前派发且 prevented 阻止写值；focus/blur 带 context.nativeEvent；宿主鼠标由外层 .vamis-node 派发。',
  },
  timezone: { owner: '运行时未消费：只读 utc 布尔', reason: '源码无 schema.timezone 读取，不虚报属性。' },
  showSeconds: { owner: '由 timeFormat/displayFormat 推导', reason: '源码不读 schema.showSeconds。' },
  native: { owner: '运行时未消费：始终渲染自定义输入与日历面板', reason: '源码无 schema.native 分支。' },
  strictMode: { owner: '运行时未消费：值解析统一走 core input-date', reason: '源码不读 schema.strictMode。' },
}

export const INPUT_QUARTER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-quarter',
  properties: INPUT_QUARTER_PROPERTIES,
  styles: INPUT_QUARTER_STYLES,
  events: INPUT_QUARTER_EVENTS,
}
