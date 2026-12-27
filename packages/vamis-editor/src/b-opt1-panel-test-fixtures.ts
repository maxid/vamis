import { expect } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'

export const LAYOUT_TYPES = new Set([
  'tabs', 'tab', 'collapse', 'collapse-group', 'group', 'panel', 'form', 'fieldset', 'container', 'wrapper',
  'event-editor', 'contract-property', 'contract-style',
])

export function collectAll(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectAll(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectAll(tab?.body, out)
  }
  return out
}

export function propertiesTab(body: SchemaObject[]): SchemaObject {
  const root = body.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
  return (root.tabs as SchemaObject[]).find((t) => t.__editorId === 'properties' || t.title === '属性')!
}

export function logicalFieldCounts(propBody: unknown): Map<string, number> {
  const counts = new Map<string, number>()
  for (const node of collectAll(propBody)) {
    if (node.panelCustomControl === true && typeof node.__editorContractField !== 'string' && node.type !== 'list-items-editor') continue
    const type = String(node.type || '')
    if (LAYOUT_TYPES.has(type) || type === 'contract-property') continue
    const key = typeof node.__editorContractField === 'string' && node.__editorContractField
      ? node.__editorContractField
      : typeof node.name === 'string' && node.name
        ? node.name
        : ''
    if (!key || key.includes('.') || key.startsWith('wrapperCustomStyle[')) continue
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  return counts
}

export interface OptPanelHealthOptions {
  expectedProps: string[]
  expectedEvents: string[]
  listFields?: Array<{ name: string; labelKey: string }>
  checkBuiltLabels?: (built: SchemaObject[]) => void
}

export function assertOptPanelHealthy(type: string, opts: OptPanelHealthOptions, manager?: EditorManager) {
  const { expectedProps, expectedEvents } = opts
  const listFields = opts.listFields === undefined ? [{ name: 'options', labelKey: 'Options.property.options' }] : opts.listFields
  const built = buildPanelBody(type)!
  const tab = propertiesTab(built)
  const groups = collectAll(tab.body).filter((n) => n.type === 'collapse')
  for (const g of groups) {
    if (g.__editorId === 'other-properties') continue
    expect(g.__editorContractGroup, `${type} group ${String(g.title)}`).toBe(true)
    expect(typeof g.__editorTitleKey === 'string' && g.__editorTitleKey.length > 0, `${type} group titleKey ${String(g.title)}`).toBe(true)
  }
  const counts = logicalFieldCounts(tab.body)
  for (const name of expectedProps) expect(counts.get(name) || 0, `${type} built field ${name}`).toBe(1)
  for (const lf of listFields) {
    const optionEditors = collectAll(tab.body).filter((n) => n.type === 'list-items-editor' && n.name === lf.name)
    expect(optionEditors, `${type} list editor ${lf.name}`).toHaveLength(1)
    expect(optionEditors[0].__editorLabelKey).toBe(lf.labelKey)
  }

  const enBuilt = buildPanelBody(type, { translate: makeTranslator('en-US') })!
  const enTab = propertiesTab(enBuilt)
  expect(collectAll(tab.body).filter((n) => n.type === 'collapse').map((n) => n.title)).not.toEqual(
    collectAll(enTab.body).filter((n) => n.type === 'collapse').map((n) => n.title),
  )
  if (opts.checkBuiltLabels) opts.checkBuiltLabels(enBuilt)
  expect(JSON.stringify(collectAll(enBuilt).map((n) => n.value))).toBe(JSON.stringify(collectAll(buildPanelBody(type)).map((n) => n.value)))

  const m = manager || new EditorManager({ autoFocus: true }, { type, name: 'fieldA' })
  if (!manager) m.buildPanels()
  const mBody = (m.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
  const mTab = propertiesTab(mBody)
  const mCounts = logicalFieldCounts(mTab.body)
  for (const name of expectedProps) expect(mCounts.get(name) || 0, `${type} manager field ${name}`).toBe(1)
  expect(m.getPropertyContractDiagnostics()).toEqual([])
  expect(m.getStyleContractDiagnostics()).toEqual([])
  expect(m.getEventContractDiagnostics()).toEqual([])

  for (const keys of [
    (legacyFieldsForPanel(type) || []).map((f) => f.key),
    (typeProps[type] || []).map((f) => f.key),
    fieldsForType(type).map((f) => f.key),
  ]) {
    expect(new Set(keys).size).toBe(keys.length)
  }

  expect(resolveEditorEvents({ type, includeGeneric: true }).source).toBe('contract')
  expect(resolveEditorEvents({ type, includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(expectedEvents)
  expect(resolveEditorEvents({ type, includeGeneric: false }).source).toBe('contract')
  expect(eventsForType(type).map((e) => e.name)).toEqual(expectedEvents)
  expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(expectedEvents)
}

export function assertRawClean(type: string, propNames: readonly string[]) {
  const raw = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
  const rawProps = propertiesTab(raw)
  const rawNodes = collectAll(rawProps.body)
  const refs = rawNodes.filter((n) => n.type === 'contract-property').map((n) => String(n.name))
  expect(new Set(refs).size).toBe(refs.length)
  for (const r of refs) expect(propNames).toContain(r)
  const handwritten = rawNodes.filter(
    (n) =>
      typeof n.name === 'string' &&
      n.name.length > 0 &&
      !LAYOUT_TYPES.has(String(n.type || '')) &&
      n.type !== 'contract-property' &&
      n.panelCustomControl !== true,
  )
  expect(handwritten.map((n) => `${String(n.type)}:${String(n.name)}`)).toEqual([])
  const themeCssFields = collectAll(raw).filter((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))
  expect(themeCssFields).toEqual([])
}
