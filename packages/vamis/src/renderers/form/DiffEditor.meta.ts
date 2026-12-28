import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const DIFF_EDITOR_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type DiffEditorEventName = (typeof DIFF_EDITOR_EVENT)[keyof typeof DIFF_EDITOR_EVENT]

const DIFF_EDITOR_SIZE_OPTIONS = ['sm', 'md', 'lg', 'xl', 'xxl', 'full'] as const
const DIFF_EDITOR_THEME_OPTIONS = ['vs', 'vs-dark', 'hc-black'] as const

const DIFF_EDITOR_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'diffValue', labelKey: 'DiffEditor.property.diffValue', valueType: 'string', edit: 'auto' },
  { name: 'language', labelKey: 'DiffEditor.property.language', valueType: 'string', edit: 'auto' },
  { name: 'options', labelKey: 'DiffEditor.property.options', valueType: 'object', edit: 'custom' },
  {
    name: 'editorTheme',
    labelKey: 'DiffEditor.property.editorTheme',
    valueType: 'string',
    edit: 'auto',
    options: DIFF_EDITOR_THEME_OPTIONS.map((value) => ({
      labelKey: `DiffEditor.property.editorTheme.option.${value}`,
      value,
    })),
  },
  {
    name: 'size',
    labelKey: 'DiffEditor.property.size',
    valueType: 'string',
    edit: 'auto',
    options: DIFF_EDITOR_SIZE_OPTIONS.map((value) => ({
      labelKey: `DiffEditor.property.size.option.${value}`,
      value,
    })),
  },
  { name: 'value', labelKey: 'DiffEditor.property.value', valueType: 'string', edit: 'auto' },
  { name: 'resetValue', labelKey: 'DiffEditor.property.resetValue', valueType: 'string', edit: 'auto' },
]

export const DIFF_EDITOR_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['size', 'placeholder'] }),
  DIFF_EDITOR_OWN_PROPERTIES,
])

export const DIFF_EDITOR_STYLES: readonly ComponentStyleContract[] = []

export const DIFF_EDITOR_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: DIFF_EDITOR_EVENT.change,
    eventLabel: 'DiffEditor.event.change',
    description: 'DiffEditor.event.change.description',
    dataSchema: valueEventDataSchema('DiffEditor'),
  },
  {
    eventName: DIFF_EDITOR_EVENT.focus,
    eventLabel: 'DiffEditor.event.focus',
    description: 'DiffEditor.event.focus.description',
    dataSchema: valueEventDataSchema('DiffEditor'),
  },
  {
    eventName: DIFF_EDITOR_EVENT.blur,
    eventLabel: 'DiffEditor.event.blur',
    description: 'DiffEditor.event.blur.description',
    dataSchema: valueEventDataSchema('DiffEditor'),
  },
  ...createHostMouseEvents('DiffEditor'),
]

export interface DiffEditorNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const DIFF_EDITOR_NON_PROPERTY_FIELDS: Record<string, DiffEditorNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS diff-editor',
    reason: '节点 type 身份由通用渲染器注册体系持有，不进入属性编辑。',
  },
  id: {
    owner: 'SchemaRenderer 节点 id 与组件动作定位',
    reason: '通用节点标识，不作为 diff-editor 业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与外观通用 className 槽位',
    reason: '通用节点类名，由外观通用槽位编辑；Monaco 容器使用固定 vamis-monaco 类。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle 与外观通用 style.* 槽位',
    reason: '内联样式作用于外层节点，Monaco 高度由 size 决定，不重复声明 style 对象。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：DiffEditor.vue',
    reason: 'DIFF_EDITOR_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue vamis-form-item 包装与通用节点 class',
    reason: 'DiffEditor.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + DIFF_EDITOR_EVENTS（change/focus/blur + 3 宿主鼠标）',
    reason: 'change/focus/blur 仅在右侧 modified 编辑器经 rendererApi.dispatch 真实派发；宿主鼠标由外层 .vamis-node 派发。',
  },
  placeholder: {
    owner: 'Amis DiffEditor 不渲染占位；DiffEditor.vue 未消费 schema.placeholder',
    reason: '左右两侧为 Monaco model，无输入占位 DOM；FormItem 通用 placeholder 片段不适用于本组件，不虚报属性。',
  },
  editorDidMount: {
    owner: '低层 mountDiffEditor / createDiffEditorSession 仅支持 opts.editorDidMount 回调',
    reason: 'Amis 6.13.0 DiffEditor.tsx 未声明也未透传 schema.editorDidMount（仅内部 handleEditorMounted），schema 层不接线、不虚报该字段；宿主直接调用低层 API 时才可传回调。',
  },
  intellisense: {
    owner: 'DiffEditor.vue 未读取 schema.intellisense',
    reason: 'mountDiffEditor 不接收 intellisense，schema 层不提供该配置，不虚报属性。',
  },
  allowFullscreen: {
    owner: 'DiffEditor.vue 无全屏按钮/全屏模式实现',
    reason: '运行时未实现全屏切换，不声明未消费属性。',
  },
  hideButtons: {
    owner: 'DiffEditor.vue 不渲染按钮区',
    reason: '运行时无按钮区，不声明未消费属性。',
  },
  readOnly: {
    owner: 'Amis DiffEditor 使用 disabled 只读；DiffEditor.vue 仅消费 props.disabled',
    reason: '运行时未读取 schema.readOnly/readonly，不声明未生效属性；只读请用 FormItem disabled（左侧始终只读）。',
  },
  theme: {
    owner: '文档根 .dark 类与 editorTheme',
    reason: 'DiffEditor.vue 未读取 schema.theme；editorTheme 未写时跟随文档浅色/深色，不虚报主题字段。',
  },
}

export const DIFF_EDITOR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'diff-editor',
  properties: DIFF_EDITOR_PROPERTIES,
  styles: DIFF_EDITOR_STYLES,
  events: DIFF_EDITOR_EVENTS,
}
