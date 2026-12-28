import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentEventContract,
  ComponentPropertyContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, hostMouseEventLocalePair, valueEventDataSchema } from '../host-mouse-events'

interface RangeOptionSpec {
  value: string
  labelZh: string
  labelEn: string
}

interface RangePropertySpec {
  name: string
  valueType: ComponentPropertyContract['valueType']
  edit: 'auto' | 'custom'
  labelZh: string
  labelEn: string
  options?: readonly RangeOptionSpec[]
  defaultValue?: string | boolean
}

/** DateRange.vue + core input-date helpers 真实读取的自有字段（5 个 canonical 共用）。 */
const RANGE_OWN_SPECS: readonly RangePropertySpec[] = [
  {
    name: 'value',
    valueType: 'string',
    edit: 'custom',
    labelZh: '默认值（区间字符串，或数组/对象 JSON）',
    labelEn: 'Default value (range string, or array/object JSON)',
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
    name: 'minDuration',
    valueType: 'string',
    edit: 'auto',
    labelZh: '最短跨度（如 2days）',
    labelEn: 'Minimum span (e.g. 2days)',
  },
  {
    name: 'maxDuration',
    valueType: 'string',
    edit: 'auto',
    labelZh: '最长跨度（如 1year）',
    labelEn: 'Maximum span (e.g. 1year)',
  },
  {
    name: 'shortcuts',
    valueType: 'array',
    edit: 'custom',
    labelZh: '日期范围快捷键（预设字符串或 {label,startDate,endDate} 集合）',
    labelEn: 'Range shortcuts (preset list or {label,startDate,endDate} items)',
  },
  {
    name: 'ranges',
    valueType: 'array',
    edit: 'custom',
    labelZh: '已废弃的快捷范围别名（优先于 shortcuts）',
    labelEn: 'Deprecated shortcut alias (takes precedence over shortcuts)',
  },
  {
    name: 'transform',
    valueType: 'string',
    edit: 'custom',
    labelZh: '日期区间转换函数（字符串，需 trusted 模式）',
    labelEn: 'Range transform function (string, requires trusted mode)',
  },
  {
    name: 'disabledDate',
    valueType: 'string',
    edit: 'custom',
    labelZh: '禁用日期函数（需 trusted 模式）',
    labelEn: 'Disabled date function (requires trusted mode)',
  },
  { name: 'startPlaceholder', valueType: 'string', edit: 'auto', labelZh: '开始占位提示', labelEn: 'Start placeholder' },
  { name: 'endPlaceholder', valueType: 'string', edit: 'auto', labelZh: '结束占位提示', labelEn: 'End placeholder' },
  {
    name: 'extraName',
    valueType: 'string',
    edit: 'auto',
    labelZh: '结束字段名（存成两个字段）',
    labelEn: 'End field name (two fields)',
  },
  {
    name: 'joinValues',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '拼接值',
    labelEn: 'Join values',
    defaultValue: true,
  },
  { name: 'delimiter', valueType: 'string', edit: 'auto', labelZh: '分隔符', labelEn: 'Delimiter' },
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
    name: 'animation',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '启用游标动画',
    labelEn: 'Enable cursor animation',
    defaultValue: true,
  },
  { name: 'readOnly', valueType: 'boolean', edit: 'auto', labelZh: '只读', labelEn: 'Read-only' },
  {
    name: 'inputForbid',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '禁止手动输入',
    labelEn: 'Forbid manual input',
  },
  {
    name: 'popOverContainerSelector',
    valueType: 'string',
    edit: 'auto',
    labelZh: '弹层容器选择器',
    labelEn: 'Popover container selector',
  },
  {
    name: 'mobileUI',
    valueType: 'boolean',
    edit: 'auto',
    labelZh: '强制移动端 UI',
    labelEn: 'Force mobile UI',
  },
  {
    name: 'resetValue',
    valueType: 'string',
    edit: 'custom',
    labelZh: '重置值（区间字符串，或数组/对象 JSON）',
    labelEn: 'Reset value (range string, or array/object JSON)',
  },
]

export const DATE_RANGE_OWN_PROPERTY_NAMES: readonly string[] = RANGE_OWN_SPECS.map((spec) => spec.name)

export function createDateRangeOwnProperties(prefix: string): ComponentPropertyContract[] {
  return RANGE_OWN_SPECS.map((spec) => {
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

export function createDateRangeProperties(prefix: string): ComponentPropertyContract[] {
  return composeContractProperties([
    createFormItemProperties({ exclude: ['placeholder'] }),
    createDateRangeOwnProperties(prefix),
  ])
}

export function createDateRangeEvents(prefix: string): ComponentEventContract[] {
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

export function createDateRangeOwnLocaleEntries(prefix: string): { zh: LocaleConfig; en: LocaleConfig } {
  const hostPair = hostMouseEventLocalePair(prefix)
  const zh: LocaleConfig = {
    ...hostPair.zh,
    [`${prefix}.event.data.data`]: '事件数据',
    [`${prefix}.event.data.value`]: '当前值（提交格式或区间数组）',
    [`${prefix}.event.data.context`]: '上下文',
    [`${prefix}.event.data.nativeEvent`]: '原生事件对象',
    [`${prefix}.event.change`]: '值变化',
    [`${prefix}.event.change.description`]:
      '值变化时在写入表单域之前派发；data.value 与同名键为提交格式的区间值（joinValues 默认拼接字符串，false 时为起止数组），context 无 nativeEvent；preventDefault 阻止写入表单域',
    [`${prefix}.event.focus`]: '获取焦点',
    [`${prefix}.event.focus.description`]:
      '起止输入框获取焦点时触发（内嵌/静态模式除外）；data.value 为当前已提交区间值，context.nativeEvent 为原生焦点事件',
    [`${prefix}.event.blur`]: '失去焦点',
    [`${prefix}.event.blur.description`]:
      '起止输入框失去焦点时触发（内嵌/静态模式除外）；data.value 为当前已提交区间值（未完成异步写值时仍为旧值），context.nativeEvent 为原生焦点事件',
    [`${prefix}.group.basic`]: '基本',
    [`${prefix}.group.format`]: '格式与显示',
    [`${prefix}.group.range`]: '范围与快捷',
    [`${prefix}.group.behavior`]: '交互与输出',
  }
  const en: LocaleConfig = {
    ...hostPair.en,
    [`${prefix}.event.data.data`]: 'Event data',
    [`${prefix}.event.data.value`]: 'Current value (submitted format or range array)',
    [`${prefix}.event.data.context`]: 'Context',
    [`${prefix}.event.data.nativeEvent`]: 'Native event object',
    [`${prefix}.event.change`]: 'Value change',
    [`${prefix}.event.change.description`]:
      'Dispatched before writing the form field on value change; data.value and same-name key hold the submitted range value (joined string by default, start/end array when joinValues is false), context has no nativeEvent; preventDefault blocks the write',
    [`${prefix}.event.focus`]: 'Focus',
    [`${prefix}.event.focus.description`]:
      'Fired when a start/end input gains focus (not in inline/static mode); data.value is the current committed range value and context.nativeEvent is the native focus event',
    [`${prefix}.event.blur`]: 'Blur',
    [`${prefix}.event.blur.description`]:
      'Fired when a start/end input loses focus (not in inline/static mode); data.value is the current committed range value (still the old value when an async write is pending) and context.nativeEvent is the native focus event',
    [`${prefix}.group.basic`]: 'Basic',
    [`${prefix}.group.format`]: 'Format & display',
    [`${prefix}.group.range`]: 'Range & shortcuts',
    [`${prefix}.group.behavior`]: 'Behavior & output',
  }
  for (const spec of RANGE_OWN_SPECS) {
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

export function createDateRangeLocalePair(
  prefix: string,
  formItemLocales: Record<string, LocaleConfig>,
): Record<string, LocaleConfig> {
  const own = createDateRangeOwnLocaleEntries(prefix)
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

export function createDateRangeNonPropertyFields(
  type: string,
  alias?: string,
): Record<string, { owner: string; reason: string }> {
  const typeLabel = alias ? `${type}（静态 alias ${alias}）` : type
  return {
    type: {
      owner: `SchemaRenderer / RENDERER_DEFS 节点类型（${typeLabel}）`,
      reason: '节点 type 决定缺省 viewMode/displayFormat/valueFormat/placeholder/shortcuts，不进入业务属性编辑。',
    },
    id: {
      owner: 'DateRange.vue makeApi 注册 scoped API 的标识（schema.id）',
      reason: '通用节点标识，由 SchemaRenderer/编辑器节点身份持有，不作为业务属性。',
    },
    className: {
      owner: 'DateRange.vue 根 .vamis-date-range 与 SchemaRenderer 外层 .vamis-node nodeClass',
      reason: '通用节点 class 由外观通用 className 槽位编辑；组件内部类名固定。',
    },
    style: {
      owner: 'SchemaRenderer 外层 .vamis-node nodeStyle',
      reason: '内联 style 作用于外层包裹节点，不是 DateRange 内部 themeCss 通道。',
    },
    themeCss: {
      owner: '无组件级 useCustomStyle 挂载：DateRange.vue 与 calendar 子件',
      reason: 'styles 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
    },
    wrapperCustomStyle: {
      owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）',
      reason: 'DateRange.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
    },
    onEvent: {
      owner: '事件页 EventEditor + Range 契约 events（change/focus/blur + 3 宿主鼠标）',
      reason:
        'change 在 commit 写值前 runOnEvent（payload value/[name]，无 nativeEvent，prevented 阻止写值）；focus/blur 在起止输入框 @focus/@blur 派发并带 context.nativeEvent；宿主鼠标由外层 .vamis-node 派发。',
    },
    placeholder: {
      owner: '未消费：DateRange.vue 只读 startPlaceholder/endPlaceholder',
      reason: '按 G4 适用子集剔除 FormItem placeholder；占位分别由 startPlaceholder/endPlaceholder 编辑。',
    },
    dateFormat: {
      owner: 'DateRange.vue 中 dateFormat computed 声明后未被模板或逻辑消费',
      reason: '实际日期片段格式由 displayFormat/inputFormat 推导，不虚报 dateFormat 输入项。',
    },
    timezone: {
      owner: '运行时未消费：DateRange.vue 只读 utc 布尔',
      reason: '源码无 schema.timezone 读取；时区语义仅由 utc/本地显示实现，不虚报属性。',
    },
    showSeconds: {
      owner: '由 timeFormat/displayFormat 推导',
      reason: '源码不读 schema.showSeconds，秒级精度由 timeFormat/displayFormat 控制。',
    },
    native: {
      owner: '运行时未消费：始终渲染自定义输入与日历/时间面板',
      reason: '源码无 schema.native 分支，不虚报原生控件模式。',
    },
    strictMode: {
      owner: '运行时未消费：值解析统一走 core filterDate/input-date 工具',
      reason: '源码不读 schema.strictMode，不虚报该属性。',
    },
  }
}
