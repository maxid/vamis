import type { SchemaObject } from '@maxid-open/vamis-core'
import { createEnvelopeRegistry, type EnvelopeCodec, type EnvelopeRegistry } from '@maxid-open/vamis-core/envelope'

export interface GhPageEnvelope {
  apiVersion: 'gh.page/v1'
  kind: 'GreenhousePage'
  meta: { id: string; tenant: string; labels?: Record<string, string> }
  document: { root: SchemaObject; schemaVersion?: number }
  acl: string[]
  customExt?: Record<string, unknown>
  [key: string]: unknown
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export const greenhousePageCodec: EnvelopeCodec<Record<string, unknown>> = {
  id: 'greenhouse.page',
  match: { apiVersion: 'gh.page/v1', kind: 'GreenhousePage' },
  roundTrip: 'lossless',
  schemaPointer: '/document/root',
  toSchema: (envelope) => {
    const doc = (envelope as unknown as GhPageEnvelope).document
    return cloneJson(doc.root)
  },
  fromSchema: (schema, prevEnvelope) => {
    const prev = cloneJson(prevEnvelope) as unknown as GhPageEnvelope
    return {
      ...prev,
      document: { ...prev.document, root: cloneJson(schema) },
    } as unknown as Record<string, unknown>
  },
}

export const greenhouseWallProjectionCodec: EnvelopeCodec<Record<string, unknown>> = {
  id: 'greenhouse.wall-projection',
  match: { apiVersion: 'gh.wall/v1', kind: 'WallProjection' },
  roundTrip: 'projected',
  toSchema: (envelope) => {
    const wall = (envelope as Record<string, unknown>).wall as { title: string; subtitle?: string }
    return { type: 'page', title: wall.title, ...(wall.subtitle ? { subTitle: wall.subtitle } : {}) }
  },
  mapPatch: (ops) => {
    const mapped = []
    const unsupported: string[] = []
    for (const op of ops) {
      if (op.path === '/title') mapped.push({ ...op, path: `/wall${op.path}` })
      else unsupported.push(op.path)
    }
    return { ops: mapped, unsupported }
  },
  editableBindings: [
    { pointer: '/wall/pollIntervalSec', field: { type: 'integer', minimum: 5, maximum: 300, title: '刷新间隔(秒)' } },
  ],
}

export function createGreenhouseEnvelopeRegistry(): EnvelopeRegistry {
  const registry = createEnvelopeRegistry()
  registry.register(greenhousePageCodec)
  registry.register(greenhouseWallProjectionCodec)
  return registry
}
