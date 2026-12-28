<script setup lang="ts">
import { computed, inject, nextTick, ref } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import {
  jsonPathString,
  jsonVirtualWindow,
  useEnv,
  type JsonPath,
  type PlainObject,
} from '@maxid-open/vamis-core'
import {
  registerComponentRuntimeLocales,
  translateComponentRuntime,
} from '../../component-runtime-locale'
import { JSON_RUNTIME_LOCALES } from './Json.locale'
import { JsonTreeKey } from './json-context'

defineOptions({ name: 'JsonNode' })
registerComponentRuntimeLocales(JSON_RUNTIME_LOCALES)

const props = defineProps<{
  name?: string | number
  value: unknown
  depth: number
  path: JsonPath
  levelExpand: number
  displayDataTypes?: boolean
  sortKeys?: boolean
  ellipsisThreshold?: number | false
  quotesOnKeys?: boolean
}>()

const host = inject(JsonTreeKey)!
const env = useEnv()
const tr = (key: string, data?: PlainObject) =>
  translateComponentRuntime(env, key, data ? { data } : {})
const hovered = ref(false)
const openOverride = ref<boolean | null>(null)
const pathKey = computed(() => jsonPathString(props.path))
const autoOpen = computed(() => host.expandPaths.value.has(pathKey.value))
const open = computed(
  () => openOverride.value ?? (props.depth < props.levelExpand || autoOpen.value),
)
function toggleOpen() {
  openOverride.value = !open.value
}

const isObject = computed(() => props.value != null && typeof props.value === 'object')
const isArray = computed(() => Array.isArray(props.value))
const entries = computed(() => {
  if (!isObject.value) return []
  const list = Array.isArray(props.value)
    ? (props.value as unknown[]).map((item, i) => [i, item] as [string | number, unknown])
    : Object.entries(props.value as Record<string, unknown>)
  if (props.sortKeys && !Array.isArray(props.value)) {
    return [...list].sort((a, b) => String(a[0]).localeCompare(String(b[0])))
  }
  return list
})
const kind = computed(() => {
  if (props.value === null) return 'null'
  if (Array.isArray(props.value)) return 'array'
  return typeof props.value
})
/** 对齐 react-json-view `data-type-label`：只给原始值，名称用 int/float/bool/string。 */
const typeLabel = computed(() => {
  if (props.value === null || props.value === undefined) return ''
  if (typeof props.value === 'boolean') return 'bool'
  if (typeof props.value === 'number') return Number.isInteger(props.value) ? 'int' : 'float'
  if (typeof props.value === 'string') return 'string'
  if (props.value instanceof Date) return 'date'
  if (typeof props.value === 'function') return 'function'
  if (props.value instanceof RegExp) return 'regexp'
  return ''
})
const showFull = ref(false)
const stringPreview = computed(() => {
  if (typeof props.value !== 'string') return ''
  const limit = props.ellipsisThreshold
  if (
    !showFull.value &&
    limit !== false &&
    typeof limit === 'number' &&
    props.value.length > limit
  ) {
    return `${props.value.slice(0, limit)}...`
  }
  return props.value
})
const preview = computed(() => {
  if (isObject.value) {
    const count = entries.value.length
    return tr(count === 1 ? 'Json.runtime.item' : 'Json.runtime.items', { count })
  }
  if (typeof props.value === 'string') return JSON.stringify(stringPreview.value)
  return String(props.value)
})
const keyLabel = computed(() => {
  if (props.name == null) return ''
  return props.quotesOnKeys !== false && typeof props.name === 'string'
    ? JSON.stringify(props.name)
    : String(props.name)
})
const opening = computed(() => (isArray.value ? '[' : '{'))
const closing = computed(() => (isArray.value ? ']' : '}'))

const query = computed(() => host.search.value.trim().toLowerCase())
const matched = computed(() => host.matchedPaths.value.has(pathKey.value))
function textMatches(value: unknown): boolean {
  if (!query.value) return false
  if (value == null) return false
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).toLowerCase().includes(query.value)
  }
  return false
}
const keyMatched = computed(
  () => !!query.value && props.name != null && String(props.name).toLowerCase().includes(query.value),
)
const valueMatched = computed(() => !isObject.value && textMatches(props.value))

/* ---------- mutable：react-json-view 的编辑 / 删除 / 增加 ---------- */
const mutable = computed(() => host.mutable.value)
const editing = ref(false)
const editText = ref('')
const editArea = ref<HTMLTextAreaElement | null>(null)
const addingKey = ref(false)
const newKey = ref('')
const keyInput = ref<HTMLInputElement | null>(null)

function startEdit() {
  if (!mutable.value || isObject.value) return
  editText.value =
    typeof props.value === 'string'
      ? props.value
      : (() => {
          try {
            return JSON.stringify(props.value, null, 2)
          } catch {
            return String(props.value)
          }
        })()
  editing.value = true
  void nextTick(() => editArea.value?.focus())
}
function cancelEdit() {
  editing.value = false
  editText.value = ''
}
/** 对齐 react-json-view：普通勾选提交输入原文（字符串）；Ctrl/Cmd+Enter 才按解析出的类型提交。 */
function submitEdit(parseDetected = false) {
  let next: unknown = editText.value
  if (parseDetected) {
    try {
      next = JSON.parse(editText.value)
    } catch {
      next = editText.value
    }
  }
  host.update(props.path, next)
  editing.value = false
}
function onEditKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    cancelEdit()
  } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.stopPropagation()
    event.preventDefault()
    submitEdit(true)
  }
}
function removeNode() {
  if (!mutable.value || !props.path.length) return
  host.remove(props.path)
}
function startAdd() {
  if (!mutable.value) return
  if (isArray.value) {
    host.add(props.path, null)
    return
  }
  newKey.value = ''
  addingKey.value = true
  void nextTick(() => keyInput.value?.focus())
}
function cancelAdd() {
  addingKey.value = false
  newKey.value = ''
}
function submitAdd() {
  const key = newKey.value
  if (!key) return
  if (isObject.value && !isArray.value && Object.prototype.hasOwnProperty.call(props.value, key)) return
  host.add(props.path, key)
  addingKey.value = false
  newKey.value = ''
}

/* ---------- 复制：enableClipboard 复制值；enablePathCopy 复制路径（Vamis 扩展） ---------- */
const clipboard = computed(() => host.enableClipboard.value)
const pathCopy = computed(() => host.enablePathCopy.value)
const valueCopied = computed(() => host.copiedKey.value === `value:${pathKey.value}`)
const pathCopied = computed(() => host.copiedKey.value === `path:${pathKey.value}`)
function copyValue() {
  host.copyValue(props.value, props.path)
}
function copyPath() {
  host.copyPath(props.path)
}

/* ---------- 大对象虚拟化：扁平容器按 24px 行高开窗 ---------- */
const VIRTUAL_ROW_HEIGHT = 24
const VIRTUAL_VIEWPORT = 240
const flatEntries = computed(() =>
  entries.value.every(([, child]) => child == null || typeof child !== 'object'),
)
const virtual = computed(
  () =>
    isObject.value &&
    flatEntries.value &&
    entries.value.length >= host.virtualThreshold.value,
)
const scrollTop = ref(0)
const windowInfo = computed(() =>
  jsonVirtualWindow(
    entries.value.length,
    scrollTop.value,
    VIRTUAL_VIEWPORT,
    VIRTUAL_ROW_HEIGHT,
    6,
  ),
)
const visibleEntries = computed(() =>
  virtual.value
    ? entries.value.slice(windowInfo.value.start, windowInfo.value.end)
    : entries.value,
)
function onScroll(event: Event) {
  scrollTop.value = (event.target as HTMLElement).scrollTop
}
</script>

<template>
  <div
    class="vamis-json-node"
    :class="{ 'is-matched': matched || keyMatched }"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
  >
    <template v-if="isObject">
      <div class="vamis-json-node__row is-object">
        <button
          type="button"
          class="vamis-json-node__toggle inline-flex items-center gap-1 text-start"
          @click="toggleOpen"
        >
          <span class="vamis-json-node__toggle-box" :class="{ 'is-open': open }">
            <VamisIcon :name="open ? 'minus' : 'plus'" class="vamis-json-node__toggle-glyph" />
          </span>
          <span v-if="name != null" class="vamis-json-node__key" :class="{ 'is-matched': keyMatched }">{{ keyLabel }} :</span>
          <span class="vamis-json-node__brace">{{ opening }}</span>
          <span v-if="open" class="vamis-json-node__preview">{{ preview }}</span>
          <span v-else class="vamis-json-node__ellipsis">...</span>
          <span v-if="!open" class="vamis-json-node__brace">{{ closing }}</span>
          <span v-if="!open" class="vamis-json-node__preview">{{ preview }}</span>
          <span v-if="displayDataTypes && typeLabel" class="vamis-json-node__type" :class="`is-${kind}`">{{ typeLabel }}</span>
        </button>
        <span v-if="hovered" class="vamis-json-node__actions">
          <button
            v-if="mutable"
            type="button"
            class="vamis-json-node__action vamis-json-node__add"
            :title="tr('Json.runtime.addItem')"
            :aria-label="tr('Json.runtime.addItem')"
            @click.stop="startAdd"
          >
            <VamisIcon name="plus" />
          </button>
          <button
            v-if="clipboard"
            type="button"
            class="vamis-json-node__action vamis-json-node__copy"
            :title="valueCopied ? tr('Json.runtime.copied') : tr('Json.runtime.copyValue')"
            :aria-label="tr('Json.runtime.copyValue')"
            @click.stop="copyValue"
          >
            <VamisIcon :name="valueCopied ? 'check' : 'copy'" />
          </button>
          <button
            v-if="pathCopy"
            type="button"
            class="vamis-json-node__action vamis-json-node__copy-path"
            :title="pathCopied ? tr('Json.runtime.copied') : tr('Json.runtime.copyPath')"
            :aria-label="tr('Json.runtime.copyPath')"
            @click.stop="copyPath"
          >
            <VamisIcon :name="pathCopied ? 'check' : 'new-edit'" />
          </button>
          <button
            v-if="mutable && path.length > 0"
            type="button"
            class="vamis-json-node__action vamis-json-node__remove"
            :title="tr('Json.runtime.removeItem')"
            :aria-label="tr('Json.runtime.removeItem')"
            @click.stop="removeNode"
          >
            <VamisIcon name="remove" />
          </button>
        </span>
      </div>
      <div v-if="addingKey" class="vamis-json-node__key-modal">
        <div class="vamis-json-node__key-modal-label">{{ tr('Json.runtime.keyName') }}</div>
        <div class="vamis-json-node__key-modal-input-wrap">
          <input
            ref="keyInput"
            v-model="newKey"
            class="vamis-json-node__key-modal-input"
            spellcheck="false"
            placeholder="..."
            @keydown.enter.prevent="submitAdd"
            @keydown.esc.stop.prevent="cancelAdd"
          />
          <button
            v-if="newKey"
            type="button"
            class="vamis-json-node__key-modal-submit"
            :aria-label="tr('Json.runtime.addKey')"
            @click="submitAdd"
          >
            <VamisIcon name="check" />
          </button>
        </div>
        <button
          type="button"
          class="vamis-json-node__key-modal-cancel"
          :aria-label="tr('cancel')"
          @click="cancelAdd"
        >
          <VamisIcon name="close" />
        </button>
      </div>
    </template>
    <div v-else-if="editing" class="vamis-json-node__edit">
      <textarea
        ref="editArea"
        v-model="editText"
        class="vamis-json-node__edit-input"
        rows="2"
        :placeholder="tr('Json.runtime.updateValue')"
        @keydown="onEditKeydown"
      />
      <span class="vamis-json-node__edit-actions">
        <button
          type="button"
          class="vamis-json-node__edit-cancel"
          :aria-label="tr('cancel')"
          @click="cancelEdit"
        >
          <VamisIcon name="close" />
        </button>
        <button
          type="button"
          class="vamis-json-node__edit-check"
          :aria-label="tr('Json.runtime.check')"
          @click="submitEdit()"
        >
          <VamisIcon name="check" />
        </button>
      </span>
    </div>
    <div v-else class="vamis-json-node__row is-scalar flex items-baseline gap-1">
      <span v-if="name != null" class="vamis-json-node__key" :class="{ 'is-matched': keyMatched }">{{ keyLabel }} :</span>
      <span
        class="vamis-json-node__value"
        :class="[
          kind === 'string' ? 'is-string' : kind === 'number' ? 'is-number' : kind === 'boolean' ? 'is-boolean' : kind === 'null' ? 'is-null' : '',
          { 'is-clickable': typeof value === 'string' && ellipsisThreshold !== false && value.length > Number(ellipsisThreshold) },
          { 'is-matched': valueMatched },
        ]"
        @click="typeof value === 'string' && ellipsisThreshold !== false && value.length > Number(ellipsisThreshold) && (showFull = !showFull)"
      >
        {{ preview }}
      </span>
      <span v-if="displayDataTypes && typeLabel" class="vamis-json-node__type" :class="`is-${kind}`">{{ typeLabel }}</span>
      <span v-if="hovered" class="vamis-json-node__actions">
        <button
          v-if="mutable"
          type="button"
          class="vamis-json-node__action vamis-json-node__edit-btn"
          :title="tr('Json.runtime.edit')"
          :aria-label="tr('Json.runtime.edit')"
          @click.stop="startEdit"
        >
          <VamisIcon name="pencil" />
        </button>
        <button
          v-if="clipboard"
          type="button"
          class="vamis-json-node__action vamis-json-node__copy"
          :title="valueCopied ? tr('Json.runtime.copied') : tr('Json.runtime.copyValue')"
          :aria-label="tr('Json.runtime.copyValue')"
          @click.stop="copyValue"
        >
          <VamisIcon :name="valueCopied ? 'check' : 'copy'" />
        </button>
        <button
          v-if="pathCopy"
          type="button"
          class="vamis-json-node__action vamis-json-node__copy-path"
          :title="pathCopied ? tr('Json.runtime.copied') : tr('Json.runtime.copyPath')"
          :aria-label="tr('Json.runtime.copyPath')"
          @click.stop="copyPath"
        >
          <VamisIcon :name="pathCopied ? 'check' : 'new-edit'" />
        </button>
        <button
          v-if="mutable && path.length > 0"
          type="button"
          class="vamis-json-node__action vamis-json-node__remove"
          :title="tr('Json.runtime.removeItem')"
          :aria-label="tr('Json.runtime.removeItem')"
          @click.stop="removeNode"
        >
          <VamisIcon name="remove" />
        </button>
      </span>
    </div>
    <div
      v-if="isObject && open"
      class="vamis-json-node__children"
      :class="{ 'is-virtual': virtual }"
    >
      <template v-if="virtual">
        <div
          class="vamis-json-node__virtual"
          :style="{ maxHeight: `${VIRTUAL_VIEWPORT}px` }"
          @scroll="onScroll"
        >
          <div v-if="windowInfo.topPad" :style="{ height: `${windowInfo.topPad}px` }" />
          <div
            v-for="[childKey, child] in visibleEntries"
            :key="String(childKey)"
            class="vamis-json-node__virtual-row"
          >
            <JsonNode
              :name="childKey"
              :value="child"
              :depth="depth + 1"
              :path="[...path, childKey]"
              :level-expand="levelExpand"
              :display-data-types="displayDataTypes"
              :sort-keys="sortKeys"
              :ellipsis-threshold="ellipsisThreshold"
              :quotes-on-keys="quotesOnKeys"
            />
          </div>
          <div v-if="windowInfo.bottomPad" :style="{ height: `${windowInfo.bottomPad}px` }" />
        </div>
      </template>
      <template v-else>
        <JsonNode
          v-for="[childKey, child] in entries"
          :key="String(childKey)"
          :name="childKey"
          :value="child"
          :depth="depth + 1"
          :path="[...path, childKey]"
          :level-expand="levelExpand"
          :display-data-types="displayDataTypes"
          :sort-keys="sortKeys"
          :ellipsis-threshold="ellipsisThreshold"
          :quotes-on-keys="quotesOnKeys"
        />
      </template>
    </div>
    <div v-if="isObject && open" class="vamis-json-node__closing">
      <span class="vamis-json-node__brace">{{ closing }}</span>
    </div>
  </div>
</template>
