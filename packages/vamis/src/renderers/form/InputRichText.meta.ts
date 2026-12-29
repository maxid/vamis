import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

const INPUT_RICH_TEXT_VENDOR_OPTIONS = ['tinymce', 'froala'] as const
const INPUT_RICH_TEXT_BORDER_OPTIONS = ['full', 'half', 'none'] as const

const INPUT_RICH_TEXT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputRichText.property.value', valueType: 'string', edit: 'auto' },
  {
    name: 'vendor',
    labelKey: 'InputRichText.property.vendor',
    valueType: 'string',
    edit: 'auto',
    options: INPUT_RICH_TEXT_VENDOR_OPTIONS.map((value) => ({
      labelKey: `InputRichText.property.vendor.option.${value}`,
      value,
    })),
  },
  { name: 'receiver', labelKey: 'InputRichText.property.receiver', valueType: 'object', edit: 'custom' },
  { name: 'videoReceiver', labelKey: 'InputRichText.property.videoReceiver', valueType: 'object', edit: 'custom' },
  { name: 'fileReceiver', labelKey: 'InputRichText.property.fileReceiver', valueType: 'object', edit: 'custom' },
  { name: 'fileField', labelKey: 'InputRichText.property.fileField', valueType: 'string', edit: 'auto' },
  {
    name: 'borderMode',
    labelKey: 'InputRichText.property.borderMode',
    valueType: 'string',
    edit: 'auto',
    options: INPUT_RICH_TEXT_BORDER_OPTIONS.map((value) => ({
      labelKey: `InputRichText.property.borderMode.option.${value}`,
      value,
    })),
  },
  { name: 'options', labelKey: 'InputRichText.property.options', valueType: 'object', edit: 'custom' },
  { name: 'buttons', labelKey: 'InputRichText.property.buttons', valueType: 'array', edit: 'custom' },
  { name: 'readOnly', labelKey: 'InputRichText.property.readOnly', valueType: 'boolean', edit: 'auto' },
]

export const INPUT_RICH_TEXT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_RICH_TEXT_OWN_PROPERTIES,
])

export const INPUT_RICH_TEXT_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_RICH_TEXT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: 'change',
    eventLabel: 'InputRichText.event.change',
    description: 'InputRichText.event.change.description',
    dataSchema: valueEventDataSchema('InputRichText', false),
  },
  ...createHostMouseEvents('InputRichText'),
]

export interface InputRichTextNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_RICH_TEXT_NON_PROPERTY_FIELDS: Record<string, InputRichTextNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS input-rich-text',
    reason: '节点 type 身份由通用渲染器注册体系持有，不进入属性编辑。',
  },
  id: {
    owner: 'SchemaRenderer 节点 id 与组件动作定位',
    reason: '通用节点标识，不作为 input-rich-text 业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与外观通用 className 槽位',
    reason: '通用节点类名，由外观通用槽位编辑；控件内部固定 vamis-rich-text-control 类。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle 与外观通用 style.* 槽位',
    reason: '内联样式作用于外层节点，不重复声明 style 对象。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：InputRichText.vue',
    reason: 'INPUT_RICH_TEXT_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue vamis-form-item 包装与通用节点 class',
    reason: 'InputRichText.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_RICH_TEXT_EVENTS（change + 3 宿主鼠标）',
    reason: 'change 由编辑器内容变化派发（value payload，无 nativeEvent；preventDefault 阻止写值），宿主鼠标由外层 .vamis-node 派发。',
  },
  saveAsUbb: {
    owner: 'Amis 6.13 文档属性表列出但运行时源码未消费（InputRichText.tsx 无引用）',
    reason: '不虚报未实现属性；文档列出 saveAsUbb 仅作原值透传，不进入属性面板与契约。',
  },
  'options.*': {
    owner: 'InputRichText.vue 将 options 整体传给 TinyMCE 配置 / Froala config（object custom JSON）',
    reason: '编辑器配置项较多，不拆内部键为顶层属性，仍由 options JSON 承载。',
  },
}

export const INPUT_RICH_TEXT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-rich-text',
  properties: INPUT_RICH_TEXT_PROPERTIES,
  styles: INPUT_RICH_TEXT_STYLES,
  events: INPUT_RICH_TEXT_EVENTS,
}
