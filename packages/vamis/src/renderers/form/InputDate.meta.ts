import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createDateEvents, createDateProperties } from './date-properties'

export const INPUT_DATE_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export const INPUT_DATE_PROPERTIES: readonly ComponentPropertyContract[] = createDateProperties('InputDate')

export const INPUT_DATE_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_DATE_EVENTS: readonly ComponentEventContract[] = createDateEvents('InputDate')

export interface InputDateNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_DATE_NON_PROPERTY_FIELDS: Record<string, InputDateNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS 节点类型（input-date 及静态 alias input-datetime/input-time）',
    reason: '节点 type 同时决定 viewMode/placeholder/displayFormat 等 type 场景回退，不进入业务属性编辑。',
  },
  id: {
    owner: 'InputDate.vue makeApi 注册 scoped API 的标识（schema.id）',
    reason: '通用节点标识，由 SchemaRenderer/编辑器节点身份持有，不作为业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑；InputDate 组件的输入类名走 inputControlClassName/nativeInputClassName。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle',
    reason: '内联 style 作用于外层包裹节点，不是 InputDate 内部 themeCss 通道。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：InputDate.vue',
    reason: 'INPUT_DATE_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）',
    reason: 'InputDate.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_DATE_EVENTS（change/focus/blur + 3 宿主鼠标）',
    reason:
      'change 在 commit 写值前 runOnEvent（payload 含 value/[name]，无 nativeEvent，prevented 阻止写值）；focus/blur 在输入框 @focus/@blur 派发并带 context.nativeEvent；宿主鼠标由外层 .vamis-node 派发。',
  },
  timezone: {
    owner: '运行时未消费：InputDate.vue/core utils/input-date.ts 只读 utc 布尔',
    reason: '设计文档提及 timezone，但源码无 schema.timezone 读取；时区语义仅由 utc/本地显示实现，不虚报属性。',
  },
  showSeconds: {
    owner: '由 timeFormat/displayFormat 推导：inputDateTimeFormat 按格式中的 s 决定秒级精度',
    reason: '源码不读 schema.showSeconds，秒显示由 timeFormat/displayFormat 控制，不虚报属性。',
  },
  native: {
    owner: '运行时未消费：InputDate.vue 始终渲染自定义输入与日历面板',
    reason: '源码无 schema.native 分支，不虚报原生控件模式。',
  },
  strictMode: {
    owner: '运行时未消费：InputDate 值解析统一走 core input-date parse/filterDate',
    reason: '源码不读 schema.strictMode，不虚报该属性。',
  },
}

export const INPUT_DATE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-date',
  scenarioTypes: ['input-datetime', 'input-time'],
  properties: INPUT_DATE_PROPERTIES,
  styles: INPUT_DATE_STYLES,
  events: INPUT_DATE_EVENTS,
}
