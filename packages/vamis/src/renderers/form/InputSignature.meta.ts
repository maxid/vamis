import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const INPUT_SIGNATURE_EVENT = {
  change: 'change',
} as const

const INPUT_SIGNATURE_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputSignature.property.value', valueType: 'string', edit: 'auto' },
  { name: 'width', labelKey: 'InputSignature.property.width', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'height', labelKey: 'InputSignature.property.height', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'color', labelKey: 'InputSignature.property.color', valueType: 'string', edit: 'auto' },
  { name: 'bgColor', labelKey: 'InputSignature.property.bgColor', valueType: 'string', edit: 'auto' },
  { name: 'embed', labelKey: 'InputSignature.property.embed', valueType: 'boolean', edit: 'auto' },
  { name: 'readOnly', labelKey: 'InputSignature.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'clearBtnLabel', labelKey: 'InputSignature.property.clearBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'clearBtnIcon', labelKey: 'InputSignature.property.clearBtnIcon', valueType: 'string', edit: 'auto' },
  { name: 'undoBtnLabel', labelKey: 'InputSignature.property.undoBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'undoBtnIcon', labelKey: 'InputSignature.property.undoBtnIcon', valueType: 'string', edit: 'auto' },
  { name: 'confirmBtnLabel', labelKey: 'InputSignature.property.confirmBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'confirmBtnIcon', labelKey: 'InputSignature.property.confirmBtnIcon', valueType: 'string', edit: 'auto' },
  { name: 'embedConfirmLabel', labelKey: 'InputSignature.property.embedConfirmLabel', valueType: 'string', edit: 'auto' },
  { name: 'embedConfirmIcon', labelKey: 'InputSignature.property.embedConfirmIcon', valueType: 'string', edit: 'auto' },
  { name: 'ebmedCancelLabel', labelKey: 'InputSignature.property.ebmedCancelLabel', valueType: 'string', edit: 'auto' },
  { name: 'ebmedCancelIcon', labelKey: 'InputSignature.property.ebmedCancelIcon', valueType: 'string', edit: 'auto' },
  { name: 'embedBtnLabel', labelKey: 'InputSignature.property.embedBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'embedBtnIcon', labelKey: 'InputSignature.property.embedBtnIcon', valueType: 'string', edit: 'auto' },
  { name: 'uploadApi', labelKey: 'InputSignature.property.uploadApi', valueType: 'object', edit: 'custom', accepts: ['string'] },
]

export const INPUT_SIGNATURE_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  INPUT_SIGNATURE_OWN_PROPERTIES,
])

export const INPUT_SIGNATURE_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_SIGNATURE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_SIGNATURE_EVENT.change,
    eventLabel: 'InputSignature.event.change',
    description: 'InputSignature.event.change.description',
    dataSchema: valueEventDataSchema('InputSignature', false),
  },
  ...createHostMouseEvents('InputSignature'),
]

export interface InputSignatureNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_SIGNATURE_NON_PROPERTY_FIELDS: Record<string, InputSignatureNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有，不进入业务属性编辑。' },
  placeholder: { owner: '无运行时消费：InputSignature.vue 不读 schema.placeholder', reason: '签名画布无占位输入框，按 G4 适用子集剔除 placeholder。' },
  backgroundColor: { owner: '非真实字段：Amis 与 Vamis 背景色字段均为 bgColor（paintCanvas ctx.fillStyle）', reason: 'SFC 只读 schema.bgColor（默认 #efefef），不读 backgroundColor。' },
  fullScreen: { owner: '本地 UI 状态：InputSignature.vue const fullScreen = ref(false)', reason: '全屏由工具栏全屏按钮 toggleFullScreen 本地切换，schema.fullScreen 不被读取。' },
  embedCancelLabel: { owner: '未消费的正确拼写猜测键：真实字段为 Amis 原始 ebmedCancelLabel（拼写如此）', reason: 'SFC 只读 schema.ebmedCancelLabel，不读 embedCancelLabel；编辑项保留 ebmedCancelLabel 以兼容 Amis。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass（FormItem 外壳 class 亦读取）', reason: 'InputSignature.vue 未将 schema.className 绑到 .vamis-signature 根（外层 .vamis-node/FormItem 承接通用 class），通用 class 槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div；画布宽高由 width/height 属性计算 px。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputSignature.vue', reason: 'INPUT_SIGNATURE_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputSignature.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_SIGNATURE_EVENTS（change + 3 宿主鼠标）', reason: 'change 仅在 confirm（非内嵌确认钮或内嵌弹窗确认钮）调用 emitChange（runOnEvent）写值前派发，payload {...data, value, [name]: value}：普通确认 value=PNG dataURL；内嵌+uploadApi 上传成功 value=上传响应 data.value/url/data，context 无 nativeEvent；prevented 阻止写 store，普通内嵌弹窗保持打开、上传模式不写上传结果。内嵌+uploadApi 失败写 "" 并 env.alert 不派 change。clear 与预览删除直接 fieldApi.setValue(name, undefined) 不派 change、不受 change prevented 阻断；undo 只撤销本地未确认笔画不写值不派事件；弹窗 cancel 直接关闭不写值不派事件。画布 pointer 事件只画本地笔画，落笔过程不写值。按钮未 stop click 会冒泡触发外层 .vamis-node 宿主 click。SFC 未注册 scoped doAction。' },
}

export const INPUT_SIGNATURE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-signature',
  properties: INPUT_SIGNATURE_PROPERTIES,
  styles: INPUT_SIGNATURE_STYLES,
  events: INPUT_SIGNATURE_EVENTS,
}
