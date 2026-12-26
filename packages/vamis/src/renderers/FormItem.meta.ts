import type { ComponentPropertyContract, ComponentStyleContract } from '../component-contract'

export interface FormItemFragmentOptions {
  exclude?: readonly string[]
}

function cloneProp(prop: ComponentPropertyContract): ComponentPropertyContract {
  const copy: ComponentPropertyContract = { ...prop }
  if (prop.accepts) copy.accepts = [...prop.accepts]
  if (prop.types) copy.types = [...prop.types]
  if (prop.options) copy.options = prop.options.map((option) => ({ ...option }))
  return copy
}

export function cloneSharedProperties(
  properties: readonly ComponentPropertyContract[],
  exclude: readonly string[] = [],
): ComponentPropertyContract[] {
  const excluded = new Set(exclude)
  const out: ComponentPropertyContract[] = []
  const seen = new Set<string>()
  for (const prop of properties) {
    if (excluded.has(prop.name) || seen.has(prop.name)) continue
    seen.add(prop.name)
    out.push(cloneProp(prop))
  }
  return out
}

const FORM_ITEM_BASIC_SOURCE: readonly ComponentPropertyContract[] = [
  { name: 'name', labelKey: 'FormItem.property.name', valueType: 'string', edit: 'auto' },
  { name: 'label', labelKey: 'FormItem.property.label', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'placeholder', labelKey: 'FormItem.property.placeholder', valueType: 'string', edit: 'auto' },
  { name: 'description', labelKey: 'FormItem.property.description', valueType: 'string', edit: 'auto' },
]

const FORM_ITEM_REMARK_SOURCE: readonly ComponentPropertyContract[] = [
  { name: 'labelRemark', labelKey: 'FormItem.property.labelRemark', valueType: 'object', edit: 'custom' },
  { name: 'remark', labelKey: 'FormItem.property.remark', valueType: 'object', edit: 'custom' },
]

const FORM_ITEM_VALIDATION_SOURCE: readonly ComponentPropertyContract[] = [
  { name: 'required', labelKey: 'FormItem.property.required', valueType: 'boolean', edit: 'auto' },
  { name: 'requiredOn', labelKey: 'FormItem.property.requiredOn', valueType: 'string', edit: 'auto' },
  { name: 'validations', labelKey: 'FormItem.property.validations', valueType: 'object', edit: 'custom' },
  { name: 'validationErrors', labelKey: 'FormItem.property.validationErrors', valueType: 'object', edit: 'custom' },
  { name: 'autoFill', labelKey: 'FormItem.property.autoFill', valueType: 'object', edit: 'custom' },
  { name: 'validateApi', labelKey: 'FormItem.property.validateApi', valueType: 'object', edit: 'custom' },
  { name: 'validateOnChange', labelKey: 'FormItem.property.validateOnChange', valueType: 'boolean', edit: 'auto' },
  { name: 'submitOnChange', labelKey: 'FormItem.property.submitOnChange', valueType: 'boolean', edit: 'auto' },
  { name: 'clearValueOnHidden', labelKey: 'FormItem.property.clearValueOnHidden', valueType: 'boolean', edit: 'auto' },
]

const FORM_ITEM_STATE_SOURCE: readonly ComponentPropertyContract[] = [
  { name: 'disabled', labelKey: 'FormItem.property.disabled', valueType: 'boolean', edit: 'auto' },
  { name: 'disabledOn', labelKey: 'FormItem.property.disabledOn', valueType: 'string', edit: 'auto' },
  { name: 'visible', labelKey: 'FormItem.property.visible', valueType: 'boolean', edit: 'auto' },
  { name: 'visibleOn', labelKey: 'FormItem.property.visibleOn', valueType: 'string', edit: 'auto' },
  { name: 'static', labelKey: 'FormItem.property.static', valueType: 'boolean', edit: 'auto' },
  { name: 'staticOn', labelKey: 'FormItem.property.staticOn', valueType: 'string', edit: 'auto' },
  { name: 'staticSchema', labelKey: 'FormItem.property.staticSchema', valueType: 'schema', edit: 'custom' },
  { name: 'staticPlaceholder', labelKey: 'FormItem.property.staticPlaceholder', valueType: 'string', edit: 'auto' },
  { name: 'staticClassName', labelKey: 'FormItem.property.staticClassName', valueType: 'string', edit: 'auto' },
  { name: 'staticLabelClassName', labelKey: 'FormItem.property.staticLabelClassName', valueType: 'string', edit: 'auto' },
  { name: 'staticInputClassName', labelKey: 'FormItem.property.staticInputClassName', valueType: 'string', edit: 'auto' },
]

const FORM_ITEM_LAYOUT_SOURCE: readonly ComponentPropertyContract[] = [
  {
    name: 'mode',
    labelKey: 'FormItem.property.mode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'FormItem.property.mode.option.normal', value: 'normal' },
      { labelKey: 'FormItem.property.mode.option.horizontal', value: 'horizontal' },
      { labelKey: 'FormItem.property.mode.option.inline', value: 'inline' },
      { labelKey: 'FormItem.property.mode.option.row', value: 'row' },
    ],
  },
  {
    name: 'size',
    labelKey: 'FormItem.property.size',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'FormItem.property.size.option.xs', value: 'xs' },
      { labelKey: 'FormItem.property.size.option.sm', value: 'sm' },
      { labelKey: 'FormItem.property.size.option.md', value: 'md' },
      { labelKey: 'FormItem.property.size.option.lg', value: 'lg' },
      { labelKey: 'FormItem.property.size.option.full', value: 'full' },
    ],
  },
  {
    name: 'labelAlign',
    labelKey: 'FormItem.property.labelAlign',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'FormItem.property.labelAlign.option.inherit', value: 'inherit' },
      { labelKey: 'FormItem.property.labelAlign.option.left', value: 'left' },
      { labelKey: 'FormItem.property.labelAlign.option.right', value: 'right' },
    ],
  },
  { name: 'labelWidth', labelKey: 'FormItem.property.labelWidth', valueType: 'string', edit: 'custom' },
  { name: 'inline', labelKey: 'FormItem.property.inline', valueType: 'boolean', edit: 'auto' },
  { name: 'horizontal', labelKey: 'FormItem.property.horizontal', valueType: 'object', edit: 'custom' },
  { name: 'labelOverflow', labelKey: 'FormItem.property.labelOverflow', valueType: 'string', edit: 'auto' },
  { name: 'labelClassName', labelKey: 'FormItem.property.labelClassName', valueType: 'string', edit: 'auto' },
  { name: 'inputClassName', labelKey: 'FormItem.property.inputClassName', valueType: 'string', edit: 'auto' },
  { name: 'descriptionClassName', labelKey: 'FormItem.property.descriptionClassName', valueType: 'string', edit: 'auto' },
]

export function createFormItemBasicProperties(): ComponentPropertyContract[] {
  return cloneSharedProperties(FORM_ITEM_BASIC_SOURCE)
}

export function createFormItemRemarkProperties(): ComponentPropertyContract[] {
  return cloneSharedProperties(FORM_ITEM_REMARK_SOURCE)
}

export function createFormItemValidationProperties(): ComponentPropertyContract[] {
  return cloneSharedProperties(FORM_ITEM_VALIDATION_SOURCE)
}

export function createFormItemStateProperties(): ComponentPropertyContract[] {
  return cloneSharedProperties(FORM_ITEM_STATE_SOURCE)
}

export function createFormItemLayoutProperties(): ComponentPropertyContract[] {
  return cloneSharedProperties(FORM_ITEM_LAYOUT_SOURCE)
}

export function createFormItemProperties(options: FormItemFragmentOptions = {}): ComponentPropertyContract[] {
  return cloneSharedProperties(
    [
      ...FORM_ITEM_BASIC_SOURCE,
      ...FORM_ITEM_REMARK_SOURCE,
      ...FORM_ITEM_VALIDATION_SOURCE,
      ...FORM_ITEM_STATE_SOURCE,
      ...FORM_ITEM_LAYOUT_SOURCE,
    ],
    options.exclude,
  )
}

export interface FormItemNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const FORM_ITEM_NON_PROPERTY_FIELDS: Record<string, FormItemNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS', reason: 'FormItem 外壳由具体表单项渲染器挂载，不伪造 formitem 业务节点 type。' },
  id: { owner: 'SchemaRenderer nodeId 与 useCustomStyle 样式后缀', reason: '节点 id 由通用节点与 CustomStyle 管道负责，且驱动 descriptionClassName 的 ${id}-item 样式 ID。' },
  readOnly: { owner: '各具体控件（如 InputText.vue readOnly）', reason: 'FormItem.vue 外壳不读取 readOnly/readonly；控件自有只读语义归控件专有契约（小写 readonly 运行时不消费）。' },
  desc: { owner: 'formItemDescriptionHtml / formItemDescriptionNode 的 description 回退别名', reason: '运行时 schema.description ?? schema.desc 兼容别名；编辑入口统一收敛到 description 属性避免双写。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node 与 FormItem.vue labelClass 回退类', reason: '通用节点 class 通道，按外观通用布局槽位处理，不重复声明为 FormItem 专有属性。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 由通用 SchemaRenderer 解析，不属于 FormItem themeCss 键。' },
  themeCss: { owner: '消费控件的样式区域契约（如 INPUT_TEXT_STYLES.labelClassName）与 FormItem descriptionClassName 区域', reason: 'themeCss 为嵌套区域对象，通过 contract-style 区域编辑；顶层 author class 字符串 labelClassName/descriptionClassName 已入属性片段。' },
  wrapperCustomStyle: { owner: '消费控件 useCustomStyle 注入（InputText 等注入端）与 FormItem formItemWrapperClass', reason: 'FormItem 首处 useCustomStyle 为 inject:false，wrapperCustomStyle 类挂在 .vamis-form-item，CSS 注入由消费控件管道负责；不伪造独立 wrapper 选择器区域。' },
  onEvent: { owner: '事件页 EventEditor 与具体业务组件事件契约', reason: 'FormItem 外壳自身不调用 runOnEvent/dispatch；不伪造伪类型通用鼠标事件。' },
}

const FORM_ITEM_STYLE_SOURCE: readonly ComponentStyleContract[] = [
  {
    className: 'descriptionClassName',
    labelKey: 'FormItem.style.descriptionClassName',
    states: ['default', 'hover', 'active', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'padding', 'margin'],
  },
]

export function createFormItemStyles(): ComponentStyleContract[] {
  return FORM_ITEM_STYLE_SOURCE.map((style) => ({
    ...style,
    states: style.states ? [...style.states] : undefined,
    capabilities: style.capabilities ? [...style.capabilities] : undefined,
    selectors: style.selectors ? style.selectors.map((sel) => ({ ...sel })) : undefined,
  }))
}

export const FORM_ITEM_PROPERTIES: readonly ComponentPropertyContract[] = createFormItemProperties()
export const FORM_ITEM_STYLES: readonly ComponentStyleContract[] = createFormItemStyles()
export const FORM_ITEM_EVENTS: readonly [] = []

export const FORM_ITEM_CONTRACT = {
  protocol: 1,
  type: 'formitem',
  properties: FORM_ITEM_PROPERTIES,
  styles: FORM_ITEM_STYLES,
  events: FORM_ITEM_EVENTS,
} as const

export function composeContractProperties(
  fragments: readonly (readonly ComponentPropertyContract[])[],
  overrides: Record<string, Partial<ComponentPropertyContract>> = {},
): ComponentPropertyContract[] {
  const base = cloneSharedProperties(fragments.flat())
  return cloneSharedProperties(
    base.map((prop) => (overrides[prop.name] ? { ...prop, ...overrides[prop.name] } : prop)),
  )
}
