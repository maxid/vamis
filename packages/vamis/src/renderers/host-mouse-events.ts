import type { LocaleConfig } from '@maxid-open/vamis-core'
import type { ComponentEventContract } from '../component-contract'

export interface HostMouseLocalePair {
  zh: LocaleConfig
  en: LocaleConfig
}

export function hostMouseEventLocalePair(prefix: string): HostMouseLocalePair {
  return {
    zh: {
      [`${prefix}.event.click`]: '点击',
      [`${prefix}.event.click.description`]: '点击时触发',
      [`${prefix}.event.mouseenter`]: '鼠标移入',
      [`${prefix}.event.mouseenter.description`]: '鼠标移入时触发',
      [`${prefix}.event.mouseleave`]: '鼠标移出',
      [`${prefix}.event.mouseleave.description`]: '鼠标移出时触发',
      [`${prefix}.event.data.context`]: '上下文',
      [`${prefix}.event.data.nativeEvent`]: '鼠标事件对象',
    },
    en: {
      [`${prefix}.event.click`]: 'Click',
      [`${prefix}.event.click.description`]: 'Triggered on click',
      [`${prefix}.event.mouseenter`]: 'Mouse enter',
      [`${prefix}.event.mouseenter.description`]: 'Triggered when the mouse enters',
      [`${prefix}.event.mouseleave`]: 'Mouse leave',
      [`${prefix}.event.mouseleave.description`]: 'Triggered when the mouse leaves',
      [`${prefix}.event.data.context`]: 'Context',
      [`${prefix}.event.data.nativeEvent`]: 'Mouse event object',
    },
  }
}

export function createHostMouseEvents(prefix: string): ComponentEventContract[] {
  return (['click', 'mouseenter', 'mouseleave'] as const).map((eventName) => ({
    eventName,
    eventLabel: `${prefix}.event.${eventName}`,
    description: `${prefix}.event.${eventName}.description`,
    ...(eventName === 'click' ? { defaultShow: true } : {}),
    dataSchema: [
      {
        type: 'object',
        properties: {
          context: {
            type: 'object',
            title: `${prefix}.event.data.context`,
            properties: {
              nativeEvent: {
                type: 'object',
                title: `${prefix}.event.data.nativeEvent`,
              },
            },
          },
        },
      },
    ],
  }))
}

export function valueEventDataSchema(prefix: string, withNativeEvent = false): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {
    data: {
      type: 'object',
      title: `${prefix}.event.data.data`,
      properties: {
        value: {
          title: `${prefix}.event.data.value`,
        },
      },
    },
  }
  if (withNativeEvent) {
    properties.context = {
      type: 'object',
      title: `${prefix}.event.data.context`,
      properties: {
        nativeEvent: {
          type: 'object',
          title: `${prefix}.event.data.nativeEvent`,
        },
      },
    }
  }
  return [{ type: 'object', properties }]
}
