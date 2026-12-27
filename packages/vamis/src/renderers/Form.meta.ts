import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'


const FORM_BASIC_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'title', labelKey: 'Form.property.title', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'name', labelKey: 'Form.property.name', valueType: 'string', edit: 'auto' },
  { name: 'data', labelKey: 'Form.property.data', valueType: 'object', edit: 'custom' },
  { name: 'inheritData', labelKey: 'Form.property.inheritData', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'canAccessSuperData', labelKey: 'Form.property.canAccessSuperData', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'autoFocus', labelKey: 'Form.property.autoFocus', valueType: 'boolean', edit: 'auto' },
  { name: 'static', labelKey: 'Form.property.static', valueType: 'boolean', edit: 'auto' },
  { name: 'staticOn', labelKey: 'Form.property.staticOn', valueType: 'string', edit: 'auto' },
  { name: 'lazyLoad', labelKey: 'Form.property.lazyLoad', valueType: 'boolean', edit: 'auto' },
  { name: 'debug', labelKey: 'Form.property.debug', valueType: 'boolean', edit: 'auto' },
  { name: 'debugConfig', labelKey: 'Form.property.debugConfig', valueType: 'object', edit: 'custom' },
]

const FORM_SUBMIT_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'submitText', labelKey: 'Form.property.submitText', valueType: 'string', edit: 'auto' },
  { name: 'submitOnChange', labelKey: 'Form.property.submitOnChange', valueType: 'boolean', edit: 'auto' },
  { name: 'submitOnInit', labelKey: 'Form.property.submitOnInit', valueType: 'boolean', edit: 'auto' },
  { name: 'reset', labelKey: 'Form.property.reset', valueType: 'boolean', edit: 'auto' },
  { name: 'resetAfterSubmit', labelKey: 'Form.property.resetAfterSubmit', valueType: 'boolean', edit: 'auto' },
  { name: 'preventEnterSubmit', labelKey: 'Form.property.preventEnterSubmit', valueType: 'boolean', edit: 'auto' },
  { name: 'closeDialogOnSubmit', labelKey: 'Form.property.closeDialogOnSubmit', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'trimValues', labelKey: 'Form.property.trimValues', valueType: 'boolean', edit: 'auto' },
  { name: 'redirect', labelKey: 'Form.property.redirect', valueType: 'string', edit: 'auto' },
  { name: 'reload', labelKey: 'Form.property.reload', valueType: 'string', edit: 'auto' },
  { name: 'target', labelKey: 'Form.property.target', valueType: 'string', edit: 'auto' },
  { name: 'promptPageLeave', labelKey: 'Form.property.promptPageLeave', valueType: 'boolean', edit: 'auto' },
  { name: 'promptPageLeaveMessage', labelKey: 'Form.property.promptPageLeaveMessage', valueType: 'string', edit: 'auto' },
  { name: 'messages', labelKey: 'Form.property.messages', valueType: 'object', edit: 'custom' },
]


const FORM_VALIDATE_PERSIST_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'rules', labelKey: 'Form.property.rules', valueType: 'array', edit: 'custom' },
  { name: 'onValidate', labelKey: 'Form.property.onValidate', valueType: 'string', edit: 'custom' },
  { name: 'validateOnChange', labelKey: 'Form.property.validateOnChange', valueType: 'boolean', edit: 'auto' },
  { name: 'trackExpression', labelKey: 'Form.property.trackExpression', valueType: 'string', edit: 'auto' },
  { name: 'persistData', labelKey: 'Form.property.persistData', valueType: 'boolean', edit: 'auto' },
  { name: 'persistDataKeys', labelKey: 'Form.property.persistDataKeys', valueType: 'array', edit: 'custom' },
  { name: 'clearPersistDataAfterSubmit', labelKey: 'Form.property.clearPersistDataAfterSubmit', valueType: 'boolean', edit: 'auto', defaultValue: true },
]

const FORM_POLL_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'initFetch', labelKey: 'Form.property.initFetch', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'initFetchOn', labelKey: 'Form.property.initFetchOn', valueType: 'string', edit: 'auto' },
  { name: 'interval', labelKey: 'Form.property.interval', valueType: 'number', edit: 'auto' },
  { name: 'silentPolling', labelKey: 'Form.property.silentPolling', valueType: 'boolean', edit: 'auto' },
  { name: 'stopAutoRefreshWhen', labelKey: 'Form.property.stopAutoRefreshWhen', valueType: 'string', edit: 'auto' },
  { name: 'checkInterval', labelKey: 'Form.property.checkInterval', valueType: 'number', edit: 'auto' },
  { name: 'initCheckInterval', labelKey: 'Form.property.initCheckInterval', valueType: 'number', edit: 'auto' },
  { name: 'finishedField', labelKey: 'Form.property.finishedField', valueType: 'string', edit: 'auto' },
  { name: 'initFinishedField', labelKey: 'Form.property.initFinishedField', valueType: 'string', edit: 'auto' },
]

const FORM_LAYOUT_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'body', labelKey: 'Form.property.body', valueType: 'array', edit: 'custom' },
  { name: 'actions', labelKey: 'Form.property.actions', valueType: 'array', edit: 'custom' },
  {
    name: 'wrapperComponent',
    labelKey: 'Form.property.wrapperComponent',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Form.property.wrapperComponent.option.form', value: 'form' },
      { labelKey: 'Form.property.wrapperComponent.option.div', value: 'div' },
    ],
  },
  {
    name: 'mode',
    labelKey: 'Form.property.mode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Form.property.mode.option.normal', value: 'normal' },
      { labelKey: 'Form.property.mode.option.horizontal', value: 'horizontal' },
      { labelKey: 'Form.property.mode.option.inline', value: 'inline' },
      { labelKey: 'Form.property.mode.option.row', value: 'row' },
    ],
  },
  { name: 'columnCount', labelKey: 'Form.property.columnCount', valueType: 'number', edit: 'auto' },
  { name: 'wrapWithPanel', labelKey: 'Form.property.wrapWithPanel', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'affixFooter', labelKey: 'Form.property.affixFooter', valueType: 'boolean', edit: 'auto', accepts: ['always'] },
  {
    name: 'labelAlign',
    labelKey: 'Form.property.labelAlign',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Form.property.labelAlign.option.left', value: 'left' },
      { labelKey: 'Form.property.labelAlign.option.right', value: 'right' },
    ],
  },
  { name: 'labelWidth', labelKey: 'Form.property.labelWidth', valueType: 'string', accepts: [false], edit: 'custom' },
  {
    name: 'labelOverflow',
    labelKey: 'Form.property.labelOverflow',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Form.property.labelOverflow.option.default', value: 'default' },
      { labelKey: 'Form.property.labelOverflow.option.ellipsis', value: 'ellipsis' },
    ],
  },
  { name: 'horizontal', labelKey: 'Form.property.horizontal', valueType: 'object', edit: 'custom' },
]

const FORM_CLASS_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'panelClassName', labelKey: 'Form.property.panelClassName', valueType: 'string', edit: 'auto' },
  { name: 'headerClassName', labelKey: 'Form.property.headerClassName', valueType: 'string', edit: 'auto' },
  { name: 'titleClassName', labelKey: 'Form.property.titleClassName', valueType: 'string', edit: 'auto' },
  { name: 'bodyClassName', labelKey: 'Form.property.bodyClassName', valueType: 'string', edit: 'auto' },
  { name: 'footerWrapClassName', labelKey: 'Form.property.footerWrapClassName', valueType: 'string', edit: 'auto' },
  { name: 'actionsClassName', labelKey: 'Form.property.actionsClassName', valueType: 'string', edit: 'auto' },
]

const FORM_API_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'initApi', labelKey: 'Form.property.initApi', valueType: 'object', edit: 'custom' },
  { name: 'api', labelKey: 'Form.property.api', valueType: 'object', edit: 'custom' },
  { name: 'initAsyncApi', labelKey: 'Form.property.initAsyncApi', valueType: 'object', edit: 'custom' },
  { name: 'asyncApi', labelKey: 'Form.property.asyncApi', valueType: 'object', edit: 'custom' },
]

export const FORM_PROPERTIES: readonly ComponentPropertyContract[] = [
  ...FORM_API_PROPERTIES,
  ...FORM_BASIC_PROPERTIES,
  ...FORM_SUBMIT_PROPERTIES,
  ...FORM_VALIDATE_PERSIST_PROPERTIES,
  ...FORM_POLL_PROPERTIES,
  ...FORM_LAYOUT_PROPERTIES,
  ...FORM_CLASS_PROPERTIES,
]

export interface FormNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const FORM_NON_PROPERTY_FIELDS: Record<string, FormNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS', reason: '节点类型标识归 SchemaRenderer。' },
  id: { owner: 'SchemaRenderer nodeId、Form formApi id 与 useCustomStyle 样式类后缀', reason: '节点 id 决定 8 个 themeCss 区域类名与 wrapperCustomStyle 类名后缀，并作为 formApi 注册标识。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: '顶层通用 className 落在外层宿主 div.vamis-node，由外观基本样式槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（resolveInlineStyle）', reason: 'Form SFC 根只绑 labelWidthStyle，schema.style 由外层通用槽位编辑。' },
  cssVars: { owner: 'SchemaRenderer nodeStyle（resolveCssVars）', reason: 'CSS 变量由 SchemaRenderer 外层 style 通道合并，不单列字符串输入。' },
  controls: { owner: 'Form.vue body || props.schema.controls 回退别名', reason: 'controls 是 body 的兼容别名（body 优先），编辑收敛到 body 避免双写。' },
  themeCss: { owner: 'FORM_STYLES 8 个真实挂载区域 + contract-style 区域控件', reason: 'themeCss 嵌套区域对象由 8 个样式区域编辑，不伪造顶层字符串属性。' },
  wrapperCustomStyle: { owner: 'Form useCustomStyle wrapperClass 挂 Card panelClass（或 wrapWithPanel false 时 form 根）+ contract-style selectors', reason: 'wrapperCustomStyle 由契约样式 selectors 生成 wrapperCustomStyle[...] 字段编辑；root 与真实后代选择器在浏览器实测生效。' },
  onEvent: { owner: '事件页 EventEditor + FORM_CONTRACT.events', reason: '事件监听与动作链归事件页与事件契约；onEvent 对象不字符串化。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关并控制节点显隐。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件表达式。' },
  disabled: { owner: '属性页公共状态组 stateGroup（DISABLED_PANEL_TYPES 含 form）+ SchemaRenderer disabled 计算', reason: 'SchemaRenderer 计算 disabled 传给 Form 声明的 prop；Form.vue 不透传给内部子项但保留公共状态组开关兼容（panel-coverage 既有契约）。' },
  formControlClassName: { owner: 'FORM_STYLES formControlClassName（themeCss 区域键，customThemeClass 挂 .vamis-form 根）', reason: 'Form.vue 不读取顶层 schema.formControlClassName 作者类，该键只属于 themeCss 区域。' },
  headerControlClassName: { owner: 'FORM_STYLES headerControlClassName（themeCss 区域键，customThemeClass 挂 header）', reason: '顶层作者类为 headerClassName（已在属性中），headerControlClassName 只属 themeCss 区域。' },
  headerTitleControlClassName: { owner: 'FORM_STYLES headerTitleControlClassName（themeCss 区域键，customThemeClass 挂 title）', reason: '顶层作者类为 titleClassName（已在属性中），headerTitleControlClassName 只属 themeCss 区域。' },
  bodyControlClassName: { owner: 'FORM_STYLES bodyControlClassName（themeCss 区域键，customThemeClass 挂 body）', reason: '顶层作者类为 bodyClassName（已在属性中），bodyControlClassName 只属 themeCss 区域。' },
  actionsControlClassName: { owner: 'FORM_STYLES actionsControlClassName（themeCss 区域键，customThemeClass 挂 actions）', reason: '顶层作者类为 actionsClassName（已在属性中），actionsControlClassName 只属 themeCss 区域。' },
  itemClassName: { owner: 'FORM_STYLES itemClassName（themeCss 区域键，类挂 .vamis-form 根、inner 选择器 .vamis-form-item）', reason: 'itemClassName 是 themeCss 键，不是顶层作者类字符串。' },
  itemLabelClassName: { owner: 'FORM_STYLES itemLabelClassName（themeCss 区域键，类挂 .vamis-form 根、inner 选择器 .vamis-form-item__label）', reason: 'itemLabelClassName 是 themeCss 键，不是顶层作者类字符串。' },
}

const ALL_FORM_THEME_STATES: readonly ('default' | 'hover' | 'active' | 'focused')[] = ['default', 'hover', 'active', 'focused']
const FORM_HEADER_STATES: readonly ('default' | 'hover' | 'active')[] = ['default', 'hover', 'active']
const ALL_BOX_CAPS = ['font', 'background', 'border', 'radius', 'padding', 'margin'] as const

export const FORM_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'panelClassName',
    labelKey: 'Form.style.panelClassName',
    states: ALL_FORM_THEME_STATES,
    capabilities: ALL_BOX_CAPS,
    selectors: [{ labelKey: 'Form.style.selector.root', selector: 'root', isRoot: true }],
  },
  {
    className: 'formControlClassName',
    labelKey: 'Form.style.formControlClassName',
    states: ALL_FORM_THEME_STATES,
    capabilities: ALL_BOX_CAPS,
  },
  {
    className: 'headerControlClassName',
    labelKey: 'Form.style.headerControlClassName',
    states: FORM_HEADER_STATES,
    capabilities: ['font', 'background', 'border', 'padding', 'margin'],
    selectors: [{ labelKey: 'Form.style.selector.header', selector: '.vamis-form-panel__header' }],
  },
  {
    className: 'headerTitleControlClassName',
    labelKey: 'Form.style.headerTitleControlClassName',
    states: FORM_HEADER_STATES,
    capabilities: ['font', 'background'],
    selectors: [{ labelKey: 'Form.style.selector.title', selector: '[data-slot="card-title"]' }],
  },
  {
    className: 'bodyControlClassName',
    labelKey: 'Form.style.bodyControlClassName',
    states: ALL_FORM_THEME_STATES,
    capabilities: ['background', 'padding', 'margin'],
    selectors: [{ labelKey: 'Form.style.selector.body', selector: '[data-slot="card-content"]' }],
  },
  {
    className: 'actionsControlClassName',
    labelKey: 'Form.style.actionsControlClassName',
    states: ALL_FORM_THEME_STATES,
    capabilities: ['background', 'padding', 'margin'],
    selectors: [{ labelKey: 'Form.style.selector.actions', selector: '.vamis-form-actions' }],
  },
  {
    className: 'itemClassName',
    labelKey: 'Form.style.itemClassName',
    states: ALL_FORM_THEME_STATES,
    capabilities: ALL_BOX_CAPS,
    selectors: [{ labelKey: 'Form.style.selector.item', selector: '.vamis-form-item' }],
  },
  {
    className: 'itemLabelClassName',
    labelKey: 'Form.style.itemLabelClassName',
    states: ALL_FORM_THEME_STATES,
    capabilities: ['font', 'background', 'padding', 'margin'],
    selectors: [{ labelKey: 'Form.style.selector.itemLabel', selector: '.vamis-form-item__label' }],
  },
]

export const FORM_EVENT = {
  inited: 'inited',
  change: 'change',
  formItemValidateSucc: 'formItemValidateSucc',
  formItemValidateError: 'formItemValidateError',
  validateSucc: 'validateSucc',
  validateError: 'validateError',
  submit: 'submit',
  submitSucc: 'submitSucc',
  submitFail: 'submitFail',
  initApiFinished: 'initApiFinished',
  asyncApiFinished: 'asyncApiFinished',
} as const

export type FormEventName = (typeof FORM_EVENT)[keyof typeof FORM_EVENT]

function formEventDataSchema(extraProperties?: Record<string, unknown>): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Form.event.data.formData',
          ...(extraProperties ? { properties: extraProperties } : {}),
        },
      },
    },
  ]
}

const formItemOkFields = {
  __formName: { type: 'string', title: 'Form.event.data.formName' },
  __formValue: { title: 'Form.event.data.formValue' },
}

const FORM_LIFECYCLE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: FORM_EVENT.inited,
    eventLabel: 'Form.event.inited',
    description: 'Form.event.inited.description',
    dataSchema: formEventDataSchema({
      error: { type: 'boolean', title: 'Form.event.data.error' },
      responseData: { type: 'object', title: 'Form.event.data.responseData' },
      responseStatus: { type: 'number', title: 'Form.event.data.responseStatus' },
      responseMsg: { type: 'string', title: 'Form.event.data.responseMsg' },
    }),
  },
  {
    eventName: FORM_EVENT.change,
    eventLabel: 'Form.event.change',
    description: 'Form.event.change.description',
    dataSchema: formEventDataSchema(),
  },
  {
    eventName: FORM_EVENT.formItemValidateSucc,
    eventLabel: 'Form.event.formItemValidateSucc',
    description: 'Form.event.formItemValidateSucc.description',
    dataSchema: formEventDataSchema(formItemOkFields),
  },
  {
    eventName: FORM_EVENT.formItemValidateError,
    eventLabel: 'Form.event.formItemValidateError',
    description: 'Form.event.formItemValidateError.description',
    dataSchema: formEventDataSchema({
      ...formItemOkFields,
      __errors: { type: 'string', title: 'Form.event.data.errors' },
    }),
  },
  {
    eventName: FORM_EVENT.validateSucc,
    eventLabel: 'Form.event.validateSucc',
    description: 'Form.event.validateSucc.description',
    dataSchema: formEventDataSchema(),
  },
  {
    eventName: FORM_EVENT.validateError,
    eventLabel: 'Form.event.validateError',
    description: 'Form.event.validateError.description',
    dataSchema: formEventDataSchema(),
  },
]


const FORM_SUBMIT_REMOTE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: FORM_EVENT.submit,
    eventLabel: 'Form.event.submit',
    description: 'Form.event.submit.description',
    dataSchema: formEventDataSchema(),
  },
  {
    eventName: FORM_EVENT.submitSucc,
    eventLabel: 'Form.event.submitSucc',
    description: 'Form.event.submitSucc.description',
    dataSchema: formEventDataSchema({
      result: { title: 'Form.event.data.result' },
    }),
  },
  {
    eventName: FORM_EVENT.submitFail,
    eventLabel: 'Form.event.submitFail',
    description: 'Form.event.submitFail.description',
    dataSchema: formEventDataSchema({
      error: { title: 'Form.event.data.errorObject' },
      result: { title: 'Form.event.data.result' },
      responseData: { title: 'Form.event.data.responseDataPayload' },
      responseStatus: { type: 'number', title: 'Form.event.data.responseStatus' },
      responseMsg: { type: 'string', title: 'Form.event.data.responseMsg' },
      errorInfo: { type: 'object', title: 'Form.event.data.errorInfo' },
    }),
  },
  {
    eventName: FORM_EVENT.initApiFinished,
    eventLabel: 'Form.event.initApiFinished',
    description: 'Form.event.initApiFinished.description',
    dataSchema: formEventDataSchema({
      __trigger: { type: 'string', enum: ['init', 'reload'], title: 'Form.event.data.trigger' },
    }),
  },
  {
    eventName: FORM_EVENT.asyncApiFinished,
    eventLabel: 'Form.event.asyncApiFinished',
    description: 'Form.event.asyncApiFinished.description',
    dataSchema: formEventDataSchema(),
  },
]

export const FORM_EVENTS: readonly ComponentEventContract[] = [
  ...FORM_LIFECYCLE_EVENTS,
  ...FORM_SUBMIT_REMOTE_EVENTS,
  ...createHostMouseEvents('Form'),
]

export const FORM_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'form',
  properties: FORM_PROPERTIES,
  styles: FORM_STYLES,
  events: FORM_EVENTS,
}
