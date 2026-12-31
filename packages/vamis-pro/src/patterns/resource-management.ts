import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import { isDisplayText, putDisplay, type ProDisplayText } from '../locale'
import { fail, nonEmptyText, requireObject } from '../presets/shared'
import { applyProPageChrome, normalizeProPageChrome, type ProPageChrome } from '../layouts/page-chrome'

export interface ResourceActionPattern {
  operation: string
  placement?: 'row'
}

export interface ResourcePattern {
  pattern: 'resource-management'
  version: 1
  resource: string
  list: { columns: readonly string[]; filters?: readonly string[] }
  detail?: { presentation?: 'dialog' | 'drawer'; source?: 'currentRow' }
  /** 模式意图只声明操作标识与位置；URL、方法、权限等只能来自宿主 ResourceBinding。 */
  actions?: readonly ResourceActionPattern[]
}

/** 宿主明确批准的 Order.approve 类审核写操作绑定（v1 仅放行 approve 写动作）。 */
export interface ResourceApproveBinding {
  method: 'post' | 'put' | 'patch'
  /** 站内路径模板，使用 `{param}` 声明路径参数占位（如 `/api/orders/{id}/approve`）；禁止主机名/query/fragment/脚本。 */
  url: string
  /** `{param}` -> 行字段名映射；缺省 `id` 映射到 `primaryKey`，其余映射同名字段。 */
  pathParams?: Readonly<Record<string, string>>
  /** 后端鉴权权限标识（如 `order.approve`），若宿主给出 `allowedPermissions` 必须命中。 */
  permission: string
  /** 宿主注入的展示权限投影布尔字段名（如 `canApproveOrder`），仅用于按钮显隐，不作后端授权依据。 */
  permissionFlag: string
  /** 行状态门禁：仅当 `row[field]` 属于 `from` 时显示操作入口。 */
  when: { field: string; from: readonly string[] }
  /** 乐观锁并发版本字段（如 `version`），存在时随写 body 提交。 */
  versionField?: string
  /** 可选审核原因输入：只能绑定普通可写白名单字段，禁止覆盖主键/orderNo/status/版本字段。 */
  reasonField?: { name: string; label: ProDisplayText; required?: boolean }
  confirm: {
    title: ProDisplayText
    confirmText: ProDisplayText
    cancelText: ProDisplayText
    /** 确认弹层内明确说明后端须重新鉴权与复核状态的文案。 */
    notice: ProDisplayText
  }
}

type ListTarget = { url: string; operation?: never } | { operation: string; url?: never }

/** 由宿主提供，不能从模式请求中推断 URL 或可读字段。 */
export interface ResourceBinding {
  resource: string
  title: ProDisplayText
  fields: Readonly<Record<string, ProDisplayText>>
  operations: {
    list: { method: 'get' } & ListTarget
    approve?: ResourceApproveBinding
  }
  labels: { operation?: ProDisplayText; detail?: ProDisplayText; close?: ProDisplayText; search?: ProDisplayText; approve?: ProDisplayText }
  /** 行主键字段名，默认 `id`；审核请求主键只从当前行取值。 */
  primaryKey?: string
  /** 枚举字段原值声明（如 `{ status: ['pending', 'approved'] }`），用于 select 筛选。 */
  enums?: Readonly<Record<string, readonly string[]>>
  /** 枚举业务词包标签（按语言传入），提交仍为枚举原值。 */
  enumLabels?: Readonly<Record<string, Readonly<Record<string, ProDisplayText>>>>
  /** 宿主允许的操作权限标识白名单（若声明则 approve.permission 必须在其中）。 */
  allowedPermissions?: readonly string[]
}

export interface ResourcePageConfig extends Pick<ResourceBinding,
  'resource' | 'title' | 'primaryKey' | 'enums' | 'enumLabels' | 'allowedPermissions'> {
  mode: 'resource'
  layout?: 'list'
  /** 省略时以列名与筛选键作为字段名和标签；一旦给出则作为完整可读白名单。 */
  fields?: ResourceBinding['fields']
  list: ResourcePattern['list'] & ListTarget & { method?: 'get' }
  detail?: { presentation?: 'dialog' | 'drawer'; source?: 'currentRow' }
  labels?: Partial<ResourceBinding['labels']>
  actions?: readonly { operation: 'approve'; placement?: 'row' }[]
  operations?: Pick<ResourceBinding['operations'], 'approve'>
  /** 页面外壳模板：`'blocks'`（默认）| `'flat'` | `false`。 */
  pageChrome?: ProPageChrome
}

const IDENT_RE = /^[a-zA-Z_]\w*$/
const PERMISSION_RE = /^[a-zA-Z][\w.-]*$/
const OPERATION_RE = /^[a-zA-Z_][\w-]*(?:\.[a-zA-Z_][\w-]*)*$/
const URL_SEGMENT_RE = /^[\w-]+$/
const PARAM_TOKEN_RE = /^\{([a-zA-Z_]\w*)\}$/

function checkKeys(value: object, allowed: string[], prefix = '') {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw new ProCompileError('UNSUPPORTED_PATTERN', prefix + key)
  }
}

function resolveFields(names: readonly string[], fields: ResourceBinding['fields'], path: string) {
  if (!Array.isArray(names) || new Set(names).size !== names.length) {
    throw new ProCompileError('INVALID_FIELDS', path)
  }
  return names.map((name, index) => {
    if (typeof name !== 'string' || !IDENT_RE.test(name) || !Object.hasOwn(fields, name)) {
      throw new ProCompileError('UNKNOWN_FIELD', `${path}[${index}]`)
    }
    const label = fields[name]
    if (!isDisplayText(label)) throw new ProCompileError('INVALID_FIELDS', `fields.${name}`)
    return { name, label }
  })
}

function writeDisplay(
  node: SchemaObject,
  field: string,
  raw: unknown,
  path: string,
  fallbackKey?: string,
  unbound = false,
): SchemaObject {
  const reject = (): never => {
    if (unbound) throw new ProCompileError('UNBOUND_OPERATION', path)
    fail(path)
  }
  if (raw === undefined) {
    if (!fallbackKey) reject()
    return putDisplay(node, field, undefined, fallbackKey)
  }
  if (!isDisplayText(raw)) reject()
  if (typeof raw === 'string' && raw.trim().length === 0) reject()
  try {
    return putDisplay(node, field, raw)
  } catch {
    return reject()
  }
}

function failApprove(path: string): never {
  throw new ProCompileError('UNBOUND_OPERATION', path)
}

function isIdentifier(value: unknown): value is string {
  return typeof value === 'string' && IDENT_RE.test(value)
}

function listApi(api: ResourceBinding['operations']['list'], path: string) {
  if (api?.method === 'get') {
    if (!Object.hasOwn(api, 'operation') && typeof api.url === 'string' && /^(?:\/[\w-]+)+$/.test(api.url)) {
      return { method: api.method, url: api.url }
    }
    if (!Object.hasOwn(api, 'url') && typeof api.operation === 'string' && OPERATION_RE.test(api.operation)) {
      return { method: api.method, operation: api.operation }
    }
  }
  throw new ProCompileError('UNBOUND_OPERATION', path)
}

/** 校验并拆解 `{param}` 站内路径模板，拒绝一切主机名、协议相对地址、query/hash、空白和 `${}` 模板串。 */
function parseApproveUrlTemplate(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) failApprove('operations.approve.url')
  if (/[?#\\'"`\s]/.test(raw) || raw.includes('${') || raw.includes('://')) failApprove('operations.approve.url')
  const body = raw.slice(1)
  if (!body) failApprove('operations.approve.url')
  const segments = body.split('/')
  for (const seg of segments) {
    if (!URL_SEGMENT_RE.test(seg) && !PARAM_TOKEN_RE.test(seg)) failApprove('operations.approve.url')
  }
  return segments
}

function singleQuoted(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
}

function filterControlFor(field: { name: string; label: ProDisplayText }, binding: ResourceBinding): SchemaObject {
  const enumValues = binding.enums?.[field.name]
  if (Array.isArray(enumValues) && enumValues.length > 0) {
    for (const v of enumValues) {
      if (!nonEmptyText(v)) throw new ProCompileError('INVALID_FIELDS', `enums.${field.name}`)
    }
    const control = writeDisplay({
      type: 'select',
      name: field.name,
      options: enumValues.map((value) => {
        const labels = binding.enumLabels?.[field.name]
        const label = labels && Object.hasOwn(labels, value) ? labels[value] : value
        return writeDisplay({ value }, 'label', label, `enumLabels.${field.name}.${value}`)
      }),
      // 不设置 selectFirst/value：未知原值由 Select 回显原始字符串（showInvalidMatch 标记未匹配），绝不自动选首项
      showInvalidMatch: true,
    }, 'label', field.label, `fields.${field.name}`)
    return control
  }
  return writeDisplay({ type: 'input-text', name: field.name }, 'label', field.label, `fields.${field.name}`)
}

function compileApproveButton(input: ResourcePattern, binding: ResourceBinding, crudName: string): { button: SchemaObject; crudName: string } {
  const b = binding.operations?.approve
  if (!b || typeof b !== 'object') failApprove('operations.approve')
  if ('operation' in b) failApprove('operations.approve.operation')
  if (b.method !== 'post' && b.method !== 'put' && b.method !== 'patch') failApprove('operations.approve.method')

  if (!nonEmptyText(b.permission) || !PERMISSION_RE.test(b.permission)) failApprove('operations.approve.permission')
  if (binding.allowedPermissions !== undefined) {
    if (!Array.isArray(binding.allowedPermissions) || !binding.allowedPermissions.includes(b.permission)) {
      failApprove('operations.approve.permission')
    }
  }
  if (!isIdentifier(b.permissionFlag)) failApprove('operations.approve.permissionFlag')

  const primaryKey = binding.primaryKey ?? 'id'
  if (!isIdentifier(primaryKey)) throw new ProCompileError('INVALID_FIELDS', 'primaryKey')

  const segments = parseApproveUrlTemplate(b.url)
  const params: string[] = []
  for (const seg of segments) {
    const m = PARAM_TOKEN_RE.exec(seg)
    if (m) params.push(m[1])
  }

  if (b.pathParams !== undefined && (!b.pathParams || typeof b.pathParams !== 'object' || Array.isArray(b.pathParams))) {
    failApprove('operations.approve.pathParams')
  }
  for (const key of Object.keys(b.pathParams || {})) {
    if (!params.includes(key)) failApprove('operations.approve.pathParams')
  }

  if (b.versionField !== undefined && (!isIdentifier(b.versionField) || b.versionField === primaryKey)) {
    failApprove('operations.approve.versionField')
  }

  const knownRowFields = new Set([
    primaryKey,
    ...Object.keys(binding.fields || {}),
    ...(b.versionField ? [b.versionField] : []),
  ])
  const paramRowField: Record<string, string> = {}
  const urlRowFields: string[] = []
  for (const p of params) {
    const rowField = b.pathParams?.[p] ?? (p === 'id' ? primaryKey : p)
    if (!isIdentifier(rowField) || !knownRowFields.has(rowField)) failApprove('operations.approve.pathParams')
    paramRowField[p] = rowField
    if (!urlRowFields.includes(rowField)) urlRowFields.push(rowField)
  }
  const apiUrl = '/' + segments
    .map((seg) => {
      const m = PARAM_TOKEN_RE.exec(seg)
      return m ? `\${${paramRowField[m[1]]}}` : seg
    })
    .join('/')

  if (
    !b.when
    || typeof b.when !== 'object'
    || Array.isArray(b.when)
    || !Object.hasOwn(binding.fields || {}, b.when.field)
    || !Array.isArray(b.when.from)
    || b.when.from.length === 0
    || b.when.from.some((v) => !nonEmptyText(v))
    || new Set(b.when.from).size !== b.when.from.length
  ) {
    failApprove('operations.approve.when')
  }

  if (b.reasonField !== undefined) {
    const r = b.reasonField
    if (
      !r
      || typeof r !== 'object'
      || !isIdentifier(r.name)
      || r.name === primaryKey
      || r.name === 'orderNo'
      || r.name === b.when.field
      || r.name === b.versionField
      || !isDisplayText(r.label)
      || (r.required !== undefined && typeof r.required !== 'boolean')
    ) {
      failApprove('operations.approve.reasonField')
    }
  }

  if (!b.confirm || typeof b.confirm !== 'object') failApprove('operations.approve.confirm')
  if (!isDisplayText(b.confirm.title) || !isDisplayText(b.confirm.confirmText) || !isDisplayText(b.confirm.cancelText) || !isDisplayText(b.confirm.notice)) {
    failApprove('operations.approve.confirm')
  }
  if (!isDisplayText(binding.labels?.approve)) failApprove('labels.approve')

  // body 白名单只含并发版本与审核原因等显式声明字段；主键只经路径参数传递，status 仅由后端审核动作改变
  const bodyDataMap: Record<string, string> = {}
  if (b.versionField) bodyDataMap[b.versionField] = `\${${b.versionField}}`
  if (b.reasonField) bodyDataMap[b.reasonField.name] = `\${${b.reasonField.name}}`

  // 表单数据域显式钉住当前行主键/路径行字段与版本：绝不回落页面同名 id
  const formDataMap: Record<string, string> = {}
  for (const rf of urlRowFields) formDataMap[rf] = `\${${rf}}`
  if (b.versionField) formDataMap[b.versionField] = `\${${b.versionField}}`

  const statusClauses = b.when.from.map((v) => `${b.when.field} === ${singleQuoted(v)}`)
  const statusExpr = statusClauses.length === 1 ? statusClauses[0] : `(${statusClauses.join(' || ')})`
  const visibleOn = `${statusExpr} && ${b.permissionFlag}`

  const formItems: SchemaObject[] = [
    writeDisplay({ type: 'tpl' }, 'tpl', b.confirm.notice, 'operations.approve.confirm.notice', undefined, true),
  ]
  if (b.reasonField) {
    formItems.push(writeDisplay({
      type: 'input-text',
      name: b.reasonField.name,
      required: b.reasonField.required === true,
    }, 'label', b.reasonField.label, 'operations.approve.reasonField.label', undefined, true))
  }

  return {
    crudName,
    button: writeDisplay({
      type: 'button',
      actionType: 'dialog',
      level: 'primary',
      size: 'sm',
      visibleOn,
      data: { ...formDataMap },
      dialog: writeDisplay({
        body: {
          type: 'form',
          mode: 'normal',
          wrapWithPanel: false,
          data: formDataMap,
          api: {
            method: b.method,
            url: apiUrl,
            data: bodyDataMap,
            dataType: 'json',
          },
          onEvent: {
            submitSucc: {
              actions: [{ actionType: 'reload', target: crudName }],
            },
          },
          body: formItems,
        },
        actions: [
          writeDisplay({ type: 'button', actionType: 'cancel' }, 'label', b.confirm.cancelText, 'operations.approve.confirm.cancelText', undefined, true),
          writeDisplay({ type: 'button', actionType: 'confirm', primary: true, level: 'primary' }, 'label', b.confirm.confirmText, 'operations.approve.confirm.confirmText', undefined, true),
        ],
      }, 'title', b.confirm.title, 'operations.approve.confirm.title', undefined, true),
    }, 'label', binding.labels.approve, 'labels.approve', undefined, true) as SchemaObject,
  }
}

export function compileResourcePage(input: ResourcePattern, binding: ResourceBinding) {
  return compileResourceList(input, binding, 'operations.list')
}

function compileResourceList(input: ResourcePattern, binding: ResourceBinding, listPath: string) {
  if (input?.pattern !== 'resource-management') throw new ProCompileError('UNSUPPORTED_PATTERN', 'pattern')
  if (input.version !== 1) throw new ProCompileError('UNSUPPORTED_PATTERN', 'version')
  checkKeys(input, ['pattern', 'version', 'resource', 'list', 'detail', 'actions'])
  if (!input.resource || input.resource !== binding.resource) {
    throw new ProCompileError('UNBOUND_RESOURCE', 'resource')
  }
  const api = listApi(binding.operations?.list, listPath)

  const rawActions = input.actions === undefined ? [] : input.actions
  if (!Array.isArray(rawActions)) throw new ProCompileError('UNSUPPORTED_PATTERN', 'actions')
  const declaredOps: string[] = []
  rawActions.forEach((action, index) => {
    if (!action || typeof action !== 'object' || Array.isArray(action)) {
      throw new ProCompileError('UNSUPPORTED_PATTERN', `actions[${index}]`)
    }
    checkKeys(action, ['operation', 'placement'], `actions[${index}].`)
    if (action.placement !== undefined && action.placement !== 'row') {
      throw new ProCompileError('UNSUPPORTED_PATTERN', `actions[${index}].placement`)
    }
    if (typeof action.operation !== 'string' || action.operation !== 'approve') {
      throw new ProCompileError('UNBOUND_OPERATION', `actions[${index}].operation`)
    }
    if (declaredOps.includes(action.operation)) {
      throw new ProCompileError('UNSUPPORTED_PATTERN', `actions[${index}].operation`)
    }
    declaredOps.push(action.operation)
  })

  if (!input.list?.columns?.length) throw new ProCompileError('INVALID_FIELDS', 'list.columns')
  checkKeys(input.list, ['columns', 'filters'], 'list.')
  const fields = resolveFields(input.list.columns, binding.fields, 'list.columns')
  const filters = resolveFields(input.list.filters === undefined ? [] : input.list.filters, binding.fields, 'list.filters')

  const hasApprove = declaredOps.includes('approve')
  const safeResource = String(input.resource).replace(/[^a-zA-Z0-9_]/g, '') || 'Resource'
  const crudName = `${safeResource}CrudList`
  const approveCompiled = hasApprove ? compileApproveButton(input, binding, crudName) : undefined

  const columns: SchemaObject[] = fields.map(({ name, label }) => writeDisplay({ name }, 'label', label, `fields.${name}`))
  const operationButtons: SchemaObject[] = []
  if (approveCompiled) operationButtons.push(approveCompiled.button)
  if (input.detail !== undefined) {
    if (!input.detail || typeof input.detail !== 'object' || Array.isArray(input.detail)) {
      throw new ProCompileError('UNSUPPORTED_PATTERN', 'detail')
    }
    checkKeys(input.detail, ['presentation', 'source'], 'detail.')
    const pres = input.detail.presentation ?? 'drawer'
    if (pres !== 'drawer' && pres !== 'dialog') {
      throw new ProCompileError('UNSUPPORTED_PATTERN', 'detail.presentation')
    }
    if (input.detail.source !== undefined && input.detail.source !== 'currentRow') {
      throw new ProCompileError('UNSUPPORTED_PATTERN', 'detail')
    }
    const overlay: SchemaObject = {
      body: {
        type: 'property',
        items: fields.map(({ name, label }) => writeDisplay({ content: `\${${name}}` }, 'label', label, `fields.${name}`)),
      },
      actions: [writeDisplay({ type: 'button', actionType: 'close' }, 'label', binding.labels.close, 'labels.close', 'resource.close')],
    }
    writeDisplay(overlay, 'title', binding.labels.detail, 'labels.detail', 'resource.detail')
    const detailBtn = writeDisplay({
      type: 'button',
      actionType: pres,
      ...(pres === 'dialog' ? { dialog: overlay } : { drawer: overlay }),
    }, 'label', binding.labels.detail, 'labels.detail', 'resource.detail')
    operationButtons.push(detailBtn)
  }
  if (operationButtons.length) {
    columns.push(writeDisplay({
      type: 'operation',
      buttons: operationButtons,
    }, 'label', binding.labels.operation, 'labels.operation', 'resource.operation'))
  }

  const filter = {
    body: filters.map((field) => filterControlFor(field, binding)),
    actions: [writeDisplay({ type: 'submit' }, 'label', binding.labels.search, 'labels.search', 'resource.search')],
  }
  return applyProPageChrome(writeDisplay({
    type: 'page',
    body: {
      type: 'crud',
      ...(approveCompiled ? { name: crudName } : {}),
      syncLocation: false,
      api,
      ...(filters.length ? { filter } : {}),
      columns,
    },
  }, 'title', binding.title, 'title') satisfies SchemaObject)
}

/** 入口仅拆分模式与绑定；字段解析、抽屉与写操作仍由同一个 v1 编译器负责。 */
export function compileResourceConfig(config: ResourcePageConfig): SchemaObject {
  if (config.layout !== undefined && config.layout !== 'list') throw new ProCompileError('UNSUPPORTED_PATTERN', 'layout')
  checkKeys(config, [
    'mode', 'layout', 'resource', 'title', 'fields', 'list', 'detail', 'actions', 'operations',
    'primaryKey', 'enums', 'enumLabels', 'allowedPermissions', 'labels', 'pageChrome',
  ])
  if (!nonEmptyText(config.resource)) throw new ProCompileError('UNBOUND_RESOURCE', 'resource')
  if (!isDisplayText(config.title)) fail('title')
  try { putDisplay({}, 'title', config.title) } catch { fail('title') }
  requireObject(config.list, 'list')
  checkKeys(config.list, ['columns', 'filters', 'method', 'url', 'operation'], 'list.')
  const { columns, filters = [], method = 'get', ...target } = config.list
  if (!Array.isArray(columns)) fail('list.columns')
  if (!Array.isArray(filters)) fail('list.filters')
  if (config.operations !== undefined) checkKeys(requireObject(config.operations, 'operations'), ['approve'], 'operations.')
  if (config.labels !== undefined) {
    const labels = requireObject(config.labels, 'labels')
    checkKeys(labels, ['operation', 'detail', 'close', 'search', 'approve'], 'labels.')
    for (const [name, label] of Object.entries(labels)) {
      if (!isDisplayText(label)) fail(`labels.${name}`)
      try { putDisplay({}, 'label', label) } catch { fail(`labels.${name}`) }
    }
  }
  if (config.fields !== undefined) {
    for (const [name, label] of Object.entries(requireObject(config.fields, 'fields'))) {
      if (!isIdentifier(name) || !isDisplayText(label)) fail(`fields.${name}`)
      try { putDisplay({}, 'label', label) } catch { fail(`fields.${name}`) }
    }
  }
  const fields = config.fields ?? Object.fromEntries(
    [...columns, ...filters].filter(isIdentifier).map((name) => [name, name]),
  )
  const page = compileResourceList({
    pattern: 'resource-management', version: 1, resource: config.resource,
    list: { columns, filters },
    actions: config.actions,
    ...(config.detail !== undefined && { detail: { source: 'currentRow', ...config.detail } }),
  }, {
    resource: config.resource,
    title: config.title,
    fields,
    primaryKey: config.primaryKey,
    enums: config.enums,
    enumLabels: config.enumLabels,
    allowedPermissions: config.allowedPermissions,
    operations: { list: { method, ...target }, approve: config.operations?.approve },
    labels: { ...config.labels },
  }, 'list')
  return applyProPageChrome(page, normalizeProPageChrome(config.pageChrome))
}
