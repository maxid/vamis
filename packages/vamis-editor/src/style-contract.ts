import type { ComponentContractDiagnostic, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { extendLocale, makeTranslator, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { registerComponentContractLocales } from './event-locale'
import { singleCssGroup, themeBaseGroup, type ThemeControlKind } from './theme-base-builder'

export const CONTRACT_STYLE_REF_TYPE = 'contract-style'
export const CUSTOM_STYLE_GROUP_LABEL_KEY = 'Editor.styleContract.customCss'
const STYLE_STATE_LABEL_KEY = 'Editor.styleContract.state'

const CAPABILITY_LABEL_KEYS: Record<string, string> = {
  font: 'Editor.styleContract.cap.font',
  background: 'Editor.styleContract.cap.background',
  'padding-and-margin': 'Editor.styleContract.cap.paddingAndMargin',
  border: 'Editor.styleContract.cap.border',
  radius: 'Editor.styleContract.cap.radius',
  boxShadow: 'Editor.styleContract.cap.shadow',
}

const STATE_LABEL_KEYS: Record<string, string> = {
  default: 'Editor.styleContract.state.default',
  hover: 'Editor.styleContract.state.hover',
  active: 'Editor.styleContract.state.active',
  focused: 'Editor.styleContract.state.focused',
  disabled: 'Editor.styleContract.state.disabled',
}

const STYLE_LABELS_ZH: Record<string, string> = {
  [CUSTOM_STYLE_GROUP_LABEL_KEY]: '自定义样式',
  [STYLE_STATE_LABEL_KEY]: '状态',
  'Editor.styleContract.cap.font': '文字',
  'Editor.styleContract.cap.background': '背景',
  'Editor.styleContract.cap.paddingAndMargin': '边距',
  'Editor.styleContract.cap.border': '边框',
  'Editor.styleContract.cap.radius': '圆角',
  'Editor.styleContract.cap.shadow': '阴影',
  'Editor.styleContract.state.default': '常规',
  'Editor.styleContract.state.hover': '悬浮',
  'Editor.styleContract.state.active': '点击',
  'Editor.styleContract.state.focused': '选中',
  'Editor.styleContract.state.disabled': '禁用',
}

const STYLE_LABELS_EN: Record<string, string> = {
  [CUSTOM_STYLE_GROUP_LABEL_KEY]: 'Custom CSS',
  [STYLE_STATE_LABEL_KEY]: 'State',
  'Editor.styleContract.cap.font': 'Font',
  'Editor.styleContract.cap.background': 'Background',
  'Editor.styleContract.cap.paddingAndMargin': 'Spacing',
  'Editor.styleContract.cap.border': 'Border',
  'Editor.styleContract.cap.radius': 'Radius',
  'Editor.styleContract.cap.shadow': 'Shadow',
  'Editor.styleContract.state.default': 'Default',
  'Editor.styleContract.state.hover': 'Hover',
  'Editor.styleContract.state.active': 'Active',
  'Editor.styleContract.state.focused': 'Focused',
  'Editor.styleContract.state.disabled': 'Disabled',
}

let styleLabelsRegistered = false

export function registerStyleContractLocales(): void {
  if (styleLabelsRegistered) return
  extendLocale('zh-CN', STYLE_LABELS_ZH, false)
  extendLocale('en-US', STYLE_LABELS_EN, false)
  styleLabelsRegistered = true
}

function styleCapabilityOrder(capabilities: readonly string[] | undefined): ThemeControlKind[] {
  const list = Array.isArray(capabilities) ? capabilities : []
  const out: ThemeControlKind[] = []
  for (const cap of list) {
    if (cap === 'font' || cap === 'background' || cap === 'border' || cap === 'radius') {
      if (!out.includes(cap)) out.push(cap)
    } else if (cap === 'shadow') {
      if (!out.includes('boxShadow')) out.push('boxShadow')
    } else if (cap === 'padding' || cap === 'margin') {
      if (!out.includes('padding-and-margin')) out.push('padding-and-margin')
    }
  }
  return out
}

function cloneExtra(extra: unknown): SchemaObject[] | undefined {
  if (!Array.isArray(extra)) return undefined
  return extra
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => {
      const copy: SchemaObject = { ...(item as SchemaObject) }
      if (Array.isArray(copy.options)) copy.options = (copy.options as unknown[]).map((opt) => (opt && typeof opt === 'object' ? { ...(opt as SchemaObject) } : opt))
      return copy
    })
}

function styleGroupsForRegion(
  style: ComponentStyleContract,
  extra: SchemaObject[] | undefined,
  translate: TranslateFn,
): SchemaObject[] {
  const groups: SchemaObject[] = []
  const order = styleCapabilityOrder(style.capabilities)
  const caps = new Set(style.capabilities ?? [])
  if (order.length > 0) {
    const group = themeBaseGroup({
      classname: style.className,
      title: translate(style.labelKey),
      states: style.states,
      fieldOrder: order,
      hideMargin: !caps.has('margin'),
      hidePadding: !caps.has('padding'),
      ...(extra !== undefined ? { extra } : {}),
    })
    group.__editorId = `contract-style:base:${style.className}`
    group.__editorStyleGroup = true
    group.__editorStyleKind = 'base'
    group.__editorStyleRegion = style.className
    group.__editorLabelKey = style.labelKey
    if (extra !== undefined) group.__editorStyleExtra = cloneExtra(extra)

    const fieldsNode = (group.body as SchemaObject[]).find((node) => node.type === 'theme-base-fields')
    if (fieldsNode) {
      fieldsNode.__editorId = `contract-style:fields:${style.className}`
      fieldsNode.__editorStyleFields = true
      fieldsNode.stateLabel = translate(STYLE_STATE_LABEL_KEY)
      fieldsNode.__editorStateLabelKey = STYLE_STATE_LABEL_KEY
      const rawOptions = Array.isArray(fieldsNode.stateOptions) ? fieldsNode.stateOptions : []
      fieldsNode.stateOptions = rawOptions.map((item) => {
        const opt = item as SchemaObject
        const key = STATE_LABEL_KEYS[String(opt.value)] || String(opt.value)
        return { ...opt, label: translate(key), __editorLabelKey: key }
      })
      const rawConfigs = Array.isArray(fieldsNode.fieldConfigs) ? fieldsNode.fieldConfigs : []
      fieldsNode.fieldConfigs = rawConfigs.map((item) => {
        const cfg = item as SchemaObject
        const kind = String(cfg.kind || '')
        if (kind !== 'custom' && CAPABILITY_LABEL_KEYS[kind]) {
          const labelKey = CAPABILITY_LABEL_KEYS[kind]
          return {
            ...cfg,
            label: translate(labelKey),
            __editorLabelKey: labelKey,
            __editorId: `contract-style:field:${style.className}:${kind}`,
          }
        }
        return { ...cfg, __editorId: `contract-style:extra:${style.className}:${String(cfg.baseName || cfg.name || '')}` }
      })
    }
    groups.push(group)
  }

  const selectors = Array.isArray(style.selectors) ? style.selectors : []
  if (selectors.length > 0) {
    const group = singleCssGroup(selectors.map((sel) => ({ label: translate(sel.labelKey), selector: sel.selector, isRoot: sel.isRoot })))
    group.title = translate(CUSTOM_STYLE_GROUP_LABEL_KEY)
    group.__editorId = `contract-style:css:${style.className}`
    group.__editorStyleGroup = true
    group.__editorStyleKind = 'css'
    group.__editorStyleRegion = style.className
    group.__editorLabelKey = CUSTOM_STYLE_GROUP_LABEL_KEY
    if (extra !== undefined) group.__editorStyleExtra = cloneExtra(extra)
    const fields = (group.body as SchemaObject[]) || []
    selectors.forEach((sel, index) => {
      const field = fields[index]
      if (!field) return
      const key = sel.isRoot ? 'root' : sel.selector
      field.__editorId = `contract-style:selector:${style.className}:${key}`
      field.__editorStyleSelectorField = true
      field.__editorLabelKey = sel.labelKey
    })
    groups.push(group)
  }
  return groups
}

export interface ComposeStyleContractPanelOptions {
  type: string
  schema?: SchemaObject
  translate?: TranslateFn
  exclude?: readonly string[]
  autoCollect?: boolean
  enabled?: boolean
  strict?: boolean
}

export interface ComposedStylePanel {
  body: SchemaObject[]
  consumed: string[]
  diagnostics: ComponentContractDiagnostic[]
}

export function hasContractStyleReferences(nodes: unknown): boolean {
  if (!Array.isArray(nodes)) return false
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    const node = item as SchemaObject
    if (node.type === CONTRACT_STYLE_REF_TYPE) return true
    if (hasContractStyleReferences(node.body) || hasContractStyleReferences(node.tabs)) return true
  }
  return false
}

function normalizeStyleLayout(nodes: unknown): SchemaObject[] {
  if (!Array.isArray(nodes)) return []
  const syntheticRefs = new Set<SchemaObject>()
  const out: SchemaObject[] = []
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    const node = item as SchemaObject
    if (node.__editorStyleGroup === true) {
      if (node.__editorContractAuto === true) continue
      const className = String(node.__editorStyleRegion || '')
      const extra = node.__editorStyleKind === 'base' ? cloneExtra(node.__editorStyleExtra) : undefined
      const previous = out[out.length - 1]
      if (previous && syntheticRefs.has(previous) && previous.className === className) {
        if (!previous.extra && extra !== undefined) previous.extra = extra
        continue
      }
      const token: SchemaObject = { type: CONTRACT_STYLE_REF_TYPE, className, ...(extra !== undefined ? { extra } : {}) }
      syntheticRefs.add(token)
      out.push(token)
      continue
    }
    const next: SchemaObject = { ...node }
    if (Array.isArray(next.body)) next.body = normalizeStyleLayout(next.body)
    if (Array.isArray(next.tabs)) {
      next.tabs = (next.tabs as unknown[]).map((tab) => {
        if (!tab || typeof tab !== 'object') return tab as SchemaObject
        const tabCopy: SchemaObject = { ...(tab as SchemaObject) }
        if (Array.isArray(tabCopy.body)) tabCopy.body = normalizeStyleLayout(tabCopy.body)
        return tabCopy
      })
    }
    out.push(next)
  }
  return out
}

export type HostStyleSource =
  | readonly ComponentStyleContract[]
  | ((schema: SchemaObject) => readonly ComponentStyleContract[])

export interface ResolveEditorStylesOptions {
  type: string
  schema?: SchemaObject
  getHostStyles?: (type: string) => HostStyleSource | undefined
}

export interface ResolvedEditorStyles {
  source: 'host' | 'contract' | 'unsupported' | 'none'
  canonicalType?: string
  styles: ComponentStyleContract[]
  diagnostics: ComponentContractDiagnostic[]
}

export function cloneStyleContract(style: ComponentStyleContract): ComponentStyleContract {
  const copy: ComponentStyleContract = {
    className: style.className,
    labelKey: style.labelKey,
  }
  if (style.states !== undefined) copy.states = [...style.states]
  if (style.capabilities !== undefined) copy.capabilities = [...style.capabilities]
  if (style.selectors !== undefined) copy.selectors = style.selectors.map((item) => ({ ...item }))
  return copy
}

export function resolveEditorStyles(options: ResolveEditorStylesOptions): ResolvedEditorStyles {
  const key = String(options.type || '').toLowerCase()
  const takeHost = (source: HostStyleSource | undefined): ComponentStyleContract[] | undefined => {
    if (source === undefined) return undefined
    const list = typeof source === 'function' ? source(options.schema || { type: options.type }) : source
    if (!Array.isArray(list)) return []
    const seen = new Set<string>()
    const out: ComponentStyleContract[] = []
    for (const item of list) {
      if (!item || typeof item !== 'object' || typeof item.className !== 'string' || !item.className || seen.has(item.className)) continue
      seen.add(item.className)
      out.push(cloneStyleContract(item))
    }
    return out
  }

  const requestedHost = takeHost(options.getHostStyles?.(options.type))
  if (requestedHost !== undefined) {
    return { source: 'host', styles: requestedHost, diagnostics: [] }
  }

  const lookup = getComponentContract(key)
  const canonicalType = lookup.status === 'absent' ? undefined : lookup.canonicalType
  if (canonicalType && canonicalType.toLowerCase() !== key) {
    const canonicalHost = takeHost(options.getHostStyles?.(canonicalType))
    if (canonicalHost !== undefined) {
      return { source: 'host', canonicalType, styles: canonicalHost, diagnostics: [] }
    }
  }

  if (lookup.status === 'unsupported') {
    return {
      source: 'unsupported',
      canonicalType: lookup.canonicalType,
      styles: [],
      diagnostics: lookup.diagnostics.map((item) => ({ ...item })),
    }
  }

  if (lookup.status === 'found') {
    registerComponentContractLocales(lookup.canonicalType)
    const list = Array.isArray(lookup.contract.styles) ? lookup.contract.styles : []
    return {
      source: 'contract',
      canonicalType: lookup.canonicalType,
      styles: list.map(cloneStyleContract),
      diagnostics: [],
    }
  }
  return { source: 'none', styles: [], diagnostics: [] }
}

export function composeStyleContractPanel(
  nodes: SchemaObject[],
  styles: readonly ComponentStyleContract[],
  options: ComposeStyleContractPanelOptions,
): ComposedStylePanel {
  registerStyleContractLocales()
  const translate = options.translate ?? makeTranslator()
  const styleByClassName = new Map<string, ComponentStyleContract>()
  for (const style of styles) {
    if (style && typeof style.className === 'string' && style.className && !styleByClassName.has(style.className)) {
      styleByClassName.set(style.className, style)
    }
  }

  const layout = normalizeStyleLayout(nodes)
  const diagnostics: ComponentContractDiagnostic[] = []
  const layoutErrors: string[] = []
  const consumed: string[] = []
  const consumedSet = new Set<string>()
  const noteIssue = (path: string, reason: string) => {
    layoutErrors.push(reason)
    diagnostics.push({ type: options.type, path, reason })
  }

  const handWrittenNames = new Set<string>()
  const handWrittenBaseClassNames = new Set<string>()
  const collectHandWritten = (list: SchemaObject[]) => {
    for (const node of list) {
      if (!node || typeof node !== 'object') continue
      const generated = node.__editorStyleGroup === true || node.__editorStyleFields === true || node.__editorStyleSelectorField === true
      if (!generated) {
        if (typeof node.name === 'string' && node.name) handWrittenNames.add(node.name)
        if (node.type === 'theme-base-fields' && typeof node.classname === 'string' && node.classname) {
          handWrittenBaseClassNames.add(node.classname)
        }
      }
      if (Array.isArray(node.body)) collectHandWritten(node.body as SchemaObject[])
      if (Array.isArray(node.tabs)) {
        for (const tab of node.tabs as SchemaObject[]) {
          if (tab && typeof tab === 'object' && Array.isArray(tab.body)) collectHandWritten(tab.body as SchemaObject[])
        }
      }
    }
  }
  collectHandWritten(layout)

  const hasBaseConflict = (className: string): boolean => {
    if (handWrittenBaseClassNames.has(className)) return true
    const prefix = `themeCss.${className}.`
    const exact = `themeCss.${className}`
    for (const name of handWrittenNames) {
      if (name === exact || name.startsWith(prefix)) return true
    }
    return false
  }

  const buildGroupsChecked = (style: ComponentStyleContract, extra: SchemaObject[] | undefined): SchemaObject[] => {
    let capabilities = style.capabilities
    if (hasBaseConflict(style.className)) {
      noteIssue(
        `panel.${CONTRACT_STYLE_REF_TYPE}.${style.className}.base`,
        `Contract style region "${style.className}" conflicts with hand-written themeCss base controls`,
      )
      capabilities = []
    }
    const selectors = (style.selectors ?? []).filter((sel) => {
      const key = sel.isRoot ? 'root' : sel.selector
      if (handWrittenNames.has(`wrapperCustomStyle[${key}]`)) {
        noteIssue(
          `panel.${CONTRACT_STYLE_REF_TYPE}.${style.className}.selectors`,
          `Contract style selector "${key}" for "${style.className}" conflicts with hand-written wrapperCustomStyle field`,
        )
        return false
      }
      return true
    })
    return styleGroupsForRegion({ ...style, capabilities, selectors }, extra, translate)
  }

  const resolveRefs = (list: SchemaObject[]): SchemaObject[] => {
    const out: SchemaObject[] = []
    for (const node of list) {
      if (node.type === CONTRACT_STYLE_REF_TYPE) {
        if (options.enabled === false) continue
        const className = typeof node.className === 'string' ? node.className : ''
        const style = className ? styleByClassName.get(className) : undefined
        const path = `panel.${CONTRACT_STYLE_REF_TYPE}.${className || 'unknown'}`
        if (!style) {
          noteIssue(path, `Missing or unsupported contract style reference "${className}"`)
          continue
        }
        if (consumedSet.has(className)) {
          noteIssue(path, `Duplicate contract style reference "${className}"`)
          continue
        }
        consumedSet.add(className)
        consumed.push(className)
        out.push(...buildGroupsChecked(style, cloneExtra(node.extra)))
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

  const body = resolveRefs(layout)
  if (options.enabled !== false && options.autoCollect !== false) {
    const excluded = new Set(options.exclude ?? [])
    for (const root of body) {
      if (!Array.isArray(root.excludeStyles)) continue
      for (const name of root.excludeStyles) if (typeof name === 'string') excluded.add(name)
    }
    const isAppearanceTab = (tab: SchemaObject) =>
      tab.__editorId ? tab.__editorId === 'appearance' : tab.title === '外观'

    for (const root of body) {
      if (root.type !== 'tabs' || !Array.isArray(root.tabs)) continue
      for (const tab of root.tabs as SchemaObject[]) {
        if (!isAppearanceTab(tab) || !Array.isArray(tab.body)) continue
        const tabExcluded = new Set(excluded)
        if (Array.isArray(tab.excludeStyles)) {
          for (const name of tab.excludeStyles) if (typeof name === 'string') tabExcluded.add(name)
        }
        const appended: SchemaObject[] = []
        for (const style of styles) {
          if (
            !style ||
            typeof style.className !== 'string' ||
            !style.className ||
            consumedSet.has(style.className) ||
            tabExcluded.has(style.className)
          ) {
            continue
          }
          consumedSet.add(style.className)
          const groups = buildGroupsChecked(style, undefined).map((group) => ({
            ...group,
            __editorContractAuto: true,
          }))
          appended.push(...groups)
        }
        if (appended.length) tab.body = [...(tab.body as SchemaObject[]), ...appended]
      }
    }
  }
  const strict = options.strict ?? process.env.NODE_ENV !== 'production'
  if (strict && layoutErrors.length) {
    throw new Error(`Invalid contract style layout: ${layoutErrors.join('; ')}`)
  }
  return { body, consumed, diagnostics }
}

export function localizeStyleContractPanel(nodes: SchemaObject[], translate: TranslateFn): SchemaObject[] {
  registerStyleContractLocales()
  if (!Array.isArray(nodes)) return []
  return nodes.map((node) => {
    const next: SchemaObject = { ...node }
    if (next.__editorStyleGroup === true && typeof next.__editorLabelKey === 'string') {
      next.title = translate(next.__editorLabelKey)
    }
    if (next.__editorStyleFields === true) {
      if (typeof next.__editorStateLabelKey === 'string') {
        next.stateLabel = translate(next.__editorStateLabelKey)
      }
      if (Array.isArray(next.stateOptions)) {
        next.stateOptions = (next.stateOptions as SchemaObject[]).map((item) => {
          const opt = { ...item }
          if (typeof opt.__editorLabelKey === 'string' && opt.__editorLabelKey) opt.label = translate(opt.__editorLabelKey)
          return opt
        })
      }
      if (Array.isArray(next.fieldConfigs)) {
        next.fieldConfigs = (next.fieldConfigs as SchemaObject[]).map((item) => {
          const cfg = { ...item }
          if (typeof cfg.__editorLabelKey === 'string' && cfg.__editorLabelKey) cfg.label = translate(cfg.__editorLabelKey)
          return cfg
        })
      }
    }
    if (next.__editorStyleSelectorField === true && typeof next.__editorLabelKey === 'string') {
      next.label = translate(next.__editorLabelKey)
    }
    if (Array.isArray(next.body)) next.body = localizeStyleContractPanel(next.body as SchemaObject[], translate)
    if (Array.isArray(next.tabs)) {
      next.tabs = (next.tabs as SchemaObject[]).map((tab) => ({
        ...tab,
        ...(Array.isArray(tab.body) ? { body: localizeStyleContractPanel(tab.body as SchemaObject[], translate) } : {}),
      }))
    }
    return next
  })
}
