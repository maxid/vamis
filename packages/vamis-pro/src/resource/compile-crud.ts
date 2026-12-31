import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import { applyProCrudChrome, type ProPageChrome } from '../layouts/page-chrome'
import type { ProDisplayText } from '../locale'
import {
  compileProApiBinding,
  compileProDict,
  type ProApiBinding,
  type ProDictSpec,
} from './dict'
import {
  compileProAccessRuleExpr,
  compileProFields,
  isProFilterField,
  type ProAccessRule,
  type ProResourceField,
} from './fields'
import {
  assertSafeData,
  clonePlainData,
  isPlainRecord,
  withResourceActionOverrides,
} from './overrides'

type Rec = Record<string, unknown>

export type ProOverlayPresentation = 'dialog' | 'drawer'

export interface ProResourceActionBinding extends ProApiBinding {
  enabled?: boolean
  /** 写动作承载方式：dialog（默认）或 drawer；纯 JS 运行时传 page/inline 仍抛 UNSUPPORTED_PATTERN。 */
  presentation?: ProOverlayPresentation
  label?: ProDisplayText
  confirmText?: ProDisplayText
  confirmTitle?: ProDisplayText
  afterSuccess?: 'back' | 'detail' | 'stay'
  afterSuccessUrl?: string
  versionField?: string
  dataFields?: string[]
  access?: ProAccessRule | string
  accessOnDeny?: 'hide' | 'disable'
  visibleOn?: string
  disabledOn?: string
}

export type ProCrudActions = {
  list: ProApiBinding
  read?: ProApiBinding & { enabled?: boolean; label?: ProDisplayText; presentation?: ProOverlayPresentation }
  detail?: (ProApiBinding & { enabled?: boolean; label?: ProDisplayText; presentation?: ProOverlayPresentation }) | boolean
  create?: ProResourceActionBinding
  update?: ProResourceActionBinding
  remove?: ProResourceActionBinding
  /** 批量删除绑定：与 bulkRemove 互为别名（同时给出时 batchRemove 优先）。默认 api.data 为 { ids: '$ids' }，即原生 bulkData.ids 逗号分隔主键字符串（Amis 批量删除惯例）；$ids 原变量语法保留值类型，也可传 data 自定义映射（如 { items: '$selectedItems' }）。 */
  batchRemove?: ProResourceActionBinding
  bulkRemove?: ProResourceActionBinding
  batchUpdate?: ProResourceActionBinding
  extra?: SchemaObject[]
}

/**
 * 元数据驱动资源 CRUD 声明（纯数据，无函数/脚本）。
 * - `view.syncLocation`（或顶层 `syncLocation`，默认 true）映射原生 CRUD `syncLocation`：独立 CRUD 由 CRUD.vue 同步 page/perPage；
 *   在 `app` 壳内由 `AppRouteOwner` 按 `filter` 字段白名单同步 query（sensitive 字段已强制不进 `filter`）。
 * - `persistColumnsKey` 原样映射原生 CRUD `persistKey`（列显隐本地持久化由底座 CRUD 处理）。
 */
export interface ProCrudSpec {
  resource: string
  name?: string
  label?: ProDisplayText
  primaryField?: string
  versionField?: string
  concurrency?: { versionField?: string }
  /** 详情与新建/编辑表单默认承载方式（默认 `'dialog'`）；各动作的 `presentation`（含 `detail` / `actions.detail` / `actions.read`）可单独覆盖。 */
  presentation?: ProOverlayPresentation
  detail?: boolean | { enabled?: boolean; label?: ProDisplayText; presentation?: ProOverlayPresentation }
  columnsTogglable?: boolean
  filterTogglable?: boolean
  filterDefaultVisible?: boolean
  syncLocation?: boolean
  toolbar?: Array<string | SchemaObject>
  headerToolbar?: Array<string | SchemaObject>
  dicts?: Record<string, ProDictSpec>
  fields: ProResourceField[]
  actions: ProCrudActions
  search?: { togglable?: boolean; defaultVisible?: boolean }
  view?: { mode?: 'table' | 'list' | 'cards'; syncLocation?: boolean; pageSize?: number }
  refresh?: { mode: 'manual' | 'interval' | 'event'; intervalMs?: number; silent?: boolean; stopWhenModalOpen?: boolean }
  persistColumnsKey?: string
  unsavedGuard?: boolean
  /** CRUD 块外壳：`'blocks'`（默认筛选卡与表格卡分离成独立白卡）| `'flat'` | `false`（纯原生 CRUD 无 Pro 块类）。 */
  pageChrome?: ProPageChrome
}

export interface ProCompileCrudOptions {
  /** 同页多实例确定性区分前缀（拼在派生 name 前，不用随机数/计数器）。 */
  idPrefix?: string
  /** 生成 Schema 前对动作绑定做纯数据局部覆写（复用 withResourceActionOverrides）。 */
  actionOverrides?: Record<string, Record<string, unknown>>
}

function fail(path: string): never {
  throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
}

function camelTokens(raw: string, upperFirst: boolean): string {
  const tokens = raw.split(/[^a-zA-Z0-9]+/).filter(Boolean)
  const joined = tokens
    .map((t, i) => {
      const lower = t.charAt(0).toLowerCase() + t.slice(1)
      return i === 0 && !upperFirst ? lower : lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join('')
  return joined
}

export function deriveProCrudName(spec: Pick<ProCrudSpec, 'resource' | 'name'>, options: ProCompileCrudOptions = {}): string {
  if (spec.name !== undefined) {
    if (typeof spec.name !== 'string' || spec.name.trim() === '') fail('name')
    return spec.name
  }
  const base = camelTokens(String(spec.resource ?? ''), false) || 'resource'
  const prefix = options.idPrefix !== undefined
    ? (typeof options.idPrefix === 'string' ? options.idPrefix : fail('idPrefix'))
    : ''
  if (prefix) return `${prefix}${base.charAt(0).toUpperCase() + base.slice(1)}Crud`
  return `${base}Crud`
}

function nonEmptyOptString(value: unknown, path: string): void {
  if (value !== undefined && (typeof value !== 'string' || value.trim() === '')) fail(path)
}

function overlayPresentationOpt(value: unknown, path: string): ProOverlayPresentation | undefined {
  if (value === undefined) return undefined
  if (value === 'dialog' || value === 'drawer') return value
  return fail(path)
}

function detailConfigShape(config: Rec, path: string): void {
  if (config.enabled !== undefined && typeof config.enabled !== 'boolean') fail(`${path}.enabled`)
  nonEmptyOptString(config.label, `${path}.label`)
  overlayPresentationOpt(config.presentation, `${path}.presentation`)
}

function validateActionShape(binding: unknown, path: string): binding is ProResourceActionBinding {
  if (binding === undefined) return false
  if (!isPlainRecord(binding)) fail(path)
  if (binding.enabled !== undefined && typeof binding.enabled !== 'boolean') fail(path)
  if (binding.enabled === false) return false
  for (const key of ['label', 'confirmText', 'confirmTitle', 'versionField', 'visibleOn', 'disabledOn'] as const) {
    nonEmptyOptString(binding[key], `${path}.${key}`)
  }
  if (binding.presentation !== undefined && !['dialog', 'drawer', 'page', 'inline'].includes(String(binding.presentation))) {
    fail(`${path}.presentation`)
  }
  if (binding.accessOnDeny !== undefined && binding.accessOnDeny !== 'hide' && binding.accessOnDeny !== 'disable') {
    fail(`${path}.accessOnDeny`)
  }
  if (binding.dataFields !== undefined) {
    if (!Array.isArray(binding.dataFields) || binding.dataFields.some((n) => typeof n !== 'string' || n.trim() === '')) {
      fail(`${path}.dataFields`)
    }
  }
  return true
}

export {
  detailConfigShape as validateProDetailConfigShape,
  validateActionShape as validateProActionShape,
}

function applyActionExpr(btn: Rec, binding: ProResourceActionBinding, path: string): void {
  let visibleOn = typeof btn.visibleOn === 'string' ? btn.visibleOn : undefined
  let disabledOn = typeof btn.disabledOn === 'string' ? btn.disabledOn : undefined
  if (binding.visibleOn !== undefined) visibleOn = visibleOn ? `(${visibleOn}) && (${binding.visibleOn})` : binding.visibleOn
  if (binding.disabledOn !== undefined) disabledOn = disabledOn ? `(${disabledOn}) && (${binding.disabledOn})` : binding.disabledOn
  if (binding.access !== undefined) {
    const expr = compileProAccessRuleExpr(binding.access, `${path}.access`)
    if (binding.accessOnDeny === 'disable') {
      disabledOn = disabledOn ? `(${disabledOn}) && (!(${expr}))` : `!(${expr})`
    } else {
      visibleOn = visibleOn ? `(${visibleOn}) && (${expr})` : expr
    }
  }
  if (visibleOn !== undefined) btn.visibleOn = visibleOn
  if (disabledOn !== undefined) btn.disabledOn = disabledOn
}

function urlTemplateVars(apiObj: SchemaObject): string[] {
  if (typeof apiObj.url !== 'string') return []
  const vars: string[] = []
  const re = /\$\{\s*([a-zA-Z_$][\w$]*)\s*\}/g
  let m: RegExpExecArray | null
  while ((m = re.exec(apiObj.url)) !== null) {
    if (!vars.includes(m[1]!)) vars.push(m[1]!)
  }
  return vars
}

function fieldsWhitelist(names: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const n of names) {
    if (out[n] === undefined) out[n] = `\${${n}}`
  }
  return out
}

function mergeBodyData(apiObj: SchemaObject, whitelist: Record<string, string>): SchemaObject {
  const out = clonePlainData(apiObj)
  const caller = out.data as Rec | undefined
  out.data = { ...whitelist, ...(caller ? clonePlainData(caller) : {}) }
  if (out.url !== undefined && out.dataType === undefined) out.dataType = 'json'
  return out
}

function formItemsNames(items: SchemaObject[]): string[] {
  const names: string[] = []
  for (const item of items) {
    if (typeof item.name === 'string' && item.name && !names.includes(item.name)) names.push(item.name)
  }
  return names
}

function hasToolbarItem(toolbar: Array<string | SchemaObject>, key: string): boolean {
  return toolbar.some((node) => {
    if (typeof node === 'string') return node === key
    if (!node || typeof node !== 'object') return false
    const rec = node as SchemaObject
    return rec.type === key || (key === 'filter-toggler' && rec.actionType === 'filter-toggler')
  })
}

/**
 * 编译元数据驱动的原生 CRUD Schema 根节点（`{ type: 'crud', ... }`，100% 原生 type，纯 JSON 确定性输出）。
 */
export function compileResourceCrud(spec: ProCrudSpec, options: ProCompileCrudOptions = {}): SchemaObject {
  if (!isPlainRecord(spec)) fail('spec')
  if (typeof spec.resource !== 'string' || spec.resource.trim() === '') fail('resource')
  if (!Array.isArray(spec.fields)) fail('fields')
  if (spec.primaryField !== undefined && (typeof spec.primaryField !== 'string' || spec.primaryField.trim() === '')) {
    fail('primaryField')
  }
  const primaryField = spec.primaryField ?? 'id'
  let specVersion: string | undefined = spec.versionField
  if (spec.concurrency !== undefined) {
    if (!isPlainRecord(spec.concurrency)) fail('concurrency')
    if (spec.concurrency.versionField !== undefined) {
      nonEmptyOptString(spec.concurrency.versionField, 'concurrency.versionField')
      specVersion = spec.versionField ?? spec.concurrency.versionField
    }
  }
  nonEmptyOptString(specVersion, 'versionField')
  nonEmptyOptString(spec.persistColumnsKey, 'persistColumnsKey')

  if (spec.dicts !== undefined) {
    if (!isPlainRecord(spec.dicts)) fail('dicts')
    for (const key of Object.keys(spec.dicts)) compileProDict(spec.dicts[key]!, `dicts.${key}`)
  }

  const crudName = deriveProCrudName(spec, options)
  const rawActions = spec.actions
  if (!isPlainRecord(rawActions)) fail('actions.list')
  const actions: ProCrudActions = options.actionOverrides !== undefined
    ? withResourceActionOverrides(rawActions, options.actionOverrides)
    : clonePlainData(rawActions)

  const listApi = compileProApiBinding(actions.list, 'actions.list', 'get')

  const enabledActions: Partial<Record<'create' | 'update' | 'remove' | 'batchRemove', ProResourceActionBinding>> = {}
  const actionPaths: Record<string, string> = {}
  for (const key of ['create', 'update', 'remove'] as const) {
    const b = actions[key]
    const p = `actions.${key}`
    if (validateActionShape(b, p)) {
      compileProApiBinding(b, p, 'post')
      enabledActions[key] = b
      actionPaths[key] = p
    }
  }
  if (validateActionShape(actions.batchUpdate, 'actions.batchUpdate')) {
    compileProApiBinding(actions.batchUpdate, 'actions.batchUpdate', 'post')
  }
  const batchKey = actions.batchRemove !== undefined ? 'batchRemove' : (actions.bulkRemove !== undefined ? 'bulkRemove' : undefined)
  if (batchKey) {
    const p = `actions.${batchKey}`
    const b = actions[batchKey]
    if (validateActionShape(b, p)) {
      compileProApiBinding(b, p, 'post')
      enabledActions.batchRemove = b
      actionPaths.batchRemove = p
    }
  }

  const defaultOverlay = spec.presentation ?? 'dialog'
  if (defaultOverlay !== 'dialog' && defaultOverlay !== 'drawer') fail('presentation')

  const columns = compileProFields(spec.fields, 'list', { dicts: spec.dicts, primaryField, path: 'fields' })
  const filterBody = compileProFields(
    spec.fields.filter((f) => isProFilterField(f)),
    'filter',
    { dicts: spec.dicts, primaryField, path: 'fields' },
  )
  const hasFilter = filterBody.length > 0

  const cancelBtn: SchemaObject = { type: 'button', actionType: 'cancel', label: 'Pro.form.cancel' }
  const confirmBtn: SchemaObject = { type: 'button', actionType: 'confirm', primary: true, level: 'primary', label: 'Pro.resource.confirm' }

  const buildWriteForm = (
    kind: 'create' | 'update',
    binding: ProResourceActionBinding,
    path: string,
    presentation: 'dialog' | 'drawer',
  ) => {
    const bodyFields = compileProFields(spec.fields, kind === 'create' ? 'create' : 'edit', {
      dicts: spec.dicts,
      primaryField,
      path: 'fields',
    })
    const rawApi = compileProApiBinding(binding, path, 'post')
    const names = binding.dataFields ? [...binding.dataFields] : formItemsNames(bodyFields)
    const whitelist = fieldsWhitelist(names)
    const urlVars = urlTemplateVars(rawApi)
    const versionField = binding.versionField ?? specVersion
    if (kind === 'update' && ((rawApi.url !== undefined && urlVars.length === 0) || rawApi.operation !== undefined) && !whitelist[primaryField]) {
      whitelist[primaryField] = `\${${primaryField}}`
    }
    if (kind === 'update' && versionField) whitelist[versionField] = `\${${versionField}}`
    const formApi = mergeBodyData(rawApi, whitelist)

    const pin: Rec = {}
    if (kind === 'update') {
      pin[primaryField] = `\${${primaryField}}`
      for (const v of urlVars) pin[v] = `\${${v}}`
      if (versionField) pin[versionField] = `\${${versionField}}`
    }

    const formName = `${crudName}${kind === 'create' ? 'Create' : 'Update'}Form`
    const succActions: SchemaObject[] = [{ actionType: 'reload', target: crudName }]
    if (presentation === 'drawer') succActions.push({ actionType: 'closeDrawer' })

    const form: SchemaObject = {
      type: 'form',
      name: formName,
      mode: 'normal',
      wrapWithPanel: false,
      ...(Object.keys(pin).length ? { data: clonePlainData(pin) } : {}),
      api: formApi,
      onEvent: { submitSucc: { actions: succActions } },
      body: bodyFields,
    }

    const label = binding.label ?? (kind === 'create' ? 'Pro.resource.create' : 'Pro.resource.edit')
    const btn: Rec = {
      type: 'button',
      actionType: presentation,
      label,
    }
    if (kind === 'update' && Object.keys(pin).length) btn.data = clonePlainData(pin)
    applyActionExpr(btn, binding, path)
    if (presentation === 'dialog') {
      btn.dialog = { title: label, body: form, actions: [clonePlainData(cancelBtn), clonePlainData(confirmBtn)] }
    } else {
      btn.drawer = {
        title: label,
        body: form,
        actions: [
          clonePlainData(cancelBtn),
          { type: 'button', actionType: 'submit', target: formName, primary: true, level: 'primary', label: 'Pro.resource.confirm' },
        ],
      }
    }
    return btn as SchemaObject
  }

  const buildRemoveButton = (binding: ProResourceActionBinding, path: string, bulk: boolean): SchemaObject => {
    const rawApi = compileProApiBinding(binding, path, bulk ? 'post' : 'delete')
    const versionField = binding.versionField ?? specVersion
    let whitelist: Record<string, string> = {}
    const pin: Rec = {}
    if (bulk) {
      whitelist.ids = '$ids'
      if (binding.dataFields) Object.assign(whitelist, fieldsWhitelist(binding.dataFields))
      pin.ids = '$ids'
    } else {
      pin[primaryField] = `\${${primaryField}}`
      const urlVars = urlTemplateVars(rawApi)
      for (const v of urlVars) pin[v] = `\${${v}}`
      if (versionField) pin[versionField] = `\${${versionField}}`
      if ((rawApi.url !== undefined && urlVars.length === 0) || rawApi.operation !== undefined) {
        whitelist[primaryField] = `\${${primaryField}}`
      }
      if (versionField) whitelist[versionField] = `\${${versionField}}`
    }
    const formApi = mergeBodyData(rawApi, whitelist)
    const formName = `${crudName}${bulk ? 'BatchRemove' : 'Remove'}Form`
    const form: SchemaObject = {
      type: 'form',
      name: formName,
      mode: 'normal',
      wrapWithPanel: false,
      data: clonePlainData(pin),
      api: formApi,
      onEvent: { submitSucc: { actions: [{ actionType: 'reload', target: crudName }] } },
      body: [{ type: 'tpl', tpl: binding.confirmText ?? (bulk ? 'Pro.resource.batchRemoveConfirm' : 'Pro.resource.removeConfirm') }],
    }
    const label = binding.label ?? (bulk ? 'Pro.resource.batchRemove' : 'Pro.resource.remove')
    const btn: Rec = {
      type: 'button',
      actionType: 'dialog',
      label,
      ...(Object.keys(pin).length ? { data: clonePlainData(pin) } : {}),
      dialog: {
        title: binding.confirmTitle ?? label,
        body: form,
        actions: [clonePlainData(cancelBtn), clonePlainData(confirmBtn)],
      },
    }
    applyActionExpr(btn, binding, path)
    return btn as SchemaObject
  }

  // 详情配置解析：actions.detail / spec.detail / actions.read 任一启用则显示详情按钮；presentation 缺省继承顶层 spec.presentation
  const detailRaw = actions.detail
  const specDetail = spec.detail
  let detailEnabled = false
  let detailLabel: string | undefined
  let detailPresentation: ProOverlayPresentation = defaultOverlay
  let detailApiBinding: ProApiBinding | undefined
  let detailApiPath = 'actions.detail'
  if (detailRaw !== undefined) {
    if (detailRaw === true) detailEnabled = true
    else if (detailRaw === false) detailEnabled = false
    else if (isPlainRecord(detailRaw)) {
      detailConfigShape(detailRaw, 'actions.detail')
      if (detailRaw.enabled !== false) detailEnabled = true
      detailLabel = detailRaw.label as ProDisplayText | undefined
      detailPresentation = overlayPresentationOpt(detailRaw.presentation, 'actions.detail.presentation') ?? detailPresentation
      const b = detailRaw as ProApiBinding
      if (b.url !== undefined || b.operation !== undefined || b.api !== undefined) detailApiBinding = b
    } else fail('actions.detail')
  } else if (specDetail !== undefined) {
    if (specDetail === true) detailEnabled = true
    else if (specDetail === false) detailEnabled = false
    else if (isPlainRecord(specDetail)) {
      detailConfigShape(specDetail, 'detail')
      if (specDetail.enabled !== false) detailEnabled = true
      detailLabel = specDetail.label as ProDisplayText | undefined
      detailPresentation = overlayPresentationOpt(specDetail.presentation, 'detail.presentation') ?? detailPresentation
    } else fail('detail')
  }
  if (actions.read !== undefined) {
    if (!isPlainRecord(actions.read)) fail('actions.read')
    detailConfigShape(actions.read, 'actions.read')
    if (actions.read.enabled !== false) {
      detailEnabled = true
      if (!detailApiBinding) detailApiPath = 'actions.read'
      detailApiBinding = detailApiBinding ?? actions.read
      detailLabel = detailLabel ?? (actions.read.label as ProDisplayText | undefined)
      detailPresentation = overlayPresentationOpt(actions.read.presentation, 'actions.read.presentation') ?? detailPresentation
    }
  }
  nonEmptyOptString(detailLabel, 'detail.label')

  const rowButtons: SchemaObject[] = []
  if (detailEnabled) {
    const detailFields = spec.fields.filter((f) => !f.views || f.views.includes('detail'))
    const items = compileProFields(detailFields, 'detail', { dicts: spec.dicts, primaryField, path: 'fields' })
    const propertyNode: SchemaObject = { type: 'property', column: detailPresentation === 'drawer' ? 2 : 3, items }
    let detailBody = propertyNode
    if (detailApiBinding) {
      const readApi = compileProApiBinding(detailApiBinding, detailApiPath, 'get')
      detailBody = { type: 'service', api: readApi, body: propertyNode }
    }
    const rowData: Rec = {}
    for (const f of detailFields) rowData[f.name] = `\${${f.name}}`
    rowData[primaryField] = `\${${primaryField}}`
    const detailTitle = detailLabel ?? 'Pro.resource.detail'
    const closeBtn: SchemaObject = { type: 'button', actionType: 'close', label: 'Pro.resource.close' }
    rowButtons.push({
      type: 'button',
      actionType: detailPresentation,
      label: detailTitle,
      data: rowData,
      ...(detailPresentation === 'dialog'
        ? { dialog: { title: detailTitle, body: detailBody, actions: [closeBtn] } }
        : { drawer: { title: detailTitle, body: detailBody, actions: [closeBtn] } }),
    })
  }
  if (enabledActions.update) {
    const b = enabledActions.update
    const pres = b.presentation ?? defaultOverlay
    if (['page', 'inline'].includes(pres)) throw new ProCompileError('UNSUPPORTED_PATTERN', `${actionPaths.update}.presentation`)
    rowButtons.push(buildWriteForm('update', b, actionPaths.update!, pres))
  }
  if (enabledActions.remove) {
    rowButtons.push(buildRemoveButton(enabledActions.remove, actionPaths.remove!, false))
  }
  if (actions.extra !== undefined) {
    if (!Array.isArray(actions.extra)) fail('actions.extra')
    for (let i = 0; i < actions.extra.length; i++) {
      const node = actions.extra[i] as unknown
      if (!isPlainRecord(node) || typeof node.type !== 'string' || !node.type) fail(`actions.extra[${i}]`)
      assertSafeData(node, `actions.extra[${i}]`, 'INVALID_RESOURCE_SPEC')
      rowButtons.push(clonePlainData(node as SchemaObject))
    }
  }

  if (rowButtons.length) {
    columns.push({ type: 'operation', label: 'Pro.resource.operation', buttons: rowButtons })
  }

  const bulkActions: SchemaObject[] = []
  if (enabledActions.batchRemove) {
    bulkActions.push(buildRemoveButton(enabledActions.batchRemove, actionPaths.batchRemove!, true))
  }

  const togglable = (spec.search?.togglable ?? spec.filterTogglable ?? false) === true
  let headerToolbar: Array<string | SchemaObject>
  const userToolbar = spec.headerToolbar ?? spec.toolbar
  if (userToolbar !== undefined) {
    if (!Array.isArray(userToolbar)) fail(spec.headerToolbar !== undefined ? 'headerToolbar' : 'toolbar')
    for (let i = 0; i < userToolbar.length; i++) {
      const item = userToolbar[i] as unknown
      if (typeof item === 'string' && item.trim()) continue
      if (!isPlainRecord(item)) fail(`headerToolbar[${i}]`)
      assertSafeData(item, `headerToolbar[${i}]`, 'INVALID_RESOURCE_SPEC')
    }
    headerToolbar = clonePlainData(userToolbar)
  } else {
    headerToolbar = ['bulkActions']
  }

  if (enabledActions.create) {
    const b = enabledActions.create
    const pres = b.presentation ?? defaultOverlay
    if (['page', 'inline'].includes(pres)) throw new ProCompileError('UNSUPPORTED_PATTERN', `${actionPaths.create}.presentation`)
    if (!userToolbar) {
      headerToolbar.push(buildWriteForm('create', b, actionPaths.create!, pres))
    }
  }
  if (togglable && hasFilter && !hasToolbarItem(headerToolbar, 'filter-toggler')) {
    headerToolbar.push('filter-toggler')
  }
  if (spec.refresh?.mode === 'manual' && !hasToolbarItem(headerToolbar, 'reload')) {
    headerToolbar.push('reload')
  }

  const crud: SchemaObject = {
    type: 'crud',
    name: crudName,
    primaryField,
    api: listApi,
    syncLocation: spec.syncLocation ?? spec.view?.syncLocation ?? true,
  }
  if (spec.label !== undefined) crud.title = spec.label
  if (spec.view?.mode !== undefined) crud.mode = spec.view.mode
  if (spec.view?.pageSize !== undefined) crud.perPage = spec.view.pageSize
  if (spec.columnsTogglable !== undefined) crud.columnsTogglable = spec.columnsTogglable
  if (spec.persistColumnsKey !== undefined) crud.persistKey = spec.persistColumnsKey
  crud.columns = columns
  if (bulkActions.length) crud.bulkActions = bulkActions
  if (hasFilter) {
    crud.filter = {
      type: 'form',
      mode: 'inline',
      wrapWithPanel: true,
      body: filterBody,
      actions: [{ type: 'submit', label: 'Pro.resource.search' }],
    }
    if (togglable) crud.filterTogglable = true
    const defaultVisible = spec.search?.defaultVisible ?? spec.filterDefaultVisible
    if (defaultVisible !== undefined) crud.filterDefaultVisible = defaultVisible
  }
  if (headerToolbar.length) crud.headerToolbar = headerToolbar

  if (spec.refresh !== undefined) {
    const r = spec.refresh
    if (!isPlainRecord(r) || !['manual', 'interval', 'event'].includes(String(r.mode))) fail('refresh.mode')
    if (r.mode === 'interval') {
      if (r.intervalMs !== undefined && (typeof r.intervalMs !== 'number' || !Number.isFinite(r.intervalMs))) fail('refresh.intervalMs')
      const ms = Math.max(1000, Math.floor(r.intervalMs ?? 5000))
      crud.interval = ms
      if (r.silent !== undefined && typeof r.silent !== 'boolean') fail('refresh.silent')
      crud.silentPolling = r.silent ?? true
      if (r.stopWhenModalOpen !== undefined) {
        if (typeof r.stopWhenModalOpen !== 'boolean') fail('refresh.stopWhenModalOpen')
        crud.stopAutoRefreshWhenModalIsOpen = r.stopWhenModalOpen
      }
    }
  }

  return applyProCrudChrome(crud, spec.pageChrome)
}
