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
          title: '上下文',
          properties: {
            nativeEvent: {
              type: 'object',
              title: '鼠标事件对象',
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
    eventLabel: '点击',
    description: '点击时触发',
    defaultShow: true,
    dataSchema: mouseEventDataSchema(),
  },
  {
    eventName: ACTION_EVENT.mouseenter,
    eventLabel: '鼠标移入',
    description: '鼠标移入时触发',
    dataSchema: mouseEventDataSchema(),
  },
  {
    eventName: ACTION_EVENT.mouseleave,
    eventLabel: '鼠标移出',
    description: '鼠标移出时触发',
    dataSchema: mouseEventDataSchema(),
  },
]
