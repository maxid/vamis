import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

export const INPUT_EXCEL_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type InputExcelEventName = (typeof INPUT_EXCEL_EVENT)[keyof typeof INPUT_EXCEL_EVENT]

const INPUT_EXCEL_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputExcel.property.value', valueType: 'string', edit: 'auto' },
  { name: 'resetValue', labelKey: 'InputExcel.property.resetValue', valueType: 'string', edit: 'auto' },
  { name: 'allSheets', labelKey: 'InputExcel.property.allSheets', valueType: 'boolean', edit: 'auto' },
  {
    name: 'parseMode',
    labelKey: 'InputExcel.property.parseMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputExcel.property.parseMode.option.object', value: 'object' },
      { labelKey: 'InputExcel.property.parseMode.option.array', value: 'array' },
    ],
  },
  {
    name: 'includeEmpty',
    labelKey: 'InputExcel.property.includeEmpty',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'plainText',
    labelKey: 'InputExcel.property.plainText',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'parseImage', labelKey: 'InputExcel.property.parseImage', valueType: 'boolean', edit: 'auto' },
  {
    name: 'imageDataURI',
    labelKey: 'InputExcel.property.imageDataURI',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'maxLength',
    labelKey: 'InputExcel.property.maxLength',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'multiple', labelKey: 'InputExcel.property.multiple', valueType: 'boolean', edit: 'auto' },
]

export const INPUT_EXCEL_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_EXCEL_OWN_PROPERTIES,
])

export const INPUT_EXCEL_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_EXCEL_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_EXCEL_EVENT.change,
    eventLabel: 'InputExcel.event.change',
    description: 'InputExcel.event.change.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'InputExcel.event.data.data',
            properties: {
              value: { title: 'InputExcel.event.data.value' },
            },
          },
        },
      },
    ],
  },
  ...createHostMouseEvents('InputExcel'),
]

export const INPUT_EXCEL_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'clear',
    actionLabel: 'InputExcel.action.clear',
    description: 'InputExcel.action.clear.description',
  },
  {
    actionType: 'reset',
    actionLabel: 'InputExcel.action.reset',
    description: 'InputExcel.action.reset.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'InputExcel.action.setValue',
    description: 'InputExcel.action.setValue.description',
  },
]

export interface InputExcelNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_EXCEL_NON_PROPERTY_FIELDS: Record<string, InputExcelNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS input-excel',
    reason: '节点 type 由通用渲染器注册体系持有，不进入属性编辑。',
  },
  id: {
    owner: 'InputExcel.vue makeApi 注册 scoped API 的 id',
    reason: '通用节点标识，用于组件动作定位，不作为 input-excel 业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与外观通用 className 槽位',
    reason: '通用节点类名，由外观通用槽位编辑；组件自身固定 vamis-excel-control 类。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle 与外观通用 style.* 槽位',
    reason: '内联样式作用于外层节点，不重复声明 style 对象。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：InputExcel.vue',
    reason: 'INPUT_EXCEL_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue vamis-form-item 包装与通用节点 class',
    reason: 'InputExcel.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_EXCEL_EVENTS（change + 3 宿主鼠标）',
    reason: 'change 由 InputExcel.vue emitEvent 真实派发；宿主鼠标由外层 .vamis-node 派发。',
  },
  accept: {
    owner: 'InputExcel.vue 固定 accept=".xlsx,.xls" 与后缀校验',
    reason: '组件未读取 schema.accept，文件类型在 processExcelFile 中固定为主流 Excel 后缀，不虚报可配置。',
  },
  fileField: {
    owner: 'InputExcel 上传/解析为前端本地解析，不发上传接口',
    reason: 'InputExcel.vue 未读取 schema.fileField，不声明未消费字段。',
  },
}

export const INPUT_EXCEL_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-excel',
  properties: INPUT_EXCEL_PROPERTIES,
  styles: INPUT_EXCEL_STYLES,
  events: INPUT_EXCEL_EVENTS,
  actions: INPUT_EXCEL_ACTIONS,
}
