<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { ScrollArea, VamisIcon } from '@maxid-open/vamis-ui'
import {
  jsonAddChild,
  jsonPathString,
  jsonRemoveAt,
  jsonSearchPaths,
  jsonSetAt,
  useData,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import {
  registerComponentRuntimeLocales,
  translateComponentRuntime,
} from '../../component-runtime-locale'
import { useFieldValue } from '../../formContext'
import { JSON_RUNTIME_LOCALES } from './Json.locale'
import JsonNode from './JsonNode.vue'
import { readRaw } from './prop'
import { JsonTreeKey, type JsonTreeHost } from './json-context'

registerComponentRuntimeLocales(JSON_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const field = useFieldValue(() => props.schema)
const viewData = useData()
const env = useEnv()
const data = computed(() => ({ ...viewData.value, ...(props.data || {}) }))

/** 解析规则保持原样：字符串尝试 JSON.parse，失败当字符串；原始值包一层 `{type: value}`。 */
function normalize(raw: unknown): unknown {
  let value = raw
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return value
    }
  }
  if (value == null) return undefined
  if (typeof value !== 'object') return { [typeof value]: value }
  return value
}

const rawValue = computed(() => readRaw(props.schema, data.value))
const local = ref<{ value: unknown } | null>(null)
watch(
  rawValue,
  () => {
    local.value = null
  },
  { deep: true },
)
const parsed = computed(() => (local.value ? local.value.value : normalize(rawValue.value)))
const value = computed(() => parsed.value)

const levelExpand = computed(() => {
  const n = Number(props.schema.levelExpand)
  return Number.isFinite(n) ? n : 1
})
const ellipsisThreshold = computed(() => {
  const value = props.schema.ellipsisThreshold
  if (value === false || value == null) return false
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : false
})
const quotesOnKeys = computed(() => props.schema.quotesOnKeys !== false)

/** Amis Json：onEdit/onDelete/onAdd 只在 `name && mutable` 时传入（否则 react-json-view 不出编辑钮）。 */
const editable = computed(() => props.schema.mutable === true && !!props.schema.name)
const name = computed(() => String(props.schema.name || ''))
function commit(next: unknown) {
  local.value = { value: next }
  if (name.value) field.setValue(name.value, next, 'input')
}

const search = ref('')
const searchable = computed(() => props.schema.searchable === true)
const searchResult = computed(() => jsonSearchPaths(value.value, search.value))
const matchedPaths = computed(() => {
  const set = new Set<string>()
  if (!search.value.trim()) return set
  for (const path of searchResult.value.matches) set.add(jsonPathString(path))
  return set
})
const expandPaths = computed(() => searchResult.value.ancestors)
const enableClipboard = computed(() => props.schema.enableClipboard === true)
const enablePathCopy = computed(() => props.schema.enablePathCopy === true)
const copiedKey = ref('')
let copiedTimer: ReturnType<typeof setTimeout> | undefined
function markCopied(key: string) {
  copiedKey.value = key
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => {
    copiedKey.value = ''
  }, 5500)
}
async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
const virtualThreshold = computed(() => {
  const raw = props.schema.virtualThreshold
  if (raw === false) return Infinity
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : 200
})
const searchPlaceholder = computed(
  () =>
    props.schema.searchPlaceholder ||
    translateComponentRuntime(env, 'Json.runtime.searchPlaceholder'),
)

const host: JsonTreeHost = {
  mutable: editable,
  enableClipboard,
  enablePathCopy,
  search,
  matchedPaths,
  expandPaths,
  copiedKey,
  virtualThreshold,
  update(path, next) {
    commit(jsonSetAt(value.value, path, next))
  },
  remove(path) {
    commit(jsonRemoveAt(value.value, path))
  },
  add(path, key) {
    commit(jsonAddChild(value.value, path, key))
  },
  copyValue(node, path) {
    const text = typeof node === 'string' ? node : JSON.stringify(node, null, 2)
    void writeClipboard(text).then((ok) => {
      if (ok) markCopied(`value:${jsonPathString(path)}`)
    })
  },
  copyPath(path) {
    void writeClipboard(jsonPathString(path)).then((ok) => {
      if (ok) markCopied(`path:${jsonPathString(path)}`)
    })
  },
}
provide(JsonTreeKey, host)
</script>

<template>
  <div data-slot="json" class="vamis-json rounded-md border">
    <div v-if="searchable" class="vamis-json__toolbar">
      <input
        v-model="search"
        class="vamis-json__search"
        type="search"
        :placeholder="searchPlaceholder"
        :aria-label="searchPlaceholder"
      />
      <span v-if="search.trim()" class="vamis-json__search-count">
        {{ searchResult.matches.length }}
      </span>
      <button
        v-if="search"
        type="button"
        class="vamis-json__search-clear"
        :aria-label="env.translate('clear')"
        @click="search = ''"
      >
        <VamisIcon name="close" />
      </button>
    </div>
    <ScrollArea class="max-h-80 p-3">
      <p v-if="value == null" class="vamis-json__empty">{{ schema.placeholder || '-' }}</p>
      <JsonNode
        v-else
        :name="undefined"
        :value="value"
        :depth="0"
        :path="[]"
        :level-expand="levelExpand"
        :display-data-types="schema.displayDataTypes === true"
        :sort-keys="schema.sortKeys === true"
        :ellipsis-threshold="ellipsisThreshold"
        :quotes-on-keys="quotesOnKeys"
      />
    </ScrollArea>
  </div>
</template>
