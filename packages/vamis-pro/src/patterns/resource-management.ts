import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'

export interface ResourcePattern {
  pattern: 'resource-management'
  version: 1
  resource: string
  list: { columns: readonly string[]; filters?: readonly string[] }
  detail?: { presentation: 'drawer'; source: 'currentRow' }
}

/** 由宿主提供，不能从模式请求中推断 URL 或可读字段。 */
export interface ResourceBinding {
  resource: string
  title: string
  fields: Readonly<Record<string, string>>
  operations: { list: { method: 'get'; url: string } }
  labels: { operation: string; detail: string; close: string; search: string }
}

function checkKeys(value: object, allowed: string[], prefix = '') {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw new ProCompileError('UNSUPPORTED_PATTERN', prefix + key)
  }
}

function resolveFields(names: readonly string[], fields: ResourceBinding['fields'], path: string) {
  if (!Array.isArray(names) || new Set(names).size !== names.length) {
    throw new ProCompileError('INVALID_FIELDS', path)
  }
  return names.map((name, index) => {
    if (typeof name !== 'string' || !/^[a-zA-Z_]\w*$/.test(name) || !Object.hasOwn(fields, name)) {
      throw new ProCompileError('UNKNOWN_FIELD', `${path}[${index}]`)
    }
    return { name, label: fields[name] }
  })
}

export function compileResourcePage(input: ResourcePattern, binding: ResourceBinding) {
  if (input?.pattern !== 'resource-management') throw new ProCompileError('UNSUPPORTED_PATTERN', 'pattern')
  if (input.version !== 1) throw new ProCompileError('UNSUPPORTED_PATTERN', 'version')
  if ('actions' in input) throw new ProCompileError('UNBOUND_OPERATION', 'actions')
  checkKeys(input, ['pattern', 'version', 'resource', 'list', 'detail'])
  if (!input.resource || input.resource !== binding.resource) {
    throw new ProCompileError('UNBOUND_RESOURCE', 'resource')
  }
  const api = binding.operations?.list
  if (api?.method !== 'get' || typeof api.url !== 'string' || !/^(?:\/[\w-]+)+$/.test(api.url)) {
    throw new ProCompileError('UNBOUND_OPERATION', 'operations.list')
  }
  if (!input.list?.columns?.length) throw new ProCompileError('INVALID_FIELDS', 'list.columns')
  checkKeys(input.list, ['columns', 'filters'], 'list.')
  const fields = resolveFields(input.list.columns, binding.fields, 'list.columns')
  const filters = resolveFields(input.list.filters === undefined ? [] : input.list.filters, binding.fields, 'list.filters')
  const columns: SchemaObject[] = [...fields]
  if (input.detail !== undefined) {
    if (input.detail?.presentation !== 'drawer' || input.detail.source !== 'currentRow') {
      throw new ProCompileError('UNSUPPORTED_PATTERN', 'detail')
    }
    checkKeys(input.detail, ['presentation', 'source'], 'detail.')
    const { operation, detail, close } = binding.labels
    columns.push({
      type: 'operation', label: operation,
      buttons: [{
        type: 'button', label: detail, actionType: 'drawer',
        drawer: {
          title: detail,
          body: {
            type: 'property',
            items: fields.map(({ name, label }) => ({ label, content: `\${${name}}` })),
          },
          actions: [{ type: 'button', label: close, actionType: 'close' }],
        },
      }],
    })
  }
  const filter = {
    body: filters.map(field => ({ type: 'input-text', ...field })),
    actions: [{ type: 'submit', label: binding.labels.search }],
  }
  return {
    type: 'page', title: binding.title,
    body: {
      type: 'crud',
      syncLocation: false,
      api: { method: api.method, url: api.url },
      ...(filters.length ? { filter } : {}),
      columns,
    },
  } satisfies SchemaObject
}
