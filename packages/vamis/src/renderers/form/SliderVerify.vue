<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  buildSliderChallengeMapping,
  extractSliderVerifyValue,
  formItemStatic,
  isEffectiveApi,
  reportDiagnostic,
  requestApi,
  statusStaticOf,
  useData,
  useEnv,
  useScoped,
  type ApiObject,
  type PlainObject,
  type SchemaApi,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()

const env = useEnv()
const data = useData()
const form = useForm()
const scoped = useScoped()
const fieldApi = useFieldValue(() => props.schema)

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))

type VerifyStatus = 'pending' | 'loading' | 'verifying' | 'success' | 'failed'
const status = ref<VerifyStatus>('pending')
const statusText = ref('待验证')
const loadingChallenge = ref(false)
const offset = ref(0)
const challengeData = ref<unknown>(undefined)

let verifySeq = 0
let challengeSeq = 0
let disposed = false

function posNum(raw: unknown, fallback: number): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

const step = computed(() => posNum(props.schema.step, 4))
const maxOffset = computed(() => posNum(props.schema.maxOffset, 240))

const isStatic = computed(() =>
  formItemStatic(
    props.schema,
    data.value,
    form?.isStatic?.() === true,
    statusStaticOf(props.schema, data.value),
  ),
)
const formItemSchema = computed(() => (isStatic.value ? props.schema : { ...props.schema, static: false }))

const hardDisabled = computed(() => props.disabled || props.schema.disabled === true || isStatic.value)
const locked = computed(() => hardDisabled.value || status.value === 'success' || status.value === 'verifying')
const handleTabindex = computed(() => (hardDisabled.value ? -1 : 0))
const sliderLabel = computed(() => String(props.schema.label || '滑块验证'))
const currentValue = computed(() => (name.value ? fieldApi.getValue(name.value) : undefined))

function clampOffset(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(maxOffset.value, Math.max(0, value))
}

function clearStoredValue() {
  if (name.value) fieldApi.setValue(name.value, '')
}

async function loadChallenge(extra?: PlainObject): Promise<boolean> {
  const api = props.schema.challengeApi as SchemaApi | undefined
  const seq = ++challengeSeq
  if (!isEffectiveApi(api, data.value)) {
    if (!api) {
      reportDiagnostic(env, {
        type: 'renderer',
        message: 'slider-verify 未配置 challengeApi，无法拉取验证挑战',
        detail: { field: name.value || undefined },
      })
    }
    if (status.value !== 'failed') {
      status.value = 'pending'
      statusText.value = '待验证'
    }
    return false
  }

  const keepFailedStatus = status.value === 'failed'
  loadingChallenge.value = true
  if (!keepFailedStatus) {
    status.value = 'loading'
    statusText.value = '挑战加载中…'
  }
  try {
    const result = await requestApi(
      api,
      { env, data: { ...(data.value || {}), ...(extra || {}) }, reason: 'init' },
      { defaultMethod: 'get', autoAppend: false },
    )
    if (disposed || seq !== challengeSeq || result.skipped) return false
    if (!result.ok) {
      if (!keepFailedStatus) {
        status.value = 'failed'
        statusText.value = String(result.payload?.msg || '挑战加载失败')
      }
      return false
    }
    challengeData.value = result.data
    offset.value = 0
    // 失败后的自动刷新保留失败提示文案，避免提示一闪而过；用户再次操作时自然回到待验证状态。
    if (!keepFailedStatus) {
      status.value = 'pending'
      statusText.value = '待验证'
    }
    return true
  } catch (error) {
    if (disposed || seq !== challengeSeq) return false
    if (!keepFailedStatus) {
      status.value = 'failed'
      statusText.value = error instanceof Error ? error.message : '挑战加载失败'
    }
    return false
  } finally {
    if (seq === challengeSeq) loadingChallenge.value = false
  }
}

function moveOffset(delta: number) {
  offset.value = clampOffset(offset.value + delta)
  if (status.value === 'failed') {
    status.value = 'pending'
    statusText.value = '待验证'
  }
}

async function handleVerifyFail(message: string, diagReason?: string) {
  clearStoredValue()
  status.value = 'failed'
  statusText.value = message || '验证未通过，请重试'
  if (diagReason) {
    reportDiagnostic(env, {
      type: 'renderer',
      message: diagReason,
      detail: {
        field: name.value || undefined,
        valueField: typeof props.schema.valueField === 'string' ? props.schema.valueField : null,
      },
    })
  }
  if (props.schema.resetOnFail !== false) {
    offset.value = 0
    await loadChallenge()
  }
}

async function submitVerify(): Promise<boolean> {
  if (disposed || locked.value) return false
  const rawVerify = props.schema.verifyApi as SchemaApi | undefined
  if (!rawVerify) {
    await handleVerifyFail(
      '未配置 verifyApi，无法提交验证',
      'slider-verify 未配置 verifyApi（配置诊断）',
    )
    return false
  }

  const vseq = ++verifySeq
  status.value = 'verifying'
  statusText.value = '验证中…'
  const mappedParams = buildSliderChallengeMapping(props.schema.challengeParamMapping, {
    data: data.value || {},
    challengeData: challengeData.value,
    offsetX: offset.value,
  })
  const baseObj: PlainObject = typeof rawVerify === 'string' ? { url: rawVerify } : { ...(rawVerify as PlainObject) }
  const authorData: PlainObject =
    baseObj.data && typeof baseObj.data === 'object' && !Array.isArray(baseObj.data)
      ? (baseObj.data as PlainObject)
      : {}
  const apiWithData: ApiObject = {
    ...(baseObj as ApiObject),
    data: { ...authorData, ...mappedParams },
  }
  const reqScopeData: PlainObject = {
    ...(data.value || {}),
    ...(challengeData.value && typeof challengeData.value === 'object' && !Array.isArray(challengeData.value)
      ? (challengeData.value as PlainObject)
      : {}),
    offsetX: offset.value,
  }

  try {
    const result = await requestApi(
      apiWithData,
      { env, data: reqScopeData, reason: 'action' },
      { defaultMethod: 'post', autoAppend: false },
    )
    if (disposed || vseq !== verifySeq || result.skipped) return false

    if (!result.ok) {
      await handleVerifyFail(String(result.payload?.msg || '验证未通过，请重试'))
      return false
    }

    const extracted = extractSliderVerifyValue(result.data, props.schema.valueField)
    if (!extracted.ok) {
      const diagMsg =
        extracted.reason === 'unconfigured-value-field'
          ? 'slider-verify 未声明 valueField 且验证响应 data 非字符串，按约定不猜测字段（配置诊断）'
          : 'slider-verify 按 valueField 未提取到值（配置或响应结构诊断）'
      await handleVerifyFail(
        extracted.reason === 'unconfigured-value-field' ? '验证配置缺失，无法写入票据值' : '未获取到验证票据',
        diagMsg,
      )
      return false
    }

    if (name.value) fieldApi.setValue(name.value, extracted.value)
    status.value = 'success'
    statusText.value = '验证通过'
    return true
  } catch (error) {
    if (disposed || vseq !== verifySeq) return false
    await handleVerifyFail(error instanceof Error ? error.message : '验证请求失败')
    return false
  }
}

function onHandleKeydown(e: KeyboardEvent) {
  if (locked.value) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault()
    moveOffset(step.value)
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault()
    moveOffset(-step.value)
  } else if (e.key === 'Home') {
    e.preventDefault()
    offset.value = 0
  } else if (e.key === 'End') {
    e.preventDefault()
    offset.value = maxOffset.value
  } else if (e.key === 'Enter') {
    e.preventDefault()
    void submitVerify()
  }
}

let dragging = false
let dragStartX = 0
let dragStartOffset = 0

function onWindowPointerMove(e: PointerEvent) {
  if (!dragging) return
  offset.value = clampOffset(dragStartOffset + (e.clientX - dragStartX))
  if (status.value === 'failed') {
    status.value = 'pending'
    statusText.value = '待验证'
  }
}

function removeDragListeners() {
  if (typeof window === 'undefined') return
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
  window.removeEventListener('pointercancel', onWindowPointerCancel)
}

function onWindowPointerUp() {
  if (!dragging) return
  dragging = false
  removeDragListeners()
  void submitVerify()
}

function onWindowPointerCancel() {
  dragging = false
  removeDragListeners()
}

function onHandlePointerDown(e: PointerEvent) {
  if (locked.value || e.button !== 0) return
  e.preventDefault()
  dragging = true
  dragStartX = e.clientX
  dragStartOffset = offset.value
  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onWindowPointerMove)
    window.addEventListener('pointerup', onWindowPointerUp)
    window.addEventListener('pointercancel', onWindowPointerCancel)
  }
}

const scopedApi = {
  get name() {
    return String(props.schema.name || props.schema.id || '')
  },
  get id() {
    return props.schema.id == null || props.schema.id === '' ? undefined : String(props.schema.id)
  },
  type: 'slider-verify',
  schema: props.schema as PlainObject,
  async reload(extra?: PlainObject) {
    // 使正在进行的验证请求失效：其迟到响应到达后也会被代次检查丢弃。
    verifySeq += 1
    clearStoredValue()
    offset.value = 0
    status.value = 'pending'
    statusText.value = '待验证'
    await loadChallenge(extra)
  },
  getData() {
    return { value: currentValue.value, ...(name.value ? { [name.value]: currentValue.value } : {}) }
  },
  setData(values: PlainObject) {
    if (!values || typeof values !== 'object') return
    if (Object.prototype.hasOwnProperty.call(values, 'value')) {
      if (name.value) fieldApi.setValue(name.value, values.value)
    } else if (name.value && Object.prototype.hasOwnProperty.call(values, name.value)) {
      fieldApi.setValue(name.value, values[name.value])
    }
  },
  async doAction(action: { actionType?: string; args?: PlainObject }) {
    if (action?.actionType === 'reload' || action?.actionType === 'reset') {
      await scopedApi.reload(action.args)
    }
  },
}

onMounted(() => {
  scoped?.register(scopedApi)
  void loadChallenge()
})

onBeforeUnmount(() => {
  disposed = true
  verifySeq += 1
  challengeSeq += 1
  removeDragListeners()
  scoped?.unregister(scopedApi)
})
</script>

<template>
  <FormItem :schema="formItemSchema">
    <div
      class="vamis-slider-verify"
      :class="[
        {
          'is-disabled': locked,
          'is-success': status === 'success',
          'is-failed': status === 'failed',
        },
      ]"
      data-vamis-slider-verify
      :data-status="status"
    >
      <div class="vamis-slider-verify__track" :data-challenge-loading="loadingChallenge ? 'true' : 'false'">
        <div
          class="vamis-slider-verify__handle"
          role="slider"
          :tabindex="handleTabindex"
          :aria-label="sliderLabel"
          aria-valuemin="0"
          :aria-valuemax="maxOffset"
          :aria-valuenow="Math.round(offset)"
          :aria-disabled="locked ? 'true' : 'false'"
          :style="{ insetInlineStart: `${Math.round(offset)}px` }"
          @keydown="onHandleKeydown"
          @pointerdown="onHandlePointerDown"
        />
      </div>
      <div class="vamis-slider-verify__footer">
        <span class="vamis-slider-verify__status" role="status" aria-live="polite">{{ statusText }}</span>
        <button
          type="button"
          class="vamis-slider-verify__btn"
          :disabled="locked"
          @click="submitVerify()"
        >
          验证
        </button>
      </div>
    </div>
  </FormItem>
</template>
