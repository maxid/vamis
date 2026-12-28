import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createDateEvents, createDateProperties } from './date-properties'

export const INPUT_YEAR_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const INPUT_YEAR_PROPERTIES: readonly ComponentPropertyContract[] = createDateProperties('InputYear')

export const INPUT_YEAR_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_YEAR_EVENTS: readonly ComponentEventContract[] = createDateEvents('InputYear')

export interface InputYearNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_YEAR_NON_PROPERTY_FIELDS: Record<string, InputYearNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS 节点类型（input-year）',
    reason: '节点 type 决定 viewMode=years、placeholder 与 displayFormat 默认，不进入业务属性编辑。',
  },
  id: { owner: 'InputDate.vue makeApi 注册 scoped API 的标识', reason: '通用节点标识，不作为业务属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: '通用节点 class 由外观通用 className 槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹节点。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputDate.vue', reason: 'INPUT_YEAR_STYLES 显式 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputDate.vue 不调用 useCustomStyle 注入 wrapperCustomStyle。' },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_YEAR_EVENTS（change/focus/blur + 3 宿主鼠标）',
    reason: 'change 在写值前派发且 prevented 阻止写值；focus/blur 带 context.nativeEvent；宿主鼠标由外层 .vamis-node 派发。',
  },
  timezone: { owner: '运行时未消费：只读 utc 布尔', reason: '源码无 schema.timezone 读取，不虚报属性。' },
  showSeconds: { owner: '由 timeFormat/displayFormat 推导', reason: '源码不读 schema.showSeconds。' },
  native: { owner: '运行时未消费：始终渲染自定义输入与日历面板', reason: '源码无 schema.native 分支。' },
  strictMode: { owner: '运行时未消费：值解析统一走 core input-date', reason: '源码不读 schema.strictMode。' },
  min: {
    owner: '运行时未消费：InputDate.vue 只读 minDate/maxDate，不读顶层 min',
    reason: 'Amis 旧文档/种子提到的 min/max 不是 Vamis SFC 的读取字段，边界统一用 minDate/maxDate，不虚报属性。',
  },
  max: {
    owner: '运行时未消费：InputDate.vue 只读 minDate/maxDate，不读顶层 max',
    reason: 'Amis 旧文档/种子提到的 min/max 不是 Vamis SFC 的读取字段，边界统一用 minDate/maxDate，不虚报属性。',
  },
}

export const INPUT_YEAR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-year',
  properties: INPUT_YEAR_PROPERTIES,
  styles: INPUT_YEAR_STYLES,
  events: INPUT_YEAR_EVENTS,
}
