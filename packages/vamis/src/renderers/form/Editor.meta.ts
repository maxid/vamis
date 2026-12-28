import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const EDITOR_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type EditorEventName = (typeof EDITOR_EVENT)[keyof typeof EDITOR_EVENT]

const EDITOR_SIZE_OPTIONS = ['sm', 'md', 'lg', 'xl', 'xxl', 'full'] as const
const EDITOR_THEME_OPTIONS = ['vs', 'vs-dark', 'hc-black'] as const

const EDITOR_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'language', labelKey: 'Editor.property.language', valueType: 'string', edit: 'auto' },
  {
    name: 'size',
    labelKey: 'Editor.property.size',
    valueType: 'string',
    edit: 'auto',
    options: EDITOR_SIZE_OPTIONS.map((value) => ({
      labelKey: `Editor.property.size.option.${value}`,
      value,
    })),
  },
  { name: 'options', labelKey: 'Editor.property.options', valueType: 'object', edit: 'custom' },
  {
    name: 'editorTheme',
    labelKey: 'Editor.property.editorTheme',
    valueType: 'string',
    edit: 'auto',
    options: EDITOR_THEME_OPTIONS.map((value) => ({
      labelKey: `Editor.property.editorTheme.option.${value}`,
      value,
    })),
  },
  { name: 'allowFullscreen', labelKey: 'Editor.property.allowFullscreen', valueType: 'boolean', edit: 'auto' },
  { name: 'hideButtons', labelKey: 'Editor.property.hideButtons', valueType: 'boolean', edit: 'auto' },
  {
    name: 'intellisense',
    labelKey: 'Editor.property.intellisense',
    descriptionKey: 'Editor.property.intellisense.description',
    valueType: 'boolean',
    accepts: ['schema'],
    edit: 'custom',
  },
  {
    name: 'editorDidMount',
    labelKey: 'Editor.property.editorDidMount',
    descriptionKey: 'Editor.property.editorDidMount.description',
    valueType: 'string',
    edit: 'custom',
  },
  { name: 'value', labelKey: 'Editor.property.value', valueType: 'string', edit: 'auto' },
  { name: 'resetValue', labelKey: 'Editor.property.resetValue', valueType: 'string', edit: 'auto' },
]

export const EDITOR_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['size'] }),
  EDITOR_OWN_PROPERTIES,
])

export const EDITOR_STYLES: readonly ComponentStyleContract[] = []

export const EDITOR_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: EDITOR_EVENT.change,
    eventLabel: 'Editor.event.change',
    description: 'Editor.event.change.description',
    dataSchema: valueEventDataSchema('Editor'),
  },
  {
    eventName: EDITOR_EVENT.focus,
    eventLabel: 'Editor.event.focus',
    description: 'Editor.event.focus.description',
    dataSchema: valueEventDataSchema('Editor'),
  },
  {
    eventName: EDITOR_EVENT.blur,
    eventLabel: 'Editor.event.blur',
    description: 'Editor.event.blur.description',
    dataSchema: valueEventDataSchema('Editor'),
  },
  ...createHostMouseEvents('Editor'),
]

export interface EditorNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const EDITOR_NON_PROPERTY_FIELDS: Record<string, EditorNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS editor 与 *-editor 别名',
    reason: '节点 type 身份由通用渲染器注册体系持有；js-editor/ts-editor 等语言别名只决定默认 language，不进入属性编辑。',
  },
  id: {
    owner: 'SchemaRenderer 节点 id 与 editorDidMount 诊断 detail',
    reason: '通用节点标识，用于组件动作定位与诊断上下文，不作为 editor 业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与外观通用 className 槽位',
    reason: '通用节点类名，不在 Editor.vue 内拼装主题类；由外观通用槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle 与外观通用 style.* 槽位',
    reason: '内联样式作用于外层节点，Monaco 高度由 size 决定，不重复声明 style 对象。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：Editor.vue',
    reason: 'EDITOR_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue vamis-form-item 包装与通用节点 class',
    reason: 'Editor.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + EDITOR_EVENTS（change/focus/blur + 3 宿主鼠标）',
    reason: 'change/focus/blur 经 rendererApi.dispatch 在 Monaco 内容/焦点回调真实派发；宿主鼠标由外层 .vamis-node 派发。',
  },
  readOnly: {
    owner: 'Amis Editor 使用 disabled 只读；Editor.vue 仅消费 props.disabled',
    reason: '运行时未读取 schema.readOnly/readonly，不声明未生效属性；只读请用 FormItem disabled。',
  },
  theme: {
    owner: '文档根 .dark 类与 editorTheme',
    reason: 'Editor.vue 未读取 schema.theme；editorTheme 未写时跟随文档浅色/深色，不虚报主题字段。',
  },
}

export const EDITOR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'editor',
  properties: EDITOR_PROPERTIES,
  styles: EDITOR_STYLES,
  events: EDITOR_EVENTS,
}
