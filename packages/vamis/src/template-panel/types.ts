import type { PlainObject, SchemaObject } from '@maxid-open/vamis-core'

export interface TemplateParamsApplyPayload {
  params: PlainObject
  schema: SchemaObject
  hash: string
  baseSchemaHash: string
  forceReset: boolean
  pendingBindings: string[]
  sourceMap: Record<string, string>
}
