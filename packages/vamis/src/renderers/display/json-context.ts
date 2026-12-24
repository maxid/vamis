import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { JsonPath } from '@maxid-open/vamis-core'

/** Json 渲染器根节点提供的树操作；JsonNode 递归注入。 */
export interface JsonTreeHost {
  readonly mutable: ComputedRef<boolean>
  readonly enableClipboard: ComputedRef<boolean>
  readonly enablePathCopy: ComputedRef<boolean>
  readonly search: Ref<string>
  readonly matchedPaths: ComputedRef<Set<string>>
  readonly expandPaths: ComputedRef<Set<string>>
  readonly copiedKey: Ref<string>
  readonly virtualThreshold: ComputedRef<number>
  update(path: JsonPath, value: unknown): void
  remove(path: JsonPath): void
  add(path: JsonPath, key: string | number | null): void
  copyValue(value: unknown, path: JsonPath): void
  copyPath(path: JsonPath): void
}

export const JsonTreeKey: InjectionKey<JsonTreeHost> = Symbol('vamis-json-tree')
