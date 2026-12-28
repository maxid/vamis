import { inject, provide, type InjectionKey } from 'vue'
import type { PlainObject, SchemaObject } from './types'
import { applySchemaPatch, type SchemaPatchOperation } from './schema-patch'
import { makeTranslator, registerLocalePack, type TranslateFn } from './locale'
import {
  cloneJsonValue,
  collectJsonSchemaErrorPointers,
  hasJsonPointer,
  isPlainJsonObject,
  parseJsonPointer,
  readJsonPointer,
} from './utils/json-schema-subset'

export type JsonPatchOperation = SchemaPatchOperation

export interface EnvelopeDiagnostic {
  code: string
  severity: 'error' | 'warning'
  jsonPointer: string
  message: string
}

export interface EnvelopeCodecContext {
  [key: string]: unknown
}

export type EnvelopeMatchRule = { apiVersion?: string; kind?: string } | ((input: unknown) => boolean)

export interface EnvelopeCodec<TEnvelope = unknown> {
  id: string
  match: EnvelopeMatchRule
  roundTrip: 'lossless' | 'subtree' | 'projected'
  schemaPointer?: string
  toSchema(envelope: TEnvelope, ctx?: EnvelopeCodecContext): SchemaObject
  fromSchema?(schema: SchemaObject, prevEnvelope: TEnvelope, ctx?: EnvelopeCodecContext): TEnvelope
  mapPatch?(
    ops: JsonPatchOperation[],
    prevEnvelope: TEnvelope,
    ctx?: EnvelopeCodecContext,
  ): { ops?: JsonPatchOperation[]; unsupported?: string[] }
  editableBindings?: Array<{ pointer: string; field: SchemaObject }>
  validate?(envelope: TEnvelope): EnvelopeDiagnostic[]
}

export interface EnvelopeRegistry {
  register(codec: EnvelopeCodec<any>, options?: { override?: boolean }): () => void
  unregister(id: string): boolean
  getById(id: string): EnvelopeCodec<any> | undefined
  list(): EnvelopeCodec<any>[]
  resolve(input: unknown): EnvelopeCodec<any> | undefined
  resolveToSchema(input: unknown, ctx?: EnvelopeCodecContext): SchemaObject
  validate(input: unknown): EnvelopeDiagnostic[]
}

export type EnvelopeMutationResult<TEnvelope = unknown> =
  | { ok: true; envelope: TEnvelope; unsupported: string[] }
  | { ok: false; code: string; jsonPointer: string; message: string; envelope: TEnvelope; unsupported: string[] }

export class EnvelopeCodecError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly jsonPointer: string = '',
  ) {
    super(message)
    this.name = 'EnvelopeCodecError'
  }
}

const ENVELOPE_LOCALES = {
  'zh-CN': {
    'Envelope.notFound': '没有匹配的 EnvelopeCodec 处理该输入',
    'Envelope.conflict': 'EnvelopeCodec 重复注册（id 或精确 match 键冲突）：{{id}}',
    'Envelope.invalidCodec': 'EnvelopeCodec 定义非法：id / match / roundTrip 不完整',
    'Envelope.invalidSchema': 'toSchema 返回的必须是普通 Schema 对象',
    'Envelope.projectedWriteForbidden': 'roundTrip 为 projected 的 codec 禁止 fromSchema 整体回写',
    'Envelope.mapPatchMissing': 'projected codec 未提供 mapPatch，所有补丁路径均无法映射',
  },
  'en-US': {
    'Envelope.notFound': 'No EnvelopeCodec matched the input',
    'Envelope.conflict': 'Duplicate EnvelopeCodec registration (id or exact match key conflict): {{id}}',
    'Envelope.invalidCodec': 'Invalid EnvelopeCodec definition: missing id, match or roundTrip',
    'Envelope.invalidSchema': 'toSchema must return a plain Schema object',
    'Envelope.projectedWriteForbidden': 'EnvelopeCodec with roundTrip=projected forbids fromSchema write-back',
    'Envelope.mapPatchMissing': 'projected codec does not provide mapPatch; all patch paths are unsupported',
  },
}

let envelopeLocaleReady = false
function tEnvelope(locale?: string): TranslateFn {
  if (!envelopeLocaleReady) {
    registerLocalePack(ENVELOPE_LOCALES)
    envelopeLocaleReady = true
  }
  return makeTranslator(locale)
}

export const EnvelopeRegistryKey: InjectionKey<EnvelopeRegistry> = Symbol('VamisEnvelopeRegistry') as InjectionKey<EnvelopeRegistry>

const VALID_ROUND_TRIPS = new Set(['lossless', 'subtree', 'projected'])

export const builtinNativeEnvelopeCodec: EnvelopeCodec<PlainObject> = {
  id: 'vamis.native',
  match: (input: unknown) => isPlainJsonObject(input) && typeof input.type === 'string',
  roundTrip: 'lossless',
  schemaPointer: '',
  toSchema: (envelope) => cloneJsonValue(envelope) as SchemaObject,
  fromSchema: (schema) => cloneJsonValue(schema),
}

export const builtinUiPageEnvelopeCodec: EnvelopeCodec<PlainObject> = {
  id: 'vamis.ui-page',
  match: { apiVersion: 'lcdp.ir/v1', kind: 'UiPage' },
  roundTrip: 'lossless',
  schemaPointer: '/spec',
  toSchema: (envelope) => cloneJsonValue((envelope.spec ?? {}) as PlainObject) as SchemaObject,
  fromSchema: (schema, prev) => ({ ...cloneJsonValue(prev), spec: cloneJsonValue(schema) }),
}

export const builtinEnvelopeCodecs: readonly EnvelopeCodec<any>[] = [
  builtinNativeEnvelopeCodec,
  builtinUiPageEnvelopeCodec,
]

interface RegistryEntry {
  token: object
  codec: EnvelopeCodec<any>
  exactKey: string | null
}

function fullExactKey(match: EnvelopeMatchRule): string | null {
  if (typeof match === 'object' && match !== null && match.apiVersion !== undefined && match.kind !== undefined) {
    return `${match.apiVersion}::${match.kind}`
  }
  return null
}

function matchRuleMatches(rule: EnvelopeMatchRule, input: unknown): boolean {
  if (typeof rule === 'function') {
    try {
      return rule(input) === true
    } catch {
      return false
    }
  }
  if (!rule || typeof rule !== 'object') return false
  if (!input || typeof input !== 'object') return false
  const rec = input as Record<string, unknown>
  if (rule.apiVersion !== undefined && rec.apiVersion !== rule.apiVersion) return false
  if (rule.kind !== undefined && rec.kind !== rule.kind) return false
  return rule.apiVersion !== undefined || rule.kind !== undefined
}

export function createEnvelopeRegistry(options?: { includeBuiltins?: boolean; locale?: string }): EnvelopeRegistry {
  const entries: RegistryEntry[] = []

  function resolveCodec(input: unknown): EnvelopeCodec<any> | undefined {
    if (isPlainJsonObject(input) && typeof input.apiVersion === 'string' && typeof input.kind === 'string') {
      const key = `${input.apiVersion}::${input.kind}`
      for (const entry of entries) {
        if (entry.exactKey !== null && entry.exactKey === key) return entry.codec
      }
    }
    for (const entry of entries) {
      if (entry.exactKey !== null) continue
      if (matchRuleMatches(entry.codec.match, input)) return entry.codec
    }
    return undefined
  }

  function registerCodec(codec: EnvelopeCodec<any>, opts?: { override?: boolean }): () => void {
    if (
      !codec ||
      typeof codec !== 'object' ||
      typeof codec.id !== 'string' ||
      !codec.id.trim() ||
      (typeof codec.match !== 'function' && (!codec.match || typeof codec.match !== 'object')) ||
      !VALID_ROUND_TRIPS.has(codec.roundTrip) ||
      typeof codec.toSchema !== 'function'
    ) {
      throw new EnvelopeCodecError('ENVELOPE_CODEC_INVALID', tEnvelope(options?.locale)('Envelope.invalidCodec'))
    }
    const key = fullExactKey(codec.match)
    const conflicts = entries
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => entry.codec.id === codec.id || (key !== null && entry.exactKey === key))
    if (conflicts.length && !opts?.override) {
      throw new EnvelopeCodecError('ENVELOPE_CODEC_CONFLICT', tEnvelope(options?.locale)('Envelope.conflict', { id: codec.id }))
    }
    const token = {}
    if (conflicts.length) {
      const firstIdx = conflicts[0].index
      const removeSet = new Set(conflicts.map((c) => c.entry))
      for (let i = entries.length - 1; i >= 0; i--) {
        if (removeSet.has(entries[i])) entries.splice(i, 1)
      }
      entries.splice(Math.min(firstIdx, entries.length), 0, { token, codec, exactKey: key })
    } else {
      entries.push({ token, codec, exactKey: key })
    }
    return () => {
      const idx = entries.findIndex((e) => e.token === token)
      if (idx >= 0) entries.splice(idx, 1)
    }
  }

  if (options?.includeBuiltins !== false) {
    for (const builtin of builtinEnvelopeCodecs) registerCodec(builtin)
  }

  return {
    register: registerCodec,
    unregister(id: string): boolean {
      const idx = entries.findIndex((e) => e.codec.id === id)
      if (idx < 0) return false
      entries.splice(idx, 1)
      return true
    },
    getById(id: string): EnvelopeCodec<any> | undefined {
      return entries.find((e) => e.codec.id === id)?.codec
    },
    list(): EnvelopeCodec<any>[] {
      return entries.map((e) => e.codec)
    },
    resolve: resolveCodec,
    resolveToSchema(input: unknown, ctx?: EnvelopeCodecContext): SchemaObject {
      const codec = resolveCodec(input)
      if (!codec) throw new EnvelopeCodecError('ENVELOPE_CODEC_NOT_FOUND', tEnvelope(options?.locale)('Envelope.notFound'))
      let out: unknown
      try {
        out = codec.toSchema(input, ctx)
      } catch (error) {
        if (error instanceof EnvelopeCodecError) throw error
        throw new EnvelopeCodecError('ENVELOPE_TO_SCHEMA_FAILED', error instanceof Error ? error.message : String(error), codec.schemaPointer ?? '')
      }
      if (!isPlainJsonObject(out)) {
        throw new EnvelopeCodecError('ENVELOPE_INVALID_SCHEMA', tEnvelope(options?.locale)('Envelope.invalidSchema'), codec.schemaPointer ?? '')
      }
      return cloneJsonValue(out) as SchemaObject
    },
    validate(input: unknown): EnvelopeDiagnostic[] {
      const codec = resolveCodec(input)
      if (!codec || !codec.validate) return []
      const list = codec.validate(input)
      if (!Array.isArray(list)) return []
      return list.map((d) => ({
        code: String(d?.code ?? 'ENVELOPE_DIAGNOSTIC'),
        severity: d?.severity === 'warning' ? 'warning' : 'error',
        jsonPointer: typeof d?.jsonPointer === 'string' ? d.jsonPointer : '',
        message: String(d?.message ?? d?.code ?? ''),
      }))
    },
  }
}

interface WritePointerOk {
  ok: true
  value: Record<string, unknown>
}
interface WritePointerFail {
  ok: false
  code: string
  jsonPointer: string
  message: string
}

function writeAtPointer(doc: unknown, pointer: string, value: unknown): WritePointerOk | WritePointerFail {
  if (parseJsonPointer(pointer) === null) {
    return { ok: false, code: 'ENVELOPE_INVALID_POINTER', jsonPointer: pointer, message: `Invalid JSON Pointer: ${pointer}` }
  }
  if (pointer === '') {
    if (!isPlainJsonObject(value)) {
      return { ok: false, code: 'PATCH_INVALID_ROOT', jsonPointer: '', message: 'Root envelope replacement must be a plain object' }
    }
    return { ok: true, value: cloneJsonValue(value) }
  }
  if (!isPlainJsonObject(doc)) {
    return { ok: false, code: 'PATCH_INVALID_ROOT', jsonPointer: pointer, message: 'Envelope root must be a plain object' }
  }
  const res = applySchemaPatch(doc as SchemaObject, {
    operations: [{ op: hasJsonPointer(doc, pointer) ? 'replace' : 'add', path: pointer, value }],
  })
  if (!res.ok) return { ok: false, code: res.code, jsonPointer: res.jsonPointer, message: res.message }
  return { ok: true, value: res.schema }
}

function joinPointerPrefix(prefix: string, sub: string): string {
  if (!sub) return prefix
  if (!prefix) return sub
  return `${prefix.endsWith('/') ? prefix.slice(0, -1) : prefix}${sub}`
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * 将普通 Schema 写回信封（深拷贝 prevEnvelope，不修改入参）：
 * - `projected` 一律拒绝，且绝不调用 codec.fromSchema；
 * - `lossless` / `subtree` 优先使用 codec.fromSchema 生成候选，随后用原 prevEnvelope 克隆体强制还原 schemaPointer 外全部字段，
 *   从机制上保证子树外内容（metadata、未知键、权限字段）深度恒等；未提供 fromSchema 时直接对 schemaPointer 做原位补丁。
 */
export function applyEnvelopeSchema<TEnvelope>(
  codec: EnvelopeCodec<TEnvelope>,
  schema: SchemaObject,
  prevEnvelope: TEnvelope,
  ctx?: EnvelopeCodecContext,
): EnvelopeMutationResult<TEnvelope> {
  const pointer = codec.schemaPointer ?? ''
  if (codec.roundTrip === 'projected') {
    return {
      ok: false,
      code: 'ENVELOPE_PROJECTED_WRITE_FORBIDDEN',
      jsonPointer: pointer,
      message: tEnvelope(ctx?.locale as string | undefined)('Envelope.projectedWriteForbidden'),
      envelope: prevEnvelope,
      unsupported: [],
    }
  }
  if (parseJsonPointer(pointer) === null) {
    return {
      ok: false,
      code: 'ENVELOPE_INVALID_POINTER',
      jsonPointer: pointer,
      message: `Invalid codec schemaPointer: ${pointer}`,
      envelope: prevEnvelope,
      unsupported: [],
    }
  }
  let cleanSchema: SchemaObject
  try {
    cleanSchema = cloneJsonValue(schema)
  } catch (error) {
    return { ok: false, code: 'ENVELOPE_INVALID_SCHEMA', jsonPointer: pointer, message: errorMessage(error), envelope: prevEnvelope, unsupported: [] }
  }

  if (!codec.fromSchema) {
    const written = writeAtPointer(prevEnvelope, pointer, cleanSchema)
    if (!written.ok) {
      return { ok: false, code: written.code, jsonPointer: written.jsonPointer, message: written.message, envelope: prevEnvelope, unsupported: [] }
    }
    return { ok: true, envelope: written.value as TEnvelope, unsupported: [] }
  }

  let candidate: unknown
  try {
    candidate = codec.fromSchema(cleanSchema, cloneJsonValue(prevEnvelope), ctx)
  } catch (error) {
    return { ok: false, code: 'ENVELOPE_FROM_SCHEMA_FAILED', jsonPointer: pointer, message: errorMessage(error), envelope: prevEnvelope, unsupported: [] }
  }
  if (!isPlainJsonObject(candidate)) {
    return { ok: false, code: 'ENVELOPE_FROM_SCHEMA_FAILED', jsonPointer: pointer, message: 'fromSchema must return a plain envelope object', envelope: prevEnvelope, unsupported: [] }
  }
  if (pointer === '') {
    return { ok: true, envelope: cloneJsonValue(candidate) as TEnvelope, unsupported: [] }
  }
  const subTree = readJsonPointer(candidate, pointer)
  const outerBase = cloneJsonValue(prevEnvelope)
  const restored = writeAtPointer(outerBase, pointer, subTree === undefined ? cleanSchema : subTree)
  if (!restored.ok) {
    return { ok: false, code: restored.code, jsonPointer: restored.jsonPointer, message: restored.message, envelope: prevEnvelope, unsupported: [] }
  }
  return { ok: true, envelope: restored.value as TEnvelope, unsupported: [] }
}

/**
 * 将 Schema 补丁映射并原子应用到信封克隆体：
 * - `lossless` / `subtree`：按 schemaPointer 前缀拼接 path/from 后直接作用于信封（外围字段天然保留）；
 * - `projected`：必须经 codec.mapPatch 转换，返回的全部 `unsupported` 原样逐条透传（静默丢弃数 = 0），
 *   未提供 mapPatch 时全部输入路径计入 unsupported；补丁应用失败整批回滚并返回原 prevEnvelope 引用。
 */
export function applyEnvelopeCodecPatch<TEnvelope>(
  codec: EnvelopeCodec<TEnvelope>,
  schemaOps: readonly JsonPatchOperation[],
  prevEnvelope: TEnvelope,
  ctx?: EnvelopeCodecContext,
): EnvelopeMutationResult<TEnvelope> {
  const ops = Array.isArray(schemaOps) ? schemaOps : []
  if (!isPlainJsonObject(prevEnvelope)) {
    return { ok: false, code: 'PATCH_INVALID_ROOT', jsonPointer: '', message: 'prevEnvelope must be a plain object', envelope: prevEnvelope, unsupported: [] }
  }
  if (!ops.length) {
    return { ok: true, envelope: cloneJsonValue(prevEnvelope), unsupported: [] }
  }
  const allPaths = () => ops.map((o) => (typeof o?.path === 'string' ? o.path : ''))

  let patchOps: JsonPatchOperation[]
  let unsupported: string[] = []

  if (codec.roundTrip === 'projected') {
    if (!codec.mapPatch) {
      return {
        ok: false,
        code: 'ENVELOPE_MAP_PATCH_MISSING',
        jsonPointer: '',
        message: tEnvelope(ctx?.locale as string | undefined)('Envelope.mapPatchMissing'),
        envelope: prevEnvelope,
        unsupported: allPaths(),
      }
    }
    let mapped: { ops?: JsonPatchOperation[]; unsupported?: string[] } | undefined
    try {
      mapped = codec.mapPatch(ops.map((o) => cloneJsonValue(o)), prevEnvelope, ctx)
    } catch (error) {
      return { ok: false, code: 'ENVELOPE_MAP_PATCH_FAILED', jsonPointer: '', message: errorMessage(error), envelope: prevEnvelope, unsupported: allPaths() }
    }
    if (!mapped || typeof mapped !== 'object') {
      return { ok: false, code: 'ENVELOPE_MAP_PATCH_FAILED', jsonPointer: '', message: 'mapPatch must return an object', envelope: prevEnvelope, unsupported: allPaths() }
    }
    patchOps = Array.isArray(mapped.ops) ? mapped.ops.map((o) => cloneJsonValue(o)) : []
    unsupported = Array.isArray(mapped.unsupported) ? [...new Set(mapped.unsupported.map((u) => String(u)))] : []
  } else {
    const prefix = codec.schemaPointer ?? ''
    patchOps = ops.map((op) => {
      const next: Record<string, unknown> = { ...cloneJsonValue(op), path: joinPointerPrefix(prefix, op.path) }
      if ('from' in op && typeof op.from === 'string') next.from = joinPointerPrefix(prefix, op.from)
      return next as unknown as JsonPatchOperation
    })
  }

  const applied = applySchemaPatch(prevEnvelope as SchemaObject, { operations: patchOps })
  if (!applied.ok) {
    return {
      ok: false,
      code: applied.code,
      jsonPointer: applied.jsonPointer,
      message: applied.message,
      envelope: prevEnvelope,
      unsupported,
    }
  }
  return { ok: true, envelope: applied.schema as unknown as TEnvelope, unsupported }
}

/**
 * `projected`（及其它 codec）声明的 editableBindings 参数直改：
 * 仅允许写 `editableBindings` 白名单内的 JSON Pointer，且值须通过对应 `field` JSON Schema 子集校验。
 */
export function applyEnvelopeBinding<TEnvelope>(
  codec: EnvelopeCodec<TEnvelope>,
  pointer: string,
  value: unknown,
  prevEnvelope: TEnvelope,
  _ctx?: EnvelopeCodecContext,
): EnvelopeMutationResult<TEnvelope> {
  const binding = codec.editableBindings?.find((b) => b.pointer === pointer)
  if (!binding) {
    return {
      ok: false,
      code: 'ENVELOPE_BINDING_NOT_DECLARED',
      jsonPointer: pointer,
      message: `Pointer ${pointer} is not declared in codec.editableBindings`,
      envelope: prevEnvelope,
      unsupported: [],
    }
  }
  const fieldDef = (binding.field || {}) as Record<string, unknown>
  const invalidPointers = collectJsonSchemaErrorPointers(value, fieldDef, '', { requiredAtChild: true })
  if (invalidPointers.length) {
    return {
      ok: false,
      code: 'ENVELOPE_BINDING_INVALID',
      jsonPointer: invalidPointers[0] || pointer,
      message: `Binding value at ${pointer} does not satisfy field schema`,
      envelope: prevEnvelope,
      unsupported: [],
    }
  }
  let cleanValue: unknown
  try {
    cleanValue = cloneJsonValue(value)
  } catch (error) {
    return { ok: false, code: 'ENVELOPE_BINDING_INVALID', jsonPointer: pointer, message: errorMessage(error), envelope: prevEnvelope, unsupported: [] }
  }
  const written = writeAtPointer(prevEnvelope, pointer, cleanValue)
  if (!written.ok) {
    return { ok: false, code: written.code, jsonPointer: written.jsonPointer, message: written.message, envelope: prevEnvelope, unsupported: [] }
  }
  return { ok: true, envelope: written.value as TEnvelope, unsupported: [] }
}

export function provideEnvelopeRegistry(registry: EnvelopeRegistry): void {
  provide(EnvelopeRegistryKey, registry)
}

export function useEnvelopeRegistry(): EnvelopeRegistry | undefined {
  return inject(EnvelopeRegistryKey, undefined)
}
