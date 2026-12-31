import type { SchemaObject } from '@maxid-open/vamis-core'
import { compileLoginPage, type LoginPageConfig } from './layouts/login'
import { compilePageLayout, type PageLayoutConfig } from './layouts/page'
import { applyProCrudChrome, applyProPageChrome, normalizeProPageChrome } from './layouts/page-chrome'
import {
  compileResourceConfig,
  compileResourcePage,
  type ResourceBinding,
  type ResourcePageConfig,
  type ResourcePattern,
} from './patterns/resource-management'
import { ProCompileError } from './error'
import { compileProApiBinding, type ProDictSpec } from './resource/dict'
import { compileResourceCrud, type ProCrudSpec } from './resource/compile-crud'
import { compileProFields, type ProResourceField } from './resource/fields'
import { clonePlainData, isPlainRecord } from './resource/overrides'

/** 深拷贝为纯 JSON，剥离 Vue 响应式代理，确保编译器的 assertPlainJson / 深拷贝校验稳定通过。 */
export function toPlainSchema(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>
}

/**
 * 可视化编辑器画布注入到 Schema 上的内部记账键。
 * 仅剥离 Pro 配置根层，不触碰业务 `data` / `api` 内部的合法 `$` 字段，也不递归改写原生插槽子树。
 */
export const PRO_EDITOR_INTERNAL_KEYS = [
  '$$id',
  '__editorPath',
  '__editorId',
  '__editorPlaceholder',
  '__editorRegion',
] as const

function stripEditorInternalKeys(target: Record<string, unknown>): void {
  for (const key of PRO_EDITOR_INTERNAL_KEYS) delete target[key]
}

function appendClassName(target: SchemaObject, className: unknown): SchemaObject {
  if (typeof className !== 'string' || !className.trim()) return target
  const prev = typeof target.className === 'string' ? target.className.trim() : ''
  target.className = prev ? `${prev} ${className.trim()}` : className.trim()
  return target
}

function applyMeta(compiled: SchemaObject, meta: { className?: unknown; id?: unknown; visibleOn?: unknown }): SchemaObject {
  appendClassName(compiled, meta.className)
  if (typeof meta.id === 'string' && meta.id) compiled.id = meta.id
  if (typeof meta.visibleOn === 'string' && meta.visibleOn) compiled.visibleOn = meta.visibleOn
  return compiled
}

const LOGIN_RUNTIME_KEYS = [
  'type',
  'loginRoutes',
  'loginEndpoints',
  'home',
  'basePath',
  'schemaUrl',
  'rememberAccount',
  'mustChangePassword',
  'id',
  'name',
  'onEvent',
  'visibleOn',
  'visible',
  'disabled',
] as const

/** 编译 `pro-login` 节点：剔除 `type` 与会话路由运行时字段，沿用 `compileLoginPage` 壳与插槽逻辑。 */
export function compileProLoginNode(schema: SchemaObject): SchemaObject {
  const raw = toPlainSchema(schema)
  for (const key of LOGIN_RUNTIME_KEYS) delete raw[key]
  stripEditorInternalKeys(raw)
  // 编辑器画布注入的空插槽占位节点（`__editorPlaceholder`）不是用户自定义面板，剥离后再判 `panel`/`body`/`mode` 互斥。
  if (Array.isArray(raw.body)) {
    const realBody = raw.body.filter(
      (item) => !(item && typeof item === 'object' && (item as Record<string, unknown>).__editorPlaceholder === true),
    )
    if (realBody.length) raw.body = realBody
    else delete raw.body
  }
  return compileLoginPage(raw as unknown as LoginPageConfig)
}

const PAGE_META_KEYS = ['type', 'className', 'id', 'visibleOn', 'pageChrome'] as const

function requireOptionalFieldsAndDicts(fields: unknown, dicts: unknown): void {
  if (fields !== undefined && !Array.isArray(fields)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'fields')
  if (dicts !== undefined && !isPlainRecord(dicts)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'dicts')
}

/** 编译 `pro-page` 节点：支持全部 `PageLayoutConfig.layout`、`mode: 'resource'` 及 fields/dicts/tree/crudSpec 可选自动接线。 */
export function compileProPageNode(schema: SchemaObject): SchemaObject {
  const raw = toPlainSchema(schema)
  const meta: Record<string, unknown> = {}
  for (const key of PAGE_META_KEYS) {
    if (key in raw) {
      meta[key] = raw[key]
      delete raw[key]
    }
  }
  stripEditorInternalKeys(raw)

  const fields = raw.fields as ProResourceField[] | undefined
  const dicts = raw.dicts as Record<string, ProDictSpec> | undefined
  const crudSpec = raw.crudSpec as ProCrudSpec | undefined
  delete raw.fields
  delete raw.dicts
  delete raw.crudSpec
  if (fields !== undefined || dicts !== undefined || crudSpec !== undefined) {
    requireOptionalFieldsAndDicts(fields, dicts)
  }

  const layout = raw.layout === undefined ? 'page' : raw.layout
  if (layout === 'detail' && raw.items === undefined && Array.isArray(fields) && fields.length > 0) {
    raw.items = compileProFields(fields, 'detail', { dicts, path: 'fields' })
  }
  if (layout === 'form' && raw.body === undefined && raw.groups === undefined && Array.isArray(fields) && fields.length > 0) {
    raw.body = compileProFields(fields, 'form', { dicts, path: 'fields' })
  }
  if (layout === 'list' && raw.body === undefined && crudSpec !== undefined) {
    raw.body = compileResourceCrud(crudSpec)
  }
  if (layout === 'tree-table' && isPlainRecord(raw.tree) && typeof raw.tree.type !== 'string') {
    const treeConf = raw.tree
    const fieldRaw = treeConf.field === undefined ? 'deptId' : treeConf.field
    if (typeof fieldRaw !== 'string' || !fieldRaw.trim()) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'tree.field')
    const treeField = fieldRaw.trim()
    const leftTree: SchemaObject = { type: 'input-tree', label: false }
    if (treeConf.options !== undefined) {
      leftTree.options = clonePlainData(treeConf.options)
    } else if (treeConf.source !== undefined) {
      if (typeof treeConf.source === 'string' && treeConf.source.trim().startsWith('$')) {
        leftTree.source = treeConf.source.trim()
      } else {
        leftTree.source = compileProApiBinding(treeConf.source as never, 'tree.source', 'get')
      }
    } else {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', 'tree.source', 'tree-table left tree requires explicit options or source')
    }
    for (const key of ['labelField', 'valueField'] as const) {
      const v = treeConf[key]
      if (v !== undefined) {
        if (typeof v !== 'string' || !v.trim()) throw new ProCompileError('INVALID_RESOURCE_SPEC', `tree.${key}`)
        leftTree[key] = v
      }
    }

    let rightTable: SchemaObject | undefined
    if (raw.table !== undefined) {
      if (!isPlainRecord(raw.table)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'table')
      rightTable = raw.table as SchemaObject
    } else if (crudSpec !== undefined) {
      rightTable = compileResourceCrud(crudSpec)
    } else {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', 'table', 'tree-table requires table slot or crudSpec for right list')
    }

    const targetRaw = treeConf.target !== undefined
      ? treeConf.target
      : (typeof rightTable.name === 'string' && rightTable.name ? rightTable.name : `${treeField}Crud`)
    if (typeof targetRaw !== 'string' || !targetRaw.trim()) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'tree.target')
    const targetName = targetRaw.trim()
    if (rightTable.name === undefined) rightTable = { ...rightTable, name: targetName }
    leftTree.onEvent = {
      itemClick: {
        actions: [
          { actionType: 'reload', target: targetName, data: { [treeField]: '${event.data.item.value}' } },
        ],
      },
    }
    raw.tree = leftTree
    raw.table = rightTable
  }

  const compiled = applyProPageChrome(
    compilePageLayout(raw as unknown as PageLayoutConfig),
    normalizeProPageChrome(meta.pageChrome, 'pageChrome'),
  )
  return applyMeta(compiled, meta)
}

const CRUD_SPEC_LEGACY_CONFLICT_KEYS = [
  'pattern', 'version', 'binding', 'mode', 'layout', 'list', 'filters', 'fields',
  'detail', 'actions', 'operations', 'primaryKey', 'enums', 'enumLabels', 'allowedPermissions', 'labels',
] as const

/**
 * 编译 `pro-resource` 节点：
 * - 可选新输入 `crudSpec` 走 `compileResourceCrud`（与旧列表定义键互斥；`resource`/`title` 未在 crudSpec 内给出时可取顶层同名值）；
 * - `pattern: 'resource-management'`（配 `binding`）走 `compileResourcePage`；
 * - `mode: 'resource'`（或省略 `mode` 直接给资源字段）走 `compileResourceConfig`。
 */
export function compileProResourceNode(schema: SchemaObject): SchemaObject {
  const raw = toPlainSchema(schema)
  const meta: Record<string, unknown> = {}
  for (const key of PAGE_META_KEYS) {
    if (key in raw) {
      meta[key] = raw[key]
      delete raw[key]
    }
  }
  stripEditorInternalKeys(raw)
  const idPrefixOption = typeof raw.idPrefix === 'string' && raw.idPrefix ? { idPrefix: raw.idPrefix } : {}
  delete raw.idPrefix
  let compiled: SchemaObject
  if ('crudSpec' in raw) {
    if (!isPlainRecord(raw.crudSpec)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'crudSpec')
    for (const key of CRUD_SPEC_LEGACY_CONFLICT_KEYS) {
      if (key in raw) {
        throw new ProCompileError('INVALID_RESOURCE_SPEC', key, `crudSpec cannot be combined with legacy key "${key}"`)
      }
    }
    const spec = clonePlainData(raw.crudSpec) as unknown as ProCrudSpec
    if (spec.resource === undefined && typeof raw.resource === 'string') spec.resource = raw.resource
    if (spec.label === undefined && typeof raw.title === 'string') spec.label = raw.title
    compiled = compileResourceCrud(spec, idPrefixOption)
  } else if (raw.pattern === 'resource-management') {
    const { binding, ...pattern } = raw as { binding?: ResourceBinding } & Record<string, unknown>
    if (!binding || typeof binding !== 'object') {
      throw new Error('PRO_RESOURCE_BINDING_REQUIRED: pattern "resource-management" requires binding')
    }
    compiled = compileResourcePage(pattern as unknown as ResourcePattern, binding)
  } else {
    compiled = compileResourceConfig({ mode: 'resource', ...raw } as unknown as ResourcePageConfig)
  }
  if (meta.pageChrome !== undefined) {
    const chrome = normalizeProPageChrome(meta.pageChrome, 'pageChrome')
    if (compiled.type === 'crud') compiled = applyProCrudChrome(compiled, chrome)
    else compiled = applyProPageChrome(compiled, chrome)
  }
  return applyMeta(compiled, meta)
}

/** 可由纯函数节点展开器直接展开为普通 Schema 的 Pro 节点 type（不含需会话运行时组装的 `pro-admin`）。 */
export const PRO_COMPILE_NODE_TYPES = ['pro-login', 'pro-page', 'pro-resource'] as const

export type ProCompileNodeType = (typeof PRO_COMPILE_NODE_TYPES)[number]

/**
 * 统一的纯函数节点展开入口：与浏览器运行时 `pro-login` / `pro-page` / `pro-resource` 渲染器内部编译完全同一实现。
 * 仅接受 `type` 为 `pro-login` / `pro-page` / `pro-resource` 的节点对象；`pro-admin` 壳与普通 `page`/`crud` 节点不在此职责内（抛 `UNSUPPORTED_PATTERN`）。
 * 不改入参，输出 100% 普通 Schema（确定性纯 JSON）。
 */
export function compileProNode(schema: SchemaObject): SchemaObject {
  if (!isPlainRecord(schema)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'type')
  const type = schema.type
  if (type === 'pro-login') return compileProLoginNode(schema)
  if (type === 'pro-page') return compileProPageNode(schema)
  if (type === 'pro-resource') return compileProResourceNode(schema)
  throw new ProCompileError(
    'UNSUPPORTED_PATTERN',
    'type',
    `compileProNode only expands ${PRO_COMPILE_NODE_TYPES.join(', ')}; received ${String(type ?? '(missing type)')}`,
  )
}
