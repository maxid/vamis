import { defineAsyncComponent, type Component } from 'vue'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { RENDERER_DEFS, type RendererDef } from './renderer-defs'
import { RENDERER_LOADERS } from './renderer-loaders'

/**
 * 按需注册表：元数据与全量 register.ts 共用（renderer-defs.ts 由同一批注册表生成），
 * 但每个渲染器组件是独立动态分块，只有真正渲染到的 type 才下载对应组件。
 * 给固定画布/文档移动预览这类只需要少量示例的运行入口使用；主站与 SDK 仍走全量 register.ts。
 */

const asyncComponents = new Map<string, Component>()
const pending = new Map<string, Promise<{ default: Component }>>()

function loadRenderer(file: string): Promise<{ default: Component }> {
  let promise = pending.get(file)
  if (!promise) {
    const load = RENDERER_LOADERS[file]
    if (!load) throw new Error(`[vamis] 缺少按需渲染器分块：${file}`)
    promise = load().catch((err) => {
      // 分块拉取失败（离线/网络抖动）时清掉缓存，下次渲染还能重新尝试。
      pending.delete(file)
      throw err
    })
    pending.set(file, promise)
  }
  return promise
}

function asyncRenderer(file: string): Component {
  let component = asyncComponents.get(file)
  if (!component) {
    component = defineAsyncComponent(() => loadRenderer(file))
    asyncComponents.set(file, component)
  }
  return component
}

const byType = new Map<string, RendererDef>()
const fallbackDefs: RendererDef[] = []

for (const def of RENDERER_DEFS) {
  const { file, ...meta } = def
  registerRenderer({ ...meta, component: asyncRenderer(file) })
  byType.set(def.type.toLowerCase(), def)
  for (const alias of def.alias || []) byType.set(alias.toLowerCase(), def)
  if (def.test) fallbackDefs.push(def)
}

function defFor(schema: SchemaObject): RendererDef | undefined {
  const raw = schema.type
  const key = (typeof raw === 'string' ? raw : '').toLowerCase()
  const exact = key ? byType.get(key) : undefined
  if (exact) return exact
  for (const def of fallbackDefs) {
    const matched =
      def.test instanceof RegExp
        ? def.test.test(key)
        : typeof def.test === 'function'
          ? def.test(key, schema)
          : false
    if (matched) return def
  }
  return undefined
}

/**
 * 渲染前预取 schema 树里出现的 type 分块，避免首帧异步组件还没就绪。
 * 只是首帧优化：运行期（接口/表达式/动态 schema）新出现的 type 仍由 defineAsyncComponent 按需拉取。
 */
export async function preloadLazyRenderers(schema: unknown): Promise<void> {
  const files = new Set<string>()
  const seen = new WeakSet<object>()
  const visit = (value: unknown) => {
    if (!value || typeof value !== 'object') return
    if (seen.has(value)) return
    seen.add(value)
    if (Array.isArray(value)) {
      for (const item of value) visit(item)
      return
    }
    const obj = value as SchemaObject
    const def = defFor(obj)
    if (def) files.add(def.file)
    for (const child of Object.values(obj)) visit(child)
  }
  visit(schema)
  await Promise.all([...files].map((file) => loadRenderer(file)))
}
