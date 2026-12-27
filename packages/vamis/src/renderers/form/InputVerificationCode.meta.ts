import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const INPUT_VERIFICATION_CODE_EVENT = {
  change: 'change',
  finish: 'finish',
} as const

const INPUT_VERIFICATION_CODE_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputVerificationCode.property.value', descriptionKey: 'InputVerificationCode.property.value.hint', valueType: 'string', edit: 'auto' },
  { name: 'length', labelKey: 'InputVerificationCode.property.length', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'masked', labelKey: 'InputVerificationCode.property.masked', valueType: 'boolean', edit: 'auto' },
  { name: 'readOnly', labelKey: 'InputVerificationCode.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'separator', labelKey: 'InputVerificationCode.property.separator', valueType: 'string', edit: 'custom' },
  { name: 'resetValue', labelKey: 'InputVerificationCode.property.resetValue', valueType: 'string', edit: 'auto' },
]

export const INPUT_VERIFICATION_CODE_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  INPUT_VERIFICATION_CODE_OWN_PROPERTIES,
])

export const INPUT_VERIFICATION_CODE_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_VERIFICATION_CODE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_VERIFICATION_CODE_EVENT.change,
    eventLabel: 'InputVerificationCode.event.change',
    description: 'InputVerificationCode.event.change.description',
    dataSchema: valueEventDataSchema('InputVerificationCode', false),
  },
  {
    eventName: INPUT_VERIFICATION_CODE_EVENT.finish,
    eventLabel: 'InputVerificationCode.event.finish',
    description: 'InputVerificationCode.event.finish.description',
    dataSchema: valueEventDataSchema('InputVerificationCode', false),
  },
  ...createHostMouseEvents('InputVerificationCode'),
]

export interface InputVerificationCodeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_VERIFICATION_CODE_NON_PROPERTY_FIELDS: Record<string, InputVerificationCodeNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有，不进入业务属性编辑。' },
  placeholder: { owner: '无运行时消费：InputVerificationCode.vue 不读 schema.placeholder', reason: '分格输入框不渲染占位提示，按 G4 适用子集剔除 placeholder。' },
  gap: { owner: '种子目录提及但运行时不消费：InputVerificationCode.vue 无 schema.gap 读取', reason: '格子间距由通用样式类承担，不虚报顶层 gap 属性。' },
  readonly: { owner: '未消费的小写别名：InputVerificationCode.vue readOnly 只读 readOnly', reason: 'SFC 仅判断 schema.readOnly === true，统一用 readOnly 编辑。' },
  maxLength: { owner: '非本组件字段：格数由 length 控制，输入按 slice(0, length) 截断', reason: 'SFC 不读 schema.maxLength，避免与 length 语义重复。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用 class 由外观通用 className 槽位编辑；Input 格元素类为固定 vamis-verification-code__input。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputVerificationCode.vue', reason: 'INPUT_VERIFICATION_CODE_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputVerificationCode.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_VERIFICATION_CODE_EVENTS（change/finish + 3 宿主鼠标）', reason: '仅 commitText 调用 emitEvent（line 78 runOnEvent）：先 change，值与 name 相同则跳过；change prevented 不写值不移动焦点；写入后下一拍移动焦点到首个空格，填满（nextChars.every(Boolean)）再发 finish 并 blur 末格。focus/blur 不派发组件事件。doAction clear/reset/setValue 直接 fieldApi.setValue 不派 change/finish（与 Rating/Range 的 doAction 走 emitChange 不同）。context 均无 nativeEvent；内层格 click 只 preventDefault 不 stop，冒泡到外层 .vamis-node 触发宿主 click。' },
}

export const INPUT_VERIFICATION_CODE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-verification-code',
  properties: INPUT_VERIFICATION_CODE_PROPERTIES,
  styles: INPUT_VERIFICATION_CODE_STYLES,
  events: INPUT_VERIFICATION_CODE_EVENTS,
}
