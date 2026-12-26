import type { SchemaObject, TranslateFn } from '@maxid-open/vamis-core'

export const REMARK_PLACEMENTS = [
  { label: '上', value: 'top' },
  { label: '下', value: 'bottom' },
  { label: '左', value: 'left' },
  { label: '右', value: 'right' },
] as const

export const REMARK_TRIGGER_OPTIONS = [
  { label: '鼠标悬停', value: 'hover' },
  { label: '点击', value: 'click' },
] as const

export const REMARK_COMMON_ICONS = [
  'fa fa-question-circle',
  'fa fa-info-circle',
  'fa fa-exclamation-circle',
  'fa fa-exclamation-triangle',
  'fa fa-check-circle',
  'fa fa-times-circle',
  'fa fa-star',
  'fa fa-lightbulb',
] as const

export const REMARK_SWITCH_DEFAULT_DATA: Readonly<Record<string, unknown>> = {
  icon: 'fa fa-question-circle',
  trigger: ['hover'],
  className: 'Remark--warning',
  placement: 'top',
}

const PLACEMENT_VALUES = new Set<string>(REMARK_PLACEMENTS.map((item) => item.value))

export interface RemarkDialogDraft {
  title: string
  content: string
  placement: string
  icon: string
  className: string
  trigger: string[]
  rootClose: boolean
}

function asPlainRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function textOrEmpty(value: unknown): string {
  if (value == null || value === false || typeof value === 'object') return ''
  return String(value)
}

export function isRemarkSwitchChecked(value: unknown): boolean {
  return value != null && value !== false
}

export function defaultRemarkValue(): Record<string, unknown> {
  return {
    icon: REMARK_SWITCH_DEFAULT_DATA.icon,
    trigger: ['hover'],
    className: REMARK_SWITCH_DEFAULT_DATA.className,
    placement: REMARK_SWITCH_DEFAULT_DATA.placement,
  }
}

export function remarkSwitchWriteValue(current: unknown, nextChecked: boolean): unknown {
  if (!nextChecked) return undefined
  const existing = asPlainRecord(current)
  return existing ? { ...existing } : defaultRemarkValue()
}

export function normalizeRemarkTrigger(value: unknown): string[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  const cleaned = list.map((item) => String(item).trim()).filter(Boolean)
  return cleaned.length ? Array.from(new Set(cleaned)) : ['hover']
}

const PLACEMENT_LABEL_KEYS: Record<string, string> = {
  top: 'Editor.remark.placementTop',
  bottom: 'Editor.remark.placementBottom',
  left: 'Editor.remark.placementLeft',
  right: 'Editor.remark.placementRight',
}

const TRIGGER_LABEL_KEYS: Record<string, string> = {
  hover: 'Editor.remark.triggerHover',
  click: 'Editor.remark.triggerClick',
}

export function localizeRemarkPlacements(translate: TranslateFn): Array<{ label: string; value: string }> {
  return REMARK_PLACEMENTS.map((opt) => ({ label: translate(PLACEMENT_LABEL_KEYS[opt.value]), value: opt.value }))
}

export function localizeRemarkTriggerOptions(translate: TranslateFn): Array<{ label: string; value: string }> {
  return REMARK_TRIGGER_OPTIONS.map((opt) => ({ label: translate(TRIGGER_LABEL_KEYS[opt.value]), value: opt.value }))
}

export function remarkControlLabel(
  schema: SchemaObject,
  fallback?: string,
  translate?: TranslateFn,
): string {
  const titleDefault = translate ? translate('Editor.remark.labelTitle') : '标题提示'
  const controlDefault = translate ? translate('Editor.remark.labelControl') : '控件提示'
  if (typeof schema.label === 'string' && schema.label) {
    if (translate && schema.label === '标题提示') return titleDefault
    if (translate && schema.label === '控件提示') return controlDefault
    return schema.label
  }
  if (fallback) return fallback
  return schema.name === 'labelRemark' ? titleDefault : controlDefault
}

export function remarkTriggerLabel(value: string, translate?: TranslateFn): string {
  const key = TRIGGER_LABEL_KEYS[value]
  if (key && translate) return translate(key)
  return REMARK_TRIGGER_OPTIONS.find((opt) => opt.value === value)?.label || value
}

export function createRemarkDialogDraft(value: unknown): RemarkDialogDraft {
  const obj = asPlainRecord(value) || {}
  const tip = asPlainRecord(obj.tooltip) || {}
  const placement = String(obj.placement ?? tip.placement ?? '')
  return {
    title: textOrEmpty(obj.title ?? tip.title),
    content:
      typeof value === 'string'
        ? value
        : typeof obj.content === 'string'
          ? obj.content
          : textOrEmpty(obj.content) || textOrEmpty(tip.content),
    placement: PLACEMENT_VALUES.has(placement) ? placement : 'top',
    icon: obj.icon !== undefined || tip.icon !== undefined
      ? textOrEmpty(obj.icon ?? tip.icon)
      : String(REMARK_SWITCH_DEFAULT_DATA.icon),
    className: obj.className !== undefined || tip.className !== undefined
      ? textOrEmpty(obj.className ?? tip.className)
      : String(REMARK_SWITCH_DEFAULT_DATA.className),
    trigger: normalizeRemarkTrigger(obj.trigger ?? tip.trigger),
    rootClose: (obj.rootClose ?? tip.rootClose) === true,
  }
}

export function mergeRemarkDialogDraft(original: unknown, draft: RemarkDialogDraft): Record<string, unknown> {
  const source = asPlainRecord(original)
  const next: Record<string, unknown> = source
    ? { ...source }
    : typeof original === 'string' && original
      ? { content: original }
      : {}
  const placement = PLACEMENT_VALUES.has(draft.placement) ? draft.placement : 'top'
  const trigger = normalizeRemarkTrigger(draft.trigger)
  next.title = String(draft.title ?? '')
  next.content = String(draft.content ?? '')
  next.placement = placement
  next.trigger = trigger
  const icon = String(draft.icon ?? '').trim()
  if (icon) next.icon = icon
  else delete next.icon
  const className = String(draft.className ?? '').trim()
  if (className) next.className = className
  else delete next.className
  if (trigger.includes('click')) next.rootClose = draft.rootClose === true
  return next
}
