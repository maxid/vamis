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
