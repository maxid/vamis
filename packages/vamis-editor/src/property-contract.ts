import type { ComponentContractDiagnostic, ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import { getComponentContract, selectContractProperties } from '@maxid-open/vamis/contracts'
import { getByPath, makeTranslator, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { registerComponentContractLocales } from './event-locale'
import { CONTRACT_PROPERTY_READONLY_TYPE } from './contract-readonly'

export const CONTRACT_PROPERTY_REF_TYPE = 'contract-property'
export const OTHER_PROPERTIES_GROUP_ID = 'other-properties'
export const OTHER_PROPERTIES_GROUP_TITLE = '其他属性'

const ENUM_REF_CONTROLS = new Set(['button-group-select'])
const ENUM_REF_CONTROL_SIZES = new Set(['xs', 'sm', 'md', 'lg'])

const NON_FIELD_TYPES = new Set([
  'collapse',
  'collapse-group',
  'tabs',
  'tab',
  'event-editor',
  CONTRACT_PROPERTY_REF_TYPE,
])

export type HostPropertySource =
  | readonly ComponentPropertyContract[]
  | ((schema: SchemaObject) => readonly ComponentPropertyContract[])

export interface ResolveEditorPropertiesOptions {
  type: string
  schema?: SchemaObject
  getHostProperties?: (type: string) => HostPropertySource | undefined
}

export interface ResolvedEditorProperties {
  source: 'host' | 'contract' | 'unsupported' | 'none'
  canonicalType?: string
  properties: ComponentPropertyContract[]
  diagnostics: ComponentContractDiagnostic[]
}

export function clonePropertyContract(prop: ComponentPropertyContract): ComponentPropertyContract {
  const copy: ComponentPropertyContract = {
    name: prop.name,
    labelKey: prop.labelKey,
    valueType: prop.valueType,
    edit: prop.edit,
  }
  if (prop.descriptionKey !== undefined) copy.descriptionKey = prop.descriptionKey
  if (prop.defaultValue !== undefined) copy.defaultValue = prop.defaultValue
  if (prop.editorPrecision !== undefined) copy.editorPrecision = prop.editorPrecision
  if (prop.accepts !== undefined) copy.accepts = [...prop.accepts]
  if (prop.options !== undefined) copy.options = prop.options.map((option) => ({ ...option }))
  if (prop.types !== undefined) copy.types = [...prop.types]
  if (prop.bindPath !== undefined) copy.bindPath = prop.bindPath
  return copy
}

export function contractPropertySchemaPath(prop: ComponentPropertyContract): string {
  return typeof prop.bindPath === 'string' && prop.bindPath.trim() ? prop.bindPath.trim() : prop.name
}

function isBindableContractPath(path: string): boolean {
  if (!path || path.startsWith('__editor')) return false
  return path.split('.').every((segment) => Boolean(segment) && !segment.startsWith('__editor'))
}

/** 未显式给 `bindPath` 时严格沿用 `isTopLevelPropertyName(prop.name)` 原规则；仅显式 `bindPath` 允许 `props.x` 参数袋路径。 */
function isBindableContractProperty(prop: ComponentPropertyContract): boolean {
  if (typeof prop.bindPath === 'string' && prop.bindPath.trim()) {
    return isBindableContractPath(prop.bindPath.trim())
  }
  return isTopLevelPropertyName(prop.name)
}

export function resolveEditorProperties(options: ResolveEditorPropertiesOptions): ResolvedEditorProperties {
  const key = String(options.type || '').toLowerCase()
  const takeHost = (source: HostPropertySource | undefined): ComponentPropertyContract[] | undefined => {
    if (source === undefined) return undefined
    const list = typeof source === 'function' ? source(options.schema || { type: options.type }) : source
    if (!Array.isArray(list)) return []
    const seen = new Set<string>()
    const out: ComponentPropertyContract[] = []
    for (const item of list) {
      if (!item || typeof item !== 'object' || typeof item.name !== 'string' || !item.name || seen.has(item.name)) continue
      seen.add(item.name)
      out.push(clonePropertyContract(item))
    }
    return out
  }

  const requestedHost = takeHost(options.getHostProperties?.(options.type))
  if (requestedHost !== undefined) {
    return { source: 'host', properties: requestedHost, diagnostics: [] }
  }

  const lookup = getComponentContract(key)
  const canonicalType =
    lookup.status === 'absent' ? (key === 'button' || key === 'action' ? 'action' : undefined) : lookup.canonicalType
  if (canonicalType && canonicalType.toLowerCase() !== key) {
    const canonicalHost = takeHost(options.getHostProperties?.(canonicalType))
    if (canonicalHost !== undefined) {
      return { source: 'host', canonicalType, properties: canonicalHost, diagnostics: [] }
    }
  }

  if (lookup.status === 'unsupported') {
    return {
      source: 'unsupported',
      canonicalType: lookup.canonicalType,
      properties: [],
      diagnostics: lookup.diagnostics.map((item) => ({ ...item })),
    }
  }

  if (lookup.status === 'found') {
    registerComponentContractLocales(lookup.canonicalType)
    const list = selectContractProperties(lookup.contract, options.type, options.schema)
    return {
      source: 'contract',
      canonicalType: lookup.canonicalType,
      properties: list.map(clonePropertyContract),
      diagnostics: [],
    }
  }
  return { source: 'none', properties: [], diagnostics: [] }
}

export interface ComposePropertyContractPanelOptions {
  type: string
  schema?: SchemaObject
  translate?: TranslateFn
  exclude?: readonly string[]
  autoCollect?: boolean
  enabled?: boolean
  strict?: boolean
}

export interface ComposedPropertyPanel {
  body: SchemaObject[]
  consumed: string[]
  diagnostics: ComponentContractDiagnostic[]
}

export function isTopLevelPropertyName(name: string): boolean {
  return !!name && !name.includes('.') && !name.includes('[') && !name.startsWith('__editor')
}

export type ContractPropertyOption = {
  label: string
  value: NonNullable<ComponentPropertyContract['options']>[number]['value']
  __editorLabelKey: string
}

export function propertyOptionsForContract(
  prop: ComponentPropertyContract,
  translate: TranslateFn,
): ContractPropertyOption[] {
  if (!Array.isArray(prop.options)) return []
  return prop.options.map((option) => ({
    label: translate(option.labelKey),
    value: option.value,
    __editorLabelKey: option.labelKey,
  }))
}

function isContractValueRepresentable(prop: ComponentPropertyContract, value: unknown): boolean {
  if (value === undefined) return true
  if (prop.valueType === 'number') return typeof value === 'number' && Number.isFinite(value)
  if (value === false && Array.isArray(prop.accepts) && prop.accepts.includes(false)) return true
  if (prop.valueType === 'boolean') return typeof value === 'boolean'
  if (prop.valueType === 'string') return typeof value === 'string'
  return false
}

export function propertyControlForContract(
  prop: ComponentPropertyContract,
  translate: TranslateFn,
  currentValue?: unknown,
  hasPipeIn = false,
): SchemaObject | null {
  const schemaPath = contractPropertySchemaPath(prop)
  if (prop.edit !== 'auto' || !isBindableContractProperty(prop)) return null
  if (!hasPipeIn && !isContractValueRepresentable(prop, currentValue)) return null
  if (prop.valueType === 'boolean') {
    const node: SchemaObject = {
      type: 'switch',
      name: schemaPath,
      label: translate(prop.labelKey),
      __editorLabelKey: prop.labelKey,
      __editorContractField: prop.name,
    }
    if (prop.name === 'visible') {
      node.pipeIn = (value: unknown) => value !== false
      node.pipeOut = (value: unknown) => (value ? undefined : false)
    }
    if (prop.defaultValue !== undefined) node.value = prop.defaultValue === true
    return node
  }
  if (prop.valueType === 'string') {
    if (Array.isArray(prop.options)) {
      return {
        type: 'select',
        name: schemaPath,
        label: translate(prop.labelKey),
        options: propertyOptionsForContract(prop, translate),
        clearable: false,
        __editorLabelKey: prop.labelKey,
        __editorContractField: prop.name,
      }
    }
    const node: SchemaObject = {
      type: 'input-text',
      name: schemaPath,
      label: translate(prop.labelKey),
      __editorLabelKey: prop.labelKey,
      __editorContractField: prop.name,
      __editorKeepEmptyString: true,
    }
    if (prop.accepts?.includes(false)) {
      node.pipeIn = (value: unknown) => (value === false ? '' : value)
    }
    return node
  }
  if (prop.valueType === 'number') {
    const node: SchemaObject = {
      type: 'input-number',
      name: schemaPath,
      label: translate(prop.labelKey),
      clearValueOnEmpty: true,
      precision: prop.editorPrecision ?? 10,
      __editorLabelKey: prop.labelKey,
      __editorContractField: prop.name,
    }
    if (prop.defaultValue !== undefined) node.value = prop.defaultValue
    return node
  }
  return null
}

export function readonlyPropertyControlForContract(
  prop: ComponentPropertyContract,
  translate: TranslateFn,
  reason: string,
): SchemaObject {
  return {
    type: CONTRACT_PROPERTY_READONLY_TYPE,
    fieldName: prop.name,
    label: translate(prop.labelKey),
    reason,
    panelCustomControl: true,
    __editorLabelKey: prop.labelKey,
    __editorContractField: prop.name,
    __editorContractAuto: true,
  }
}

function customFieldControlForContract(
  prop: ComponentPropertyContract,
  customField: unknown,
  translate: TranslateFn,
  currentValue: unknown,
  hasPipeIn = false,
): SchemaObject | null {
  if (!customField || typeof customField !== 'object' || Array.isArray(customField)) return null
  const template = customField as SchemaObject
  const type = String(template.type || '').toLowerCase()
  const isPlainRecord = (value: unknown) => value !== null && typeof value === 'object' && !Array.isArray(value)
  if (type === 'remark-switch-control' || type === 'api-config-control') {
    const unionOk =
      currentValue === undefined ||
      typeof currentValue === 'string' ||
      (type === 'remark-switch-control' && typeof currentValue === 'boolean') ||
      isPlainRecord(currentValue)
    if (!unionOk) return null
    const {
      name: _name,
      label: _label,
      value: _value,
      options: _options,
      fieldName: _fieldName,
      ...rest
    } = template
    const node: SchemaObject = {
      ...rest,
      type,
      name: prop.name,
      label: translate(prop.labelKey),
      __editorLabelKey: prop.labelKey,
      __editorContractField: prop.name,
    }
    if (type === 'api-config-control' && node.placeholder === undefined) node.placeholder = 'http://'
    return node
  }
  if (type !== 'input-text' && type !== 'textarea' && type !== 'input-number' && type !== 'json') return null
  const numberValue = typeof currentValue === 'number' && Number.isFinite(currentValue)
  const isJsonValue =
    currentValue === undefined ||
    currentValue === null ||
    typeof currentValue === 'string' ||
    typeof currentValue === 'number' ||
    typeof currentValue === 'boolean' ||
    (typeof currentValue === 'object')
  const valueOk =
    hasPipeIn ||
    (type === 'json'
      ? isJsonValue
      : currentValue === undefined ||
        typeof currentValue === 'string' ||
        numberValue ||
        (currentValue === false && prop.accepts?.includes(false) === true))
  if (!valueOk) return null
  if (!hasPipeIn && type === 'input-number' && currentValue !== undefined && !numberValue) return null

  const {
    name: _name,
    label: _label,
    value: _value,
    options: _options,
    fieldName: _fieldName,
    ...rest
  } = template
  const node: SchemaObject = {
    ...rest,
    type,
    name: prop.name,
    label: translate(prop.labelKey),
    __editorLabelKey: prop.labelKey,
    __editorContractField: prop.name,
  }
  if (prop.accepts?.includes(false) && typeof node.pipeIn !== 'function') {
    node.pipeIn = (value: unknown) => (value === false ? '' : value)
  }
  if (numberValue && type === 'input-text' && typeof node.pipeOut !== 'function') {
    node.pipeOut = (value: unknown) => {
      if (typeof value !== 'string' || !value.trim()) return value
      const num = Number(value)
      return Number.isFinite(num) ? num : value
    }
  }
  if (prop.defaultValue !== undefined) node.value = prop.defaultValue
  return node
}

function applyContractRefDisplayPrefs(
  refNode: SchemaObject,
  control: SchemaObject,
  translate: TranslateFn,
): SchemaObject {
  const next: SchemaObject = { ...control }
  if (typeof refNode.pipeIn === 'function') next.pipeIn = refNode.pipeIn
  if (typeof refNode.pipeOut === 'function') next.pipeOut = refNode.pipeOut
  if (typeof refNode.hiddenOn === 'string') next.hiddenOn = refNode.hiddenOn
  if (typeof refNode.visibleOn === 'string') next.visibleOn = refNode.visibleOn
  if (typeof refNode.placeholder === 'string') next.placeholder = refNode.placeholder
  if (typeof refNode.clearable === 'boolean') next.clearable = refNode.clearable
  if (typeof refNode.placeholderKey === 'string' && refNode.placeholderKey) {
    next.placeholder = translate(refNode.placeholderKey)
    next.__editorPlaceholderKey = refNode.placeholderKey
  }
  if (control.type !== 'select') return next
  if (typeof refNode.control === 'string' && ENUM_REF_CONTROLS.has(refNode.control)) {
    next.type = refNode.control
  }
  if (
    next.type === 'button-group-select' &&
    typeof refNode.size === 'string' &&
    ENUM_REF_CONTROL_SIZES.has(refNode.size)
  ) {
    next.size = refNode.size
  }
  return next
}

function cloneLayoutNodes(nodes: unknown): SchemaObject[] {
  if (!Array.isArray(nodes)) return []
  const out: SchemaObject[] = []
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    const next: SchemaObject = { ...(item as SchemaObject) }
    if (Array.isArray(next.body)) next.body = cloneLayoutNodes(next.body)
    if (Array.isArray(next.tabs)) {
      next.tabs = (next.tabs as unknown[]).map((tab) => {
        if (!tab || typeof tab !== 'object') return tab as SchemaObject
        const tabCopy: SchemaObject = { ...(tab as SchemaObject) }
        if (Array.isArray(tabCopy.body)) tabCopy.body = cloneLayoutNodes(tabCopy.body)
        return tabCopy
      })
    }
    out.push(next)
  }
  return out
}

function isHandWrittenField(node: SchemaObject): boolean {
  if (node.__editorContractAuto === true || node.__editorContractField) return false
  const type = String(node.type || '').toLowerCase()
  return !NON_FIELD_TYPES.has(type) && typeof node.name === 'string' && node.name.length > 0
}

function isPropertiesTab(node: SchemaObject): boolean {
  // CRUD 五页签无独立 properties 页：常规 general 是主属性页（api/other 为附属页签）。
  return node.__editorId
    ? node.__editorId === 'properties' || node.__editorId === 'general'
    : node.title === '属性'
}

function collectHandWrittenNames(nodes: SchemaObject[], into: Set<string>): void {
  for (const node of nodes) {
    if (isHandWrittenField(node)) into.add(String(node.name))
    if (Array.isArray(node.body)) collectHandWrittenNames(node.body as SchemaObject[], into)
    if (Array.isArray(node.tabs)) collectHandWrittenNames(node.tabs as SchemaObject[], into)
  }
}

function stripAutoGenerated(nodes: SchemaObject[]): SchemaObject[] {
  return nodes
    .filter((node) => node.__editorContractAuto !== true)
    .map((node) => {
      const next: SchemaObject = { ...node }
      if (Array.isArray(next.body)) next.body = stripAutoGenerated(next.body as SchemaObject[])
      if (Array.isArray(next.tabs)) {
        next.tabs = (next.tabs as SchemaObject[]).map((tab) => ({
          ...tab,
          ...(Array.isArray(tab.body) ? { body: stripAutoGenerated(tab.body as SchemaObject[]) } : {}),
        }))
      }
      return next
    })
    .filter((node) => node.__editorId !== OTHER_PROPERTIES_GROUP_ID || !Array.isArray(node.body) || node.body.length > 0)
}

export function hasContractPropertyReferences(nodes: unknown): boolean {
  if (!Array.isArray(nodes)) return false
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    const node = item as SchemaObject
    if (node.type === CONTRACT_PROPERTY_REF_TYPE) return true
    if (hasContractPropertyReferences(node.body) || hasContractPropertyReferences(node.tabs)) return true
  }
  return false
}

export function composePropertyContractPanel(
  nodes: SchemaObject[],
  properties: readonly ComponentPropertyContract[],
  options: ComposePropertyContractPanelOptions,
): ComposedPropertyPanel {
  const translate = options.translate ?? makeTranslator()
  const strict = options.strict ?? process.env.NODE_ENV !== 'production'
  const propByName = new Map<string, ComponentPropertyContract>()
  for (const prop of properties) {
    if (prop && typeof prop.name === 'string' && prop.name && !propByName.has(prop.name)) propByName.set(prop.name, prop)
  }

  const cleaned = stripAutoGenerated(cloneLayoutNodes(nodes))
  const handWritten = new Set<string>()
  collectHandWrittenNames(cleaned, handWritten)
  const refCounts = new Map<string, number>()
  const countRefs = (list: SchemaObject[]) => {
    for (const node of list) {
      if (node.type === CONTRACT_PROPERTY_REF_TYPE) {
        const name = typeof node.name === 'string' ? node.name : ''
        refCounts.set(name, (refCounts.get(name) ?? 0) + 1)
      }
      if (Array.isArray(node.body)) countRefs(node.body as SchemaObject[])
      if (Array.isArray(node.tabs)) countRefs(node.tabs as SchemaObject[])
    }
  }
  countRefs(cleaned)

  const layoutErrors: string[] = []
  const diagnostics: ComponentContractDiagnostic[] = []
  const consumed: string[] = []
  const seenRefNames = new Set<string>()
  const noteIssue = (path: string, message: string) => {
    layoutErrors.push(message)
    diagnostics.push({ type: options.type, path, reason: message })
  }

  const resolveRefs = (list: SchemaObject[]): SchemaObject[] => {
    const out: SchemaObject[] = []
    for (const node of list) {
      if (node.type === CONTRACT_PROPERTY_REF_TYPE) {
        if (options.enabled === false) continue
        const name = typeof node.name === 'string' ? node.name : ''
        const prop = name ? propByName.get(name) : undefined
        const bindPath =
          typeof node.bindPath === 'string' && node.bindPath ? node.bindPath : prop?.bindPath || name
        const currentValue = options.schema ? getByPath(options.schema, bindPath) : undefined
        const hasPipeIn = typeof node.pipeIn === 'function'
        const control =
          prop?.edit === 'auto'
            ? propertyControlForContract(prop, translate, currentValue, hasPipeIn)
            : prop?.edit === 'custom'
              ? customFieldControlForContract(prop, node.customField, translate, currentValue, hasPipeIn)
              : null
        const path = `panel.${CONTRACT_PROPERTY_REF_TYPE}.${name || 'unknown'}`
        if (!name || !prop) {
          noteIssue(path, `Missing or unsupported contract property reference "${name}"`)
          continue
        }
        if (seenRefNames.has(name) || (refCounts.get(name) ?? 0) > 1) {
          noteIssue(path, `Duplicate contract property reference "${name}"`)
          if (seenRefNames.has(name)) continue
        }
        if (handWritten.has(name)) {
          noteIssue(path, `Contract property reference "${name}" conflicts with hand-written field of the same name`)
          continue
        }
        seenRefNames.add(name)
        consumed.push(name)
        if (!control) {
          const reason = hasPipeIn || isContractValueRepresentable(prop, currentValue)
            ? String(prop.edit || 'custom')
            : 'current-value'
          out.push(readonlyPropertyControlForContract(prop, translate, reason))
        } else {
          const controlNode = bindPath ? { ...control, name: bindPath } : control
          out.push(applyContractRefDisplayPrefs(node, controlNode, translate))
        }
        continue
      }
      const next: SchemaObject = { ...node }
      if (Array.isArray(next.body)) next.body = resolveRefs(next.body as SchemaObject[])
      if (Array.isArray(next.tabs)) {
        next.tabs = (next.tabs as SchemaObject[]).map((tab) => ({
          ...tab,
          ...(Array.isArray(tab.body) ? { body: resolveRefs(tab.body as SchemaObject[]) } : {}),
        }))
      }
      out.push(next)
    }
    return out
  }

  const resolvedBody = resolveRefs(cleaned)
  if (strict && layoutErrors.length) {
    throw new Error(`Invalid contract property layout: ${layoutErrors.join('; ')}`)
  }

  const excluded = new Set(options.exclude ?? [])
  for (const root of resolvedBody) {
    if (Array.isArray(root.excludeProperties)) {
      for (const name of root.excludeProperties) if (typeof name === 'string') excluded.add(name)
    }
  }
  const consumedSet = new Set(consumed)
  const collectExistingContractFields = (list: SchemaObject[]) => {
    for (const node of list) {
      if (typeof node.__editorContractField === 'string' && node.__editorContractField) {
        consumedSet.add(node.__editorContractField)
      }
      if (Array.isArray(node.body)) collectExistingContractFields(node.body as SchemaObject[])
      if (Array.isArray(node.tabs)) collectExistingContractFields(node.tabs as SchemaObject[])
    }
  }
  collectExistingContractFields(resolvedBody)

  if (options.enabled !== false && options.autoCollect !== false) {
    for (const root of resolvedBody) {
      if (root.type !== 'tabs' || !Array.isArray(root.tabs)) continue
      for (const tab of root.tabs as SchemaObject[]) {
        if (!isPropertiesTab(tab) || !Array.isArray(tab.body)) continue
        const tabExcluded = new Set(excluded)
        if (Array.isArray(tab.excludeProperties)) {
          for (const name of tab.excludeProperties) if (typeof name === 'string') tabExcluded.add(name)
        }
        const remaining: SchemaObject[] = []
        const placed = new Set<string>()
        for (const prop of properties) {
          const schemaPath = contractPropertySchemaPath(prop)
          if (
            !isBindableContractProperty(prop) ||
            placed.has(prop.name) ||
            consumedSet.has(prop.name) ||
            handWritten.has(prop.name) ||
            tabExcluded.has(prop.name)
          ) {
            continue
          }
          const currentValue = options.schema ? getByPath(options.schema, schemaPath) : undefined
          const control = propertyControlForContract(prop, translate, currentValue)
          placed.add(prop.name)
          if (!control) {
            const reason =
              prop.edit !== 'auto'
                ? String(prop.edit || 'custom')
                : isContractValueRepresentable(prop, currentValue)
                  ? 'unsupported'
                  : 'current-value'
            remaining.push(readonlyPropertyControlForContract(prop, translate, reason))
            continue
          }
          remaining.push({ ...control, __editorContractAuto: true })
        }
        if (remaining.length) {
          const body = tab.body as SchemaObject[]
          const group: SchemaObject = {
            type: 'collapse',
            __editorId: OTHER_PROPERTIES_GROUP_ID,
            title: OTHER_PROPERTIES_GROUP_TITLE,
            collapsed: false,
            expandIconPosition: 'right',
            body: remaining,
          }
          const stateIndex = body.findIndex((item) =>
            item.__editorId ? item.__editorId === 'state' : item.title === '状态',
          )
          tab.body = stateIndex >= 0
            ? [...body.slice(0, stateIndex), group, ...body.slice(stateIndex)]
            : [...body, group]
        }
      }
    }
  }

  return { body: resolvedBody, consumed, diagnostics }
}

export function localizePropertyContractPanel(nodes: SchemaObject[], translate: TranslateFn): SchemaObject[] {
  return nodes.map((node) => {
    const next: SchemaObject = { ...node }
    if (typeof next.__editorLabelKey === 'string' && next.__editorLabelKey) {
      next.label = translate(next.__editorLabelKey)
    }
    if (typeof next.__editorTitleKey === 'string' && next.__editorTitleKey) {
      next.title = translate(next.__editorTitleKey)
    }
    if (typeof next.__editorPlaceholderKey === 'string' && next.__editorPlaceholderKey) {
      next.placeholder = translate(next.__editorPlaceholderKey)
    }
    if (Array.isArray(next.options)) {
      next.options = next.options.map((item) => {
        if (!item || typeof item !== 'object') return item
        const option = { ...(item as SchemaObject) }
        if (typeof option.__editorLabelKey === 'string' && option.__editorLabelKey) {
          option.label = translate(option.__editorLabelKey)
        }
        return option
      })
    }
    if (Array.isArray(next.body)) next.body = localizePropertyContractPanel(next.body as SchemaObject[], translate)
    if (Array.isArray(next.tabs)) {
      next.tabs = (next.tabs as SchemaObject[]).map((tab) => ({
        ...tab,
        ...(Array.isArray(tab.body) ? { body: localizePropertyContractPanel(tab.body as SchemaObject[], translate) } : {}),
      }))
    }
    return next
  })
}

export function sentinelPipeIn(value: unknown): string {
  if (value === undefined) return ''
  if (typeof value === 'string') return value
  const encoded = JSON.stringify(value)
  return encoded === undefined ? '' : encoded
}

export function sentinelPipeOut(value: unknown): unknown {
  if (typeof value !== 'string') return value
  if (value === '') return undefined
  if (value === 'true') return true
  if (value === 'false') return false
  if (value === 'null') return null
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)) return Number(value)
  if (value.startsWith('"') || value.startsWith('{') || value.startsWith('[')) {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}
