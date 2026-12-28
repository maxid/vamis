import type { TranslateFn } from '@maxid-open/vamis-core'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import {
  localizeEditorCommonGroups,
  localizeEditorPanelTabTitle,
} from '../editor-i18n'
import { fieldsForType, panelBodyForType, panelTabDescriptorsForBody, type PanelTabDescriptor, type PropField } from '../panels'
import {
  composePropertyContractPanel,
  localizePropertyContractPanel,
  resolveEditorProperties,
} from '../property-contract'
import { localizeStyleContractPanel } from '../style-contract'

export interface InspectorPanelModel {
  body: SchemaObject[]
  tabs: PanelTabDescriptor[]
}

function fallbackLayout(translate: TranslateFn, body: SchemaObject[] = []): SchemaObject[] {
  return [
    {
      type: 'tabs',
      tabs: [
        {
          type: 'tab',
          __editorId: 'properties',
          title: translate('Editor.tab.properties'),
          body,
        },
      ],
    },
  ]
}

function controlForPropField(f: PropField): SchemaObject {
  const base: SchemaObject = { name: f.key, label: f.label }
  if (f.control === 'textarea') return { ...base, type: 'textarea' }
  if (f.control === 'number') return { ...base, type: 'input-number' }
  if (f.control === 'boolean') return { ...base, type: 'switch' }
  if (f.control === 'select') return { ...base, type: 'select', options: (f.options || []).map((o) => ({ ...o })) }
  return { ...base, type: 'input-text' }
}

function genericFallbackFields(type: string, schema: SchemaObject): SchemaObject[] {
  const legacy = fieldsForType(type, schema)
  if (legacy.length) return legacy.map(controlForPropField)
  const out: SchemaObject[] = []
  for (const key of Object.keys(schema)) {
    if (!key || key.startsWith('$') || key.startsWith('__') || key === 'type') continue
    const val = schema[key]
    if (typeof val === 'string') out.push({ type: 'input-text', name: key, label: key })
    else if (typeof val === 'number') out.push({ type: 'input-number', name: key, label: key })
    else if (typeof val === 'boolean') out.push({ type: 'switch', name: key, label: key })
  }
  return out
}

function localizeBody(body: SchemaObject[], translate: TranslateFn): SchemaObject[] {
  return localizeEditorCommonGroups(
    localizeStyleContractPanel(localizePropertyContractPanel(body, translate), translate),
    translate,
  )
}

export function buildInspectorPanelModel(options: {
  type: string
  schema: SchemaObject
  translate: TranslateFn
  properties?: readonly ComponentPropertyContract[]
  exclude?: string[]
}): InspectorPanelModel {
  const { type, schema, translate, properties, exclude } = options
  const dedicatedRaw = panelBodyForType(type, {
    schema,
    composeContractProperties: false,
    composeContractStyles: false,
    translate,
  })

  let rawBody: SchemaObject[] | undefined
  if (properties) {
    const resolved = resolveEditorProperties({ type, schema, getHostProperties: () => properties })
    rawBody = composePropertyContractPanel(dedicatedRaw && dedicatedRaw.length ? dedicatedRaw : fallbackLayout(translate), resolved.properties, {
      type,
      schema,
      translate,
      exclude,
      autoCollect: true,
      enabled: true,
      strict: false,
    }).body
  } else if (dedicatedRaw && dedicatedRaw.length) {
    rawBody = panelBodyForType(type, { schema, composeContractProperties: true, composeContractStyles: true, translate, exclude })
  } else {
    const resolved = resolveEditorProperties({ type, schema })
    const composed = composePropertyContractPanel(fallbackLayout(translate), resolved.properties, {
      type,
      schema,
      translate,
      exclude,
      autoCollect: true,
      enabled: resolved.source === 'contract' || resolved.source === 'host',
      strict: false,
    }).body
    const probe = localizeBody(composed, translate)
    const tabs = panelTabDescriptorsForBody(probe)
    const firstBody = Array.isArray(tabs[0]?.tab.body) ? (tabs[0].tab.body as SchemaObject[]) : []
    rawBody = firstBody.length ? composed : fallbackLayout(translate, genericFallbackFields(type, schema))
  }

  const localized = localizeBody(rawBody || [], translate)
  const tabs = panelTabDescriptorsForBody(localized).map((d) => ({
    ...d,
    title: localizeEditorPanelTabTitle(d.id, d.title, translate),
  }))
  return { body: localized, tabs }
}

export function nodesForInspectorTab(model: InspectorPanelModel, activeTabId: string, activeTabObject?: SchemaObject): SchemaObject[] {
  const tab = activeTabObject || model.tabs.find((t) => t.id === activeTabId)?.tab
  if (model.tabs.length && model.body.some((n) => n && n.type === 'tabs')) {
    if (!tab) return []
    const body = tab.body
    return Array.isArray(body) ? (body as SchemaObject[]) : body ? [body as SchemaObject] : []
  }
  return model.body
}
