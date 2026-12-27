import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputVerificationCode')

export const INPUT_VERIFICATION_CODE_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputVerificationCode.event.data.data': '事件数据',
    'InputVerificationCode.event.data.value': '验证码字符串',
    'InputVerificationCode.event.change': '验证码变化',
    'InputVerificationCode.event.change.description': '单格输入、退格删除或粘贴合并出非原值字符串时先派发 change 再写表单值；data.value 与同名键为拼接字符串，context 无 nativeEvent；preventDefault 阻止写值与后续焦点移动（doAction 写值不触发 change）',
    'InputVerificationCode.event.finish': '验证码填满',
    'InputVerificationCode.event.finish.description': 'change 写值后新值各格均已填满时触发 finish（在 focusFirstEmpty 之后、末格 blur 之前），data.value 与同名键为完整验证码字符串；context 无 nativeEvent',
    'InputVerificationCode.group.basic': '基本',
    'InputVerificationCode.group.code': '验证码输入设置',
    'InputVerificationCode.property.value': '默认值（字符串，保留前导 0）',
    'InputVerificationCode.property.value.hint': '初始默认值（对齐 Amis init-only）：挂载后表单域值已初始化，面板改 schema.value 不会覆写当前输入值，重置表单可恢复初始值',
    'InputVerificationCode.property.length': '验证码位数（正整数，默认 6）',
    'InputVerificationCode.property.masked': '密码掩码模式',
    'InputVerificationCode.property.readOnly': '只读',
    'InputVerificationCode.property.separator': '分隔符表达式（index / character）',
    'InputVerificationCode.property.resetValue': '重置值',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'InputVerificationCode.event.data.data': 'Event data',
    'InputVerificationCode.event.data.value': 'Verification code string',
    'InputVerificationCode.event.change': 'Code change',
    'InputVerificationCode.event.change.description': 'Fired before store write when typing, backspace or paste produces a changed string; data.value and same-name key hold joined string, context has no nativeEvent; preventDefault blocks write and focus move (doAction writes do not emit change)',
    'InputVerificationCode.event.finish': 'Code filled',
    'InputVerificationCode.event.finish.description': 'Fired after change write when all slots are filled (after focusFirstEmpty, before last slot blur); data.value and same-name key hold full code, context has no nativeEvent',
    'InputVerificationCode.group.basic': 'Basic',
    'InputVerificationCode.group.code': 'Code input settings',
    'InputVerificationCode.property.value': 'Default value (string, keeps leading 0)',
    'InputVerificationCode.property.value.hint': 'Initial default (Amis init-only): after mount, editing schema.value does not overwrite current form field value; form reset restores initial value',
    'InputVerificationCode.property.length': 'Code length (positive integer, default 6)',
    'InputVerificationCode.property.masked': 'Masked (password) mode',
    'InputVerificationCode.property.readOnly': 'Read-only',
    'InputVerificationCode.property.separator': 'Separator expression (index / character)',
    'InputVerificationCode.property.resetValue': 'Reset value',
  },
}
