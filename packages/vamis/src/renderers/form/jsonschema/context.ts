import type { InjectionKey } from 'vue'

export interface JsonSchemaValidationHandle {
  update(count: number): void
  dispose(): void
}

export interface JsonSchemaValidationContext {
  register(): JsonSchemaValidationHandle
}

/** 递归 ObjectField 上报非法键数量，JsonSchema 根节点汇总给 FormItem validateControl。 */
export const JsonSchemaValidationKey: InjectionKey<JsonSchemaValidationContext> = Symbol('vamis-json-schema-validation')
