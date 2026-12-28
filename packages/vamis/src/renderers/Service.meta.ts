import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const SERVICE_EVENT = {
  init: 'init',
  fetchInited: 'fetchInited',
  fetchSchemaInited: 'fetchSchemaInited',
} as const

export type ServiceEventName = (typeof SERVICE_EVENT)[keyof typeof SERVICE_EVENT]

export const SERVICE_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'api', labelKey: 'Service.property.api', valueType: 'object', edit: 'custom' },
  { name: 'schemaApi', labelKey: 'Service.property.schemaApi', valueType: 'object', edit: 'custom' },
  { name: 'ws', labelKey: 'Service.property.ws', valueType: 'object', edit: 'custom' },
  {
    name: 'initFetch',
    labelKey: 'Service.property.initFetch',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'initFetchSchema',
    labelKey: 'Service.property.initFetchSchema',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'interval',
    labelKey: 'Service.property.interval',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'silentPolling', labelKey: 'Service.property.silentPolling', valueType: 'boolean', edit: 'auto' },
  {
    name: 'stopAutoRefreshWhen',
    labelKey: 'Service.property.stopAutoRefreshWhen',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'dataProvider', labelKey: 'Service.property.dataProvider', valueType: 'string', edit: 'custom' },
  { name: 'messages', labelKey: 'Service.property.messages', valueType: 'object', edit: 'custom' },
  {
    name: 'showErrorMsg',
    labelKey: 'Service.property.showErrorMsg',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'loadingConfig', labelKey: 'Service.property.loadingConfig', valueType: 'object', edit: 'custom' },
  { name: 'data', labelKey: 'Service.property.data', valueType: 'object', edit: 'custom' },
  { name: 'body', labelKey: 'Service.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'name', labelKey: 'Service.property.name', valueType: 'string', edit: 'auto' },
]

export const SERVICE_STYLES: readonly ComponentStyleContract[] = []

const serviceEventDataSchema = (withResponse: boolean): ReadonlyArray<Record<string, unknown>> => [
  {
    type: 'object',
    properties: {
      data: {
        type: 'object',
        title: 'Service.event.data.data',
        ...(withResponse
          ? {
              properties: {
                responseData: { title: 'Service.event.data.responseData' },
                responseStatus: { type: 'number', title: 'Service.event.data.responseStatus' },
                responseMsg: { type: 'string', title: 'Service.event.data.responseMsg' },
                error: { type: 'boolean', title: 'Service.event.data.error' },
              },
            }
          : {}),
      },
    },
  },
]

export const SERVICE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: SERVICE_EVENT.init,
    eventLabel: 'Service.event.init',
    description: 'Service.event.init.description',
    dataSchema: serviceEventDataSchema(false),
  },
  {
    eventName: SERVICE_EVENT.fetchInited,
    eventLabel: 'Service.event.fetchInited',
    description: 'Service.event.fetchInited.description',
    dataSchema: serviceEventDataSchema(true),
  },
  {
    eventName: SERVICE_EVENT.fetchSchemaInited,
    eventLabel: 'Service.event.fetchSchemaInited',
    description: 'Service.event.fetchSchemaInited.description',
    dataSchema: serviceEventDataSchema(true),
  },
  ...createHostMouseEvents('Service'),
]

export const SERVICE_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'reload',
    actionLabel: 'Service.action.reload',
    description: 'Service.action.reload.description',
  },
  {
    actionType: 'rebuild',
    actionLabel: 'Service.action.rebuild',
    description: 'Service.action.rebuild.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'Service.action.setValue',
    description: 'Service.action.setValue.description',
  },
]

export interface ServiceNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SERVICE_NON_PROPERTY_FIELDS: Record<string, ServiceNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS service', reason: '节点 type 保持 service。' },
  id: { owner: 'Service scoped API id（props.schema.id）', reason: 'id 用作 scoped 组件标识，不是业务 Schema 属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: 'Service.vue 根固定 data-vamis-service，未消费 schema.className。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: 'Service.vue 未消费 schema.style。' },
  themeCss: { owner: '无运行时挂载：Service.vue 未调用 useCustomStyle / CustomStyle', reason: 'SERVICE_STYLES 显式 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Service.vue 未调用 useCustomStyle', reason: '不声明 selectors，原值透传保真。' },
  onEvent: { owner: '事件页 EventEditor + SERVICE_CONTRACT.events', reason: '事件监听与动作链归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件表达式。' },
  'messages.*': { owner: 'Service.vue messages.fetchSuccess/fetchFailed，由 messages（object custom JSON）编辑', reason: '消息覆写是嵌套对象字段，不拆顶层属性。' },
  'api.*': { owner: 'core requestApi/nodeApi，由 api（api-config-control）编辑', reason: 'url/method/data/messages 等属于 API 配置对象。' },
  'schemaApi.*': { owner: 'core requestApi + serviceRemoteSchema，由 schemaApi（api-config-control）编辑', reason: '远程 Schema API 整体配置，不拆嵌套字段。' },
  'ws.*': { owner: 'core normalizeServiceWsApi + env.wsFetcher，由 ws（object custom JSON）编辑', reason: 'WebSocket 配置整体编辑，不拆嵌套字段。' },
  'dataProvider.*': { owner: 'core initServiceDataProviders 按事件键消费，由 dataProvider（textarea 字符串或只读对象卡）编辑', reason: 'provider 可为字符串/函数/按事件对象，不拆为顶层属性。' },
  'loadingConfig.*': { owner: 'Spinner loadingConfig 消费方', reason: '加载配置对象整体编辑。' },
  initFetchOn: { owner: 'Service.vue 未消费 initFetchOn', reason: 'Vamis 只读取 initFetch，不虚报未接入字段。' },
  hideError: { owner: 'Service.vue 未消费 hideError（以 showErrorMsg 为准）', reason: '不把 Amis 旧字段误列为真实属性。' },
  errorClassName: { owner: 'Service.vue 未消费 errorClassName', reason: '不把 Amis 旧字段误列为真实属性。' },
}

export const SERVICE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'service',
  properties: SERVICE_PROPERTIES,
  styles: SERVICE_STYLES,
  events: SERVICE_EVENTS,
  actions: SERVICE_ACTIONS,
}
