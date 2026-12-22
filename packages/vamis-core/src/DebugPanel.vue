<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import DebugJson from './DebugJson.vue'
import {
  clearDebugLogs,
  debugState,
  getDebugNode,
  pushDebugLog,
} from './debug'
import { sanitizeDebugValue } from './debug-sanitize'
import { tryEvalFormula, tryFilterTpl } from './expr'
import type { PlainObject } from './types'

defineOptions({ name: 'VamisDebugPanel' })

const panelEl = ref<HTMLElement | null>(null)
const expression = ref('')
const resizing = ref(false)
let resizeStartX = 0
let resizeStartWidth = 420

const INSPECT_ICON_PATH =
  'M64 192L128 128h768l64 64v384H896v-384H128v512h320V768H128l-64-64v-512z m941.226667 621.226667L576 384v602.496l173.226667-173.226667h256zM640 832v-293.504l210.773333 210.773333h-128L640 832z'
const FOOTER_ARROW_PATH =
  'M724.48 521.728c-1.8432 7.7824-5.7344 14.848-11.3664 20.48l-341.9136 342.016c-16.6912 16.6912-43.7248 16.6912-60.3136 0s-16.6912-43.7248 0-60.3136L622.6944 512 310.8864 200.0896c-16.6912-16.6912-16.6912-43.7248 0-60.3136 16.6912-16.6912 43.7248-16.6912 60.3136 0l341.9136 341.9136c10.8544 10.8544 14.6432 26.112 11.3664 40.0384z'

const panelStyle = computed(() =>
  debugState.width != null ? { width: `${debugState.width}px` } : undefined,
)

function openPanel() {
  debugState.expanded = true
  debugState.inspectMode = true
}

function closePanel() {
  debugState.expanded = false
  debugState.activeId = ''
  debugState.hoverId = ''
  debugState.inspectMode = false
}

function movePanel() {
  debugState.position = debugState.position === 'right' ? 'left' : 'right'
}

function toggleInspectMode() {
  debugState.inspectMode = !debugState.inspectMode
  if (!debugState.inspectMode) debugState.hoverId = ''
}

function startResize(event: MouseEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  resizeStartX = event.clientX
  resizeStartWidth =
    debugState.width ?? (panelEl.value?.getBoundingClientRect().width || 420)
  resizing.value = true
  window.addEventListener('mousemove', onResizeMove)
  window.addEventListener('mouseup', onResizeEnd)
}

function onResizeMove(event: MouseEvent) {
  if (!resizing.value) return
  const delta =
    debugState.position === 'right'
      ? event.clientX - resizeStartX
      : resizeStartX - event.clientX
  debugState.width = Math.max(200, resizeStartWidth - delta)
  event.preventDefault()
  event.stopPropagation()
}

function onResizeEnd() {
  resizing.value = false
  window.removeEventListener('mousemove', onResizeMove)
  window.removeEventListener('mouseup', onResizeEnd)
}

function onDocumentMouseMove(event: MouseEvent) {
  if (!debugState.inspectMode) return
  const target = event.target as Element | null
  if (!target || typeof target.closest !== 'function') return
  if (target.closest('.vamis-debug')) return
  const hit = target.closest('[data-debug-id]')
  if (hit) debugState.hoverId = hit.getAttribute('data-debug-id') || ''
}

function onDocumentClick(event: MouseEvent) {
  if (!debugState.inspectMode) return
  const target = event.target as Element | null
  event.preventDefault()
  if (!target || typeof target.closest !== 'function') return
  if (target.closest('.vamis-debug')) return
  const hit = target.closest('[data-debug-id]')
  const id = hit?.getAttribute('data-debug-id') || ''
  if (!id) return
  debugState.activeId = id
  debugState.tab = 'inspect'
  debugState.inspectMode = false
  debugState.hoverId = ''
}

function escapeId(id: string): string {
  return typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? CSS.escape(id)
    : id.replace(/["\\]/g, '\\$&')
}

function boxStyle(id: string): Record<string, string> {
  if (!id || typeof document === 'undefined') return { top: '-999999px' }
  const el = document.querySelector(`[data-debug-id="${escapeId(id)}"]`)
  if (!el) return { top: '-999999px' }
  const rect = el.getBoundingClientRect()
  return {
    top: `${rect.top + window.scrollY}px`,
    left: `${rect.left + window.scrollX}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  }
}

const hoverStyle = computed(() => boxStyle(debugState.hoverId))
const activeStyle = computed(() => boxStyle(debugState.activeId))

const activeNode = computed(() => {
  // 注册 / 注销 / 名称变化时重新取节点。
  debugState.nodeVersion
  return getDebugNode(debugState.activeId)
})

const activeName = computed(() => {
  debugState.nodeVersion
  return activeNode.value?.getName() || ''
})

const rawLevels = computed(() => {
  debugState.nodeVersion
  return activeNode.value?.getDataChain() || []
})

const levels = computed<PlainObject[]>(() =>
  rawLevels.value.map((level) => {
    const safe = sanitizeDebugValue(level.data)
    return safe && typeof safe === 'object' && !Array.isArray(safe)
      ? (safe as PlainObject)
      : {}
  }),
)

/** 表达式输入只针对脱敏后的有效数据求值，敏感字段只会得到 `[已脱敏]`。 */
const safeEvalData = computed<PlainObject>(() => {
  const out: PlainObject = {}
  for (let i = levels.value.length - 1; i >= 0; i -= 1) {
    Object.assign(out, levels.value[i])
  }
  return out
})

function evaluateExpression() {
  const source = expression.value.trim()
  if (!source) return
  expression.value = ''
  let failed: { message?: string } | undefined
  let result: unknown
  if (source.startsWith('${')) {
    const outcome = tryFilterTpl(source, safeEvalData.value, 'raw', { report: false })
    if (outcome.ok) result = outcome.value
    else failed = outcome.error
  } else {
    const outcome = tryEvalFormula(source, safeEvalData.value, {
      evalMode: true,
      defaultFilter: 'raw',
      report: false,
    })
    if (outcome.ok) result = outcome.value
    else failed = outcome.error
  }
  if (failed) {
    pushDebugLog('error', `evaluate expression \`${source}\``, `Error: ${failed.message || '未知错误'}`)
  } else {
    pushDebugLog('debug', `evaluate expression \`${source}\``, result)
  }
  debugState.tab = 'log'
}

onMounted(() => {
  document.addEventListener('mousemove', onDocumentMouseMove)
  document.addEventListener('click', onDocumentClick, true)
})

onBeforeUnmount(() => {
  onResizeEnd()
  document.removeEventListener('mousemove', onDocumentMouseMove)
  document.removeEventListener('click', onDocumentClick, true)
})
</script>

<template>
  <Teleport to="body">
    <div class="vamis-debug-hoverBox" :style="hoverStyle" />
    <div class="vamis-debug-activeBox" :style="activeStyle" />
  </Teleport>
  <div
    ref="panelEl"
    class="vamis-debug"
    :class="{ 'is-expanded': debugState.expanded, 'is-left': debugState.position === 'left' }"
    :style="panelStyle"
    @mouseup.prevent
  >
    <div class="vamis-debug-toggle" title="open debug" @click="openPanel">
      <i :class="debugState.expanded ? 'fas fa-times' : 'fas fa-bug'" />
    </div>
    <div v-if="debugState.expanded" class="vamis-debug-content">
      <div class="vamis-debug-close" title="Close" @click="closePanel">
        <i class="fas fa-times" />
      </div>
      <div class="vamis-debug-resize" @mousedown="startResize" />
      <div class="vamis-debug-tab">
        <button
          :class="{ active: debugState.tab === 'log' }"
          @click="debugState.tab = 'log'"
        >Log({{ debugState.logs.length }})</button>
        <button
          :class="{ active: debugState.tab === 'inspect' }"
          @click="debugState.tab = 'inspect'"
        >Inspect</button>
      </div>
      <div class="vamis-debug-changePosition">
        <i
          v-if="debugState.position === 'right'"
          class="fas fa-chevron-left"
          title="move to left"
          @click="movePanel"
        />
        <i
          v-else
          class="fas fa-chevron-right"
          title="move to right"
          @click="movePanel"
        />
      </div>
      <div v-if="debugState.tab === 'log'" class="vamis-debug-log">
        <button @click="clearDebugLogs">Clear Log</button>
        <div
          v-for="log in debugState.logs"
          :key="log.id"
          class="vamis-debug-logLine"
        >
          <div class="vamis-debug-logLineMsg">
            [{{ log.category }}] {{ log.message }}
          </div>
          <div v-if="log.data !== undefined" class="vamis-debug-json">
            <DebugJson
              :value="log.data"
              :default-expanded="false"
              :ellipsis-threshold="50"
            />
          </div>
        </div>
      </div>
      <div v-if="debugState.tab === 'inspect'" class="vamis-debug-inspect">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="currentColor"
          viewBox="0 0 1024 1024"
          class="vamis-debug-inspectIcon"
          :class="{ 'is-active': debugState.inspectMode }"
          @click="toggleInspectMode"
        >
          <path :d="INSPECT_ICON_PATH" />
        </svg>
        <span>
          {{
            debugState.inspectMode
              ? 'Select an element in the page to inspect it.'
              : 'Click to inspect an element.'
          }}
        </span>
        <template v-if="debugState.activeId">
          <h3>
            Component: <span class="primary">{{ activeName }}</span>
          </h3>
          <div
            v-for="(level, index) in levels"
            :key="`${debugState.activeId}-${index}`"
          >
            <h3>Data Level-{{ index }}</h3>
            <div class="vamis-debug-json">
              <DebugJson
                :value="level"
                :default-expanded="index === 0"
                :ellipsis-threshold="false"
              />
            </div>
          </div>
        </template>
      </div>
      <div v-if="debugState.activeId" class="vamis-debug-footer">
        <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 1024 1024">
          <path :d="FOOTER_ARROW_PATH" />
        </svg>
        <input
          v-model="expression"
          type="text"
          placeholder=""
          @keyup.enter="evaluateExpression"
        />
      </div>
    </div>
  </div>
</template>
