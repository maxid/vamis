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
    options: [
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
    ],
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
]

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
]

export const ACTION_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'action',
  properties: ACTION_PROPERTIES,
  styles: ACTION_STYLES,
  events: ACTION_EVENTS,
}
