import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentEventContract,
  ComponentPropertyContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, hostMouseEventLocalePair, valueEventDataSchema } from '../host-mouse-events'

interface DateOptionSpec {
  value: string
  labelZh: string
  labelEn: string
}

interface DatePropertySpec {
  name: string
  valueType: ComponentPropertyContract['valueType']
  edit: 'auto' | 'custom'
  labelZh: string
  labelEn: string
  options?: readonly DateOptionSpec[]
  defaultValue?: string | boolean
}

/** InputDate.vue + core/utils/input-date.ts + utils/calendar.ts 真实读取的自有字段。 */
const DATE_OWN_SPECS: readonly DatePropertySpec[] = [
  {
    name: 'value',
    valueType: 'string',
    edit: 'custom',
    labelZh: '默认值（提交格式字符串或时间戳）',
    labelEn: 'Default value (formatted string or timestamp)',
  },
  { name: 'format', valueType: 'string', edit: 'auto', labelZh: '存储格式', labelEn: 'Storage format' },
  {
    name: 'valueFormat',
    valueType: 'string',
    edit: 'auto',
    labelZh: '提交值格式（覆盖 format）',
    labelEn: 'Value format (overrides format)',
  },
  { name: 'inputFormat', valueType: 'string', edit: 'auto', labelZh: '输入格式', labelEn: 'Input format' },
  {
    name: 'displayFormat',
    valueType: 'string',
    edit: 'auto',
    labelZh: '显示格式（覆盖 inputFormat）',
    labelEn: 'Display format (overrides inputFormat)',
  },
  { name: 'timeFormat', valueType: 'string', edit: 'auto', labelZh: '时间格式', labelEn: 'Time format' },
  {
    name: 'timeConstraints',
    valueType: 'object',
    edit: 'custom',
    labelZh: '时间范围约束（时/分/秒 min、max、step）',
    labelEn: 'Time constraints (hours/minutes/seconds min, max, step)',
  },
  {
    name: 'isEndDate',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '作为结束日期（补当天 23:59:59）',
    labelEn: 'End date (fills 23:59:59)',
  },
  {
    name: 'viewMode',
    valueType: 'string',
    edit: 'auto',
    labelZh: '视图模式（缺省由 type 推导）',
    labelEn: 'View mode (defaults from type)',
    options: [
      { value: 'days', labelZh: '日期', labelEn: 'Day' },
      { value: 'months', labelZh: '月份', labelEn: 'Month' },
      { value: 'quarters', labelZh: '季度', labelEn: 'Quarter' },
      { value: 'years', labelZh: '年份', labelEn: 'Year' },
      { value: 'time', labelZh: '时间', labelEn: 'Time' },
    ],
  },
  {
    name: 'minDate',
    valueType: 'string',
    edit: 'auto',
    labelZh: '最小日期（支持相对值与表达式）',
    labelEn: 'Min date (relative or expression)',
  },
  {
    name: 'maxDate',
    valueType: 'string',
    edit: 'auto',
    labelZh: '最大日期（支持相对值与表达式）',
    labelEn: 'Max date (relative or expression)',
  },
  {
    name: 'shortcuts',
    valueType: 'array',
    edit: 'custom',
    labelZh: '日期快捷键（预设字符串数组或 {label,date} 集合）',
    labelEn: 'Date shortcuts (preset list or {label,date} items)',
  },
  {
    name: 'disabledDate',
    valueType: 'string',
    edit: 'custom',
    labelZh: '禁用日期函数（需 trusted 模式）',
    labelEn: 'Disabled date function (requires trusted mode)',
  },
  { name: 'utc', valueType: 'boolean', edit: 'auto', labelZh: '按 UTC 存储', labelEn: 'Store as UTC' },
  {
    name: 'clearable',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '可清除',
    labelEn: 'Clearable',
    defaultValue: true,
  },
  {
    name: 'closeOnSelect',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '选择后关闭',
    labelEn: 'Close after select',
    defaultValue: true,
  },
  { name: 'embed', valueType: 'boolean', edit: 'auto', labelZh: '内嵌面板', labelEn: 'Inline panel' },
  {
    name: 'inputForbid',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '禁止手动输入',
    labelEn: 'Forbid manual input',
  },
  {
    name: 'borderMode',
    valueType: 'string',
    edit: 'auto',
    labelZh: '边框模式',
    labelEn: 'Border mode',
    options: [
      { value: 'full', labelZh: '完整边框', labelEn: 'Full border' },
      { value: 'half', labelZh: '半边框', labelEn: 'Half border' },
      { value: 'none', labelZh: '无边框', labelEn: 'No border' },
    ],
  },
  { name: 'readOnly', valueType: 'boolean', edit: 'auto', labelZh: '只读', labelEn: 'Read-only' },
  { name: 'resetValue', valueType: 'string', edit: 'custom', labelZh: '重置值', labelEn: 'Reset value' },
  { name: 'mobileUI', valueType: 'boolean', edit: 'auto', labelZh: '强制移动端 UI', labelEn: 'Force mobile UI' },
  {
    name: 'mobileCalendarMode',
    valueType: 'string',
    edit: 'auto',
    labelZh: '移动端日历模式',
    labelEn: 'Mobile calendar mode',
    options: [
      { value: 'picker', labelZh: '滚轮选择', labelEn: 'Wheel picker' },
      { value: 'calendar', labelZh: '日历选择', labelEn: 'Calendar' },
    ],
    defaultValue: 'picker',
  },
  {
    name: 'popOverContainerSelector',
    valueType: 'string',
    edit: 'auto',
    labelZh: '弹层容器选择器',
    labelEn: 'Popover container selector',
  },
  {
    name: 'largeMode',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '大尺寸日历模式',
    labelEn: 'Large calendar mode',
  },
  { name: 'schedules', valueType: 'array', edit: 'custom', labelZh: '日程数据', labelEn: 'Schedules' },
  {
    name: 'scheduleAction',
    valueType: 'object',
    edit: 'custom',
    labelZh: '日程点击动作',
    labelEn: 'Schedule click action',
  },
  {
    name: 'scheduleClassNames',
    valueType: 'array',
    edit: 'custom',
    labelZh: '日程样式类名列表',
    labelEn: 'Schedule class names',
  },
  {
    name: 'inputControlClassName',
    valueType: 'string',
    edit: 'auto',
    labelZh: '输入框类名',
    labelEn: 'Input control class name',
  },
  {
    name: 'nativeInputClassName',
    valueType: 'string',
    edit: 'auto',
    labelZh: '原生输入框类名',
    labelEn: 'Native input class name',
  },
]

export const DATE_OWN_PROPERTY_NAMES: readonly string[] = DATE_OWN_SPECS.map((spec) => spec.name)

export function createDateOwnProperties(prefix: string): ComponentPropertyContract[] {
  return DATE_OWN_SPECS.map((spec) => {
    const prop: ComponentPropertyContract = {
      name: spec.name,
      labelKey: `${prefix}.property.${spec.name}`,
      valueType: spec.valueType,
      edit: spec.edit,
    }
    if (spec.defaultValue !== undefined) prop.defaultValue = spec.defaultValue
    if (spec.options) {
      prop.options = spec.options.map((option) => ({
        labelKey: `${prefix}.property.${spec.name}.option.${option.value}`,
        value: option.value,
      }))
    }
    return prop
  })
}

export function createDateProperties(prefix: string): ComponentPropertyContract[] {
  return composeContractProperties([createFormItemProperties(), createDateOwnProperties(prefix)])
}

export function createDateEvents(prefix: string): ComponentEventContract[] {
  return [
    {
      eventName: 'change',
      eventLabel: `${prefix}.event.change`,
      description: `${prefix}.event.change.description`,
      dataSchema: valueEventDataSchema(prefix, false),
    },
    {
      eventName: 'focus',
      eventLabel: `${prefix}.event.focus`,
      description: `${prefix}.event.focus.description`,
      dataSchema: valueEventDataSchema(prefix, true),
    },
    {
      eventName: 'blur',
      eventLabel: `${prefix}.event.blur`,
      description: `${prefix}.event.blur.description`,
      dataSchema: valueEventDataSchema(prefix, true),
    },
    ...createHostMouseEvents(prefix),
  ]
}

export function createDateOwnLocaleEntries(prefix: string): { zh: LocaleConfig; en: LocaleConfig } {
  const hostPair = hostMouseEventLocalePair(prefix)
  const zh: LocaleConfig = {
    ...hostPair.zh,
    [`${prefix}.event.data.data`]: '事件数据',
    [`${prefix}.event.data.value`]: '当前值（提交格式）',
    [`${prefix}.event.data.context`]: '上下文',
    [`${prefix}.event.data.nativeEvent`]: '原生事件对象',
    [`${prefix}.event.change`]: '值变化',
    [`${prefix}.event.change.description`]:
      '值变化时在写入表单域之前派发；data.value 与同名键为提交格式的值，context 无 nativeEvent；preventDefault 阻止写入表单域',
    [`${prefix}.event.focus`]: '获取焦点',
    [`${prefix}.event.focus.description`]:
      '输入框获取焦点时触发（内嵌模式除外）；data.value 为当前值，context.nativeEvent 为原生焦点事件',
    [`${prefix}.event.blur`]: '失去焦点',
    [`${prefix}.event.blur.description`]:
      '输入框失去焦点时触发（内嵌模式除外）；先提交编辑草稿再派发，data.value 为当前值，context.nativeEvent 为原生焦点事件',
    [`${prefix}.group.basic`]: '基本',
    [`${prefix}.group.format`]: '格式与显示',
    [`${prefix}.group.range`]: '范围与快捷键',
    [`${prefix}.group.behavior`]: '交互与弹层',
    [`${prefix}.group.calendar`]: '日历与日程',
  }
  const en: LocaleConfig = {
    ...hostPair.en,
    [`${prefix}.event.data.data`]: 'Event data',
    [`${prefix}.event.data.value`]: 'Current value (submitted format)',
    [`${prefix}.event.data.context`]: 'Context',
    [`${prefix}.event.data.nativeEvent`]: 'Native event object',
    [`${prefix}.event.change`]: 'Value change',
    [`${prefix}.event.change.description`]:
      'Dispatched before writing the form field on value change; data.value and same-name key hold the formatted value, context has no nativeEvent; preventDefault blocks the write',
    [`${prefix}.event.focus`]: 'Focus',
    [`${prefix}.event.focus.description`]:
      'Fired when the input gains focus (not in inline mode); data.value is the current value and context.nativeEvent is the native focus event',
    [`${prefix}.event.blur`]: 'Blur',
    [`${prefix}.event.blur.description`]:
      'Fired when the input loses focus (not in inline mode); the edit draft commits before dispatch, data.value is the current value and context.nativeEvent is the native focus event',
    [`${prefix}.group.basic`]: 'Basic',
    [`${prefix}.group.format`]: 'Format & display',
    [`${prefix}.group.range`]: 'Range & shortcuts',
    [`${prefix}.group.behavior`]: 'Behavior & overlay',
    [`${prefix}.group.calendar`]: 'Calendar & schedules',
  }
  for (const spec of DATE_OWN_SPECS) {
    zh[`${prefix}.property.${spec.name}`] = spec.labelZh
    en[`${prefix}.property.${spec.name}`] = spec.labelEn
    if (spec.options) {
      for (const option of spec.options) {
        zh[`${prefix}.property.${spec.name}.option.${option.value}`] = option.labelZh
        en[`${prefix}.property.${spec.name}.option.${option.value}`] = option.labelEn
      }
    }
  }
  return { zh, en }
}

export function createDateLocalePair(prefix: string, formItemLocales: Record<string, LocaleConfig>): Record<string, LocaleConfig> {
  const own = createDateOwnLocaleEntries(prefix)
  return {
    'zh-CN': {
      ...formItemLocales['zh-CN'],
      ...own.zh,
    },
    'en-US': {
      ...formItemLocales['en-US'],
      ...own.en,
    },
  }
}
