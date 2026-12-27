import type { LocaleConfig } from '@maxid-open/vamis-core'
import type { ComponentPropertyContract } from '../component-contract'

export function optionsValueDataSchema(prefix: string): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: `${prefix}.event.data.data`,
          properties: {
            value: { title: `${prefix}.event.data.value` },
            options: { type: 'array', title: `${prefix}.event.data.options` },
            items: { type: 'array', title: `${prefix}.event.data.items` },
            selectedItems: { type: 'array', title: `${prefix}.event.data.selectedItems` },
          },
        },
      },
    },
  ]
}

export function optionConfirmDataSchema(prefix: string): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: `${prefix}.event.data.data`,
          properties: {
            value: { title: `${prefix}.event.data.value` },
            options: { type: 'array', title: `${prefix}.event.data.options` },
            items: { type: 'array', title: `${prefix}.event.data.items` },
            item: { type: 'object', title: `${prefix}.event.data.item` },
          },
        },
      },
    },
  ]
}

export function optionDataSchemaLocalePair(
  prefix: string,
  valueZh: string,
  valueEn: string,
): { zh: LocaleConfig; en: LocaleConfig } {
  return {
    zh: {
      [`${prefix}.event.data.data`]: '事件数据',
      [`${prefix}.event.data.value`]: valueZh,
      [`${prefix}.event.data.options`]: '当前候选选项数组',
      [`${prefix}.event.data.items`]: '当前候选选项数组（同 options）',
      [`${prefix}.event.data.selectedItems`]: '当前选中项对象数组',
      [`${prefix}.event.data.item`]: '当前操作的目标选项',
    },
    en: {
      [`${prefix}.event.data.data`]: 'Event data',
      [`${prefix}.event.data.value`]: valueEn,
      [`${prefix}.event.data.options`]: 'Current candidate options array',
      [`${prefix}.event.data.items`]: 'Current candidate options array (same as options)',
      [`${prefix}.event.data.selectedItems`]: 'Currently selected option objects array',
      [`${prefix}.event.data.item`]: 'Target option item for the operation',
    },
  }
}

export function createOptionReadOnlyProperties(
  prefix: string,
  includeReadOnlyOn = true,
): ComponentPropertyContract[] {
  return [
    { name: 'readOnly', labelKey: `${prefix}.property.readOnly`, valueType: 'boolean', edit: 'auto' },
    ...(includeReadOnlyOn
      ? [{ name: 'readOnlyOn', labelKey: `${prefix}.property.readOnlyOn`, valueType: 'string', edit: 'auto' } as ComponentPropertyContract]
      : []),
  ]
}

export function createOptionValueProperties(prefix: string): ComponentPropertyContract[] {
  return [
    { name: 'value', labelKey: `${prefix}.property.value`, valueType: 'string', edit: 'custom' },
    { name: 'resetValue', labelKey: `${prefix}.property.resetValue`, valueType: 'string', edit: 'custom' },
  ]
}

export interface SharedOptionNonPropertyMeta {
  owner: string
  reason: string
}

export function optionCommonNonPropertyFields(prefix: string, eventOwner: string): Record<string, SharedOptionNonPropertyMeta> {
  return {
    type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
    id: { owner: 'SchemaRenderer 外层 .vamis-node nodeId 与 useCustomStyle 样式 ID', reason: '节点 id 用于画布节点关联与 CustomStyle 后缀，不重复建属性槽位。' },
    className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑。' },
    style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
    onEvent: { owner: `事件页 EventEditor + ${prefix} 事件契约`, reason: eventOwner },
  }
}
