import type { EnvelopeCodec, EnvelopeRegistry, LocalRendererEntry, RendererEnv, SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManagerConfig } from './manager'

export type { RendererEnv, SchemaCollection, SchemaObject } from '@maxid-open/vamis-core'

export interface EditorProps extends Omit<EditorManagerConfig, 'onChange'> {
  value?: SchemaObject
  modelValue?: SchemaObject | string
  preview?: boolean
  autoFocus?: boolean
  isMobile?: boolean
  className?: string
  /** 实例级局部积木渲染表（与 `VamisRoot` 的 `renderers` 一致），透传给画布与移动端 iframe 内的 `VamisRoot`。 */
  renderers?: Record<string, LocalRendererEntry>
  $schemaUrl?: string
  schemas?: Record<string, unknown>
  theme?: string
  schemaFilter?: (schema: SchemaObject, isPreview?: boolean) => SchemaObject
  vamisEnv?: Partial<RendererEnv>
  amisEnv?: Partial<RendererEnv>
  mini?: boolean
  readonly?: boolean
  envelopeRegistry?: EnvelopeRegistry
  envelopeCodec?: EnvelopeCodec
}
