<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  filterTpl,
  isApiOutdated,
  isEffectiveApi,
  requestApi,
  useData,
  useEnv,
  useRendererApi,
  useScope,
  useScoped,
  wizardFinishLabel,
  wizardHasCustomActions,
  wizardJumpable,
  wizardMode,
  wizardShowPrev,
  wizardStartIndex,
  wizardStepTitle,
  wizardSteps,
  type PlainObject,
  type SchemaCollection,
  type SchemaObject,
  type VamisEvent,
  resolveClassName,
} from '@maxid-open/vamis-core'
import { Button, VamisIcon } from '@maxid-open/vamis-ui'
import { provideWizardGate } from '../wizardGate'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { WIZARD_RUNTIME_LOCALES } from './Wizard.locale'

registerComponentRuntimeLocales(WIZARD_RUNTIME_LOCALES)

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, unknown>
}>()
const env = useEnv()
const parentData = useData()
const scope = useScope()
const rendererApi = useRendererApi()
const scoped = useScoped()
const gate = provideWizardGate()
const steps = computed(() => wizardSteps(props.schema))
const mode = computed(() => wizardMode(props.schema))
const index = ref(wizardStartIndex(props.schema, parentData.value))
const completeStep = ref(index.value)
const saving = ref(false)
const initializing = ref(false)
let initSeq = 0
let wizardUidSeqCounter = 0
const uidSeed = () => {
  wizardUidSeqCounter += 1
  return `vamis-wizard-${Date.now().toString(36)}-${wizardUidSeqCounter}`
}
const wizardUid = uidSeed()
let disposed = false

const current = computed(() => steps.value[index.value] || {})
const currentStep = computed(() => index.value + 1)
const extra = computed(() => ({ currentStep: currentStep.value }))
const formSchema = computed<SchemaObject>(() => {
  // Amis Wizard 把 step 其余字段（mode / horizontal / initApi / initFetch…）原样交给 Form，
  // 仅接管 api（由 Wizard 提交）与 actions（Wizard footer 单独渲染）。
  const {
    title: _title,
    actions: _actions,
    api: _api,
    jumpable: _jumpable,
    jumpableOn: _jumpableOn,
    ...rest
  } = current.value as Record<string, unknown>
  return {
    ...rest,
    type: 'form',
    wrapWithPanel: false,
    title: false,
    actions: [],
    mode: current.value.mode,
    body: current.value.body as SchemaCollection | undefined,
  }
})
const customActions = computed(() =>
  wizardHasCustomActions(current.value) ? asArray(current.value.actions as SchemaObject[]) : [],
)
function runtimeText(suffix: string, values?: Record<string, unknown>, fallbackKey?: string, fallback?: string): string {
  return translateComponentRuntime(env, `Wizard.runtime.${suffix}`, {
    ...(values ? { data: values } : {}),
    ...(fallbackKey ? { fallbackKey } : {}),
    ...(fallback !== undefined ? { fallback } : {}),
  })
}
const prevText = computed(() => {
  const raw = props.schema.actionPrevLabel
  return typeof raw === 'string' && raw ? raw : runtimeText('prev')
})
const nextText = computed(() => {
  const currentStepSchema = steps.value[index.value] as Record<string, unknown> | undefined
  const nextStep = steps.value[index.value + 1]
  if (!nextStep) {
    const raw = props.schema.actionFinishLabel
    return typeof raw === 'string' && raw ? raw : runtimeText('finish')
  }
  const hasStepApi = !!currentStepSchema?.api
  const raw = hasStepApi ? props.schema.actionNextSaveLabel : props.schema.actionNextLabel
  if (typeof raw === 'string' && raw) return raw
  return runtimeText(hasStepApi ? 'nextSave' : 'next')
})
function stepTitle(step: unknown, i: number): string {
  const rec = step && typeof step === 'object' && !Array.isArray(step)
    ? step as Record<string, unknown>
    : {}
  const title = rec.title ?? rec.label
  if (title == null || title === false) return runtimeText('step', { index: i + 1 })
  return wizardStepTitle(step, i)
}
const prevCanJump = computed(
  () =>
    index.value > 0 &&
    wizardJumpable(steps.value[index.value - 1], index.value - 1, currentStep.value, parentData.value),
)
const hasInitApi = computed(() =>
  isEffectiveApi(
    props.schema.initApi as never,
    parentData.value,
    props.schema.initFetch === false ? false : undefined,
    typeof props.schema.initFetchOn === 'string' ? props.schema.initFetchOn : undefined,
  ),
)
if (hasInitApi.value) initializing.value = true
const wrapWithPanel = computed(() => props.schema.wrapWithPanel !== false)

function stepState(i: number): 'wait' | 'process' | 'finish' {
  if (i < index.value) return 'finish'
  if (i === index.value) return 'process'
  return 'wait'
}

/* ------------------------------------------------------------------ events */

async function dispatchWizardEvent(
  name: string,
  payload?: unknown,
): Promise<VamisEvent | undefined> {
  return rendererApi?.dispatch(name, payload)
}

/* ------------------------------------------------------------------ data */

function mergeThroughForm(values: Record<string, unknown>, replace = false) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return
  // Amis Wizard setData：写 wizard store，并让当前步骤 Form 展示新值。
  gate.getForm()?.setData?.(values, replace)
  scope.value?.merge(values, replace ? 'override' : 'merge', 'action')
}

function mergeFormValues(values: Record<string, unknown>) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return
  scope.value?.merge(values, 'merge', 'input')
}

let changePending = false
async function onFormValues(values: Record<string, unknown>) {
  if (!values || typeof values !== 'object') return
  const own = scope.value?.data || {}
  let changed = false
  for (const [key, value] of Object.entries(values)) {
    if (key.startsWith('__')) continue
    if (!Object.is((own as PlainObject)[key], value)) {
      changed = true
      break
    }
  }
  if (!changed || changePending) return
  changePending = true
  try {
    const merged = { ...parentData.value, ...values }
    const event = await dispatchWizardEvent('change', merged)
    if (event?.prevented) return
    mergeFormValues(values)
  } finally {
    changePending = false
  }
}
gate.setValuesHandler((values) => {
  void onFormValues(values)
})

/* ------------------------------------------------------------------ step flow */

async function validateCurrentStep(): Promise<boolean> {
  const form = gate.getForm()
  try {
    if (form?.validateAsync) {
      if (await form.validateAsync()) return true
    } else if (form?.validate) {
      if (form.validate()) return true
    } else if (gate.validateCurrent()) {
      return true
    }
  } catch {
    /* 校验异常按未通过处理 */
  }
  env.notify('error', runtimeText('validateFailed', undefined, 'Form.validateFailed', '请先完成当前步骤的校验'))
  return false
}

async function gotoStep(target: number) {
  const total = steps.value.length
  if (!total) return
  const next = Math.max(1, Math.min(total, Math.floor(Number(target) || 1)))
  if (next === currentStep.value) return
  const event = await dispatchWizardEvent('stepChange', { step: next })
  if (event?.prevented) return
  index.value = next - 1
  completeStep.value = Math.max(completeStep.value, next - 1)
}

function jumpable(step: unknown, i: number) {
  return wizardJumpable(step, i, currentStep.value, parentData.value)
}

function jumpToStep(i: number) {
  if (!jumpable(steps.value[i], i)) return
  void gotoStep(i + 1)
}

async function prev() {
  if (!wizardShowPrev(index.value)) return
  await gotoStep(currentStep.value - 1)
}

function formValues(): Record<string, unknown> {
  const form = gate.getForm()
  return form?.getData ? { ...form.getData() } : {}
}

function applyStepErrors(payload: unknown) {
  if (!payload || typeof payload !== 'object') return
  const errors = (payload as PlainObject).errors
  if (errors) gate.getForm()?.setErrors?.(errors)
}

function apiMessagesOf(api: unknown): PlainObject {
  if (!api || typeof api !== 'object') return {}
  const messages = (api as PlainObject).messages
  return messages && typeof messages === 'object' && !Array.isArray(messages)
    ? (messages as PlainObject)
    : {}
}

function apiSilent(api: unknown): boolean {
  return !!(api && typeof api === 'object' && (api as PlainObject).silent)
}

function apiSuccessMessage(api: unknown, payload: PlainObject): string {
  const messages = apiMessagesOf(api)
  const raw = messages.success ?? (payload as PlainObject).msg
  const data = (payload as PlainObject).data
  return raw == null || raw === ''
    ? ''
    : filterTpl(String(raw), data && typeof data === 'object' ? (data as PlainObject) : {})
}

function apiFailMessage(api: unknown, payload: PlainObject): string {
  const messages = apiMessagesOf(api)
  const raw = messages.failed ?? (payload as PlainObject).msg
  const data = (payload as PlainObject).data
  const text =
    raw == null || raw === ''
      ? runtimeText('saveFailed', undefined, 'Form.saveFailed', '保存失败')
      : filterTpl(String(raw), data && typeof data === 'object' ? (data as PlainObject) : {})
  return text
}

/** 分步提交：校验当前步 → step.api（无 api 直接下一步）→ stepSubmitSucc/Fail → 下一步或最终提交。 */
async function submitStep(action: Record<string, unknown> = {}) {
  if (saving.value || initializing.value) return
  if (!(await validateCurrentStep())) return
  const values = formValues()
  mergeFormValues(values)
  const mergedData: PlainObject = { ...parentData.value, ...values }
  if (currentStep.value < steps.value.length) {
    const step = current.value
    const api = action.api || step.api
    if (api && isEffectiveApi(api as never, mergedData)) {
      saving.value = true
      try {
        const result = await requestApi(
          api as never,
          { env, data: mergedData, reason: 'submit' },
          { defaultMethod: 'post', autoAppend: true },
        )
        if (disposed || result.skipped) return
        if (!result.ok) {
          applyStepErrors(result.payload)
          await dispatchWizardEvent('stepSubmitFail', { error: result.payload })
          if (!apiSilent(api)) env.notify('error', apiFailMessage(api, result.payload as PlainObject))
          return
        }
        if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
          mergeThroughForm(
            { ...(result.data as PlainObject) },
            result.replaceData,
          )
        }
        await dispatchWizardEvent('stepSubmitSucc')
        const successMsg = apiSuccessMessage(api, result.payload as PlainObject)
        if (successMsg) env.notify('success', successMsg)
        const returned = result.data && typeof result.data === 'object'
          ? Number((result.data as PlainObject).step)
          : NaN
        await gotoStep(
          Number.isFinite(returned) && returned > 0 ? returned : currentStep.value + 1,
        )
      } catch (error) {
        await dispatchWizardEvent('stepSubmitFail', { error })
        env.notify('error', error instanceof Error ? error.message : runtimeText('submitFailed'))
      } finally {
        saving.value = false
      }
    } else {
      await gotoStep(currentStep.value + 1)
    }
    return
  }
  await finalSubmit(values, action)
}

async function afterFinish(
  redirect: unknown,
  reload: unknown,
  data: PlainObject,
) {
  const dest = redirect ? filterTpl(String(redirect), data) : ''
  if (dest) {
    env.jumpTo(dest)
    return
  }
  if (reload) {
    const target = filterTpl(String(reload), data)
    if (target === 'window') {
      if (typeof window !== 'undefined') window.location.reload()
    } else {
      await scoped?.reload(target, data)
    }
  }
}

/** 最终提交：finished → target / api / 本地完成 → submitSucc / submitFail → redirect / reload。 */
async function finalSubmit(
  values: Record<string, unknown> = {},
  action: Record<string, unknown> = {},
) {
  if (saving.value || initializing.value) return
  const mergedData: PlainObject = { ...parentData.value, ...values }
  const finished = await dispatchWizardEvent('finished', mergedData)
  if (finished?.prevented) return
  mergeFormValues(values)
  const step = current.value
  const target = action.target || step.target || props.schema.target
  const api = action.api || step.api || props.schema.api
  const redirect = action.redirect || step.redirect || props.schema.redirect
  const reload = action.reload || step.reload || props.schema.reload
  completeStep.value = steps.value.length
  if (target) {
    const targetName = filterTpl(String(target), mergedData)
    await scoped?.reload(targetName, mergedData)
    return
  }
  if (api && isEffectiveApi(api as never, mergedData)) {
    saving.value = true
    try {
      const result = await requestApi(
        api as never,
        { env, data: mergedData, reason: 'submit' },
        { defaultMethod: 'post', autoAppend: true },
      )
      if (disposed || result.skipped) return
      if (!result.ok) {
        await dispatchWizardEvent('submitFail', { error: result.payload })
        if (!apiSilent(api)) env.notify('error', apiFailMessage(api, result.payload as PlainObject))
        return
      }
      if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
        mergeThroughForm(
          { ...(result.data as PlainObject) },
          result.replaceData,
        )
      }
      await dispatchWizardEvent('submitSucc', { result: result.data })
      const successMsg = apiSuccessMessage(api, result.payload as PlainObject)
      if (successMsg) env.notify('success', successMsg)
      const returned = result.data && typeof result.data === 'object'
        ? Number((result.data as PlainObject).step)
        : NaN
      if (Number.isFinite(returned) && returned > 0) {
        await gotoStep(returned)
        return
      }
      await afterFinish(redirect, reload, parentData.value)
    } catch (error) {
      await dispatchWizardEvent('submitFail', { error })
      env.notify('error', error instanceof Error ? error.message : runtimeText('submitFailed'))
    } finally {
      saving.value = false
    }
    return
  }
  await afterFinish(redirect, reload, parentData.value)
}

/* ------------------------------------------------------------------ initApi */

function initApiEffective(): boolean {
  return isEffectiveApi(
    props.schema.initApi as never,
    parentData.value,
    props.schema.initFetch === false ? false : undefined,
    typeof props.schema.initFetchOn === 'string' ? props.schema.initFetchOn : undefined,
  )
}

async function runInit(trigger: 'init' | 'reload') {
  if (trigger === 'init') {
    if (!initApiEffective()) {
      index.value = wizardStartIndex(props.schema, parentData.value)
      initializing.value = false
      return
    }
  } else if (!initApiEffective()) {
    return
  }
  const seq = ++initSeq
  if (trigger === 'init') initializing.value = true
  try {
    const result = await requestApi(
      props.schema.initApi as never,
      { env, data: parentData.value, reason: trigger === 'init' ? 'init' : 'reload' },
      { autoAppend: true },
    )
    if (disposed || seq !== initSeq) return
    if (result.skipped) return
    let responseData: unknown = result.payload
    let responseStatus = Number((result.payload as PlainObject)?.status ?? (result.ok ? 0 : 1))
    const responseMsg = String((result.payload as PlainObject)?.msg ?? '')
    if (result.ok) {
      if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
        scope.value?.merge(
          result.data as PlainObject,
          result.replaceData ? 'override' : 'merge',
          'api',
        )
      }
      responseData = { ...parentData.value }
      if (Number.isNaN(responseStatus)) responseStatus = 0
    } else {
      const message = String((result.payload as PlainObject)?.msg || '')
      if (message) env.notify('error', message)
    }
    await dispatchWizardEvent('inited', {
      ...(scope.value?.data || {}),
      responseData,
      responseStatus,
      responseMsg,
    })
    // Amis：initApi 返回数字（或纯数字字符串）step 决定当前步；否则 startStep 用合并后的数据求值。
    const rawStep = result.ok && result.data && typeof result.data === 'object'
      ? (result.data as PlainObject).step
      : undefined
    const stepNum =
      typeof rawStep === 'number' || (typeof rawStep === 'string' && /^\d+$/.test(rawStep))
        ? Number(rawStep)
        : NaN
    const total = steps.value.length
    if (Number.isFinite(stepNum)) {
      index.value = Math.min(Math.max(0, total - 1), Math.max(0, stepNum - 1))
    } else if (trigger === 'init') {
      index.value = wizardStartIndex(props.schema, parentData.value)
    } else {
      index.value = 0
    }
    completeStep.value = Math.min(completeStep.value, index.value)
  } catch (error) {
    if (disposed || seq !== initSeq) return
    await dispatchWizardEvent('inited', {
      ...(scope.value?.data || {}),
      responseData: error,
      responseStatus: 1,
      responseMsg: error instanceof Error ? error.message : String(error),
    })
    if (!props.schema.initApi || !(props.schema.initApi as PlainObject).silent) {
      env.notify('error', error instanceof Error ? error.message : runtimeText('initFailed'))
    }
  } finally {
    if (trigger === 'init' && seq === initSeq) initializing.value = false
  }
}

async function reloadWizard(extraData?: PlainObject, replace = false) {
  if (extraData && typeof extraData === 'object' && !Array.isArray(extraData)) {
    mergeThroughForm(extraData, replace)
  }
  // Amis reload：只在第 1 步调用 initApi；其它步骤仅返回当前数据。
  if (currentStep.value === 1) await runInit('reload')
}

const wizardApiBase = {
  reload: (extraData?: PlainObject, replace?: boolean) => reloadWizard(extraData, replace),
  setData: (values: PlainObject, replace?: boolean) => mergeThroughForm(values, replace),
  getData: () => ({ ...(scope.value?.data || {}) }),
  submit: async () => {
    const values = formValues()
    await finalSubmit(values, {})
    return true
  },
  doAction: async (raw: unknown, actionDataArg?: PlainObject) => {
    const action = (raw && typeof raw === 'object' ? raw : {}) as PlainObject
    const type = String(
      action.actionType || (action.type === 'submit' ? 'step-submit' : action.type || ''),
    )
    if (type === 'next' || type === 'step-submit') {
      await submitStep(action)
    } else if (type === 'submit') {
      await finalSubmit(formValues(), action)
    } else if (type === 'prev') {
      await gotoStep(currentStep.value - 1)
    } else if (type === 'goto-step') {
      const args = (action.args && typeof action.args === 'object' ? action.args : {}) as PlainObject
      const rawStep = actionDataArg?.step ?? args.step ?? action.step
      const target = Number(rawStep)
      if (Number.isFinite(target)) await gotoStep(target)
    } else if (type === 'reset') {
      gate.getForm()?.reset?.()
    } else if (type === 'reload') {
      await reloadWizard()
    } else if (type === 'setValue') {
      const args = (action.args && typeof action.args === 'object' ? action.args : {}) as PlainObject
      const values = (args.value ?? action.value) as PlainObject
      if (values && typeof values === 'object' && !Array.isArray(values)) {
        mergeThroughForm(values, action.dataMergeMode === 'override' || args.replace === true)
      }
    }
  },
}

const registrations: Array<Record<string, unknown>> = [
  { ...wizardApiBase, id: wizardUid, name: wizardUid },
]
const realName = typeof props.schema.name === 'string' && props.schema.name ? props.schema.name : ''
const realId = props.schema.id != null && props.schema.id !== '' ? String(props.schema.id) : ''
if (realName || realId) {
  registrations.push({
    ...wizardApiBase,
    name: realName || realId,
    id: realId || realName,
  })
}
for (const api of registrations) scoped?.register(api as never)
onBeforeUnmount(() => {
  for (const api of registrations) scoped?.unregister(api as never)
})

/* ------------------------------------------------------------------ actions / template */

const WIZARD_ACTIONS = new Set([
  'next',
  'prev',
  'goto-step',
  'step-submit',
  'submit',
  'reset',
  'reload',
  'setValue',
])

function actionSchema(node: unknown): SchemaObject {
  if (!node || typeof node !== 'object') return node as SchemaObject
  const rec = node as SchemaObject
  let next: SchemaObject = { ...rec }
  if (!next.actionType && next.type === 'submit') {
    next = { ...next, actionType: 'step-submit' }
  }
  const actionType = String(next.actionType || '')
  if (
    WIZARD_ACTIONS.has(actionType) &&
    !next.componentId &&
    !next.componentName &&
    !next.target
  ) {
    next = { ...next, componentId: wizardUid }
  }
  if (actionType === 'prev' && !prevCanJump.value) {
    next = { ...next, disabled: true }
  }
  if (saving.value && (actionType === 'next' || actionType === 'step-submit' || actionType === 'submit')) {
    next = { ...next, disabled: true }
  }
  const extraClass = resolveClassName(props.schema.actionClassName, parentData.value)
  if (extraClass) {
    const own = resolveClassName(next.className, parentData.value)
    next = { ...next, className: [own, extraClass].filter(Boolean).join(' ') }
  }
  return next
}

function onNext() {
  void submitStep({ type: 'button', actionType: 'next' })
}

onMounted(async () => {
  if (initApiEffective()) {
    initializing.value = true
    await runInit('init')
  } else {
    initializing.value = false
  }
})

watch(
  [() => props.schema.initApi, () => parentData.value],
  ([nextApi, nextData], [prevApi, prevData]) => {
    if (disposed || initializing.value) return
    if (isApiOutdated(prevApi as never, nextApi as never, prevData || {}, nextData || {})) {
      void runInit('reload')
    }
  },
)

onBeforeUnmount(() => {
  disposed = true
  initSeq += 1
  gate.setValuesHandler(undefined)
})
</script>

<template>
  <div
    data-vamis-wizard
    class="vamis-wizard"
    :class="[
      mode === 'vertical' ? 'vamis-wizard--vertical' : '',
      wrapWithPanel ? '' : 'vamis-wizard--bare',
      resolveClassName(schema.className, parentData),
    ]"
  >
    <div
      class="vamis-wizard__steps"
      :class="resolveClassName(schema.stepsClassName, parentData)"
    >
      <ul
        class="vamis-steps"
        :class="mode === 'vertical' ? 'vamis-steps--vertical' : 'vamis-steps--horizontal'"
      >
        <li
          v-for="(step, i) in steps"
          :key="i"
          class="vamis-steps__item"
          :class="[
            `is-${stepState(i)}`,
            {
              'is-clickable': i !== index && jumpable(step, i),
            },
            resolveClassName(schema.stepClassName, parentData),
          ]"
          @click="i !== index && jumpable(step, i) ? jumpToStep(i) : undefined"
        >
          <div class="vamis-steps__container">
            <div class="vamis-steps__tail"></div>
            <div class="vamis-steps__icon-wrap" :class="{ 'is-success': i < index }">
              <span class="vamis-steps__icon">
                <VamisIcon v-if="i < index" name="check" class="vamis-steps__icon-svg" />
                <template v-else>{{ i + 1 }}</template>
              </span>
            </div>
            <div class="vamis-steps__wrapper">
              <div class="vamis-steps__body">
                <div class="vamis-steps__title" :class="i < index ? 'is-success' : ''">
                  <span class="vamis-steps__ell" :title="stepTitle(step, i)">{{ stepTitle(step, i) }}</span>
                </div>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </div>
    <div class="vamis-wizard__body" :class="resolveClassName(schema.bodyClassName, parentData)">
      <div class="min-w-0">
        <div v-if="initializing" class="vamis-wizard__loading">{{ env.translate('loading') }}</div>
        <SchemaRenderer v-else :schema="formSchema" :extra-data="extra" />
      </div>
    </div>
    <div
      v-if="customActions.length || !wizardHasCustomActions(current)"
      class="vamis-wizard__footer"
        :class="resolveClassName(schema.footerClassName, parentData)"
      >
        <template v-if="customActions.length">
        <SchemaRenderer
          v-for="(node, i) in customActions"
          :key="`${index}-a-${i}`"
          :schema="actionSchema(node)"
          :extra-data="extra"
        />
        </template>
        <template v-else>
        <Button
          v-if="wizardShowPrev(index)"
          type="button"
          variant="outline"
          :disabled="saving || !prevCanJump"
          :class="resolveClassName(schema.actionClassName, parentData)"
          @click="prev"
        >{{ prevText }}</Button>
        <Button
          type="button"
          :disabled="saving"
          :class="resolveClassName(schema.actionClassName, parentData)"
          @click="onNext"
        >{{ nextText }}</Button>
        </template>
      </div>
  </div>
</template>
