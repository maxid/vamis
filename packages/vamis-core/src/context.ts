import { computed, inject, provide, unref, type ComputedRef, type InjectionKey, type MaybeRef, type Ref } from 'vue'
import type { ChangeReason, Scope } from './scope'
import type { PlainObject, RendererEnv, SchemaCollection, SchemaNode, SchemaObject } from './types'
import type { DebugDataLevel } from './debug'

export const EnvKey: InjectionKey<RendererEnv> = Symbol('vamis-env')
export const DataKey: InjectionKey<ComputedRef<PlainObject> | Ref<PlainObject>> =
  Symbol('vamis-data')
export const ScopeKey: InjectionKey<MaybeRef<Scope | undefined>> = Symbol('vamis-scope')
export const PathKey: InjectionKey<string> = Symbol('vamis-path')
export const ParentStoreIdKey: InjectionKey<string> = Symbol('vamis-parent-store')
export const DefinitionsKey: InjectionKey<ComputedRef<Record<string, SchemaObject>>> = Symbol('vamis-definitions')
export const OverlayOwnerKey: InjectionKey<string> = Symbol('vamis-overlay-owner')
export const DebugActiveKey: InjectionKey<ComputedRef<boolean>> = Symbol('vamis-debug-active')
export const DebugChainKey: InjectionKey<ComputedRef<DebugDataLevel[]>> = Symbol('vamis-debug-chain')

let overlayOwnerSeed = 0

export function provideOverlayOwner(id?: string) {
  const owner = id || `vamis-overlay-${++overlayOwnerSeed}`
  provide(OverlayOwnerKey, owner)
  return owner
}

export function useOverlayOwner(): string {
  return inject(OverlayOwnerKey, '')
}

export function provideDefinitions(definitions: ComputedRef<Record<string, SchemaObject>>) {
  provide(DefinitionsKey, definitions)
}

export function useDefinitions() {
  return inject(DefinitionsKey, undefined)
}

export interface AppListQuerySnapshot {
  page: number
  perPage: number
  filters: Record<string, string>
}

/** App 作为页面导航所有者向 CRUD 等列表提供的查询读写桥，避免列表自写外层 URL。 */
export interface AppRouteOwner {
  readListQuery(
    allowedKeys: readonly string[],
    defaults: { perPage: number; perPageOptions?: readonly number[] },
  ): AppListQuerySnapshot
  writeListQuery(
    query: AppListQuerySnapshot,
    allowedKeys: readonly string[],
    defaults: { perPage: number },
  ): void
}

export const AppRouteOwnerKey: InjectionKey<AppRouteOwner> = Symbol('vamis-app-route-owner')

export function provideAppRouteOwner(owner: AppRouteOwner) {
  provide(AppRouteOwnerKey, owner)
}

export function useAppRouteOwner(): AppRouteOwner | undefined {
  return inject(AppRouteOwnerKey, undefined)
}

export function provideEnv(env: RendererEnv) {
  provide(EnvKey, env)
}

export function useEnv(): RendererEnv {
  const env = inject(EnvKey, null)
  if (!env) throw new Error('Vamis env is missing. Wrap with VamisRoot.')
  return env
}

export function provideData(data: ComputedRef<PlainObject> | Ref<PlainObject>) {
  provide(DataKey, data)
}

export function useData(): ComputedRef<PlainObject> {
  const data = inject(DataKey, null)
  if (!data) {
    return computed(() => ({}))
  }
  return computed(() => data.value)
}

export function provideScope(scope: MaybeRef<Scope | undefined>) {
  provide(ScopeKey, scope)
}

export function useScope(): ComputedRef<Scope | undefined> {
  const scope = inject(ScopeKey, undefined)
  return computed(() => unref(scope))
}

/**
 * 脱离表单的表单项把值写到哪。对齐 Amis：`wrapControl` 没有 `formStore` 时把变化交给最近的 `onChange`，
 * `TableRow` 写回行数据，`Page` / `Service` 这类有自己数据域的渲染器写进本层数据域。
 * 取值不走这里：行记录、本层数据域都已经在 `useData()` 里。
 */
export interface ValueHost {
  setValue: (name: string, value: unknown, reason?: ChangeReason) => void
  forwardFromChildScope?: boolean
}

export const ValueHostKey: InjectionKey<ValueHost> = Symbol('vamis-value-host')

/** Amis `render(region, schema, { value })`：value 作为子节点 props 注入；Vamis 以字段值覆盖实现同等受控语义。 */
export interface FieldValueOverride {
  readonly active: boolean
  readonly value: unknown
  clear: () => void
}
export const FieldValueOverrideKey: InjectionKey<ComputedRef<FieldValueOverride | undefined>> =
  Symbol('vamis-field-value-override')

export function provideValueHost(host: ValueHost) {
  provide(ValueHostKey, host)
}

export function useValueHost(): ValueHost | undefined {
  return inject(ValueHostKey, undefined)
}

export function asArray(node?: SchemaCollection | null): SchemaNode[] {
  if (node == null) return []
  return Array.isArray(node) ? node : [node]
}

export function createObject(superData: PlainObject = {}, extra: PlainObject = {}): PlainObject {
  return Object.assign(Object.create(superData), extra)
}
