<script setup lang="ts">
/**
 * 表头快速过滤。对齐 Amis `HeadCellFilterDropdown`：漏斗 + 160px 下拉菜单，
 * 单选点一下即生效；`filterable.multiple` 是勾选框；有选中时末尾多一项「重置」。
 */
import { computed, ref } from 'vue'
import { useEnv, type SchemaObject, type TableFilterOption } from '@maxid-open/vamis-core'
import { Checkbox, VamisTableIcon } from '@maxid-open/vamis-ui'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import { translateComponentRuntime } from '../../component-runtime-locale'

const props = defineProps<{
  column: SchemaObject
  options: TableFilterOption[]
  /** 当前值；多选是逗号拼接。 */
  value?: unknown
  container?: string | HTMLElement
  /** 使用哪个组件的运行时词包前缀（Table / Table2）。 */
  runtimePrefix?: string
}>()

const emit = defineEmits<{ change: [value: string | undefined] }>()

const env = useEnv()
const rt = (name: string, options: Parameters<typeof translateComponentRuntime>[2] = {}) =>
  translateComponentRuntime(env, `${props.runtimePrefix || 'Table'}.runtime.${name}`, options)
const btnEl = ref<HTMLElement | null>(null)
const opened = ref(false)
const anchor = computed(() => (btnEl.value?.closest('th') as HTMLElement | null) || btnEl.value)
const multiple = computed(() => {
  const conf = props.column.filterable
  return !!conf && typeof conf === 'object' && (conf as SchemaObject).multiple === true
})
const picked = computed(() => {
  const raw = props.value
  if (raw == null || raw === '') return [] as string[]
  return Array.isArray(raw) ? raw.map(String) : String(raw).split(',')
})
const active = computed(() => picked.value.length > 0)

function isPicked(value: string) {
  return picked.value.includes(value)
}

function close() {
  opened.value = false
}

function pick(value: string) {
  close()
  emit('change', value)
}

function toggle(value: string) {
  const next = isPicked(value) ? picked.value.filter((item) => item !== value) : [...picked.value, value]
  emit('change', next.length ? next.join(',') : undefined)
}

function reset() {
  close()
  emit('change', undefined)
}
</script>

<template>
  <span
    ref="btnEl"
    class="vamis-table__filter-btn"
    :class="{ 'is-active': active, 'is-opened': opened }"
    @click.stop
  >
    <span
      role="button"
      :aria-label="rt('filterColumn', { data: { label: column.label ?? '' }, fallback: `筛选${column.label ?? ''}` })"
      @click="opened = !opened"
    >
      <VamisTableIcon name="column-filter" />
    </span>
    <VamisOverlay
      :show="opened"
      :target="anchor"
      :container="container"
      layer-class="vamis-overlay--popover"
      @outside="close"
    >
      <ul class="vamis-dropdown-menu vamis-table-filter" @click.stop>
        <template v-if="!multiple">
          <li
            v-for="opt in options"
            :key="opt.value"
            class="vamis-dropdown-item"
            :class="{ 'is-active': isPicked(opt.value) }"
            @click="pick(opt.value)"
          >
            {{ opt.label }}
          </li>
        </template>
        <template v-else>
          <li v-for="opt in options" :key="opt.value" class="vamis-dropdown-item vamis-table-filter__check">
            <label>
              <Checkbox :model-value="isPicked(opt.value)" @update:model-value="toggle(opt.value)" />
              <span>{{ opt.label }}</span>
            </label>
          </li>
        </template>
        <li v-if="active" class="vamis-dropdown-item" @click="reset">
          {{ translateComponentRuntime(env, 'reset', { fallback: '重置' }) }}
        </li>
      </ul>
    </VamisOverlay>
  </span>
</template>
