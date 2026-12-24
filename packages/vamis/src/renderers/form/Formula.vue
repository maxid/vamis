<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { tryEvalFormula, tryEvalValue, useEnv, useScoped, type ExprEvalOptions, type SchemaObject } from '@maxid-open/vamis-core'
import { Input } from '@maxid-open/vamis-ui'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import { useData } from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const scoped = useScoped()
const env = useEnv()
const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const applying = ref(false)

type FormulaState = { ok: boolean; value: string | number }
type ApplyMode = 'init' | 'auto' | 'action'

function formulaOptions(): ExprEvalOptions {
  return { env, path: String(props.schema.id || props.schema.name || 'formula') }
}

function formulaContext(): Record<string, unknown> {
  return { ...data.value, ...(form?.store.data || {}) }
}

function evaluateFormula(): FormulaState {
  const formula = String(props.schema.formula || props.schema.value || '')
  if (!formula) return { ok: true, value: '' }
  const ctx = formulaContext()
  // 统一表达式层（D2）：整串 / 混合 `${...}` 走模板求值，裸公式走表达式求值。
  const outcome = formula.includes('${')
    ? tryEvalValue(formula, ctx, formulaOptions())
    : tryEvalFormula(formula, ctx, formulaOptions())
  if (!outcome.ok) return { ok: false, value: '' }
  let value = outcome.value
  // 两边都空时公式引擎是 NaN；Amis evalJS 缺变量抛错后留下 schema value 0。
  if (typeof value === 'number' && Number.isNaN(value)) value = 0
  if (typeof value === 'number' || typeof value === 'string') return { ok: true, value }
  return { ok: true, value: value == null ? '' : String(value) }
}

const evaluated = computed(evaluateFormula)
const result = computed((): string | number => evaluated.value.value)

function conditionMet(ctx: Record<string, unknown>): boolean {
  const condition = props.schema.condition
  if (typeof condition !== 'string' || !condition) return true
  const outcome = condition.includes('${') || condition.includes('<%')
    ? tryEvalValue(condition, ctx, formulaOptions())
    : tryEvalFormula(condition, ctx, formulaOptions())
  // 条件求值失败按 Amis evalJS 返回 null 处理：不应用，错误已进诊断。
  return outcome.ok ? !!outcome.value : false
}

function apply(mode: ApplyMode = 'auto') {
  if (!name.value || !form || applying.value || props.disabled) return
  const ctx = formulaContext()
  if (!conditionMet(ctx)) return
  const current = evaluated.value
  // Amis initSet: evalJS 抛错返回 null 时不 setPrinstineValue（保留初始值）；
  // autoSet / doAction 的 onChange(result ?? '') 才清成空串。
  if (!current.ok && mode === 'init') return
  applying.value = true
  try {
    fieldApi.setValue(name.value, current.ok ? current.value : '', 'formula')
  } finally {
    applying.value = false
  }
}

let stopWatch: (() => void) | undefined
onMounted(() => {
  if (!name.value || !form) return
  if (props.schema.initSet !== false) apply('init')
  if (props.schema.autoSet !== false) {
    stopWatch = watch(
      () => [form.store.data, data.value] as const,
      () => apply('auto'),
      { deep: true },
    )
  }
})
onBeforeUnmount(() => stopWatch?.())
const formulaApi = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  getData: () => ({ value: result.value }),
  setData(values: Record<string, unknown>) {
    if (values && 'value' in values && name.value) fieldApi.setValue(name.value, values.value)
  },
  async doAction() {
    // 对齐 Amis Formula.doAction：target 到本组件的动作一律重新计算并写值。
    apply('action')
  },
}
scoped?.register(formulaApi as never)
onBeforeUnmount(() => scoped?.unregister(formulaApi as never))
</script>

<template>
  <FormItem v-if="schema.type === 'input-formula'" :schema="schema">
    <Input :model-value="result" :disabled="disabled" readonly />
  </FormItem>
</template>
