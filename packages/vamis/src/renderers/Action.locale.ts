import type { LocaleConfig, TranslateFn } from '@maxid-open/vamis-core'
import type { ActionEventMeta } from './Action.meta'

export const ACTION_EVENT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Action.event.click': '点击',
    'Action.event.click.description': '点击时触发',
    'Action.event.mouseenter': '鼠标移入',
    'Action.event.mouseenter.description': '鼠标移入时触发',
    'Action.event.mouseleave': '鼠标移出',
    'Action.event.mouseleave.description': '鼠标移出时触发',
    'Action.event.data.context': '上下文',
    'Action.event.data.nativeEvent': '鼠标事件对象',
    'Action.property.block': '块状显示',
    'Action.property.label': '按钮文案',
    'Action.property.level': '样式',
    'Action.property.level.option.default': '默认',
    'Action.property.level.option.link': '链接',
    'Action.property.level.option.primary': '主色',
    'Action.property.level.option.light': '淡色',
    'Action.property.level.option.dark': '深色',
    'Action.property.level.option.info': '提示',
    'Action.property.level.option.success': '成功',
    'Action.property.level.option.warning': '警告',
    'Action.property.level.option.danger': '严重',
    'Action.property.level.option.secondary': '次要',
    'Action.property.level.option.enhance': '加强',
    'Action.property.size': '尺寸',
    'Action.property.size.option.xs': '极小',
    'Action.property.size.option.sm': '小',
    'Action.property.size.option.md': '中',
    'Action.property.size.option.lg': '大',
    'Action.property.confirmText': '确认提示文案',
    'Action.property.confirmTitle': '确认标题',
    'Action.property.tooltip': '悬浮提示',
    'Action.property.disabledTip': '禁用提示',
    'Action.property.tooltipPlacement': '提示位置',
    'Action.property.tooltipPlacement.option.top': '上',
    'Action.property.tooltipPlacement.option.right': '右',
    'Action.property.tooltipPlacement.option.bottom': '下',
    'Action.property.tooltipPlacement.option.left': '左',
    'Action.property.badge': '徽章',
    'Action.style.className': '基本样式',
    'Action.style.className.selector.root': '按钮基本样式',
    'Action.style.className.selector.content': '按钮内容样式',
    'Action.runtime.failed': '操作失败',
  },
  'en-US': {
    'Action.event.click': 'Click',
    'Action.event.click.description': 'Triggered on click',
    'Action.event.mouseenter': 'Mouse enter',
    'Action.event.mouseenter.description': 'Triggered when the mouse enters',
    'Action.event.mouseleave': 'Mouse leave',
    'Action.event.mouseleave.description': 'Triggered when the mouse leaves',
    'Action.event.data.context': 'Context',
    'Action.event.data.nativeEvent': 'Mouse event object',
    'Action.property.block': 'Block',
    'Action.property.label': 'Button text',
    'Action.property.level': 'Style',
    'Action.property.level.option.default': 'Default',
    'Action.property.level.option.link': 'Link',
    'Action.property.level.option.primary': 'Primary',
    'Action.property.level.option.light': 'Light',
    'Action.property.level.option.dark': 'Dark',
    'Action.property.level.option.info': 'Info',
    'Action.property.level.option.success': 'Success',
    'Action.property.level.option.warning': 'Warning',
    'Action.property.level.option.danger': 'Danger',
    'Action.property.level.option.secondary': 'Secondary',
    'Action.property.level.option.enhance': 'Enhance',
    'Action.property.size': 'Size',
    'Action.property.size.option.xs': 'Extra small',
    'Action.property.size.option.sm': 'Small',
    'Action.property.size.option.md': 'Medium',
    'Action.property.size.option.lg': 'Large',
    'Action.property.confirmText': 'Confirm text',
    'Action.property.confirmTitle': 'Confirm title',
    'Action.property.tooltip': 'Tooltip',
    'Action.property.disabledTip': 'Disabled tooltip',
    'Action.property.tooltipPlacement': 'Tooltip placement',
    'Action.property.tooltipPlacement.option.top': 'Top',
    'Action.property.tooltipPlacement.option.right': 'Right',
    'Action.property.tooltipPlacement.option.bottom': 'Bottom',
    'Action.property.tooltipPlacement.option.left': 'Left',
    'Action.property.badge': 'Badge',
    'Action.style.className': 'Basic styles',
    'Action.style.className.selector.root': 'Button base styles',
    'Action.style.className.selector.content': 'Button content styles',
    'Action.runtime.failed': 'Operation failed',
  },
}

function localizeDataSchema(value: unknown, translate: TranslateFn): unknown {
  if (Array.isArray(value)) return value.map((item) => localizeDataSchema(item, translate))
  if (!value || typeof value !== 'object') return value
  const out: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    out[key] = key === 'title' && typeof child === 'string' ? translate(child) : localizeDataSchema(child, translate)
  }
  return out
}

// 纯解析：调用方先通过 core registerLocale/extendLocale 或编辑器路径注册语言包；translate 负责键回退与普通字符串透传。
export function localizeActionEvents(
  events: readonly ActionEventMeta[],
  translate: TranslateFn,
): ActionEventMeta[] {
  return events.map((item) => {
    const next: ActionEventMeta = {
      ...item,
      eventLabel: translate(item.eventLabel),
    }
    if (item.description !== undefined) next.description = translate(item.description)
    if (item.dataSchema !== undefined) {
      next.dataSchema = localizeDataSchema(item.dataSchema, translate) as Array<Record<string, unknown>>
    }
    return next
  })
}
