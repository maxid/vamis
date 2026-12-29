import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputSignature')

export const INPUT_SIGNATURE_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Signature.clear': '清空',
    'Signature.undo': '撤销',
    'Signature.confirm': '确认',
    'Signature.cancel': '取消',
    'Signature.embedLabel': '点击签名',
    'Signature.embedUpdateLabel': '更新签名',
  },
  'en-US': {
    'Signature.clear': 'clear',
    'Signature.undo': 'undo',
    'Signature.confirm': 'confirm',
    'Signature.cancel': 'cancel',
    'Signature.embedLabel': 'Click to sign',
    'Signature.embedUpdateLabel': 'Update to sign',
  },
}

export const INPUT_SIGNATURE_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputSignature.event.data.data': '事件数据',
    'InputSignature.event.data.value': '签名 PNG dataURL 字符串',
    'InputSignature.event.change': '签名确认变化',
    'InputSignature.event.change.description': '点击确认按钮（非内嵌确认或内嵌弹窗确认）写值前派发 change；data.value 与同名键为 PNG dataURL（内嵌+uploadApi 且上传成功时为上传结果 value/url/data），context 无 nativeEvent；preventDefault 阻止写 store，普通内嵌保持弹窗打开（clear 与预览删除写 undefined、上传失败写空串均不派 change）',
    'InputSignature.group.basic': '基本',
    'InputSignature.group.canvas': '画布尺寸与颜色',
    'InputSignature.group.buttons': '签名按钮文案',
    'InputSignature.property.value': '默认签名 dataURL',
    'InputSignature.property.width': '画布宽度（px，最小 200）',
    'InputSignature.property.height': '画布高度（px，最小 160）',
    'InputSignature.property.color': '笔迹颜色',
    'InputSignature.property.bgColor': '画布背景色（默认 #efefef）',
    'InputSignature.property.embed': '弹窗内嵌模式',
    'InputSignature.property.readOnly': '只读',
    'InputSignature.property.clearBtnLabel': '清空按钮文案（空则图标+提示）',
    'InputSignature.property.clearBtnIcon': '清空按钮图标（默认 close）',
    'InputSignature.property.undoBtnLabel': '撤销按钮文案（空则图标+提示）',
    'InputSignature.property.undoBtnIcon': '撤销按钮图标（默认 undo-normal）',
    'InputSignature.property.confirmBtnLabel': '确认按钮文案（非弹窗模式）',
    'InputSignature.property.confirmBtnIcon': '确认按钮图标（可选，显示在文案后）',
    'InputSignature.property.embedConfirmLabel': '弹窗确认按钮文案',
    'InputSignature.property.embedConfirmIcon': '弹窗确认按钮图标（可选）',
    'InputSignature.property.ebmedCancelLabel': '弹窗取消按钮文案（ebmed 兼容拼写）',
    'InputSignature.property.ebmedCancelIcon': '弹窗取消按钮图标（可选）',
    'InputSignature.property.embedBtnLabel': '弹窗触发按钮文案（空则用默认文案）',
    'InputSignature.property.embedBtnIcon': '弹窗触发按钮图标（默认 fas fa-pen）',
    'InputSignature.property.uploadApi': '内嵌上传接口（仅 embed，form-data 的 file 字段，回写 value/url/data）',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'InputSignature.event.data.data': 'Event data',
    'InputSignature.event.data.value': 'Signature PNG dataURL string',
    'InputSignature.event.change': 'Signature confirm change',
    'InputSignature.event.change.description': 'Fired before store write on confirm (inline confirm or modal confirm); data.value and same-name key hold PNG dataURL, context has no nativeEvent; preventDefault blocks store write and keeps embed modal open (clear writes undefined without change)',
    'InputSignature.group.basic': 'Basic',
    'InputSignature.group.canvas': 'Canvas size & colors',
    'InputSignature.group.buttons': 'Button labels',
    'InputSignature.property.value': 'Default signature dataURL',
    'InputSignature.property.width': 'Canvas width (px, min 200)',
    'InputSignature.property.height': 'Canvas height (px, min 160)',
    'InputSignature.property.color': 'Stroke color',
    'InputSignature.property.bgColor': 'Canvas background color (default #efefef)',
    'InputSignature.property.embed': 'Modal embed mode',
    'InputSignature.property.readOnly': 'Read-only',
    'InputSignature.property.clearBtnLabel': 'Clear button label (icon+tooltip when empty)',
    'InputSignature.property.clearBtnIcon': 'Clear button icon (default close)',
    'InputSignature.property.undoBtnLabel': 'Undo button label (icon+tooltip when empty)',
    'InputSignature.property.undoBtnIcon': 'Undo button icon (default undo-normal)',
    'InputSignature.property.confirmBtnLabel': 'Confirm button label (inline mode)',
    'InputSignature.property.confirmBtnIcon': 'Confirm button icon (optional, after label)',
    'InputSignature.property.embedConfirmLabel': 'Modal confirm button label',
    'InputSignature.property.embedConfirmIcon': 'Modal confirm button icon (optional)',
    'InputSignature.property.ebmedCancelLabel': 'Modal cancel label (ebmed legacy spelling)',
    'InputSignature.property.ebmedCancelIcon': 'Modal cancel button icon (optional)',
    'InputSignature.property.embedBtnLabel': 'Embed trigger label (default label when empty)',
    'InputSignature.property.embedBtnIcon': 'Embed trigger icon (default fas fa-pen)',
    'InputSignature.property.uploadApi': 'Embed upload API (embed only; form-data file field; writes value/url/data)',
  },
}

Object.assign(INPUT_SIGNATURE_LOCALES['zh-CN'], INPUT_SIGNATURE_RUNTIME_LOCALES['zh-CN'])
Object.assign(INPUT_SIGNATURE_LOCALES['en-US'], INPUT_SIGNATURE_RUNTIME_LOCALES['en-US'])
