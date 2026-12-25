<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { getByPath, pushToast, useData, useEnv, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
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
const statusText = ref('')
const statusError = ref(false)

const buttonLabel = computed(() =>
  String(props.schema.buttonLabel || '格式校验并自动生成列配置'),
)
const linkMode = computed(() => props.schema.linkMode === true)

async function onClick() {
  if (loading.value) return
  const apiField = String(props.schema.apiField || 'api')
  const targetField = String(props.schema.targetField || 'columns')
  const api = normalizeScaffoldFetchApi(getByPath(data.value, apiField))
  if (!api) {
    statusText.value = '请先填写接口地址'
    statusError.value = true
    pushToast('warning', '请先填写接口地址')
    return
  }
  const fetcher = injectedFetcher ? injectedFetcher() : env.fetcher
  loading.value = true
  statusText.value = ''
  statusError.value = false
  try {
    const response = await fetcher(api, {})
    const rows = extractRowsFromApiResponse(response)
    if (!rows || !rows.length) {
      statusText.value = 'API返回格式不正确，请点击接口地址右侧示例查看CRUD数据接口结构要求'
      statusError.value = true
      pushToast('warning', statusText.value)
      return
    }
    const columns = rowsToScaffoldColumns(rows)
    host?.setValue(targetField, columns)
    statusText.value = `已生成 ${columns.length} 列`
    statusError.value = false
  } catch (error) {
    statusText.value = `接口请求失败：${error instanceof Error ? error.message : String(error)}`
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
