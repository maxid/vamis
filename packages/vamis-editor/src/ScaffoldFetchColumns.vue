<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { getByPath, pushToast, useData, useEnv, useValueHost, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { useEditorTranslate } from './editor-i18n'
import { Button } from '@maxid-open/vamis-ui'
import { extractRowsFromApiResponse, normalizeScaffoldFetchApi, rowsToScaffoldColumns } from './scaffold-api'
import { SCAFFOLD_FETCHER_KEY } from './scaffold-steps'

const props = defineProps<{
  schema: SchemaObject
}>()

const data = useData()
const host = useValueHost()
const env = useEnv()
const injectedFetcher = inject(SCAFFOLD_FETCHER_KEY, null)

const loading = ref(false)
const statusKey = ref('')
const statusParams = ref<Record<string, unknown>>({})
const statusText = computed(() => (statusKey.value ? t(statusKey.value, statusParams.value) : ''))
const statusError = ref(false)

function setStatus(key: string, params?: Record<string, unknown>) {
  statusKey.value = key
  statusParams.value = params || {}
}

const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const buttonLabel = computed(() =>
  !props.schema.buttonLabel || props.schema.buttonLabel === '格式校验并自动生成列配置'
    ? t('Editor.scaffoldFetch.button')
    : String(props.schema.buttonLabel),
)
const linkMode = computed(() => props.schema.linkMode === true)

async function onClick() {
  if (loading.value) return
  const apiField = String(props.schema.apiField || 'api')
  const targetField = String(props.schema.targetField || 'columns')
  const api = normalizeScaffoldFetchApi(getByPath(data.value, apiField))
  if (!api) {
    setStatus('Editor.scaffoldFetch.missingApi')
    statusError.value = true
    pushToast('warning', statusText.value)
    return
  }
  const fetcher = injectedFetcher ? injectedFetcher() : env.fetcher
  loading.value = true
  setStatus('')
  statusError.value = false
  try {
    const response = await fetcher(api, {})
    const rows = extractRowsFromApiResponse(response)
    if (!rows || !rows.length) {
      setStatus('Editor.scaffoldFetch.invalidFormat')
      statusError.value = true
      pushToast('warning', statusText.value)
      return
    }
    const columns = rowsToScaffoldColumns(rows)
    host?.setValue(targetField, columns)
    setStatus('Editor.scaffoldFetch.generated', { count: columns.length })
    statusError.value = false
  } catch (error) {
    setStatus('Editor.scaffoldFetch.requestFailed', {
      detail: error instanceof Error ? error.message : String(error),
    })
    statusError.value = true
    pushToast('error', statusText.value)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div
    class="vamis-form-item vamis-form-item--horizontal vamis-scaffold-fetch-row"
    data-panel-control="scaffold-fetch-columns"
  >
    <div class="vamis-form-item__label"></div>
    <div class="vamis-form-item__value">
      <Button
        type="button"
        :variant="linkMode ? 'link' : 'outline'"
        size="sm"
        class="vamis-scaffold-fetch-btn"
        :class="[
          linkMode ? 'is-link' : 'is-outline',
          { 'is-loading': loading },
        ]"
        data-action="fetch-scaffold-columns"
        :disabled="loading"
        @click="onClick"
      >{{ buttonLabel }}</Button>
      <p
        v-if="statusText"
        class="vamis-scaffold-fetch-status"
        :class="{ 'is-error': statusError }"
        data-scaffold-fetch-status
        role="status"
      >{{ statusText }}</p>
    </div>
  </div>
</template>
