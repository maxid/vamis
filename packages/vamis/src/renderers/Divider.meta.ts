import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'

export const DIVIDER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type DividerEventName = (typeof DIVIDER_EVENT)[keyof typeof DIVIDER_EVENT]

export interface DividerEventContext {
  nativeEvent?: {
    type: string
    target?: { className: string }
  }
}

function dividerMouseEventDataSchema(): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        context: {
          type: 'object',
          title: 'Divider.event.data.context',
          properties: {
            nativeEvent: {
              type: 'object',
              title: 'Divider.event.data.nativeEvent',
            },
          },
        },
      },
    },
  ]
}

export const DIVIDER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: DIVIDER_EVENT.click,
    eventLabel: 'Divider.event.click',
    description: 'Divider.event.click.description',
    defaultShow: true,
    dataSchema: dividerMouseEventDataSchema(),
  },
  {
    eventName: DIVIDER_EVENT.mouseenter,
    eventLabel: 'Divider.event.mouseenter',
    description: 'Divider.event.mouseenter.description',
    dataSchema: dividerMouseEventDataSchema(),
  },
  {
    eventName: DIVIDER_EVENT.mouseleave,
    eventLabel: 'Divider.event.mouseleave',
    description: 'Divider.event.mouseleave.description',
    dataSchema: dividerMouseEventDataSchema(),
  },
]

export const DIVIDER_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'lineStyle',
    labelKey: 'Divider.property.lineStyle',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Divider.property.lineStyle.option.solid', value: 'solid' },
      { labelKey: 'Divider.property.lineStyle.option.dashed', value: 'dashed' },
    ],
  },
  {
    name: 'direction',
    labelKey: 'Divider.property.direction',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Divider.property.direction.option.horizontal', value: 'horizontal' },
      { labelKey: 'Divider.property.direction.option.vertical', value: 'vertical' },
    ],
  },
  {
    name: 'color',
    labelKey: 'Divider.property.color',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'rotate',
    labelKey: 'Divider.property.rotate',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'title',
    labelKey: 'Divider.property.title',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'titleClassName',
    labelKey: 'Divider.property.titleClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'titlePosition',
    labelKey: 'Divider.property.titlePosition',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Divider.property.titlePosition.option.left', value: 'left' },
      { labelKey: 'Divider.property.titlePosition.option.center', value: 'center' },
      { labelKey: 'Divider.property.titlePosition.option.right', value: 'right' },
    ],
  },
]

export interface DividerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const DIVIDER_NON_PROPERTY_FIELDS: Record<string, DividerNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer 节点 type 与 RENDERER_DEFS/register.ts（canonical divider，无 alias）',
    reason: '节点渲染类型身份标识，不作为分割线业务属性编辑。',
  },
  id: {
    owner: 'SchemaRenderer nodeId 与 useCustomStyle 样式 ID（themeCss/wrapperCustomStyle 类名后缀）',
    reason: '通用节点 id 与样式注入标识，由节点通用标识与 CustomStyle 管道负责。',
  },
  name: {
    owner: '通用 Schema 节点标识（作用域与目标组件定位）',
    reason: 'Divider.vue 与 divider.ts 均不消费 name，归通用节点标识而非分割线专有外观属性。',
  },
  className: {
    owner: 'SchemaRenderer.vue 外层 .vamis-node 包裹 div（resolveClassName）+ 外观页 formItemAppearance 的 className 字段',
    reason: 'className 落在宿主包裹节点而非 themeCss 控制键；外观页通用基本样式组已提供编辑，避免重复。',
  },
  style: {
    owner: 'SchemaRenderer.vue 外层 nodeStyle（resolveInlineStyle）+ 外观页 formItemAppearance 的 style.width/height/background/color',
    reason: '内联 style 作用于外层包裹节点（Divider.vue dividerTransform 首参为 undefined，不读 style.transform），通用外观字段已覆盖。',
  },
  themeCss: {
    owner: 'DIVIDER_STYLES 契约区域（titleWrapperControlClassName / titleControlClassName）与外观页 theme-base-fields',
    reason: 'themeCss 各控制键由对应 contract-style 区域控件编辑，不重复建顶层对象属性。',
  },
  wrapperCustomStyle: {
    owner: 'useCustomStyleEffect CSS 注入管道（保留 schema 透传与往返保真）',
    reason: 'Divider.vue 仅解构 themeClass、未把 wrapperClass 挂到任何 DOM 元素，.wrapperCustomStyle-{id} 选择器无匹配目标；不声明 selectors 伪造生效能力。',
  },
  onEvent: {
    owner: '属性面板事件页 EventEditor + DIVIDER_CONTRACT.events',
    reason: '事件监听与动作列表由事件页与事件契约负责，避免属性页重复编辑。',
  },
  disabled: {
    owner: '属性页公共状态组 stateGroup（switch disabled）',
    reason: '公共「状态」组已提供禁用字段；Divider.vue 无专有 disabled 外观分支，不重复纳入契约属性。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup（visible）+ SchemaRenderer visible 计算',
    reason: '公共「状态」组已提供可见开关，由 SchemaRenderer 统一显隐，不重复纳入契约属性。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup（visibleOn 表达式输入）',
    reason: '公共「状态」组已提供条件显隐输入，不重复纳入契约属性。',
  },
}

export const DIVIDER_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'titleWrapperControlClassName',
    labelKey: 'Divider.style.titleWrapperControlClassName',
    states: ['default'],
    capabilities: ['border'],
  },
  {
    className: 'titleControlClassName',
    labelKey: 'Divider.style.titleControlClassName',
    states: ['default'],
    capabilities: ['font', 'background'],
  },
]

export const DIVIDER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'divider',
  properties: DIVIDER_PROPERTIES,
  styles: DIVIDER_STYLES,
  events: DIVIDER_EVENTS,
}
