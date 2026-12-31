import type { Component } from 'vue'
import type { VamisEventBus } from './event-bus'
import type { VamisDiagnostic } from './diagnostic'
import type { ReplaceTextIgnoreKeys } from './utils/schema-locale'
import type { TranslateFn } from './locale'
import type { Direction } from './direction'

export type PlainObject = Record<string, any>

/** Vamis chrome 圆角全局开关。缺省 / 'default' 对齐 Amis；'round' 切到 --borderRadiusLg。 */
export type ChromeRadiusMode = 'default' | 'round'

export type SchemaCollection = SchemaNode | SchemaNode[]

/** YAML/JSON 子节点可以是字符串、数字、布尔；`false` 表示不渲染。 */
export type SchemaNode = string | number | boolean | SchemaObject

export interface SchemaObject extends PlainObject {
  type?: string
  $ref?: string
  definitions?: Record<string, SchemaObject>
  name?: string
  id?: string
  /** Amis 表单/面板：`false` 隐藏标题；对象走子渲染器。 */
  title?: string | false | SchemaObject
  /** Amis 表单项：`false` 隐藏 label。 */
  label?: string | false
  className?: string | Record<string, boolean | string>
  style?: string | Record<string, string>
  cssVars?: Record<string, string>
  density?: 'compact' | 'comfortable'
  body?: SchemaCollection
  visible?: boolean
  visibleOn?: string
  hidden?: boolean
  hiddenOn?: string
  disabled?: boolean
  disabledOn?: string
  static?: boolean
  staticOn?: string
  staticSchema?: unknown
  staticPlaceholder?: string
  onEvent?: Record<string, {
    actions: ActionSchema[]
    weight?: number
    debounce?: { maxWait?: number; wait?: number; leading?: boolean; trailing?: boolean }
    track?: { id: string; name: string }
  }>
}

export interface JumpToOptions {
  blank?: boolean
  actionType?: string
}

export interface ActionSchema extends SchemaObject {
  actionType?: string
  /** 目标组件：componentId 优先，其次 componentName（name），最后 target。 */
  componentName?: string
  api?: SchemaApi
  dialog?: SchemaObject
  drawer?: SchemaObject
  url?: string
  link?: string
  blank?: boolean
  confirmText?: string
  confirmTitle?: string
  /** Action 按钮已确认过后，原生动作不再弹第二次。对齐 Amis `ignoreConfirm`。 */
  ignoreConfirm?: boolean
  dataMergeMode?: 'merge' | 'override'
  redirect?: string
  feedback?: SchemaObject | string
  reload?: string
  copy?: string
  content?: string
  copyFormat?: string
  fileName?: string
  downloadFileName?: string
  close?: boolean | string
  /** dialog / drawer 动作：下一条数据的条件（CRUD 操作并下一个）。缺省 true。 */
  nextCondition?: boolean | string
  required?: string[]
}

/** URL 与宿主操作互斥；HTTP fetcher 仍只接收 url 必填的 ApiObject。 */
export type SchemaApi = string | (ApiObject & { operation?: never }) | OperationApi

/** 操作名是宿主显式注册的完整键，不是模板或 SDK 对象路径。 */
export interface OperationApi extends Pick<ApiObject,
  'sendOn' | 'cache' | 'requestAdaptor' | 'adaptor' | 'responseData' | 'replaceData' |
  'convertKeyToPath' | 'autoRefresh' | 'silent' | 'trackExpression' | 'messages'
> {
  operation: string
  url?: never
  method?: Exclude<ApiObject['method'], 'js' | 'jsonp'>
  data?: PlainObject
}

/** 宿主在闭包中调用 SDK 并把模型投影成业务信封；core 不持有客户端。 */
export type OperationHandler = (
  data: PlainObject,
  options: { signal?: AbortSignal },
) => Promise<{ status: number; msg?: string; data: unknown }>

/** 兼容已有拦截器的字符串 url 接口：SDK 请求的拦截器视图中 url 为空串，参数始终在 data。 */
export interface InterceptorApi extends ApiObject {
  operation?: string
}

export type RequestAdaptor = (
  api: InterceptorApi,
  context: PlainObject,
) => InterceptorApi | Promise<InterceptorApi>

export type ResponseAdaptor = (
  payload: any,
  response: any,
  api: InterceptorApi,
  context: PlainObject,
) => any

/** 通用请求拦截器（与 Amis 6.13 `RequestAdaptor` 签名一致）。 */
export type ApiRequestInterceptor = RequestAdaptor

/** 响应拦截器 stage：`'raw'` 在 finalize 前处理原始报文，默认 `'normalized'` 在归一化/responseData 后处理业务 data。 */
export type ApiResponseInterceptorStage = 'raw' | 'normalized'

/** 通用响应拦截器（与 Amis 6.13 `ResponseAdaptor` 签名兼容：返回 undefined/null 时回退当前 payload）。 */
export type ApiResponseInterceptor = (
  payload: any,
  response: any,
  api: InterceptorApi,
  context: PlainObject,
) => any | Promise<any>

export interface ApiResponseInterceptorEntry {
  fn: ApiResponseInterceptor
  stage?: ApiResponseInterceptorStage
}

export type ApiResponseInterceptorInput = ApiResponseInterceptor | ApiResponseInterceptorEntry

/**
 * 通用接口响应信封字段映射配置（纯 JSON、业务无关）：让 `requestApi` 直接消费非 Amis `status:0` 的后端信封，
 * 无需后端改格式或在 fetcher 出口手写拆包。默认不传时 `normalizePayload` 行为完全不变。
 * 字段路径支持点路径（如 `'body.code'`）；成功码比较对标量字符串/数字按字符串值相等、布尔严格相等。
 */
export interface ApiEnvelopeConfig {
  /** 业务状态码字段路径，默认 `'status'`；配置 `codeField` 或 `successCode` 即启用业务码判定（未配 `successCode` 时成功码默认 0）。 */
  codeField?: string
  /** 视为成功的业务码（单值或数组多值），支持字符串/数字等价匹配（如 `2000000` 或 `'0'`）。 */
  successCode?: string | number | Array<string | number>
  /** 成功标记字段路径（如 `'success'`）；与业务码规则同时配置时两者须同时满足（AND）。 */
  successField?: string
  /** `successField` 的期望成功值，默认 `true`（单独配 `successValue` 也会启用成功标记判定）。 */
  successValue?: boolean | string | number
  /** 消息字段路径；未配时回退读取 `msg` 再回退 `message`。 */
  msgField?: string
  /** 业务数据字段路径，默认 `'data'`；设为空字符串 `''` 表示整个响应体就是业务数据。 */
  dataField?: string
}

export interface ApiObject {
  method?: 'get' | 'post' | 'put' | 'patch' | 'delete' | 'jsonp' | 'js'
  url: string
  data?: PlainObject | string
  headers?: Record<string, string>
  dataType?: 'json' | 'form' | 'form-data'
  responseType?: 'json' | 'blob' | 'arraybuffer' | 'text'
  sendOn?: string
  cache?: number
  requestAdaptor?: string | RequestAdaptor
  adaptor?: string | ResponseAdaptor
  /** 单接口级响应信封字段映射，优先级高于 `env.apiEnvelope`（仅作用于响应报文，不受 `adaptor` 函数依赖）。 */
  envelope?: ApiEnvelopeConfig
  responseData?: PlainObject
  replaceData?: boolean
  convertKeyToPath?: boolean
  autoRefresh?: boolean
  silent?: boolean
  trackExpression?: string
  qsOptions?: PlainObject | string
  graphql?: string
  mockResponse?: any
  messages?: { success?: string; failed?: string }
  query?: PlainObject
  context?: PlainObject
  /** GET 时是否把 data 拼进 query，默认 true */
  attachDataToQuery?: boolean
  /** 即使 url 含 `$` 也把当前域拼进 query */
  forceAppendDataToQuery?: boolean
  /** download 时覆盖文件名；仍建议接口返回 Content-Disposition */
  downloadFileName?: string
}

/** 对齐 Amis `WsObject`：`ws` 对象形式经 buildApi 后传给 `env.wsFetcher`。 */
export interface WsObject {
  url: string
  responseKey?: string
  body?: any
  data?: any
  method?: ApiObject['method']
  query?: PlainObject
  messages?: ApiObject['messages']
  [key: string]: any
}

export type WsFetcher = (
  ws: WsObject,
  onMessage: (data: any) => void,
  onError: (error: any) => void,
) => { close?: () => void } | void

export interface Payload {
  status: number
  msg?: string
  defaultMsg?: string
  data?: any
  ok?: boolean
  msgTimeout?: number
  errors?: any
  fileName?: string
}

export type RendererTest = RegExp | ((path: string, schema?: SchemaObject) => boolean)

/** `registerRenderer({ schema })` 字段说明。字符串当作 description。 */
export type SchemaFieldInput = string | {
  title?: string
  description: string
  category?: string
  detail?: string
}

/** 组件自述。写在 `registerRenderer` 上即进入 schema 智能感知，不必另维护一份目录。 */
export interface RendererSchema {
  category?: string
  formItem?: boolean
  slots?: string[]
  properties?: Record<string, SchemaFieldInput>
  events?: Record<string, SchemaFieldInput>
  actions?: Record<string, SchemaFieldInput>
}

export interface RendererConfig {
  type: string
  alias?: string[]
  component: Component
  isFormItem?: boolean
  isolateScope?: boolean
  /** D1：inherit 沿用父域；self 建子域仍可向上查；isolate 不向上查 */
  scope?: 'inherit' | 'self' | 'isolate'
  /** 无精确 type 时的兜底匹配；与 Amis 一样 weight 越低越先命中 */
  test?: RendererTest
  weight?: number
  /** Amis `wrap: false`：不落 `.vamis-node` 包装层（hidden 这类功能性组件）。 */
  wrap?: boolean
  /** schema.style 落组件根（Portlet 这类 Amis 把 style 打在根上的组件）；不再重复喂给 `.vamis-node`。 */
  styleToComponent?: boolean
  /** 感知补全 / 悬停用的显示名。低码应用注册自定义 type 时写入 */
  name?: string
  /** 感知补全 / 悬停用的文档说明。也可事后 `registerSchemaTypeDoc` */
  description?: string
  /** 属性 / 事件 / 动作自述。`isFormItem` 自动带上表单项通用字段。 */
  schema?: RendererSchema
  /** 组件标准契约：在 registerRenderer 时一并登记进运行时契约注册表与补全目录（实现「一次注册组件即成为 Vamis 组件」）。 */
  contract?: import('./component-contract').ComponentContract
  /** 随 `contract` 一起注册的契约词包（多语言映射），会经 `registerLocalePack` 写入全局词包。 */
  contractLocales?: Record<string, import('./locale').LocaleConfig>
}

/** 实例级 `:renderers` 局部覆盖项：Vue 组件简写或完整 RendererConfig。 */
export type LocalRendererEntry = Component | RendererConfig

export type NotifyType = 'info' | 'success' | 'warning' | 'error'

export type NotifyConf = {
  title?: string
  position?: string
  timeout?: number
  closeButton?: boolean
  showIcon?: boolean
  allowHtml?: boolean
  /** 对齐 Amis Toast `mobileUI`；缺省时按 `isMobileToast()`（max-width 768）。 */
  mobile?: boolean
  /** Amis `render('title', title)`：有 type 的 SchemaNode 进 ToastMessage。 */
  titleSchema?: SchemaObject
  /** Amis `render('body', body)`：有 type 的 SchemaNode 进 ToastMessage。 */
  bodySchema?: SchemaObject
  /** 弹出时的数据快照，给 schema body/title 插值。 */
  data?: PlainObject
}

/** 对齐 Amis `EventTrack`。`eventData` 随 eventType 变化，不只是 onEvent.track。 */
export interface EventTrack {
  eventType: string
  eventData: PlainObject
}

export interface ApiCacheInvalidateMatcher {
  /** 按注册的 `operation` 名精确匹配（支持单个或数组，匹配该 operation 在该实例分区下的所有参数变体缓存）。 */
  operation?: string | readonly string[]
  /** 按规范化 URL 路径前缀匹配（忽略查询串/hash、去尾斜杠、按路径段边界匹配，避免 /api/a 误伤 /api/a-b）。 */
  urlPrefix?: string | readonly string[]
}

export interface RendererEnv {
  /**
   * 返回原始响应体，`requestApi` 经 `normalizePayload` 归一：
   * - 自定义后端信封（如 `{ code: 2000000, success: true, message, data }`）推荐配置 `env.apiEnvelope` 或单接口 `api.envelope` 声明字段映射，无需 fetcher 出口手工拆包；
   * - 未配置 `apiEnvelope`/`envelope` 时的默认规则：`errorCode`（msg 取 `errorMessage`/`errorMsg`/`msg`）→ `errno`（msg 取 `errmsg`/`errstr`/`msg`）→ `error`（`{code,message}` 或数字标量）→ 数字 `status`（0 成功；200 在 `requestApi` 结果 `ok` 中也判成功）；
   * - 默认规则下无数字 `status` 时顶层带 `items`/`rows`/`list` 数组或其它普通对象整体作为 `data`（`ok: true`）；裸 JS 数组请包成 `{ status: 0, data: list }` 或 `{ items: list }`；
   * - 分页请求字段 `page`/`perPage`/`orderBy`/`orderDir`；CRUD 分页响应读 `items`/`rows`/`list` 与 `total`（或 `count`），选项组件读 `data` 数组或 `options`/`items`；
   * - 可选第三参 `options.signal`（仅对声明 `length >= 3` 的 fetcher 传递）。
   */
  fetcher: (api: ApiObject, data?: PlainObject, options?: { signal?: AbortSignal }) => Promise<unknown>
  /** 实例级默认响应信封字段映射（作用于经本 env `requestApi` 的 HTTP fetcher 响应；单接口 `api.envelope` 可覆盖）。 */
  apiEnvelope?: ApiEnvelopeConfig
  /** 实例级精确失效当前缓存分区中 `cache > 0` 的数字接口缓存；返回清除条数（不影响其它实例分区或已加载的组件内存选项）。 */
  invalidateApiCache?: (matcher?: ApiCacheInvalidateMatcher) => number
  /** 实例级 SDK 操作表，按自有键精确匹配；未注册时拒绝请求，不回退到 fetcher。 */
  operations?: Record<string, OperationHandler>
  /** 实例级请求拦截器：单接口 `requestAdaptor` 之后、全局 `addApiRequestAdaptor` 之前按数组顺序执行（作用于请求拷贝）。 */
  apiRequestInterceptors?: ApiRequestInterceptor[]
  /** 实例级响应拦截器：函数默认 `normalized` stage，对象 `{ fn, stage }` 可指定 `raw` 或 `normalized`；同一 stage 内全局先于实例级执行。 */
  apiResponseInterceptors?: ApiResponseInterceptorInput[]
  /** 添加实例级请求拦截器并返回注销函数（`createDefaultEnv` 默认提供；也可直接操作 `apiRequestInterceptors` 数组）。 */
  addRequestInterceptor?: (fn: ApiRequestInterceptor) => () => void
  /** 添加实例级响应拦截器（`options.stage` 默认 `'normalized'`）并返回注销函数（`createDefaultEnv` 默认提供）。 */
  addResponseInterceptor?: (
    fn: ApiResponseInterceptor,
    options?: { stage?: ApiResponseInterceptorStage },
  ) => () => void
  /** 对齐 Amis `env.wsFetcher`：Service 通过它连接 WebSocket。缺省由 `createDefaultEnv` 提供标准实现。 */
  wsFetcher?: WsFetcher
  notify: (type: NotifyType, msg: string, conf?: NotifyConf) => void
  jumpTo: (to: string, opts?: JumpToOptions) => void
  /** 对齐 Amis `env.updateLocation`。Tabs `hash` 写 `#key`；`replace` 走 `history.replaceState`。 */
  updateLocation?: (to: string, replace?: boolean) => void
  /** 对齐 Amis `env.location`：宿主路由器注入的位置快照；传入后 App 不再直接读写 `window.location`。 */
  location?: { pathname?: string; search?: string; hash?: string; state?: unknown }
  /** 对齐 Amis `env.isCurrentUrl`：宿主判断链接是否为当前地址（可用于自定义路由匹配）。 */
  isCurrentUrl?(link: string, ctx?: PlainObject): boolean | { params?: Record<string, unknown> }
  /** 对齐 Amis `env.watchRouteChange`：宿主路由已提交位置的通知订阅，返回注销函数。 */
  watchRouteChange?(fn: () => void): () => void
  /** 非敏感缓存身份句柄（userId/tenantId/permissionRevision）；宿主通过 `setEnvCacheIdentity` 更新并触发缓存/在途失效。 */
  cacheScope?: PlainObject
  /**
   * 对齐 Amis `env.blockRouting`。Form `promptPageLeave` 在脏时返回确认文案。
   * 宿主不传时，默认 env 用它拦 `jumpTo` / `updateLocation`（新窗口 `blank` 不拦）。
   */
  blockRouting?: (fn: (targetLocation?: unknown) => void | string) => () => void
  alert: (msg: string, title?: string, className?: string) => void
  /** 对齐 Amis `Alert.confirm`：默认 Modal，不是 `window.confirm`。第三参为按钮文案 / Esc / size。 */
  confirm: (
    msg: string,
    title?: string,
    options?: import('./confirm-store').ConfirmOptions,
  ) => Promise<boolean>
  session?: string
  theme?: string
  /**
   * Vamis chrome 圆角全局开关。`round` 把 Page / Form 面板 / Dialog / Drawer / Card /
   * Panel / CRUD 标题栏一起提到 `--borderRadiusLg`；也可以直接在 html / 宿主写
   * `data-vamis-radius="round"`。作者 className helper 与按钮 / 输入 / Tooltip 自己的
   * Amis 圆角不在范围内。
   */
  chromeRadius?: ChromeRadiusMode
  locale?: string
  translate: TranslateFn
  /**
   * 已解析的书写方向（`ltr` / `rtl`）。由 `VamisRoot` 按 `direction` prop、
   * RTL 语种 locale 或宿主 DOM 的 `dir` 计算；组件用于 Teleport 浮层与坐标换算。
   */
  direction?: Direction
  /** 对 schema 字符串做全局替换；locale 覆盖之后执行。 */
  replaceText?: Record<string, unknown>
  /** 默认排除 type/name/mode/target/reload/persistData。 */
  replaceTextIgnoreKeys?: ReplaceTextIgnoreKeys
  initialData?: PlainObject
  /**
   * 是否把 `location.search` 并进根数据域（对齐 Amis `parseQuery`）。
   * 对照 `embed-case`、文档 PreviewFrame / SchemaPreview 关掉：宿主 URL 上的
   * `engine` / `case` / `vp` / `dark` / `density` / `accent` 不是表单字段。
   * 正式 `vamis.embed` 默认仍吃 query。
   */
  parseLocation?: boolean
  debug?: boolean
  /** Vamis 调试开关；也支持 window.enableVamisDebug 与 URL vamisDebug=1。 */
  enableVamisDebug?: boolean
  /** 结构化诊断回调；无论是否开启控制台调试都会调用。默认收到脱敏副本，设 `rawDiagnosticDetail: true` 才拿原文。 */
  onDiagnostic?: (diagnostic: VamisDiagnostic) => void
  /** 显式设为 true 时，`env.onDiagnostic` 与诊断 `console.debug` 输出未脱敏原文（仅供受控内网审计）；默认 false 输出脱敏副本。 */
  rawDiagnosticDetail?: boolean
  /**
   * 对齐 Amis `env.tracker`。`onEvent.track` 发 `{ trackId, trackName }`；
   * Link 点击发 `{ eventType: 'url', eventData: { url, blank, label } }`，第二参是组件 props。
   */
  tracker?: (eventTrack: EventTrack, props?: PlainObject) => void
  /** 实例级命名动作处理函数（invoke 动作优先于全局 registerActionHandler 查表，支持 Record 或 Map，不编译字符串）。 */
  actionHandlers?:
    | Record<string, import('./actions/invoke').ActionHandlerFn>
    | Map<string, import('./actions/invoke').ActionHandlerFn>
  /** 当前 VamisRoot 的广播总线；多实例之间不共享。 */
  bus?: VamisEventBus
  /** 允许 schema 里的 requestAdaptor / adaptor 字符串函数体。Playground 文档预览默认开。 */
  trusted?: boolean
  /** 浮层挂载点。对齐 Amis `env.getModalContainer`，默认 `document.body`。 */
  getModalContainer?: () => HTMLElement | undefined
  /** 对齐 Amis `env.rendererResolver`：显式提供时作为权威渲染器解析回调（返回 null/undefined 即未解析到渲染器）；实例级 `:renderers` 局部命中优先于它。 */
  rendererResolver?(path: string, schema: SchemaObject, props?: unknown): RendererConfig | null | undefined
  /** 实例级公式函数表（键为公式名如 `MYFN`，兼容 `fnMYFN` 键），优先于全局函数表且不污染全局。 */
  formulaFunctions?: Record<string, (...args: any[]) => any>
  /** 实例级过滤器表（键为 `|name` 的过滤器名），优先于全局过滤器表且不污染全局。 */
  formulaFilters?: Record<string, (input: any, ...args: any[]) => any>
  /** 外观作用域：默认 `'document'` 保持原行为；`'local'` 时主题/深色/圆角/品牌色只写当前 VamisRoot 根元素。 */
  appearanceScope?: 'local' | 'document'
  /** 实例级动态外观更新入口（由 `VamisRoot` 注入，合并增量到当前实例外观；多实例互不串扰）。 */
  updateAppearance?: (partial: Partial<import('./runtime-appearance').RuntimeAppearanceConfig>) => void
  /** 对齐 Amis `env.customStyleClassPrefix`：themeCss / wrapperCustomStyle 规则加前缀（如 `.dark`）。 */
  customStyleClassPrefix?: string
  /** 对齐 Amis `env.mobileUI`。Remark 等只认这个开关，不要用 768 视口误判。 */
  mobileUI?: boolean
  /**
   * 表格没写 `affixHeader` 时的默认值，缺省 true（表头吸顶）。
   * Amis 文档站给根 props 传 `affixHeader: false`；Vamis 文档预览走这个开关，正式嵌入不用写。
   */
  affixHeader?: boolean
  /**
   * 壳级加载状态运行时通知桥（纯 JS 回调，不进 JSON Schema）：供外层 `pro-admin` 统一收集内层 `app` 远程页、路由切换与远程菜单加载。
   * `info.kind` 区分 `'route-schema'`（`schemaApi` 路由页拉取）、`'route-nav'`（内联路由 path 切换，不含仅 query 变化）与 `'app-api'`（App 根 `schema.api` 远程菜单拉取），`info.key` 标识任务实例供外层配对 token 释放。
   */
  onAppSchemaLoadingChange?: (
    loading: boolean,
    info?: {
      kind?: 'route-schema' | 'route-nav' | 'app-api'
      key?: string
      phase?: 'start' | 'success' | 'error' | 'skipped' | 'reset'
    },
  ) => void
  /**
   * 壳内当前页 Schema 快照回调（纯 JS 运行时钩子，不进 JSON Schema）：`app` 在路由或当前页 Schema 变化时上报，
   * 组件卸载时上报 `null`。供外层 `pro-admin` 等壳容器查看「实际正在渲染的当前页 Schema」（含 `schemaApi` 解析结果）。
   */
  onAppCurrentPageChange?: (snapshot: AppCurrentPageSnapshot | null) => void
}

/** `App.vue` 向外层壳容器上报的当前页快照；`schema` 为实际传给当前页 `SchemaRenderer` 的 Schema。 */
export interface AppCurrentPageSnapshot {
  /** 当前地址内部 path（不含 query） */
  path: string
  /** 命中的路由配置 path（如 `/detail/:id`），未命中时回退当前 path */
  routePath: string
  /** 当前路由菜单/页面 label */
  label?: string
  params: Record<string, string>
  query: Record<string, string>
  /** 是否 bare 无壳页（如登录页） */
  bare: boolean
  /** 是否 404 未命中页 */
  notFound: boolean
  /** `schemaApi` 是否加载中 */
  loading: boolean
  /** `schemaApi` 加载错误信息（空串表示无错误） */
  error: string
  /** 当前路由的 `schemaApi` 原始配置（用于展示来源） */
  schemaApi?: unknown
  /** 当前实际渲染的页面 Schema；尚未解析出来时为 `undefined` */
  schema?: SchemaObject
}

export interface ProgressBarConfig {
  enabled?: boolean
  height?: number
  showSpinner?: boolean
  delayMs?: number
  minVisibleMs?: number
  scope?: 'shell' | 'viewport'
  includeApiUrls?: string[]
}

export interface AppShellMotionConfig {
  sidebar?: boolean
  submenu?: boolean
  flyout?: boolean
  page?: boolean | 'fade' | 'fade-slide'
  durationMs?: number
  collapseWidth?: number
}

export interface RenderContextValue {
  env: RendererEnv
  data: PlainObject
  path: string
}
