import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const WIZARD_EVENT = {
  inited: 'inited',
  stepChange: 'stepChange',
  change: 'change',
  stepSubmitSucc: 'stepSubmitSucc',
  stepSubmitFail: 'stepSubmitFail',
  finished: 'finished',
  submitSucc: 'submitSucc',
  submitFail: 'submitFail',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type WizardEventName = (typeof WIZARD_EVENT)[keyof typeof WIZARD_EVENT]

const WIZARD_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'steps', labelKey: 'Wizard.property.steps', descriptionKey: 'Wizard.property.steps.description', valueType: 'array', edit: 'custom' },
  {
    name: 'mode',
    labelKey: 'Wizard.property.mode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Wizard.property.mode.option.horizontal', value: 'horizontal' },
      { labelKey: 'Wizard.property.mode.option.vertical', value: 'vertical' },
    ],
  },
  { name: 'startStep', labelKey: 'Wizard.property.startStep', descriptionKey: 'Wizard.property.startStep.description', valueType: 'number', accepts: ['string', false], editorPrecision: 0, edit: 'custom' },
  { name: 'initApi', labelKey: 'Wizard.property.initApi', descriptionKey: 'Wizard.property.initApi.description', valueType: 'object', accepts: ['string'], edit: 'custom' },
  { name: 'initFetch', labelKey: 'Wizard.property.initFetch', valueType: 'boolean', edit: 'auto' },
  { name: 'initFetchOn', labelKey: 'Wizard.property.initFetchOn', valueType: 'string', edit: 'auto' },
  { name: 'api', labelKey: 'Wizard.property.api', descriptionKey: 'Wizard.property.api.description', valueType: 'object', accepts: ['string'], edit: 'custom' },
  { name: 'target', labelKey: 'Wizard.property.target', valueType: 'string', edit: 'auto' },
  { name: 'redirect', labelKey: 'Wizard.property.redirect', valueType: 'string', edit: 'auto' },
  { name: 'reload', labelKey: 'Wizard.property.reload', valueType: 'string', edit: 'auto' },
  { name: 'name', labelKey: 'Wizard.property.name', valueType: 'string', edit: 'auto' },
  { name: 'wrapWithPanel', labelKey: 'Wizard.property.wrapWithPanel', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'actionPrevLabel', labelKey: 'Wizard.property.actionPrevLabel', valueType: 'string', edit: 'auto' },
  { name: 'actionNextLabel', labelKey: 'Wizard.property.actionNextLabel', valueType: 'string', edit: 'auto' },
  { name: 'actionNextSaveLabel', labelKey: 'Wizard.property.actionNextSaveLabel', valueType: 'string', edit: 'auto' },
  { name: 'actionFinishLabel', labelKey: 'Wizard.property.actionFinishLabel', valueType: 'string', edit: 'auto' },
  { name: 'actionClassName', labelKey: 'Wizard.property.actionClassName', valueType: 'string', edit: 'auto' },
  { name: 'stepsClassName', labelKey: 'Wizard.property.stepsClassName', valueType: 'string', edit: 'auto' },
  { name: 'stepClassName', labelKey: 'Wizard.property.stepClassName', valueType: 'string', edit: 'auto' },
  { name: 'bodyClassName', labelKey: 'Wizard.property.bodyClassName', valueType: 'string', edit: 'auto' },
  { name: 'footerClassName', labelKey: 'Wizard.property.footerClassName', valueType: 'string', edit: 'auto' },
]

export const WIZARD_PROPERTIES: readonly ComponentPropertyContract[] = WIZARD_OWN_PROPERTIES.map((prop) => ({ ...prop }))

export const WIZARD_STYLES: readonly ComponentStyleContract[] = []

function wizardEventSchema(fields: readonly string[]): Array<Record<string, unknown>> {
  const dataProperties: Record<string, unknown> = {}
  for (const field of fields) {
    dataProperties[field] = { title: `Wizard.event.data.${field}` }
  }
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Wizard.event.data.data',
          properties: dataProperties,
        },
      },
    },
  ]
}

export const WIZARD_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: WIZARD_EVENT.inited,
    eventLabel: 'Wizard.event.inited',
    description: 'Wizard.event.inited.description',
    dataSchema: wizardEventSchema(['responseData', 'responseStatus', 'responseMsg']),
  },
  {
    eventName: WIZARD_EVENT.stepChange,
    eventLabel: 'Wizard.event.stepChange',
    description: 'Wizard.event.stepChange.description',
    dataSchema: wizardEventSchema(['step']),
  },
  {
    eventName: WIZARD_EVENT.change,
    eventLabel: 'Wizard.event.change',
    description: 'Wizard.event.change.description',
    dataSchema: wizardEventSchema([]),
  },
  {
    eventName: WIZARD_EVENT.stepSubmitSucc,
    eventLabel: 'Wizard.event.stepSubmitSucc',
    description: 'Wizard.event.stepSubmitSucc.description',
    dataSchema: wizardEventSchema([]),
  },
  {
    eventName: WIZARD_EVENT.stepSubmitFail,
    eventLabel: 'Wizard.event.stepSubmitFail',
    description: 'Wizard.event.stepSubmitFail.description',
    dataSchema: wizardEventSchema(['error']),
  },
  {
    eventName: WIZARD_EVENT.finished,
    eventLabel: 'Wizard.event.finished',
    description: 'Wizard.event.finished.description',
    dataSchema: wizardEventSchema([]),
  },
  {
    eventName: WIZARD_EVENT.submitSucc,
    eventLabel: 'Wizard.event.submitSucc',
    description: 'Wizard.event.submitSucc.description',
    dataSchema: wizardEventSchema(['result']),
  },
  {
    eventName: WIZARD_EVENT.submitFail,
    eventLabel: 'Wizard.event.submitFail',
    description: 'Wizard.event.submitFail.description',
    dataSchema: wizardEventSchema(['error']),
  },
  ...createHostMouseEvents('Wizard'),
]

export const WIZARD_ACTIONS: readonly ComponentActionContract[] = [
  { actionType: 'next', actionLabel: 'Wizard.action.next', description: 'Wizard.action.next.description' },
  { actionType: 'prev', actionLabel: 'Wizard.action.prev', description: 'Wizard.action.prev.description' },
  { actionType: 'goto-step', actionLabel: 'Wizard.action.goto-step', description: 'Wizard.action.goto-step.description' },
  { actionType: 'step-submit', actionLabel: 'Wizard.action.step-submit', description: 'Wizard.action.step-submit.description' },
  { actionType: 'submit', actionLabel: 'Wizard.action.submit', description: 'Wizard.action.submit.description' },
  { actionType: 'reset', actionLabel: 'Wizard.action.reset', description: 'Wizard.action.reset.description' },
  { actionType: 'reload', actionLabel: 'Wizard.action.reload', description: 'Wizard.action.reload.description' },
  { actionType: 'setValue', actionLabel: 'Wizard.action.setValue', description: 'Wizard.action.setValue.description' },
]

export interface WizardNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const WIZARD_NON_PROPERTY_FIELDS: Record<string, WizardNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS wizard', reason: '节点 type 由通用渲染器注册体系持有，不进入属性编辑。' },
  id: { owner: 'Wizard.vue scoped registry 的 id 注册', reason: '通用节点标识，用于组件动作定位，不作为 wizard 业务属性；name 才是可见表单名称属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node 与 Wizard.vue root 通用 class 槽位', reason: '通用节点类名，由外观通用 className 槽位编辑；区域类名走 stepsClassName/stepClassName/bodyClassName/footerClassName/actionClassName。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联样式作用于外层节点，不重复声明 style 对象。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Wizard.vue', reason: 'WIZARD_STYLES 显式 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'Wizard.vue 自身不调用 useCustomStyle', reason: '不声明 selectors；外层节点样式通道由 SchemaRenderer 通用槽位负责。' },
  onEvent: { owner: '事件页 EventEditor + WIZARD_EVENTS（8 专有 + 3 宿主鼠标）', reason: '专有事件由 Wizard.vue dispatchWizardEvent 经 rendererApi.dispatch 真实派发；宿主鼠标由外层 .vamis-node 派发。' },
  value: { owner: 'Wizard.vue 独立 scope（scope: self）数据域', reason: 'Wizard 不读取 schema.value；值来自数据域/步骤表单回流。' },
  defaultValue: { owner: '步骤表单与数据域初始值', reason: 'Wizard 不读取 schema.defaultValue。' },
  actions: { owner: '步骤级 step.actions（每步自定义按钮数组）', reason: '顶层 schema.actions 运行时不读取；步骤 actions 由 wizardHasCustomActions 读取。' },
  desc: { owner: '无 FormItem 外壳的 Wizard', reason: 'Wizard 不是 FormItem，不提供 description/desc 属性。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible 计算', reason: '公共状态组提供 visible 开关并控制宿主节点显隐，不作为 wizard 专有属性重复声明。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible 公式', reason: '公共状态组提供 visibleOn 条件表达式输入。' },
}

export const WIZARD_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'wizard',
  properties: WIZARD_PROPERTIES,
  styles: WIZARD_STYLES,
  events: WIZARD_EVENTS,
  actions: WIZARD_ACTIONS,
}
