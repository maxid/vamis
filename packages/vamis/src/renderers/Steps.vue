<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  filterTpl,
  isEffectiveApi,
  requestApi,
  resolveValue,
  useEnv,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VAMIS_ICONS, VamisIcon } from '@maxid-open/vamis-ui'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const scoped = useScoped()

const remote = ref<Record<string, unknown> | null>(null)
let loadedKey = ''

function isPureVariable(value: unknown): boolean {
  return typeof value === 'string' && /^\s*\$\{[^}]+\}\s*$/.test(value)
}

function remoteAdaptor(payload: unknown): Record<string, unknown> | null {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) return payload as Record<string, unknown>
  return null
}

async function loadRemote(force = false) {
  const source = props.schema.source
  if (!isEffectiveApi(source as any, props.data)) {
    remote.value = null
    loadedKey = ''
    return
  }
  const key = JSON.stringify(source)
  if (!force && key === loadedKey) return
  loadedKey = key
  try {
    const result = await requestApi(source as any, { env, data: props.data, reason: 'init' })
    remote.value = remoteAdaptor(result?.data)
  } catch {
    remote.value = null
  }
}

if (isEffectiveApi(props.schema.source as any, props.data)) void loadRemote()

watch(
  () => [props.schema.source, props.data] as const,
  (curr, prev) => {
    if (!curr[0]) return
    if (isEffectiveApi(curr[0] as any, curr[1]) && (!prev || JSON.stringify(curr[0]) !== JSON.stringify(prev[0]) || curr[1] !== prev[1])) {
      void loadRemote()
    }
  },
)

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  getData: () => ({ value: valueRef.value }),
  reload: () => loadRemote(true),
  doAction: (action: { actionType?: string }) => {
    if (action?.actionType === 'reload') void loadRemote(true)
  },
}
scoped?.register(api as never)
onBeforeUnmount(() => scoped?.unregister(api as never))

const effective = computed<SchemaObject>(() => {
  const base = { ...props.schema }
  const cfg = remote.value
  if (cfg) {
    if (cfg.steps !== undefined) base.steps = cfg.steps as any
    if (cfg.value !== undefined) base.value = cfg.value as any
    if (cfg.status !== undefined) base.status = cfg.status as any
  }
  return base
})

const steps = computed<SchemaObject[]>(() => {
  const source = props.schema.source
  if (isPureVariable(source)) {
    const resolved = resolveValue(source as string, props.data)
    if (Array.isArray(resolved)) return resolved as SchemaObject[]
  }
  const cfg = remote.value
  if (cfg && Array.isArray(cfg.steps)) return cfg.steps as SchemaObject[]
  if (Array.isArray(effective.value.steps)) return effective.value.steps as SchemaObject[]
  if (Array.isArray(effective.value.options)) return effective.value.options as SchemaObject[]
  return []
})

const rawStatus = computed<unknown>(() => {
  const status = effective.value.status
  if (typeof status === 'string' && isPureVariable(status)) return resolveValue(status, props.data)
  return status
})

const valueRef = computed(() => {
  const schema = effective.value
  const raw = schema.value != null ? schema.value : schema.name ? props.data[String(schema.name)] : undefined
  const resolved = typeof raw === 'string' && raw.includes('${') ? resolveValue(raw, props.data) : raw
  const val = resolved ?? 0
  return typeof val === 'string' && Number.isNaN(+val) ? val : +val
})

const current = computed(() => {
  const val = valueRef.value
  const idx = steps.value.findIndex((step) => step.value && step.value === val)
  return idx !== -1 ? idx : val
})

const mode = computed(() => {
  const raw = String(props.schema.mode || 'horizontal')
  return raw === 'vertical' || raw === 'simple' ? raw : 'horizontal'
})
const progressDot = computed(() => props.schema.progressDot === true)
const labelPlacement = computed(() => String(props.schema.labelPlacement || 'horizontal'))
const iconPosition = computed(() => props.schema.iconPosition === true)
const mobileUI = computed(() => props.schema.mobileUI === true || env.mobileUI === true)

const rootClass = computed(() => {
  const placementVertical =
    progressDot.value || (labelPlacement.value === 'vertical' && mode.value !== 'vertical')
  return {
    'vamis-steps': true,
    [`vamis-steps--${mode.value}`]: true,
    'vamis-steps--placement-vertical': placementVertical,
    'vamis-steps--progress-dot': progressDot.value,
    'vamis-steps--mobile': mobileUI.value,
    ...(props.schema.className ? { [String(props.schema.className)]: true } : {}),
  }
})

interface ResolvedStep extends SchemaObject {
  status: 'wait' | 'process' | 'finish' | 'error'
  resolvedIcon: string
}

const resolvedSteps = computed<ResolvedStep[]>(() => {
  const cur = current.value
  const status = rawStatus.value
  return steps.value.map((step, i) => {
    let stepStatus: string = 'wait'
    let icon = step.icon ? String(step.icon) : ''
    if (i < (cur as number)) {
      stepStatus = 'finish'
      if (!icon) icon = 'check'
    } else if (i === cur) {
      stepStatus = 'process'
    }
    if (typeof status === 'string') {
      if (i === cur) {
        stepStatus = (step.status as string) || status || 'process'
        if (stepStatus === 'error' && !icon) icon = 'close'
      }
    } else if (status && typeof status === 'object') {
      const key = step.value as string | number | undefined
      const table = status as Record<string, string>
      if (key != null && table[String(key)]) stepStatus = table[String(key)]
    }
    return { ...step, status: stepStatus as ResolvedStep['status'], resolvedIcon: icon }
  })
})

function resolveRender(value: unknown): string | SchemaObject[] {
  if (value == null) return ''
  if (typeof value === 'string') return filterTpl(value, props.data)
  if (Array.isArray(value)) return value.filter((v) => v && typeof v === 'object') as SchemaObject[]
  if (typeof value === 'object') return [value as SchemaObject]
  return String(value)
}
function isNodes(value: unknown): value is SchemaObject[] {
  return Array.isArray(value)
}
function isChromeIcon(name: string) {
  return !!name && Object.prototype.hasOwnProperty.call(VAMIS_ICONS, name)
}
</script>

<template>
  <ul :class="rootClass" :style="schema.style">
    <li
      v-for="(step, i) in resolvedSteps"
      :key="i"
      class="vamis-steps__item"
      :class="[`is-${step.status}`, step.className as string]"
    >
      <div
        class="vamis-steps__container"
        :class="{ 'vamis-steps__container--vertical': iconPosition && mode !== 'vertical' }"
      >
        <div class="vamis-steps__tail"></div>
        <div v-if="progressDot" class="vamis-steps__progress-dot"></div>
        <div
          v-else
          class="vamis-steps__icon-wrap"
          :class="{ 'is-success': i < (current as number) }"
        >
          <span class="vamis-steps__icon" :class="schema.iconClassName">
            <template v-if="step.resolvedIcon">
              <VamisIcon
                v-if="isChromeIcon(step.resolvedIcon)"
                :name="step.resolvedIcon as any"
                class="vamis-steps__icon-svg"
              />
              <SchemaRenderer
                v-else
                :schema="{ type: 'icon', icon: step.resolvedIcon }"
                :data="data"
              />
            </template>
            <template v-else>{{ i + 1 }}</template>
          </span>
        </div>
        <div class="vamis-steps__wrapper">
          <div class="vamis-steps__body">
            <div
              class="vamis-steps__title"
              :class="[
                i < (current as number) ? 'is-success' : '',
                progressDot ? 'vamis-steps__title--vertical-progress-dot' : '',
              ]"
            >
              <span class="vamis-steps__ell" :class="schema.titleClassName" :title="typeof step.title === 'string' ? step.title : undefined">
                <template v-if="isNodes(resolveRender(step.title))">
                  <SchemaRenderer v-for="(node, ni) in (resolveRender(step.title) as SchemaObject[])" :key="ni" :schema="node" :data="data" />
                </template>
                <template v-else>{{ resolveRender(step.title) }}</template>
              </span>
              <span
                v-if="step.subTitle"
                class="vamis-steps__sub-title vamis-steps__ell"
                :class="schema.subTitleClassName"
                :title="typeof step.subTitle === 'string' ? step.subTitle : undefined"
              >
                <template v-if="isNodes(resolveRender(step.subTitle))">
                  <SchemaRenderer v-for="(node, ni) in (resolveRender(step.subTitle) as SchemaObject[])" :key="ni" :schema="node" :data="data" />
                </template>
                <template v-else>{{ resolveRender(step.subTitle) }}</template>
              </span>
            </div>
            <div
              class="vamis-steps__description vamis-steps__ell"
              :title="typeof step.description === 'string' ? step.description : undefined"
            >
              <span :class="schema.descriptionClassName">
                <template v-if="isNodes(resolveRender(step.description))">
                  <SchemaRenderer v-for="(node, ni) in (resolveRender(step.description) as SchemaObject[])" :key="ni" :schema="node" :data="data" />
                </template>
                <template v-else>{{ resolveRender(step.description) }}</template>
              </span>
            </div>
          </div>
          <div v-if="mode === 'simple' && i < resolvedSteps.length - 1" class="vamis-steps__icon-line">
            <VamisIcon name="right-arrow" class="vamis-steps__icon-line-svg" />
          </div>
        </div>
      </div>
    </li>
  </ul>
</template>
