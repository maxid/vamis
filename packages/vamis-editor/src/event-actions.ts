import { makeTranslator, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import {
  getComponentContract,
  selectContractEvents,
  type ComponentContractDiagnostic,
  type ComponentEventContract,
} from '@maxid-open/vamis/contracts'
import { registerComponentContractLocales } from './event-locale'
import type { RendererPluginAction, RendererPluginEvent } from './plugin'

export interface EditorEventOption {
  name: string
  label: string
  description?: string
  defaultShow?: boolean
  strongDesc?: string
  types?: string[]
  dataSchema?: RendererPluginEvent['dataSchema']
}

export type EditorActionControl =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select'
  | 'json'
  | 'button-group-select'

export type ActionGroup = '页面' | '弹窗消息' | '服务' | '组件' | '其他'

export interface EditorActionField {
  key: string
  label: string
  control: EditorActionControl
  options?: { label: string; value: string }[]
  placeholder?: string
  defaultValue?: unknown
  minRows?: number
  min?: number
  max?: number
  suffix?: string
  required?: boolean
  description?: string
  visibleOn?: (action: Record<string, any>) => boolean
}

export interface EditorActionOption {
  type: string
  label: string
  description?: string
  group: ActionGroup
  fields: EditorActionField[]
}

export const ACTION_GROUPS: ActionGroup[] = ['页面', '弹窗消息', '服务', '组件', '其他']

const FORM_EVENTS: EditorEventOption[] = [
  { name: 'inited', label: '表单初始化完成', description: '表单初始化完成时触发' },
  { name: 'change', label: '数值变化', description: '表单值变化时触发' },
  { name: 'formItemValidateSucc', label: '表单项校验成功', description: '表单项校验成功后触发' },
  { name: 'formItemValidateError', label: '表单项校验失败', description: '表单项校验失败后触发' },
  { name: 'validateSucc', label: '表单校验成功', description: '表单校验成功后触发' },
  { name: 'validateError', label: '表单校验失败', description: '表单校验失败后触发' },
  { name: 'submit', label: '表单提交', description: '表单提交时触发' },
  { name: 'submitSucc', label: '提交成功', description: '表单提交成功后触发' },
  { name: 'submitFail', label: '提交失败', description: '表单提交失败后触发' },
  { name: 'initApiFinished', label: '初始化数据接口请求完成', description: '远程初始化数据接口请求完成时触发' },
  { name: 'asyncApiFinished', label: '远程请求轮询结束', description: 'asyncApi 远程请求轮询结束后触发' },
]

const CRUD_EVENTS: EditorEventOption[] = [
  { name: 'selectedChange', label: '选择表格项', description: '选择表格项变化时触发' },
  { name: 'orderChange', label: '行排序', description: '行顺序调整后触发' },
  { name: 'columnToggled', label: '列显示变化', description: '列显示配置变化时触发' },
  { name: 'rowClick', label: '行单击', description: '单击表格行时触发' },
  { name: 'quickSaveSucc', label: '快速保存成功', description: '批量快速保存成功后触发' },
  { name: 'quickSaveFail', label: '快速保存失败', description: '批量快速保存失败后触发' },
  { name: 'quickSaveItemSucc', label: '行快速保存成功', description: '单行快速保存成功后触发' },
  { name: 'quickSaveItemFail', label: '行快速保存失败', description: '单行快速保存失败后触发' },
]

const PAGE_EVENTS: EditorEventOption[] = [
  { name: 'init', label: '初始化', description: '组件实例被创建并插入 DOM 中时触发' },
  { name: 'inited', label: '初始化数据接口请求完成', description: '远程初始化数据接口请求完成时触发' },
  { name: 'pullRefresh', label: '下拉刷新', description: '开启下拉刷新后，下拉释放后触发（仅用于移动端）' },
]

const GENERIC_EVENTS: EditorEventOption[] = [
  { name: 'click', label: '点击', description: '点击时触发' },
  { name: 'mouseenter', label: '鼠标移入', description: '鼠标移入时触发' },
  { name: 'mouseleave', label: '鼠标移出', description: '鼠标移出时触发' },
]

const LEGACY_SUBMIT_EVENTS: EditorEventOption[] = [
  { name: 'click', label: 'Action.event.click', description: 'Action.event.click.description', defaultShow: true },
  { name: 'mouseenter', label: 'Action.event.mouseenter', description: 'Action.event.mouseenter.description' },
  { name: 'mouseleave', label: 'Action.event.mouseleave', description: 'Action.event.mouseleave.description' },
]

const defaultEventTranslate: TranslateFn = (str, data) => makeTranslator()(str, data)

function translateEventOption(item: EditorEventOption, translate: TranslateFn): EditorEventOption {
  const next: EditorEventOption = { ...item, label: translate(item.label) }
  if (item.description !== undefined) next.description = translate(item.description)
  return next
}

const TYPE_EVENTS: Record<string, EditorEventOption[]> = {
  submit: LEGACY_SUBMIT_EVENTS,
  form: FORM_EVENTS,
  crud: CRUD_EVENTS,
  crud2: CRUD_EVENTS,
  page: PAGE_EVENTS,
}

const KNOWN_EVENT_EXTRAS: EditorEventOption[] = [
  ...FORM_EVENTS,
  ...CRUD_EVENTS,
  ...PAGE_EVENTS,
  { name: 'enter', label: '回车', description: '输入框按下回车时触发' },
  { name: 'clear', label: '清空', description: '清空输入内容时触发' },
  { name: 'itemClick', label: '行点击', description: '点击表格行时触发' },
  { name: 'columnSort', label: '列排序', description: '列排序变化时触发' },
  { name: 'columnFilter', label: '列筛选', description: '列筛选变化时触发' },
  { name: 'columnSearch', label: '列搜索', description: '列搜索时触发' },
  { name: 'rowDbClick', label: '行双击', description: '双击表格行时触发' },
  { name: 'rowMouseEnter', label: '鼠标移入行事件', description: '鼠标移入表格行时触发' },
  { name: 'rowMouseLeave', label: '鼠标移出行事件', description: '鼠标移出表格行时触发' },
  { name: 'research', label: '重新加载', description: '重新加载或查询重置时触发' },
  { name: 'fetchInited', label: '初始化数据接口请求完成', description: '远程初始化数据接口请求完成时触发' },
]

function toRendererPluginEvents(options: EditorEventOption[]): RendererPluginEvent[] {
  return options.map(({ name, label, description, defaultShow, strongDesc }) => {
    const item: RendererPluginEvent = { eventName: name, eventLabel: label }
    if (description !== undefined) item.description = description
    if (defaultShow !== undefined) item.defaultShow = defaultShow
    if (strongDesc !== undefined) item.strongDesc = strongDesc
    return item
  })
}

export const BUILTIN_PLUGIN_EVENTS: Record<string, RendererPluginEvent[]> = {
  form: toRendererPluginEvents(FORM_EVENTS),
  crud: toRendererPluginEvents(CRUD_EVENTS),
  page: toRendererPluginEvents(PAGE_EVENTS),
}

const EVENT_LOOKUP = new Map<string, EditorEventOption>()
for (const item of [...GENERIC_EVENTS, ...KNOWN_EVENT_EXTRAS]) {
  if (!EVENT_LOOKUP.has(item.name)) EVENT_LOOKUP.set(item.name, item)
}

const SIZE_OPTIONS = [
  { label: 'xs', value: 'xs' },
  { label: 'sm', value: 'sm' },
  { label: 'md', value: 'md' },
  { label: 'lg', value: 'lg' },
]

export const ACTION_OPTIONS: EditorActionOption[] = [
  {
    type: 'url',
    label: '跳转链接',
    description: '跳转至指定链接的页面',
    group: '页面',
    fields: [
      { key: 'url', label: '页面地址', control: 'text', placeholder: '请输入页面地址，支持模板变量' },
      { key: 'blank', label: '新窗口打开', control: 'boolean' },
    ],
  },
  {
    type: 'link',
    label: '页面跳转',
    description: '单页内跳转目标地址',
    group: '页面',
    fields: [
      { key: 'link', label: '页面地址', control: 'text', placeholder: '请输入页面路径' },
      { key: 'blank', label: '新窗口打开', control: 'boolean' },
    ],
  },
  {
    type: 'dialog',
    label: '打开弹窗',
    description: '打开弹窗，弹窗内支持复杂的交互设计',
    group: '弹窗消息',
    fields: [
      { key: 'dialog.title', label: '标题', control: 'text', defaultValue: '对话框', placeholder: '请输入' },
      { key: 'dialog.body', label: '内容 Schema', control: 'json', defaultValue: { type: 'tpl', tpl: '内容' } },
      { key: 'dialog.size', label: '尺寸', control: 'select', options: SIZE_OPTIONS, defaultValue: 'md' },
      {
        key: 'waitForAction',
        label: '等待弹窗',
        control: 'boolean',
        description: '当前打开弹窗动作结束后，才执行下一步动作',
      },
      {
        key: 'outputVar',
        label: '响应结果',
        control: 'text',
        placeholder: '请输入存储响应结果的变量名称',
        visibleOn: (action) => action.waitForAction === true,
      },
    ],
  },
  {
    type: 'drawer',
    label: '打开抽屉',
    description: '打开抽屉并渲染 drawer Schema',
    group: '弹窗消息',
    fields: [
      { key: 'drawer.title', label: '标题', control: 'text', defaultValue: '抽屉', placeholder: '请输入' },
      { key: 'drawer.body', label: '内容 Schema', control: 'json', defaultValue: { type: 'tpl', tpl: '内容' } },
      { key: 'drawer.size', label: '尺寸', control: 'select', options: SIZE_OPTIONS, defaultValue: 'md' },
      {
        key: 'waitForAction',
        label: '等待弹窗',
        control: 'boolean',
        description: '当前打开抽屉动作结束后，才执行下一步动作',
      },
      {
        key: 'outputVar',
        label: '响应结果',
        control: 'text',
        placeholder: '请输入存储响应结果的变量名称',
        visibleOn: (action) => action.waitForAction === true,
      },
    ],
  },
  {
    type: 'closeDialog',
    label: '关闭弹窗',
    description: '关闭当前或指定对话框',
    group: '弹窗消息',
    fields: [{ key: 'componentId', label: '目标对话框', control: 'text', placeholder: '对话框 id，留空关闭当前弹窗' }],
  },
  {
    type: 'closeDrawer',
    label: '关闭抽屉',
    description: '关闭当前或指定抽屉',
    group: '弹窗消息',
    fields: [{ key: 'componentId', label: '目标抽屉', control: 'text', placeholder: '抽屉 id，留空关闭当前抽屉' }],
  },
  {
    type: 'close',
    label: '关闭当前弹层',
    description: '关闭当前对话框或抽屉',
    group: '弹窗消息',
    fields: [],
  },
  {
    type: 'confirmDialog',
    label: '确认弹窗',
    description: '弹出确认框，取消时中断后续动作',
    group: '弹窗消息',
    fields: [
      { key: 'args.msg', label: '确认文案', control: 'textarea', defaultValue: '确认执行该操作？', minRows: 3 },
      { key: 'args.title', label: '标题', control: 'text', placeholder: '请输入' },
    ],
  },
  {
    type: 'toast',
    label: '消息提醒',
    description: '弹出消息提醒',
    group: '弹窗消息',
    fields: [
      {
        key: 'level',
        label: '消息类型',
        control: 'button-group-select',
        options: [
          { label: '提示', value: 'info' },
          { label: '警告', value: 'warning' },
          { label: '成功', value: 'success' },
          { label: '错误', value: 'error' },
        ],
        defaultValue: 'info',
        required: true,
      },
      { key: 'msg', label: '消息内容', control: 'textarea', defaultValue: '操作成功', minRows: 3, placeholder: '请输入', required: true },
      { key: 'args.title', label: '标题内容', control: 'text', placeholder: '请输入' },
      { key: 'args.timeout', label: '持续时间(ms)', control: 'number', min: 0, placeholder: '默认 4000' },
      {
        key: 'args.position',
        label: '显示位置',
        control: 'select',
        defaultValue: 'top-right',
        options: [
          { label: '左上', value: 'top-left' },
          { label: '中上', value: 'top-center' },
          { label: '右上', value: 'top-right' },
          { label: '左下', value: 'bottom-left' },
          { label: '中下', value: 'bottom-center' },
          { label: '右下', value: 'bottom-right' },
        ],
      },
      { key: 'args.closeButton', label: '展示关闭按钮', control: 'boolean', defaultValue: true },
      { key: 'args.showIcon', label: '展示图标', control: 'boolean', defaultValue: true },
    ],
  },
  {
    type: 'ajax',
    label: '发送请求',
    description: '配置并发送API请求',
    group: '服务',
    fields: [
      { key: 'api', label: '接口地址', control: 'text', placeholder: '/api/mock2/form/saveForm' },
      { key: 'data', label: '请求数据', control: 'json', placeholder: '{"key":"value"}' },
      { key: 'messages.success', label: '成功提示', control: 'text', placeholder: '留空取接口返回 msg' },
      { key: 'messages.failed', label: '失败提示', control: 'text', placeholder: '留空取接口返回 msg' },
      { key: 'options.silent', label: '静默请求', control: 'boolean' },
      { key: 'outputVar', label: '请求结果', control: 'text', placeholder: '默认 responseResult' },
    ],
  },
  {
    type: 'download',
    label: '下载文件',
    description: '触发下载文件',
    group: '服务',
    fields: [
      { key: 'api', label: '接口地址', control: 'text', placeholder: '下载接口地址' },
      { key: 'downloadFileName', label: '文件名称', control: 'text', placeholder: '默认取接口文件名或 download' },
      { key: 'data', label: '请求数据', control: 'json' },
    ],
  },
  {
    type: 'setValue',
    label: '变量赋值',
    description: '更新目标组件或变量的数据值',
    group: '组件',
    fields: [
      { key: 'value', label: '值', control: 'json', defaultValue: {} },
      { key: 'componentId', label: '目标组件', control: 'text', placeholder: '组件 id，留空作用于当前表单' },
    ],
  },
  {
    type: 'reload',
    label: '重新请求数据',
    description: '重新加载指定组件的数据',
    group: '组件',
    fields: [
      { key: 'componentId', label: '选择组件', control: 'text', placeholder: '组件 id' },
      { key: 'data', label: '刷新数据', control: 'json' },
      {
        key: 'dataMergeMode',
        label: '数据合并',
        control: 'select',
        options: [
          { label: '合并', value: 'merge' },
          { label: '覆盖', value: 'override' },
        ],
      },
    ],
  },
  {
    type: 'submit',
    label: '提交表单',
    description: '提交当前表单或指定表单',
    group: '组件',
    fields: [{ key: 'componentId', label: '目标表单', control: 'text', placeholder: '表单 id，留空提交当前表单' }],
  },
  {
    type: 'reset',
    label: '重置表单',
    description: '重置当前表单或指定表单',
    group: '组件',
    fields: [{ key: 'componentId', label: '目标表单', control: 'text', placeholder: '表单 id，留空重置当前表单' }],
  },
  {
    type: 'copy',
    label: '复制内容',
    description: '复制文本内容至粘贴板',
    group: '其他',
    fields: [
      { key: 'copy', label: '内容模板', control: 'textarea', defaultValue: '${id}', minRows: 3 },
      {
        key: 'copyFormat',
        label: '复制格式',
        control: 'select',
        options: [
          { label: '纯文本', value: 'text/plain' },
          { label: '富文本', value: 'text/html' },
        ],
        defaultValue: 'text/plain',
      },
    ],
  },
  {
    type: 'custom',
    label: '自定义JS',
    description: '通过JavaScript自定义动作逻辑（仅在 env.trusted 开启时执行）',
    group: '其他',
    fields: [
      { key: 'args.script', label: '自定义JS', control: 'textarea', placeholder: 'return event', minRows: 5 },
    ],
  },
  {
    type: 'broadcast',
    label: '全局广播事件',
    description: '触发全局广播事件',
    group: '其他',
    fields: [
      { key: 'eventName', label: '事件名', control: 'text', placeholder: '请输入广播事件名' },
      { key: 'data', label: '参数映射', control: 'json' },
    ],
  },
]

const ACTION_MAP = new Map(ACTION_OPTIONS.map((item) => [item.type, item]))

export function localizeEventDataSchema(value: unknown, translate?: TranslateFn): unknown {
  if (Array.isArray(value)) return value.map((item) => localizeEventDataSchema(item, translate))
  if (!value || typeof value !== 'object') return value
  const out: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    out[key] = key === 'title' && typeof child === 'string' && translate
      ? translate(child)
      : localizeEventDataSchema(child, translate)
  }
  return out
}

export function editorEventOptionsFromPlugin(
  events: readonly RendererPluginEvent[],
  translate?: TranslateFn,
): EditorEventOption[] {
  return events.map(({ eventName, eventLabel, description, defaultShow, strongDesc, dataSchema }) => {
    const item: EditorEventOption = { name: eventName, label: translate ? translate(eventLabel) : eventLabel }
    if (description !== undefined) item.description = translate ? translate(description) : description
    if (defaultShow !== undefined) item.defaultShow = defaultShow
    if (strongDesc !== undefined) item.strongDesc = strongDesc
    if (Array.isArray(dataSchema)) item.dataSchema = localizeEventDataSchema(dataSchema, translate) as unknown[]
    else if (typeof dataSchema === 'function') item.dataSchema = dataSchema
    return item
  })
}

export interface EventVariableHint {
  path: string
  title: string
}

export function flattenEventVariables(dataSchema: unknown): EventVariableHint[] {
  if (!Array.isArray(dataSchema)) return []
  const out: EventVariableHint[] = []
  const walkProperties = (node: Record<string, unknown>, prefix: string) => {
    const properties = node.properties
    if (!properties || typeof properties !== 'object' || Array.isArray(properties)) return
    for (const [key, rawChild] of Object.entries(properties as Record<string, unknown>)) {
      if (!rawChild || typeof rawChild !== 'object' || Array.isArray(rawChild)) continue
      const child = rawChild as Record<string, unknown>
      const path = prefix ? `${prefix}.${key}` : key
      if (typeof child.title === 'string' && child.title) out.push({ path, title: child.title })
      walkProperties(child, path)
      if (child.items && typeof child.items === 'object' && !Array.isArray(child.items)) {
        walkProperties(child.items as Record<string, unknown>, `${path}[]`)
      }
    }
  }
  for (const root of dataSchema) {
    if (!root || typeof root !== 'object' || Array.isArray(root)) continue
    const node = root as Record<string, unknown>
    walkProperties(node, '')
    if (!node.properties && node.items && typeof node.items === 'object' && !Array.isArray(node.items)) {
      walkProperties(node.items as Record<string, unknown>, '')
    }
  }
  return out
}

export type HostEventSource = RendererPluginEvent[] | ((schema: SchemaObject) => RendererPluginEvent[])

export interface ResolveEditorEventsOptions {
  type: string
  schema?: SchemaObject
  getHostEvents?: (type: string) => HostEventSource | undefined
  legacyPluginEvents?: RendererPluginEvent[]
  includeGeneric?: boolean
}

export interface ResolvedEditorEvents {
  source: 'host' | 'contract' | 'unsupported' | 'legacy' | 'generic' | 'none'
  canonicalType?: string
  events?: RendererPluginEvent[]
  diagnostics: ComponentContractDiagnostic[]
}

const builtinEventDefaultSources = new WeakSet<RendererPluginEvent[]>()

export function markBuiltinPluginEvents(events: RendererPluginEvent[]): RendererPluginEvent[] {
  builtinEventDefaultSources.add(events)
  return events
}

export function isBuiltinPluginEventDefaults(value: unknown): value is RendererPluginEvent[] {
  return Array.isArray(value) && builtinEventDefaultSources.has(value)
}

function clonePluginEvents(events: readonly RendererPluginEvent[]): RendererPluginEvent[] {
  return events.map((event) => {
    const item: RendererPluginEvent = { ...event }
    if (Array.isArray(event.dataSchema)) {
      item.dataSchema = JSON.parse(JSON.stringify(event.dataSchema)) as unknown[]
    }
    return item
  })
}

function pluginEventsFromContract(events: readonly ComponentEventContract[]): RendererPluginEvent[] {
  return events.map((event) => {
    const item: RendererPluginEvent = { eventName: event.eventName, eventLabel: event.eventLabel }
    if (event.description !== undefined) item.description = event.description
    if (event.defaultShow !== undefined) item.defaultShow = event.defaultShow
    if (event.strongDesc !== undefined) item.strongDesc = event.strongDesc
    if (event.dataSchema !== undefined) {
      item.dataSchema = JSON.parse(JSON.stringify(event.dataSchema)) as unknown[]
    }
    return item
  })
}

export function resolveEditorEvents(options: ResolveEditorEventsOptions): ResolvedEditorEvents {
  const key = String(options.type || '').toLowerCase()
  const takeHost = (source: HostEventSource | undefined): RendererPluginEvent[] | undefined => {
    if (source === undefined) return undefined
    const list = typeof source === 'function' ? source(options.schema || { type: options.type }) : source
    return Array.isArray(list) ? clonePluginEvents(list) : undefined
  }

  const requestedHost = takeHost(options.getHostEvents?.(options.type))
  if (requestedHost !== undefined) {
    return { source: 'host', events: requestedHost, diagnostics: [] }
  }

  const lookup = getComponentContract(key)
  const scenarioInheritTypes =
    lookup.status === 'found' ? (lookup.contract.scenarioTypes ?? []).map((item) => String(item).toLowerCase()) : []
  if (key === 'button' || key === 'action' || scenarioInheritTypes.includes(key)) {
    const canonicalType =
      (lookup.status === 'absent' ? undefined : lookup.canonicalType) ||
      (key === 'button' || key === 'action' ? 'action' : undefined)
    if (canonicalType && canonicalType.toLowerCase() !== key) {
      const canonicalHost = takeHost(options.getHostEvents?.(canonicalType))
      if (canonicalHost !== undefined) {
        return { source: 'host', canonicalType, events: canonicalHost, diagnostics: [] }
      }
    }
  }
  if (lookup.status === 'unsupported') {
    return {
      source: 'unsupported',
      canonicalType: lookup.canonicalType,
      events: [],
      diagnostics: lookup.diagnostics,
    }
  }
  if (lookup.status === 'found') {
    registerComponentContractLocales(lookup.canonicalType)
    const canonicalSelf = String(lookup.canonicalType || '').toLowerCase() === key
    const scenarioTypes = new Set((lookup.contract.scenarioTypes ?? []).map((item) => String(item).toLowerCase()))
    if ((canonicalSelf || key === 'button' || key === 'action' || scenarioTypes.has(key)) && Array.isArray(lookup.contract.events)) {
      return {
        source: 'contract',
        canonicalType: lookup.canonicalType,
        events: pluginEventsFromContract(selectContractEvents(lookup.contract, options.type, options.schema)),
        diagnostics: [],
      }
    }
  }

  if (Array.isArray(options.legacyPluginEvents)) {
    return { source: 'legacy', events: clonePluginEvents(options.legacyPluginEvents), diagnostics: [] }
  }
  const legacy = TYPE_EVENTS[key]
  if (legacy) {
    return { source: 'legacy', events: toRendererPluginEvents(legacy), diagnostics: [] }
  }
  if (options.includeGeneric) {
    return { source: 'generic', events: toRendererPluginEvents(GENERIC_EVENTS), diagnostics: [] }
  }
  return { source: 'none', diagnostics: [] }
}

export function eventsForType(
  type?: string,
  translate: TranslateFn = defaultEventTranslate,
  schema?: SchemaObject,
): EditorEventOption[] {
  const resolved = resolveEditorEvents({ type: String(type || ''), schema, includeGeneric: true })
  return editorEventOptionsFromPlugin(resolved.events ?? [], translate)
}

export function eventOptionFor(
  name: string,
  type?: string,
  translate: TranslateFn = defaultEventTranslate,
): EditorEventOption {
  const localized = eventsForType(type, translate).find((item) => item.name === name)
  if (localized) return localized
  const found = EVENT_LOOKUP.get(name)
  return found ? translateEventOption(found, translate) : { name, label: name }
}

export function editorActionOptionsFromPlugin(actions: RendererPluginAction[]): EditorActionOption[] {
  const options: EditorActionOption[] = []
  for (const item of actions) {
    if (!item.actionType) continue
    const option: EditorActionOption = {
      type: item.actionType,
      label: item.actionLabel || item.actionType,
      group: item.group || '组件',
      fields: item.fields || [],
    }
    if (item.description !== undefined) option.description = item.description
    options.push(option)
  }
  return options
}

export function actionOptionFor(type: string): EditorActionOption | undefined {
  return ACTION_MAP.get(type)
}

const BUILTIN_ACTION_TEXT_KEYS: Record<string, string> = {
  '跳转链接': 'Editor.actionItem.url.label',
  '页面跳转': 'Editor.actionItem.link.label',
  '打开弹窗': 'Editor.actionItem.dialog.label',
  '打开抽屉': 'Editor.actionItem.drawer.label',
  '关闭弹窗': 'Editor.actionItem.closeDialog.label',
  '关闭抽屉': 'Editor.actionItem.closeDrawer.label',
  '关闭当前弹层': 'Editor.actionItem.close.label',
  '确认弹窗': 'Editor.actionItem.confirmDialog.label',
  '消息提醒': 'Editor.actionItem.toast.label',
  '发送请求': 'Editor.actionItem.ajax.label',
  '下载文件': 'Editor.actionItem.download.label',
  '变量赋值': 'Editor.actionItem.setValue.label',
  '重新请求数据': 'Editor.actionItem.reload.label',
  '提交表单': 'Editor.actionItem.submit.label',
  '重置表单': 'Editor.actionItem.reset.label',
  '复制内容': 'Editor.actionItem.copy.label',
  '自定义JS': 'Editor.actionItem.custom.label',
  '全局广播事件': 'Editor.actionItem.broadcast.label',
  '跳转至指定链接的页面': 'Editor.actionItem.url.description',
  '单页内跳转目标地址': 'Editor.actionItem.link.description',
  '打开弹窗，弹窗内支持复杂的交互设计': 'Editor.actionItem.dialog.description',
  '打开抽屉并渲染 drawer Schema': 'Editor.actionItem.drawer.description',
  '关闭当前或指定对话框': 'Editor.actionItem.closeDialog.description',
  '关闭当前或指定抽屉': 'Editor.actionItem.closeDrawer.description',
  '关闭当前对话框或抽屉': 'Editor.actionItem.close.description',
  '弹出确认框，取消时中断后续动作': 'Editor.actionItem.confirmDialog.description',
  '弹出消息提醒': 'Editor.actionItem.toast.description',
  '配置并发送API请求': 'Editor.actionItem.ajax.description',
  '触发下载文件': 'Editor.actionItem.download.description',
  '更新目标组件或变量的数据值': 'Editor.actionItem.setValue.description',
  '重新加载指定组件的数据': 'Editor.actionItem.reload.description',
  '提交当前表单或指定表单': 'Editor.actionItem.submit.description',
  '重置当前表单或指定表单': 'Editor.actionItem.reset.description',
  '复制文本内容至粘贴板': 'Editor.actionItem.copy.description',
  '通过JavaScript自定义动作逻辑（仅在 env.trusted 开启时执行）': 'Editor.actionItem.custom.description',
  '触发全局广播事件': 'Editor.actionItem.broadcast.description',
  '页面地址': 'Editor.actionField.url.label',
  '新窗口打开': 'Editor.actionField.blank.label',
  '标题': 'Editor.actionField.title.label',
  '内容 Schema': 'Editor.actionField.contentSchema.label',
  '尺寸': 'Editor.actionField.size.label',
  '等待弹窗': 'Editor.actionField.waitForAction.label',
  '响应结果': 'Editor.actionField.outputVar.label',
  '目标对话框': 'Editor.actionField.targetDialog.label',
  '目标抽屉': 'Editor.actionField.targetDrawer.label',
  '确认文案': 'Editor.actionDialog.confirmTextLabel',
  '消息类型': 'Editor.actionField.level.label',
  '消息内容': 'Editor.actionField.msg.label',
  '标题内容': 'Editor.actionField.titleContent.label',
  '持续时间(ms)': 'Editor.actionField.timeout.label',
  '显示位置': 'Editor.actionField.position.label',
  '展示关闭按钮': 'Editor.actionField.closeButton.label',
  '展示图标': 'Editor.actionField.showIcon.label',
  '接口地址': 'Editor.actionField.api.label',
  '请求数据': 'Editor.actionField.data.label',
  '成功提示': 'Editor.actionField.successMsg.label',
  '失败提示': 'Editor.actionField.failedMsg.label',
  '静默请求': 'Editor.actionField.silent.label',
  '请求结果': 'Editor.actionField.requestResult.label',
  '文件名称': 'Editor.actionField.fileName.label',
  '值': 'Editor.actionField.value.label',
  '目标组件': 'Editor.actionField.targetComponent.label',
  '选择组件': 'Editor.actionField.selectComponent.label',
  '刷新数据': 'Editor.actionField.reloadData.label',
  '数据合并': 'Editor.actionField.dataMergeMode.label',
  '目标表单': 'Editor.actionField.targetForm.label',
  '内容模板': 'Editor.actionField.copy.label',
  '复制格式': 'Editor.actionField.copyFormat.label',
  '事件名': 'Editor.actionField.eventName.label',
  '参数映射': 'Editor.actionField.dataMapping.label',
  '当前打开弹窗动作结束后，才执行下一步动作': 'Editor.actionField.waitDialogDesc',
  '当前打开抽屉动作结束后，才执行下一步动作': 'Editor.actionField.waitDrawerDesc',
  '请输入页面地址，支持模板变量': 'Editor.actionField.placeholder.pageUrl',
  '请输入页面路径': 'Editor.actionField.placeholder.pageLink',
  '请输入': 'Editor.actionField.placeholder.enter',
  '对话框 id，留空关闭当前弹窗': 'Editor.actionField.placeholder.closeDialogId',
  '抽屉 id，留空关闭当前抽屉': 'Editor.actionField.placeholder.closeDrawerId',
  '留空取接口返回 msg': 'Editor.actionField.placeholder.fallbackMsg',
  '默认 responseResult': 'Editor.actionField.placeholder.defaultResponseResult',
  '下载接口地址': 'Editor.actionField.placeholder.downloadApi',
  '默认取接口文件名或 download': 'Editor.actionField.placeholder.downloadFileName',
  '组件 id，留空作用于当前表单': 'Editor.actionField.placeholder.componentIdForm',
  '组件 id': 'Editor.actionField.placeholder.componentId',
  '表单 id，留空提交当前表单': 'Editor.actionField.placeholder.submitFormId',
  '表单 id，留空重置当前表单': 'Editor.actionField.placeholder.resetFormId',
  '请输入广播事件名': 'Editor.actionField.placeholder.broadcastEventName',
  '提示': 'Editor.actionOption.levelInfo',
  '警告': 'Editor.actionOption.levelWarning',
  '成功': 'Editor.actionOption.levelSuccess',
  '错误': 'Editor.actionOption.levelError',
  '左上': 'Editor.actionOption.posTopLeft',
  '中上': 'Editor.actionOption.posTopCenter',
  '右上': 'Editor.actionOption.posTopRight',
  '左下': 'Editor.actionOption.posBottomLeft',
  '中下': 'Editor.actionOption.posBottomCenter',
  '右下': 'Editor.actionOption.posBottomRight',
  '合并': 'Editor.actionOption.merge',
  '覆盖': 'Editor.actionOption.override',
  '纯文本': 'Editor.actionOption.plainText',
  '富文本': 'Editor.quickEdit.formatRichText',
}

const ACTION_GROUP_LABEL_KEYS: Record<string, string> = {
  页面: 'Editor.actionGroup.page',
  弹窗消息: 'Editor.actionGroup.dialogMessage',
  服务: 'Editor.actionGroup.service',
  组件: 'Editor.actionGroup.component',
  其他: 'Editor.actionGroup.other',
  已配置动作: 'Editor.actionDialog.configuredGroup',
}

export function translateBuiltinActionText(text: string, translate?: TranslateFn): string {
  if (!translate) return text
  const key = BUILTIN_ACTION_TEXT_KEYS[text]
  return key ? translate(key) : text
}

export function actionGroupDisplayLabel(group: string, translate?: TranslateFn): string {
  const key = ACTION_GROUP_LABEL_KEYS[group]
  return translate && key ? translate(key) : group
}

export function localizeActionField(field: EditorActionField, translate?: TranslateFn): EditorActionField {
  if (!translate) return field
  const next: EditorActionField = {
    ...field,
    label: translateBuiltinActionText(field.label, translate),
  }
  if (field.placeholder !== undefined) next.placeholder = translateBuiltinActionText(field.placeholder, translate)
  if (field.description !== undefined) next.description = translateBuiltinActionText(field.description, translate)
  if (field.options) {
    next.options = field.options.map((option) => ({
      ...option,
      label: translateBuiltinActionText(option.label, translate),
    }))
  }
  return next
}

export function localizeActionOption(option: EditorActionOption, translate?: TranslateFn): EditorActionOption {
  if (!translate) return option
  const next: EditorActionOption = {
    ...option,
    label: translateBuiltinActionText(option.label, translate),
    fields: option.fields.map((field) => localizeActionField(field, translate)),
  }
  if (option.description !== undefined) next.description = translateBuiltinActionText(option.description, translate)
  return next
}

export function actionLabel(type: string, translate?: TranslateFn): string {
  const option = ACTION_MAP.get(type)
  if (translate) {
    if (option) return translateBuiltinActionText(option.label, translate)
    return type || translate('Editor.event.fallbackActionLabel')
  }
  return option?.label || type || '动作'
}

export function actionGroupTree(): { group: ActionGroup; items: EditorActionOption[] }[] {
  return ACTION_GROUPS.map((group) => ({
    group,
    items: ACTION_OPTIONS.filter((item) => item.group === group),
  })).filter((item) => item.items.length)
}

function stripEditorIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripEditorIds)
  if (!value || typeof value !== 'object') return value
  const out: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (key === '$$id') continue
    out[key] = stripEditorIds(child)
  }
  return out
}

function readPath(target: Record<string, any>, path: string): unknown {
  const parts = path.split('.')
  let cursor: any = target
  for (const part of parts) {
    if (cursor == null || typeof cursor !== 'object') return undefined
    cursor = cursor[part]
  }
  return cursor
}

function writePath(target: Record<string, any>, path: string, value: unknown): void {
  const parts = path.split('.')
  const parents: { obj: Record<string, any>; key: string }[] = []
  let cursor: Record<string, any> = target
  for (let index = 0; index < parts.length - 1; index += 1) {
    const part = parts[index]
    parents.push({ obj: cursor, key: part })
    if (!cursor[part] || typeof cursor[part] !== 'object' || Array.isArray(cursor[part])) {
      if (value === undefined) return
      cursor[part] = {}
    }
    cursor = cursor[part]
  }
  const last = parts[parts.length - 1]
  if (value === undefined) delete cursor[last]
  else cursor[last] = value
  for (let index = parents.length - 1; index >= 0; index -= 1) {
    const { obj, key } = parents[index]
    const child = obj[key]
    if (child && typeof child === 'object' && !Array.isArray(child) && Object.keys(child).length === 0) {
      delete obj[key]
    }
  }
}

export function getActionValue(action: Record<string, any>, key: string): unknown {
  return readPath(action, key)
}

export function setActionValue(action: SchemaObject, key: string, value: unknown): SchemaObject {
  const next = JSON.parse(JSON.stringify(action || {})) as Record<string, any>
  writePath(next, key, value)
  return next
}

export function createAction(type: string, extraOptions?: EditorActionOption[]): SchemaObject {
  const option = extraOptions?.find((item) => item.type === type) || ACTION_MAP.get(type)
  const action: SchemaObject = { actionType: type }
  if (!option) return action
  for (const field of option.fields) {
    if (field.defaultValue !== undefined) {
      writePath(action, field.key, JSON.parse(JSON.stringify(field.defaultValue)))
    }
  }
  return action
}

const COMMON_ACTION_KEYS = [
  'expression',
  'stopPropagation',
  'preventDefault',
  'confirmText',
  'ignoreError',
  'outputVar',
  'description',
]

export function changeActionType(action: SchemaObject, type: string, extraOptions?: EditorActionOption[]): SchemaObject {
  const next = createAction(type, extraOptions)
  for (const key of COMMON_ACTION_KEYS) {
    if (action[key] !== undefined) next[key] = JSON.parse(JSON.stringify(action[key]))
  }
  if (action.componentId !== undefined) {
    const targetTypes = ['reload', 'setValue', 'copy', 'submit', 'reset', 'closeDialog', 'closeDrawer']
    if (targetTypes.includes(type)) next.componentId = action.componentId
  }
  return next
}

export function cloneOnEvent(value: Record<string, any> | undefined | null): Record<string, any> {
  if (!value || typeof value !== 'object') return {}
  return stripEditorIds(value) as Record<string, any>
}

export function actionFieldSchema(field: EditorActionField, translate?: TranslateFn): SchemaObject {
  const resolved = translate ? localizeActionField(field, translate) : field
  const base: SchemaObject = {
    name: resolved.key,
    label: resolved.label,
    mode: 'horizontal',
  }
  if (resolved.required) base.required = true
  if (resolved.placeholder != null) base.placeholder = resolved.placeholder
  if (resolved.description) base.description = resolved.description
  if (resolved.control === 'boolean') return { ...base, type: 'switch' }
  if (resolved.control === 'json') return { ...base, type: 'event-json-field' }
  if (resolved.control === 'button-group-select') return { ...base, type: 'button-group-select', options: resolved.options || [] }
  if (resolved.control === 'select') return { ...base, type: 'select', options: resolved.options || [] }
  if (resolved.control === 'number') {
    const node: SchemaObject = { ...base, type: 'input-number' }
    if (resolved.min != null) node.min = resolved.min
    if (resolved.max != null) node.max = resolved.max
    if (resolved.suffix) node.suffix = resolved.suffix
    return node
  }
  if (resolved.control === 'textarea') return { ...base, type: 'textarea', minRows: resolved.minRows ?? 3 }
  return { ...base, type: 'input-text' }
}

export function actionSummaryOf(action: SchemaObject, translate?: TranslateFn): string {
  const type = String(action.actionType || '')
  const option = actionOptionFor(type)
  const short = (value: unknown): string => {
    if (value == null || value === '') return ''
    if (typeof value === 'boolean') {
      if (!translate) return value ? '开启' : '关闭'
      return translate(value ? 'Editor.action.summaryOn' : 'Editor.action.summaryOff')
    }
    const text = typeof value === 'string' ? value : JSON.stringify(value)
    if (!text || text === '{}') return ''
    return text.length > 48 ? `${text.slice(0, 48)}…` : text
  }
  const preferred: Record<string, string[]> = {
    toast: ['msg'],
    ajax: ['api'],
    download: ['api'],
    setValue: ['componentId', 'value'],
    reload: ['componentId'],
    url: ['url'],
    link: ['link'],
    dialog: ['dialog.title'],
    drawer: ['drawer.title'],
    confirmDialog: ['args.msg'],
    copy: ['copy'],
    broadcast: ['eventName'],
    custom: ['args.script'],
  }
  for (const key of preferred[type] || []) {
    const text = short(getActionValue(action, key))
    if (text) return text
  }
  for (const field of option?.fields || []) {
    const text = short(getActionValue(action, field.key))
    if (text) {
      const label = translateBuiltinActionText(field.label, translate)
      return `${label}：${text}`
    }
  }
  return ''
}

export function reorderActions(actions: SchemaObject[], from: number, to: number): SchemaObject[] {
  const next = actions.map((item) => cloneSchemaSafe(item))
  if (!Number.isInteger(from) || !Number.isInteger(to)) return next
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) return next
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function cloneSchemaSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export interface CommonUseAction {
  label: string
  value: string
  use: number
}

const COMMON_USE_STORAGE_KEY = 'common-use-actions'

interface StorageLike {
  getItem(key: string): string | null
  setItem?(key: string, value: string): void
}

function resolveStorage(storage?: StorageLike): StorageLike | undefined {
  if (storage) return storage
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

export function getCommonUseActions(storage?: StorageLike): CommonUseAction[] {
  const target = resolveStorage(storage)
  if (!target) return []
  try {
    const raw = JSON.parse(target.getItem(COMMON_USE_STORAGE_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw
      .filter((item) => item && typeof item.value === 'string' && typeof item.label === 'string')
      .map((item) => ({ label: item.label, value: item.value, use: Number(item.use) || 1 }))
      .sort((a, b) => b.use - a.use)
      .slice(0, 5)
  } catch {
    return []
  }
}

export function recordCommonUseAction(entry: { label: string; value: string }, storage?: StorageLike): void {
  const target = resolveStorage(storage)
  if (!target || !entry.value) return
  let list: CommonUseAction[]
  try {
    const raw = JSON.parse(target.getItem(COMMON_USE_STORAGE_KEY) || '[]')
    list = Array.isArray(raw) ? raw : []
  } catch {
    list = []
  }
  const index = list.findIndex((item) => item && item.value === entry.value)
  if (index >= 0) list[index].use = (Number(list[index].use) || 1) + 1
  else list.unshift({ label: entry.label, value: entry.value, use: 1 })
  list.sort((a, b) => b.use - a.use)
  try {
    target.setItem?.(COMMON_USE_STORAGE_KEY, JSON.stringify(list))
  } catch {
    // ignore quota / private mode errors
  }
}

export function unwrapEventPanelNodes(nodes: SchemaObject[]): SchemaObject[] {
  const list = Array.isArray(nodes) ? nodes : []
  const out: SchemaObject[] = []
  for (const node of list) {
    if (!node || typeof node !== 'object') continue
    const isGroup = node.type === 'collapse' || node.type === 'panel' || node.type === 'fieldset'
    const children = Array.isArray(node.body) ? node.body : node.body && typeof node.body === 'object' ? [node.body as SchemaObject] : []
    if (
      isGroup &&
      children.length > 0 &&
      children.every((child): child is SchemaObject => Boolean(child) && typeof child === 'object' && child.type === 'event-editor')
    ) {
      for (const child of children) {
        const clean = { ...child }
        delete clean.label
        out.push(clean)
      }
      continue
    }
    if (node.type === 'event-editor') {
      const clean = { ...node }
      delete clean.label
      out.push(clean)
      continue
    }
    out.push(node)
  }
  return out
}
