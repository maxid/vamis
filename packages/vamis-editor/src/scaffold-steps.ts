import type { InjectionKey } from 'vue'
import {
  cloneSchema,
  getByPath,
  isVisible,
  setByPathCopy,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import type { ScaffoldForm, ScaffoldStep } from './plugin'

export type ScaffoldFooterAction = 'skip' | 'prev' | 'next' | 'confirm' | 'cancel'

export interface ScaffoldWizardState {
  step: number
  values: Record<string, unknown>
}

export interface ScaffoldStepValidation {
  ok: boolean
  errors: Array<{ name: string; label: string; message: string }>
}

export const SCAFFOLD_FETCHER_KEY: InjectionKey<() => RendererEnv['fetcher']> = Symbol(
  'vamis-scaffold-fetcher',
)

export const SCAFFOLD_FOOTER_LABELS: Record<ScaffoldFooterAction, string> = {
  skip: '跳过向导',
  prev: '上一步',
  next: '下一步',
  confirm: '确认',
  cancel: '取消',
}

export function scaffoldSteps(form: ScaffoldForm | null | undefined): ScaffoldStep[] {
  if (!form?.stepsBody) return []
  if (Array.isArray(form.steps) && form.steps.length) {
    return form.steps.map((step) => ({ title: String(step.title || ''), body: step.body || [] }))
  }
  return (form.body || [])
    .filter((item) => item && typeof item === 'object' && !item.type && item.title && Array.isArray(item.body))
    .map((item) => ({ title: String(item.title), body: (item.body || []) as SchemaObject[] }))
}

export function createScaffoldWizardState(
  form: ScaffoldForm,
  schema: SchemaObject,
): ScaffoldWizardState {
  const raw = form.pipeIn ? form.pipeIn(cloneSchema(schema)) : cloneSchema(schema)
  return { step: 0, values: cloneSchema(raw) }
}

export function scaffoldCurrentStepNodes(
  form: ScaffoldForm | null | undefined,
  step: number,
): SchemaObject[] {
  if (!form) return []
  const steps = scaffoldSteps(form)
  if (form.stepsBody && steps.length) {
    const clamped = Math.min(steps.length - 1, Math.max(0, step))
    return steps[clamped]?.body || []
  }
  return form.body || form.controls || []
}

export function scaffoldFooterActions(
  form: ScaffoldForm | null | undefined,
  step: number,
): ScaffoldFooterAction[] {
  const steps = scaffoldSteps(form)
  if (!form?.stepsBody || !steps.length) return ['confirm', 'cancel']
  const isFirst = step <= 0
  const isLast = step >= steps.length - 1
  if (isFirst && isLast) {
    return [...(form.canSkip ? (['skip'] as const) : []), 'confirm', 'cancel']
  }
  if (isFirst) {
    return [...(form.canSkip ? (['skip'] as const) : []), 'next', 'cancel']
  }
  if (isLast) return ['prev', 'confirm', 'cancel']
  return ['prev', 'next', 'cancel']
}

function isContainerFieldType(type: unknown): boolean {
  return [
    'collapse',
    'collapse-group',
    'tabs',
    'tab',
    'group',
    'panel',
    'fieldset',
    'container',
    'wrapper',
    'grid',
    'row',
    'col',
  ].includes(String(type || ''))
}

function isEmptyFieldValue(value: unknown): boolean {
  if (value == null) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

function collectRequiredFieldNodes(
  nodes: SchemaObject[],
  values: Record<string, unknown>,
  result: SchemaObject[] = [],
): SchemaObject[] {
  for (const node of nodes || []) {
    if (!node || typeof node !== 'object') continue
    if (!isVisible(node, values)) continue
    const isLeaf = !!node.name && !isContainerFieldType(node.type) && node.panelCustomControl !== true
    if (isLeaf && (node.isRequired === true || node.required === true)) result.push(node)
    for (const key of ['body', 'controls', 'children'] as const) {
      if (Array.isArray(node[key])) {
        collectRequiredFieldNodes(node[key] as SchemaObject[], values, result)
      }
    }
    if (Array.isArray(node.tabs)) {
      for (const tab of node.tabs) {
        if (tab && typeof tab === 'object' && Array.isArray(tab.body)) {
          collectRequiredFieldNodes(tab.body as SchemaObject[], values, result)
        }
      }
    }
  }
  return result
}

export function validateScaffoldStep(
  form: ScaffoldForm | null | undefined,
  step: number,
  values: Record<string, unknown>,
): ScaffoldStepValidation {
  const nodes = scaffoldCurrentStepNodes(form, step)
  const errors: Array<{ name: string; label: string; message: string }> = []
  for (const field of collectRequiredFieldNodes(nodes, values)) {
    const name = String(field.name)
    if (isEmptyFieldValue(getByPath(values, name))) {
      const label = String(field.label || name)
      errors.push({ name, label, message: `${label}不能为空` })
    }
  }
  return { ok: errors.length === 0, errors }
}

export function goToNextScaffoldStep(
  form: ScaffoldForm,
  state: ScaffoldWizardState,
): { state: ScaffoldWizardState; validation: ScaffoldStepValidation } {
  const steps = scaffoldSteps(form)
  const validation = validateScaffoldStep(form, state.step, state.values)
  if (!validation.ok || state.step >= steps.length - 1) {
    return { state, validation }
  }
  return {
    state: { step: state.step + 1, values: { ...state.values } },
    validation,
  }
}

export function goToPrevScaffoldStep(
  form: ScaffoldForm,
  state: ScaffoldWizardState,
): ScaffoldWizardState {
  const steps = scaffoldSteps(form)
  if (!form.stepsBody || steps.length <= 1 || state.step <= 0) return state
  return { step: state.step - 1, values: { ...state.values } }
}

export function patchScaffoldWizardValues(
  values: Record<string, unknown>,
  field: string,
  value: unknown,
): Record<string, unknown> {
  return setByPathCopy(values, field, value)
}

/** 确认/跳过时交给 completeScaffold 的值：深拷贝并去掉 __step 等纯 UI 临时键。 */
export function cleanScaffoldSubmitValues(
  values: Record<string, unknown>,
): Record<string, unknown> {
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(values)) {
    if (key === '__step' || key.startsWith('__')) continue
    next[key] = cloneSchema(value)
  }
  return next
}
