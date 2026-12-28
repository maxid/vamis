import type { SchemaObject } from '@maxid-open/vamis-core'
import { compileLoginPage, type LoginPageConfig } from '../layouts/login'
import { compilePageLayout, type PageLayoutConfig } from '../layouts/page'
import {
  compileResourceConfig,
  compileResourcePage,
  type ResourceBinding,
  type ResourcePageConfig,
  type ResourcePattern,
} from '../patterns/resource-management'

/** 深拷贝为纯 JSON，剥离 Vue 响应式代理，确保编译器的 assertPlainJson / 深拷贝校验稳定通过。 */
export function toPlainSchema(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>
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
  return compileLoginPage(raw as unknown as LoginPageConfig)
}

const PAGE_META_KEYS = ['type', 'className', 'id', 'visibleOn'] as const

/** 编译 `pro-page` 节点：支持全部 `PageLayoutConfig.layout` 与 `mode: 'resource'` 配置。 */
export function compileProPageNode(schema: SchemaObject): SchemaObject {
  const raw = toPlainSchema(schema)
  const meta: Record<string, unknown> = {}
  for (const key of PAGE_META_KEYS) {
    if (key in raw) {
      meta[key] = raw[key]
      delete raw[key]
    }
  }
  const compiled = compilePageLayout(raw as unknown as PageLayoutConfig)
  return applyMeta(compiled, meta)
}

/**
 * 编译 `pro-resource` 节点：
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
  let compiled: SchemaObject
  if (raw.pattern === 'resource-management') {
    const { binding, ...pattern } = raw as { binding?: ResourceBinding } & Record<string, unknown>
    if (!binding || typeof binding !== 'object') {
      throw new Error('PRO_RESOURCE_BINDING_REQUIRED: pattern "resource-management" requires binding')
    }
    compiled = compileResourcePage(pattern as unknown as ResourcePattern, binding)
  } else {
    compiled = compileResourceConfig({ mode: 'resource', ...raw } as unknown as ResourcePageConfig)
  }
  return applyMeta(compiled, meta)
}
