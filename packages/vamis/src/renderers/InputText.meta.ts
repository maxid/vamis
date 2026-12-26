import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'

export const INPUT_TEXT_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  enter: 'enter',
  clear: 'clear',
  review: 'review',
  encrypt: 'encrypt',
} as const

export type InputTextEventName = (typeof INPUT_TEXT_EVENT)[keyof typeof INPUT_TEXT_EVENT]

export interface InputTextEventContext {
  nativeEvent?: {
    type: string
    target?: { className: string }
  }
}

function inputTextValueDataSchema(withNativeEvent: boolean): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {
    data: {
      type: 'object',
      title: 'InputText.event.data.data',
      properties: {
        value: {
          title: 'InputText.event.data.value',
        },
      },
    },
  }
  if (withNativeEvent) {
    properties.context = {
      type: 'object',
      title: 'InputText.event.data.context',
      properties: {
        nativeEvent: {
          type: 'object',
          title: 'InputText.event.data.nativeEvent',
          properties: {
            type: {
              type: 'string',
              title: 'InputText.event.data.nativeEventType',
            },
          },
        },
      },
    }
  }
  return [{ type: 'object', properties }]
}

export const INPUT_TEXT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_TEXT_EVENT.change,
    eventLabel: 'InputText.event.change',
    description: 'InputText.event.change.description',
    dataSchema: inputTextValueDataSchema(false),
  },
  {
    eventName: INPUT_TEXT_EVENT.focus,
    eventLabel: 'InputText.event.focus',
    description: 'InputText.event.focus.description',
    dataSchema: inputTextValueDataSchema(true),
  },
  {
    eventName: INPUT_TEXT_EVENT.blur,
    eventLabel: 'InputText.event.blur',
    description: 'InputText.event.blur.description',
    dataSchema: inputTextValueDataSchema(true),
  },
  {
    eventName: INPUT_TEXT_EVENT.click,
    eventLabel: 'InputText.event.click',
    description: 'InputText.event.click.description',
    requiresSuggest: true,
    dataSchema: inputTextValueDataSchema(true),
  },
  {
    eventName: INPUT_TEXT_EVENT.enter,
    eventLabel: 'InputText.event.enter',
    description: 'InputText.event.enter.description',
    requiresSuggest: true,
    requiresCreatable: true,
    dataSchema: inputTextValueDataSchema(true),
  },
  {
    eventName: INPUT_TEXT_EVENT.clear,
    eventLabel: 'InputText.event.clear',
    description: 'InputText.event.clear.description',
    dataSchema: inputTextValueDataSchema(false),
  },
  {
    eventName: INPUT_TEXT_EVENT.review,
    eventLabel: 'InputText.event.review',
    description: 'InputText.event.review.description',
    types: ['input-password'],
    dataSchema: inputTextValueDataSchema(false),
  },
  {
    eventName: INPUT_TEXT_EVENT.encrypt,
    eventLabel: 'InputText.event.encrypt',
    description: 'InputText.event.encrypt.description',
    types: ['input-password'],
    dataSchema: inputTextValueDataSchema(false),
  },
]

export const INPUT_TEXT_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'placeholder', labelKey: 'InputText.property.placeholder', valueType: 'string', edit: 'auto' },
  { name: 'readOnly', labelKey: 'InputText.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'value', labelKey: 'InputText.property.value', valueType: 'string', edit: 'auto' },
  { name: 'prefix', labelKey: 'InputText.property.prefix', valueType: 'string', edit: 'auto' },
  { name: 'suffix', labelKey: 'InputText.property.suffix', valueType: 'string', edit: 'auto' },
  { name: 'clearable', labelKey: 'InputText.property.clearable', valueType: 'boolean', edit: 'auto' },
  { name: 'trimContents', labelKey: 'InputText.property.trimContents', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'clearValueOnEmpty', labelKey: 'InputText.property.clearValueOnEmpty', valueType: 'boolean', edit: 'auto' },
  {
    name: 'revealPassword',
    labelKey: 'InputText.property.revealPassword',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
    types: ['input-password'],
  },
  { name: 'addOn', labelKey: 'InputText.property.addOn', valueType: 'schema', edit: 'custom' },
  { name: 'maxLength', labelKey: 'InputText.property.maxLength', valueType: 'number', edit: 'auto' },
  { name: 'minLength', labelKey: 'InputText.property.minLength', valueType: 'number', edit: 'auto' },
  { name: 'showCounter', labelKey: 'InputText.property.showCounter', valueType: 'boolean', edit: 'auto' },
  {
    name: 'borderMode',
    labelKey: 'InputText.property.borderMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputText.property.borderMode.option.full', value: 'full' },
      { labelKey: 'InputText.property.borderMode.option.half', value: 'half' },
      { labelKey: 'InputText.property.borderMode.option.none', value: 'none' },
    ],
  },
  { name: 'resetValue', labelKey: 'InputText.property.resetValue', valueType: 'string', edit: 'auto' },
  { name: 'nativeAutoComplete', labelKey: 'InputText.property.nativeAutoComplete', valueType: 'string', edit: 'auto' },
  { name: 'inputControlClassName', labelKey: 'InputText.property.inputControlClassName', valueType: 'string', edit: 'auto' },
  { name: 'nativeInputClassName', labelKey: 'InputText.property.nativeInputClassName', valueType: 'string', edit: 'auto' },
  { name: 'options', labelKey: 'InputText.property.options', valueType: 'array', edit: 'custom' },
  { name: 'source', labelKey: 'InputText.property.source', valueType: 'string', edit: 'auto' },
  { name: 'autoComplete', labelKey: 'InputText.property.autoComplete', valueType: 'string', edit: 'auto' },
  { name: 'multiple', labelKey: 'InputText.property.multiple', valueType: 'boolean', edit: 'auto' },
  { name: 'creatable', labelKey: 'InputText.property.creatable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'joinValues', labelKey: 'InputText.property.joinValues', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'extractValue', labelKey: 'InputText.property.extractValue', valueType: 'boolean', edit: 'auto' },
  { name: 'delimiter', labelKey: 'InputText.property.delimiter', valueType: 'string', edit: 'auto' },
  { name: 'labelField', labelKey: 'InputText.property.labelField', valueType: 'string', edit: 'auto' },
  { name: 'valueField', labelKey: 'InputText.property.valueField', valueType: 'string', edit: 'auto' },
  { name: 'transform', labelKey: 'InputText.property.transform', valueType: 'object', edit: 'custom' },
  { name: 'loadingConfig', labelKey: 'InputText.property.loadingConfig', valueType: 'object', edit: 'custom' },
]

export interface InputTextNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_TEXT_NON_PROPERTY_FIELDS: Record<string, InputTextNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS 节点类型与 inputNativeType（core utils/input-text.ts）',
    reason: '节点类型同时决定原生 input type（text/email/password/url/date/time/number），不进入顶层字符串属性编辑以免破坏 type 身份。',
  },
  id: {
    owner: 'SchemaRenderer nodeId、textApi 注册标识与 useCustomStyle 样式类名后缀',
    reason: '通用节点 id 与 themeCss/wrapperCustomStyle 类名后缀来源，由通用节点标识与 CustomStyle 管道负责。',
  },
  name: {
    owner: 'FormItemGroup 基本组字段名输入 + useFieldValue / FormContext（G4 FormItem 共享契约候选）',
    reason: '表单值绑定路径由通用 FormItem 基本组持有，InputText.vue 经 name 读写 fieldApi，不重复纳入专有契约属性。',
  },
  label: {
    owner: 'FormItem.vue 标签渲染 + FormItemGroup 基本组标题输入（G4 FormItem 共享契约候选）',
    reason: 'label 同时影响 FormItem 标签槽与 labelRemark 显示，归通用 FormItem 外壳；label !== false 时标签 DOM 由 FormItem 挂载。',
  },
  labelRemark: {
    owner: 'withCommonPropertyGroups 基本组 remarkField + FormItem.vue（G4 FormItem 共享契约候选）',
    reason: '公共 FormItem 基本组已插入 labelRemark 编辑并渲染，不重复建契约属性。',
  },
  remark: {
    owner: 'withCommonPropertyGroups 基本组 remarkField + FormItem.vue（G4 FormItem 共享契约候选）',
    reason: '公共 FormItem 基本组已插入 remark 编辑并在控件外侧渲染，不重复建契约属性。',
  },
  description: {
    owner: 'FormItemGroup 基本组描述说明 + FormItem.vue v-html/SchemaNode 描述区（G4 FormItem 共享契约候选）',
    reason: '描述文案由 FormItem 外壳消费，基本组手写 description 字段保留。',
  },
  required: {
    owner: 'withCommonPropertyGroups 校验组 required 开关 + Form 校验上下文（G4 FormItem 共享契约候选）',
    reason: '公共「校验」组统一提供 required，Form 校验链消费，不重复纳入契约属性。',
  },
  validateApi: {
    owner: 'withCommonPropertyGroups 校验组 validateApi 输入 + Form 异步校验（G4 FormItem 共享契约候选）',
    reason: '公共「校验」组统一提供接口校验字段，不重复纳入契约属性。',
  },
  validateOnChange: {
    owner: 'withCommonPropertyGroups 校验组 validateOnChange 开关 + Form 校验触发（G4 FormItem 共享契约候选）',
    reason: '公共「校验」组统一提供值变化校验开关，不重复纳入契约属性。',
  },
  validations: {
    owner: 'Form 校验器 validateValue / FormItem 校验规则（G4 FormItem 共享契约候选）',
    reason: '复合校验规则对象当前由源码/校验体系处理，InputText.vue 不直接读取，不伪造专用编辑器。',
  },
  disabled: {
    owner: 'SchemaRenderer 状态解析 + 公共状态组 stateGroup + InputText.vue props.disabled（G4 FormItem/Control 候选）',
    reason: '禁用态由公共状态组与 SchemaRenderer props.disabled 下发；运行时 weights 的 disabled 样式通道仍由样式区域验证。',
  },
  disabledOn: {
    owner: '公共状态组 stateGroup / SchemaRenderer 表达式禁用（G4 FormItem 候选）',
    reason: '条件禁用由公共状态组与状态 store 负责，不重复纳入契约属性。',
  },
  visible: {
    owner: '公共状态组 stateGroup + SchemaRenderer 显隐',
    reason: '公共状态组已提供 visible，不重复纳入契约属性。',
  },
  visibleOn: {
    owner: '公共状态组 stateGroup + SchemaRenderer 表达式显隐',
    reason: '公共状态组已提供 visibleOn，不重复纳入契约属性。',
  },
  static: {
    owner: 'FormItem.vue formItemStatic 静态展示切换 + 表单级 static（G4 FormItem 共享契约候选）',
    reason: '静态展示态由 FormItem 外壳统一计算，InputText.vue 通过 FormItem slot 渲染，归 G4 外壳契约。',
  },
  staticClassName: {
    owner: 'FormItem.vue 静态容器 class（G4 FormItem 共享契约候选）',
    reason: 'FormItem 静态态专属类名，不属于 InputText 控件主题区域。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node（nodeClass）与 FormItem.vue labelClass 中的 resolveClassName(schema.className)',
    reason: '通用节点 class 落在宿主包裹层与 FormItem 标签槽，不伪造为 themeCss 区域；与 Amis 一致外观页不为 input-text 单列 className 组。',
  },
  style: {
    owner: 'SchemaRenderer.vue 外层 .vamis-node nodeStyle（resolveInlineStyle）',
    reason: '内联 style 作用于外层包裹 div，不是 InputText 内部控件 themeCss 通道。',
  },
  size: {
    owner: 'inputTextAppearance「表单项」组 size 选择 + FormItem/Control 宽度尺寸（G4 FormItem/Control 共享契约候选）',
    reason: '宽度档位（full/xs/sm/md/lg）属于通用表单项外观共享字段，保留现有手写槽位与 owner。',
  },
  labelAlign: {
    owner: 'inputTextAppearance「标题样式」组 labelAlign 选择 + FormItem.vue 布局计算（G4 FormItem 共享契约候选）',
    reason: '标签对齐属于 FormItem 共享外观，保留原手写 select 与 visibleOn 条件，不纳入主题区域契约。',
  },
  labelWidth: {
    owner: 'inputTextAppearance「标题样式」组 labelWidth 选择 + FormItem.vue labelWidthStyle（G4 FormItem 共享契约候选）',
    reason: '标签宽度属于 FormItem 共享外观，保留原手写 select（labelAlign != top 条件显示）。',
  },
  labelClassName: {
    owner: 'FormItem.vue labelClass 中 resolveClassName(schema.labelClassName)（作者 class 字符串）与 InputText 样式区域 themeCss.labelClassName',
    reason: '顶层 labelClassName 字符串 class 由 FormItem 标签槽消费；themeCss.labelClassName 由 INPUT_TEXT_STYLES 区域编辑，二者路径不冲突。',
  },
  descriptionClassName: {
    owner: 'FormItem.vue useCustomStyle(FORM_ITEM_DESCRIPTION_STYLE_CLASSES) 与 inputTextAppearance「描述样式」组（G4 FormItem 外观候选）',
    reason: 'descriptionClassName 由 FormItem 以独立 `${id}-item` 样式 ID 挂载，非 InputText.vue 的三个 classNames 键；保留原「描述样式」组。',
  },
  inputClassName: {
    owner: 'FormItem.vue 控件值槽 class（G4 FormItem 共享契约候选）',
    reason: 'FormItem 外壳读取 inputClassName，不是 InputText.vue 的 nativeInputClassName/inputControlClassName。',
  },
  themeCss: {
    owner: 'INPUT_TEXT_STYLES 三个 contract-style 区域（inputControlClassName / labelClassName / addOnClassName）+ FormItem descriptionClassName 组',
    reason: 'themeCss 各控制键由对应 contract-style 区域与非契约描述样式组编辑，不重复建顶层对象属性。',
  },
  wrapperCustomStyle: {
    owner: 'useCustomStyleEffect CSS 注入与 inputWrapperClass（挂 .vamis-text-control）/ formItemWrapperClass（挂 .vamis-form-item）',
    reason: 'InputText.vue 在根 div.vamis-text-control 挂载 inputWrapperClass（FormItem 同时挂 formItemWrapperClass），声明的 selectors 目标真实可达。',
  },
  onEvent: {
    owner: '事件页 EventEditor + INPUT_TEXT_CONTRACT.events 事件契约',
    reason: '事件监听与动作链由事件页与事件契约负责，切语言与写回均不改 eventName 键。',
  },
}

export const INPUT_TEXT_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'inputControlClassName',
    labelKey: 'InputText.style.inputControlClassName',
    states: ['default', 'hover', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'InputText.style.selector.root', selector: '.vamis-text-control', isRoot: true },
      { labelKey: 'InputText.style.selector.nativeInput', selector: '.vamis-text-control__native' },
    ],
  },
  {
    className: 'labelClassName',
    labelKey: 'InputText.style.labelClassName',
    states: ['default', 'hover', 'active', 'disabled'],
    capabilities: ['font', 'padding'],
    selectors: [{ labelKey: 'InputText.style.selector.label', selector: '.vamis-form-item__label' }],
  },
  {
    className: 'addOnClassName',
    labelKey: 'InputText.style.addOnClassName',
    states: ['default', 'hover', 'active', 'focused', 'disabled'],
    capabilities: ['font', 'padding'],
    selectors: [{ labelKey: 'InputText.style.selector.addOn', selector: '.vamis-text-control__addon' }],
  },
]

export const INPUT_TEXT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-text',
  scenarioTypes: ['input-password'],
  properties: INPUT_TEXT_PROPERTIES,
  styles: INPUT_TEXT_STYLES,
  events: INPUT_TEXT_EVENTS,
}
