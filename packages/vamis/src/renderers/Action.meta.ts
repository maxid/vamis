import type { ComponentContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'

export const ACTION_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ActionEventName = (typeof ACTION_EVENT)[keyof typeof ACTION_EVENT]

export interface ActionEventContext {
  nativeEvent?: {
    type: string
    target?: { className: string }
  }
}

export interface ActionEventMeta {
  eventName: ActionEventName
  eventLabel: string
  description?: string
  defaultShow?: boolean
  dataSchema?: Array<Record<string, unknown>>
}

function mouseEventDataSchema(): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        context: {
          type: 'object',
          title: 'Action.event.data.context',
          properties: {
            nativeEvent: {
              type: 'object',
              title: 'Action.event.data.nativeEvent',
            },
          },
        },
      },
    },
  ]
}

export const ACTION_EVENTS: readonly ActionEventMeta[] = [
  {
    eventName: ACTION_EVENT.click,
    eventLabel: 'Action.event.click',
    description: 'Action.event.click.description',
    defaultShow: true,
    dataSchema: mouseEventDataSchema(),
  },
  {
    eventName: ACTION_EVENT.mouseenter,
    eventLabel: 'Action.event.mouseenter',
    description: 'Action.event.mouseenter.description',
    dataSchema: mouseEventDataSchema(),
  },
  {
    eventName: ACTION_EVENT.mouseleave,
    eventLabel: 'Action.event.mouseleave',
    description: 'Action.event.mouseleave.description',
    dataSchema: mouseEventDataSchema(),
  },
]

const ACTION_LEVEL_OPTIONS = [
  { labelKey: 'Action.property.level.option.default', value: 'default' },
  { labelKey: 'Action.property.level.option.link', value: 'link' },
  { labelKey: 'Action.property.level.option.primary', value: 'primary' },
  { labelKey: 'Action.property.level.option.light', value: 'light' },
  { labelKey: 'Action.property.level.option.dark', value: 'dark' },
  { labelKey: 'Action.property.level.option.info', value: 'info' },
  { labelKey: 'Action.property.level.option.success', value: 'success' },
  { labelKey: 'Action.property.level.option.warning', value: 'warning' },
  { labelKey: 'Action.property.level.option.danger', value: 'danger' },
  { labelKey: 'Action.property.level.option.secondary', value: 'secondary' },
  { labelKey: 'Action.property.level.option.enhance', value: 'enhance' },
] as const

export const ACTION_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'block',
    labelKey: 'Action.property.block',
    valueType: 'boolean',
    defaultValue: false,
    edit: 'auto',
  },
  {
    name: 'label',
    labelKey: 'Action.property.label',
    valueType: 'string',
    accepts: [false],
    edit: 'auto',
  },
  {
    name: 'level',
    labelKey: 'Action.property.level',
    valueType: 'string',
    edit: 'auto',
    options: ACTION_LEVEL_OPTIONS,
  },
  {
    name: 'size',
    labelKey: 'Action.property.size',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Action.property.size.option.xs', value: 'xs' },
      { labelKey: 'Action.property.size.option.sm', value: 'sm' },
      { labelKey: 'Action.property.size.option.md', value: 'md' },
      { labelKey: 'Action.property.size.option.lg', value: 'lg' },
    ],
  },
  {
    name: 'confirmText',
    labelKey: 'Action.property.confirmText',
    valueType: 'string',
    accepts: [false],
    edit: 'auto',
  },
  {
    name: 'confirmTitle',
    labelKey: 'Action.property.confirmTitle',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'tooltip',
    labelKey: 'Action.property.tooltip',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'disabledTip',
    labelKey: 'Action.property.disabledTip',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'tooltipPlacement',
    labelKey: 'Action.property.tooltipPlacement',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Action.property.tooltipPlacement.option.top', value: 'top' },
      { labelKey: 'Action.property.tooltipPlacement.option.right', value: 'right' },
      { labelKey: 'Action.property.tooltipPlacement.option.bottom', value: 'bottom' },
      { labelKey: 'Action.property.tooltipPlacement.option.left', value: 'left' },
    ],
  },
  {
    name: 'badge',
    labelKey: 'Action.property.badge',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'icon',
    labelKey: 'Action.property.icon',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'rightIcon',
    labelKey: 'Action.property.rightIcon',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'actionType',
    labelKey: 'Action.property.actionType',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Action.property.actionType.option.ajax', value: 'ajax' },
      { labelKey: 'Action.property.actionType.option.toast', value: 'toast' },
      { labelKey: 'Action.property.actionType.option.dialog', value: 'dialog' },
      { labelKey: 'Action.property.actionType.option.drawer', value: 'drawer' },
      { labelKey: 'Action.property.actionType.option.setValue', value: 'setValue' },
      { labelKey: 'Action.property.actionType.option.reload', value: 'reload' },
      { labelKey: 'Action.property.actionType.option.url', value: 'url' },
      { labelKey: 'Action.property.actionType.option.link', value: 'link' },
      { labelKey: 'Action.property.actionType.option.submit', value: 'submit' },
      { labelKey: 'Action.property.actionType.option.reset', value: 'reset' },
    ],
  },
  {
    name: 'msg',
    labelKey: 'Action.property.msg',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'url',
    labelKey: 'Action.property.url',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'api',
    labelKey: 'Action.property.api',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'activeLevel',
    labelKey: 'Action.property.activeLevel',
    valueType: 'string',
    edit: 'auto',
    options: ACTION_LEVEL_OPTIONS,
  },
  { name: 'primary', labelKey: 'Action.property.primary', valueType: 'boolean', edit: 'auto' },
  { name: 'active', labelKey: 'Action.property.active', valueType: 'boolean', edit: 'auto' },
  { name: 'activeClassName', labelKey: 'Action.property.activeClassName', valueType: 'string', edit: 'auto' },
  { name: 'countDown', labelKey: 'Action.property.countDown', valueType: 'number', edit: 'auto' },
  { name: 'countDownTpl', labelKey: 'Action.property.countDownTpl', valueType: 'string', edit: 'auto' },
  { name: 'hotKey', labelKey: 'Action.property.hotKey', valueType: 'string', edit: 'auto' },
  { name: 'loading', labelKey: 'Action.property.loading', valueType: 'boolean', edit: 'auto' },
  { name: 'loadingOn', labelKey: 'Action.property.loadingOn', valueType: 'string', edit: 'auto' },
  { name: 'redirect', labelKey: 'Action.property.redirect', valueType: 'string', edit: 'auto' },
  { name: 'downloadFileName', labelKey: 'Action.property.downloadFileName', valueType: 'string', edit: 'auto' },
  { name: 'fileName', labelKey: 'Action.property.fileName', valueType: 'string', edit: 'auto' },
  { name: 'blank', labelKey: 'Action.property.blank', valueType: 'boolean', edit: 'auto' },
  { name: 'copyFormat', labelKey: 'Action.property.copyFormat', valueType: 'string', edit: 'auto' },
  { name: 'title', labelKey: 'Action.property.title', valueType: 'string', edit: 'auto' },
  { name: 'iconOnly', labelKey: 'Action.property.iconOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'tooltipRootClose', labelKey: 'Action.property.tooltipRootClose', valueType: 'boolean', edit: 'auto' },
  { name: 'vendor', labelKey: 'Action.property.vendor', valueType: 'string', edit: 'auto' },
  { name: 'popOverContainerSelector', labelKey: 'Action.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
  { name: 'body', labelKey: 'Action.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'feedback', labelKey: 'Action.property.feedback', valueType: 'schema', edit: 'custom' },
  { name: 'dialog', labelKey: 'Action.property.dialog', valueType: 'schema', edit: 'custom' },
  { name: 'drawer', labelKey: 'Action.property.drawer', valueType: 'schema', edit: 'custom' },
  { name: 'toast', labelKey: 'Action.property.toast', valueType: 'object', edit: 'custom' },
  { name: 'required', labelKey: 'Action.property.required', valueType: 'array', edit: 'custom' },
  { name: 'nextCondition', labelKey: 'Action.property.nextCondition', valueType: 'schema', edit: 'custom' },
  { name: 'close', labelKey: 'Action.property.close', valueType: 'schema', edit: 'custom' },
  { name: 'tooltipTrigger', labelKey: 'Action.property.tooltipTrigger', valueType: 'schema', edit: 'custom' },
  { name: 'reload', labelKey: 'Action.property.reload', valueType: 'string', edit: 'custom' },
  { name: 'args', labelKey: 'Action.property.args', valueType: 'object', edit: 'custom' },
  { name: 'messages', labelKey: 'Action.property.messages', valueType: 'object', edit: 'custom' },
  { name: 'onClick', labelKey: 'Action.property.onClick', valueType: 'schema', edit: 'custom' },
]

export interface ActionNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const ACTION_NON_PROPERTY_FIELDS: Record<string, ActionNonPropertyFieldMeta> = {
  link: {
    owner: '契约属性 url（actionType=url/link 显示）+ actionJumpUrl 的 rec.link 回退',
    reason: 'url 面板字段已覆盖跳转目标；旧 schema.link 仍被 actionJumpUrl 读取且保真，不重复建同义面板项。',
  },
  onEvent: {
    owner: '事件页 EventEditor + ACTION_CONTRACT.events',
    reason: '事件监听与动作列表由事件页与事件契约负责，避免属性页重复编辑。',
  },
  target: {
    owner: 'runAction 通用目标解析（resolveActionTargets/actionComponents/reload）+ EventActionDialog componentId',
    reason: '通用动作路由目标参数，Action.vue 自身渲染不读 target。',
  },
  copy: {
    owner: 'runAction copy 处理器（action.copy）+ EventActionDialog copy 字段',
    reason: 'copy 动作内容模板参数；按钮顶层 copy 经 runAction 透传保持兼容，不列为按钮自有渲染属性。',
  },
  content: {
    owner: 'runAction copy 处理器回退（action.content || action.args?.content）',
    reason: 'copy 动作内容回退参数，与按钮容器 body 区分，归通用动作参数。',
  },
  componentId: {
    owner: 'runAction 组件目标定位（findTargetComponent/actionComponents）+ EventActionDialog componentId',
    reason: '通用组件目标 ID 参数（优先于 componentName/target），归通用动作目标参数。',
  },
  componentName: {
    owner: 'runAction 组件目标定位（findTargetComponent/actionComponents）',
    reason: '通用组件 name 目标定位参数（次于 componentId），归通用动作目标参数。',
  },
  value: {
    owner: 'runAction applySetValue + EventActionDialog 值参数',
    reason: 'setValue/setData/setState 动作的值参数，非按钮渲染属性。',
  },
  data: {
    owner: 'runAction reload/broadcast 数据映射 + SchemaObject.data 作用域',
    reason: '动作附加数据/合并数据参数，归通用动作参数。',
  },
  dataMergeMode: {
    owner: 'runAction applySetValue / reload（merge | override）',
    reason: '数据合并模式枚举，归通用动作参数。',
  },
  outputVar: {
    owner: 'runAction ajax/dialog/drawer/validate 结果变量写入',
    reason: '动作输出变量名参数，归通用动作参数。',
  },
  waitForAction: {
    owner: 'runAction dialog/drawer 处理器等待确认结果',
    reason: '浮层动作是否阻塞后续动作的控制参数，归通用动作参数。',
  },
  expression: {
    owner: 'runAction 动作执行条件闸门',
    reason: '动作执行条件表达式，归通用动作控制参数。',
  },
  preventDefault: {
    owner: 'runAction 末尾 truthyFlag(preventDefault)',
    reason: '通用事件默认行为控制参数。',
  },
  stopPropagation: {
    owner: 'runAction 末尾 truthyFlag(stopPropagation)',
    reason: '通用事件传播控制参数。',
  },
  ignoreError: {
    owner: 'runAction catch 分支 ignoreError',
    reason: '通用动作异常吞没开关，归通用动作控制参数。',
  },
  ignoreConfirm: {
    owner: 'Action.vue onClick 固定传 ignoreConfirm:true（自身先跑 confirmText）',
    reason: 'Action.vue 已先执行按钮 confirmText 确认，内部防二次确认标记不对作者重复暴露。',
  },
  mergeData: {
    owner: 'Amis Action 兼容字段（Vamis runAction 当前未读顶层 mergeData）',
    reason: 'Amis 兼容保留位，Vamis 动作数据合并由 dataMergeMode/args 控制，不伪造面板能力。',
  },
  to: {
    owner: 'actionMailto（runAction email 处理器）',
    reason: 'email 动作收件人参数（顶层或 args），非按钮渲染属性。',
  },
  cc: {
    owner: 'actionMailto（runAction email 处理器）',
    reason: 'email 动作抄送参数，归 email 动作参数。',
  },
  bcc: {
    owner: 'actionMailto（runAction email 处理器）',
    reason: 'email 动作密送参数，归 email 动作参数。',
  },
  subject: {
    owner: 'actionMailto（runAction email 处理器）',
    reason: 'email 动作主题参数，归 email 动作参数。',
  },
  disabled: {
    owner: '属性页公共状态组 stateGroup（switch disabled）',
    reason: '公共「状态」组已提供禁用开关，运行时由 SchemaRenderer 透传 props.disabled。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup（visible pipeIn/pipeOut）',
    reason: '公共「状态」组已提供可见开关，不重复纳入契约属性。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup（visibleOn 表达式输入）',
    reason: '公共「状态」组已提供条件显隐输入，不重复纳入契约属性。',
  },
  className: {
    owner: 'ACTION_STYLES.className + CustomStyle 管道',
    reason: '基础 class 样式区域由 styles 契约与外观页负责。',
  },
  iconClassName: {
    owner: 'ACTION_STYLES.iconClassName + CustomStyle 管道',
    reason: '图标样式区域（含 iconSize extra）由 styles 契约与外观页负责。',
  },
  themeCss: {
    owner: 'CustomStyle 管道（外观页 themeCss 控件与 CSS 编辑器）',
    reason: '主题样式对象由外观页样式控件负责。',
  },
  wrapperCustomStyle: {
    owner: 'CustomStyle 管道（外观页 contract-style CSS 编辑器）',
    reason: '嵌套自定义 CSS 由 styles selectors 与 CssCodeEditor 负责。',
  },
  type: {
    owner: 'SchemaRenderer 节点 type / RENDERER_DEFS 别名（actionKind 回退 submit/reset）',
    reason: '节点渲染类型标识，由节点类型身份负责，不作为按钮业务属性编辑。',
  },
  name: {
    owner: '通用 Schema 节点标识（countdownStorageKey 读取 name）',
    reason: '通用组件 name 标识，用于作用域与倒计时存储 key，非按钮专有外观属性。',
  },
  id: {
    owner: '通用 Schema 节点 id（countdownStorageKey 回退读取 id）',
    reason: '通用节点 id 标识，非按钮专有外观属性。',
  },
  __cardAction: {
    owner: 'Card 渲染器内部卡片动作布局标记',
    reason: '宿主注入的内部布局标记（__ 前缀），不对作者暴露为属性控件。',
  },
}

export const ACTION_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'className',
    labelKey: 'Action.style.className',
    states: ['default', 'hover', 'active'],
    capabilities: ['font', 'background', 'border', 'padding', 'margin', 'radius'],
    selectors: [
      { labelKey: 'Action.style.className.selector.root', selector: '.vamis-button', isRoot: true },
      { labelKey: 'Action.style.className.selector.content', selector: 'span' },
    ],
  },
  {
    className: 'iconClassName',
    labelKey: 'Action.style.iconClassName',
    states: ['default', 'hover', 'active'],
    capabilities: ['font'],
    selectors: [
      { labelKey: 'Action.style.iconClassName.selector.icon', selector: 'i' },
    ],
  },
]

export const ACTION_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'action',
  properties: ACTION_PROPERTIES,
  styles: ACTION_STYLES,
  events: ACTION_EVENTS,
}
