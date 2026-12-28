import type { SchemaObject } from '@maxid-open/vamis-core'
import type { SchemaPatchOperation } from '@maxid-open/vamis-core'

export interface NodeInspectorPatch {
  field: string
  value: unknown
  targetPath: string
  operations: SchemaPatchOperation[]
  schema: SchemaObject
  envelope?: unknown
}

export interface ProjectedApplyPayload {
  envelope: unknown
  unsupported: string[]
  schemaOps: SchemaPatchOperation[]
  schema: SchemaObject
}
