import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

const INPUT_RICH_TEXT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputRichText.property.value', valueType: 'string', edit: 'auto' },
]

export const INPUT_RICH_TEXT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_RICH_TEXT_OWN_PROPERTIES,
])

export const INPUT_RICH_TEXT_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_RICH_TEXT_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('InputRichText')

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
    reason: '通用节点类名，由外观通用槽位编辑；控件内部固定 vamis-rich-text 类。',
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
    owner: '事件页 EventEditor + INPUT_RICH_TEXT_EVENTS（仅 3 宿主鼠标）',
    reason: '运行时无专有事件：只有 FormItem 外层 .vamis-node 的 click/mouseenter/mouseleave；Textarea v-model 写值不派发 onEvent.change。',
  },
  vendor: {
    owner: 'Amis 富文本引擎选择（tinymce/froala）；Vamis InputRichText.vue 未实现',
    reason: '设计文档明确精简非目标：仅多行 Textarea，不加载 TinyMCE/Froala；原值透传，不声明未消费属性。',
  },
  options: {
    owner: 'Amis tinymce/froala 工具栏 / 编辑器配置；Vamis 未接',
    reason: '工具栏/编辑器配置属于明确非目标边界，运行时未读取；不字符串化，不伪造 custom 编辑控件。',
  },
  receiver: {
    owner: 'Amis 图片上传接口；Vamis 未接上传',
    reason: '设计文档明确精简实现：无图片/视频/文件上传，运行时未读取，不声明未消费属性。',
  },
  videoReceiver: {
    owner: 'Amis 视频上传接口（仅 froala）；Vamis 未接',
    reason: '未实现富文本上传与视频插入，不声明未消费属性。',
  },
  fileField: {
    owner: 'Amis 上传文件字段名；Vamis 未接上传',
    reason: '未实现上传，不声明未消费属性。',
  },
  saveAsUbb: {
    owner: 'Amis 富文本 ubb 输出选项；Vamis 未实现',
    reason: '组件保存原始字符串，无 ubb 转换，不声明未消费属性。',
  },
  buttons: {
    owner: 'Amis froala 工具栏按钮列表；Vamis 未实现',
    reason: '精简 Textarea 无富文本工具栏，不声明未消费属性。',
  },
  borderMode: {
    owner: 'Amis 富文本边框模式；InputRichText.vue 未读取',
    reason: '当前 Textarea 固定皮肤，未实现 borderMode 分支，不虚报属性。',
  },
  readOnly: {
    owner: 'InputRichText.vue 未读取 schema.readOnly；仅消费 FormItem disabled',
    reason: '仅把 props.disabled 传给 Textarea；不声明未生效只读字段。',
  },
}

export const INPUT_RICH_TEXT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-rich-text',
  properties: INPUT_RICH_TEXT_PROPERTIES,
  styles: INPUT_RICH_TEXT_STYLES,
  events: INPUT_RICH_TEXT_EVENTS,
}
