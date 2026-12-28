<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { SearchQueryKey } from './data/queryHost'
import {
  SchemaRenderer,
  applySchemaEnv,
  asArray,
  createVamisEvent,
  eventEvalData,
  evalExpression,
  runOnEvent,
  createStoreId,
  filterTpl,
  initServiceDataProviders,
  isApiOutdated,
  normalizeServiceWsApi,
  requestApi,
  replaceSchemaText,
  schemaEnvIsMobile,
  serviceRemoteSchema,
  translateSchemaText,
  useEnv,
  useFormApi,
  useRendererHub,
  useScope,
  useScoped,
  type PlainObject,
  type SchemaApi,
  type SchemaNode,
  type SchemaObject,
  type ServiceDataProviderCollection,
  type ServiceProviderEvent,
} from '@maxid-open/vamis-core'
import Spinner from './Spinner.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { SERVICE_RUNTIME_LOCALES } from './Service.locale'

registerComponentRuntimeLocales(SERVICE_RUNTIME_LOCALES)

const props = defineProps<{
  schema: SchemaObject
  data: Record<string, any>
}>()

const env = useEnv()
const hub = useRendererHub()
const scoped = useScoped()
const scope = useScope()
const formApi = useFormApi()
const store = hub.add({
  id: createStoreId('service'),
  type: 'service',
  name: props.schema.name,
  data: {
    ...((props.schema.data && typeof props.schema.data === 'object' ? props.schema.data : {}) as Record<string, any>),
  },
})
const remoteSchemaRaw = ref<SchemaNode[]>([])
const remoteSchema = computed(() => {
  void env.locale
  return replaceSchemaText(
    translateSchemaText(remoteSchemaRaw.value, env.translate),
    env.replaceText,
    env.replaceTextIgnoreKeys,
  )
})
const errorKey = ref(0)
const errorMessageKey = ref('')
let pollTimer: ReturnType<typeof setInterval> | undefined
const firedInit = ref(false)
const dataProviders = ref<ServiceDataProviderCollection>(
  initServiceDataProviders(props.schema.dataProvider, env.trusted === true),
)
const dataProviderUnsubscribe: Partial<Record<ServiceProviderEvent, () => void>> = {}
let wsSocket: { close?: () => void } | undefined
let wsGeneration = 0

/** 对齐 Amis hasRemoteData 同步：本域在前，父域/表单后写，避免上次接口的 `tpl` 盖住联动字段。 */
function layerData(extra: Record<string, unknown> = {}): PlainObject {
  return { ...store.data, ...props.data, ...extra }
}

async function emitServiceEvent(eventName: string, extra: Record<string, unknown> = {}) {
  const eventData = layerData(extra)
  const event = createVamisEvent(eventName, eventData)
  await runOnEvent(props.schema, eventName, {
    env,
    data: eventEvalData(eventData, event),
    scoped,
    event,
    scope: scope.value,
    form: formApi,
  })
  return event
}

const body = computed(() => {
  if (remoteSchema.value.length) return remoteSchema.value
  return asArray(props.schema.body || store.data.body)
})
const spinnerSchema = computed<SchemaObject>(() => ({
  type: 'spinner',
  show: store.fetching,
  overlay: true,
  size: 'lg',
  loadingConfig: props.schema.loadingConfig,
}))
const errorAlert = computed<SchemaObject | null>(() => {
  void env.locale
  const msg = errorMessageKey.value
    ? translateComponentRuntime(env, errorMessageKey.value)
    : store.error
  if (!msg || props.schema.showErrorMsg === false) return null
  return {
    type: 'alert',
    level: 'danger',
    showCloseButton: true,
    body: msg,
  }
})

function customFailMessage(): string {
  const messages = props.schema.messages
  const failed =
    messages && typeof messages === 'object' ? (messages as Record<string, unknown>).fetchFailed : undefined
  if (typeof failed === 'string' && failed) return failed
  return ''
}

function failMessage(fallbackKey = 'Service.runtime.initFailed') {
  return customFailMessage() || translateComponentRuntime(env, fallbackKey)
}

function setError(msg: string, key = '') {
  store.error = msg
  errorMessageKey.value = key
  errorKey.value += 1
}

function clearError() {
  store.error = ''
  errorMessageKey.value = ''
}

function applyFetchedData(data: unknown, replace = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return
  const rec = data as Record<string, unknown>
  if (replace) {
    for (const key of Object.keys(store.data)) delete store.data[key]
    Object.assign(store.data, rec)
  } else {
    Object.assign(store.data, rec)
  }
  scope.value?.merge(rec, replace ? 'override' : 'merge', 'api')
  formApi?.setData?.(rec as PlainObject, replace, 'api')
}

function applySchemaResult(data: unknown) {
  const resolved = applySchemaEnv(data, env.locale, schemaEnvIsMobile())
  remoteSchemaRaw.value = serviceRemoteSchema(resolved)
  if (!resolved || typeof resolved !== 'object' || Array.isArray(resolved)) return
  const nested = (resolved as Record<string, unknown>).data
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    applyFetchedData(nested)
  }
}

async function fetchOne(
  api: SchemaApi | undefined,
  reason: 'init' | 'reload',
  silent = false,
  data?: PlainObject,
) {
  if (!api) return null
  if (!silent) store.fetching = true
  try {
    const result = await requestApi(
      api,
      {
        env,
        data: data ?? layerData(),
        reason,
      },
      { autoAppend: true },
    )
    if (!result.skipped && !result.ok) {
      const key = 'Service.runtime.loadFailed'
      const custom = customFailMessage()
      const msg = result.payload.msg || custom || translateComponentRuntime(env, key)
      setError(msg, result.payload.msg || custom ? '' : key)
      env.notify('error', msg)
    } else if (!result.skipped && result.ok) {
      clearError()
      const messages = props.schema.messages
      const success =
        messages && typeof messages === 'object' ? (messages as Record<string, unknown>).fetchSuccess : undefined
      if (typeof success === 'string' && success) env.notify('success', success)
    }
    return result
  } catch (error) {
    const key = 'Service.runtime.loadFailed'
    const custom = customFailMessage()
    const hasMessage = error instanceof Error
    const msg = custom || (hasMessage ? error.message : translateComponentRuntime(env, key))
    setError(msg, custom || hasMessage ? '' : key)
    env.notify('error', msg)
    return null
  } finally {
    if (!silent) store.fetching = false
  }
}

function shouldStopPolling(): boolean {
  const expr = props.schema.stopAutoRefreshWhen
  if (typeof expr !== 'string' || !expr) return false
  try {
    return !!evalExpression(expr, layerData())
  } catch {
    return false
  }
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = undefined
}

function closeWs() {
  wsGeneration += 1
  const socket = wsSocket
  wsSocket = undefined
  if (socket && typeof socket.close === 'function') {
    try {
      socket.close()
    } catch (error) {
      console.error(error)
    }
  }
}

function runWs(ws: unknown, data: PlainObject) {
  closeWs()
  if (!ws) return
  const wsApi = normalizeServiceWsApi(ws, data)
  if (!wsApi) return
  const generation = wsGeneration
  const fetcher = env.wsFetcher
  if (typeof fetcher !== 'function') {
    const key = 'Service.runtime.wsUnavailable'
    setError(translateComponentRuntime(env, key), key)
    return
  }
  const reportWsError = (error: unknown) => {
    if (generation !== wsGeneration) return
    const key = 'Service.runtime.wsFailed'
    const hasMessage =
      error instanceof Error || (typeof error === 'string' && error.length > 0)
    const msg = hasMessage
      ? error instanceof Error
        ? error.message
        : String(error)
      : translateComponentRuntime(env, key)
    setError(msg, hasMessage ? '' : key)
    env.notify('error', msg)
  }
  try {
    const handle = fetcher(
      wsApi,
      (message: unknown) => {
        if (generation !== wsGeneration) return
        if (!message || typeof message !== 'object') return
        const payload = message as Record<string, unknown>
        let returndata: unknown = message
        if ('status' in payload && 'data' in payload) {
          returndata = payload.data
          if (payload.status !== 0) {
            const failed = wsApi.messages?.failed
            const key = 'Service.runtime.wsFailed'
            const hasMessage = failed != null || payload.msg != null
            const msg = String(
              failed ?? payload.msg ?? translateComponentRuntime(env, key),
            )
            setError(msg, hasMessage ? '' : key)
            env.notify('error', msg)
            return
          }
        }
        applyFetchedData(returndata)
        void runDataProvider('onWsFetched')
        void emitServiceEvent('fetchInited', {
          responseData: returndata,
          responseStatus: 0,
          responseMsg: '',
          error: false,
        })
        if (shouldStopPolling()) stopPolling()
        else startPolling()
      },
      reportWsError,
    )
    if (handle && typeof handle === 'object' && generation === wsGeneration) {
      wsSocket = handle
    }
  } catch (error) {
    reportWsError(error)
  }
}

function startPolling() {
  stopPolling()
  const interval = Number(props.schema.interval)
  if (!Number.isFinite(interval) || interval < 1000) return
  pollTimer = setInterval(() => {
    if (shouldStopPolling()) {
      stopPolling()
      return
    }
    void reload(undefined, false, props.schema.silentPolling === true)
  }, interval)
}

function setData(values: PlainObject, replace = false) {
  if (replace) {
    for (const key of Object.keys(store.data)) delete store.data[key]
  }
  Object.assign(store.data, values)
  scope.value?.merge(values, replace ? 'override' : 'merge', 'action')
}

function dataProviderSetData(data: PlainObject) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return
  setData(data)
}

function runDataProviderUnsubscribe(event?: ServiceProviderEvent) {
  const dispose = (fn?: () => void) => {
    if (typeof fn !== 'function') return
    try {
      fn()
    } catch (error) {
      console.error(error)
    }
  }
  if (event) {
    dispose(dataProviderUnsubscribe[event])
    delete dataProviderUnsubscribe[event]
    return
  }
  for (const key of Object.keys(dataProviderUnsubscribe) as ServiceProviderEvent[]) {
    dispose(dataProviderUnsubscribe[key])
    delete dataProviderUnsubscribe[key]
  }
}

async function runDataProvider(event: ServiceProviderEvent) {
  runDataProviderUnsubscribe(event)
  const fn = dataProviders.value[event]
  if (typeof fn !== 'function') return
  const unsubscribe = await fn({ ...store.data }, dataProviderSetData, env)
  if (typeof unsubscribe === 'function') dataProviderUnsubscribe[event] = unsubscribe as () => void
}

async function reload(extra?: Record<string, any>, replace = false, silent = false, flags?: { api?: boolean; schema?: boolean; provider?: boolean }) {
  if (extra && typeof extra === 'object') setData(extra, replace)
  const loadApi = flags?.api !== false && props.schema.api
  const loadSchema = flags?.schema !== false && props.schema.schemaApi
  if (loadApi) {
    const result = await fetchOne(props.schema.api, 'reload', silent)
    if (result && !result.skipped) {
      if (result.ok) applyFetchedData(result.data, result.replaceData)
      if (flags?.provider) void runDataProvider('onApiFetched')
      void emitServiceEvent('fetchInited', {
        responseData: result.data,
        responseStatus: result.payload?.status,
        responseMsg: result.payload?.msg,
        error: !result.ok,
      })
    }
  }
  if (loadSchema) {
    const result = await fetchOne(props.schema.schemaApi, 'reload', silent)
    if (result && !result.skipped) {
      if (result.ok) applySchemaResult(result.data)
      if (flags?.provider) void runDataProvider('onSchemaApiFetched')
      void emitServiceEvent('fetchSchemaInited', {
        responseData: result.data,
        responseStatus: result.payload?.status,
        responseMsg: result.payload?.msg,
        error: !result.ok,
      })
    }
  }
}

async function rebuild(args?: PlainObject) {
  if (args && typeof args === 'object') setData(args)
  stopPolling()
  if (props.schema.schemaApi) {
    const result = await fetchOne(
      props.schema.schemaApi,
      'reload',
      false,
      args ? { ...layerData(), ...args } : undefined,
    )
    if (result && !result.skipped) {
      if (result.ok) applySchemaResult(result.data)
      void runDataProvider('onSchemaApiFetched')
      void emitServiceEvent('fetchSchemaInited', {
        responseData: result.data,
        responseStatus: result.payload?.status,
        responseMsg: result.payload?.msg,
        error: !result.ok,
      })
    }
  }
  void runDataProvider('inited')
  startPolling()
}

async function doAction(action: unknown, _ctx?: PlainObject) {
  const rec = action && typeof action === 'object' ? (action as Record<string, unknown>) : {}
  const type = String(rec.actionType || '')
  if (type === 'rebuild') {
    const args = rec.args && typeof rec.args === 'object' && !Array.isArray(rec.args) ? (rec.args as PlainObject) : {}
    await rebuild(args)
    return
  }
  if (type === 'reload') {
    const extra = rec.data && typeof rec.data === 'object' && !Array.isArray(rec.data) ? (rec.data as PlainObject) : undefined
    await reload(extra, rec.dataMergeMode === 'override')
  }
}

const api = {
  get name() {
    return filterTpl(String(props.schema.name || props.schema.id || ''), layerData())
  },
  get id() {
    const id = props.schema.id
    return id != null && id !== '' ? String(id) : undefined
  },
  reload,
  getData: () => ({ ...store.data }),
  setData,
  doAction,
}
provide(SearchQueryKey, (extra: Record<string, unknown>) => reload(extra))
scoped?.register(api)
onMounted(async () => {
  if (!firedInit.value) {
    firedInit.value = true
    const initEvent = await emitServiceEvent('init')
    if (initEvent?.prevented) return
  }
  const loadApi = props.schema.initFetch !== false
  const loadSchema = props.schema.initFetchSchema !== false
  const pending =
    loadApi || loadSchema
      ? reload(undefined, false, false, { api: loadApi, schema: loadSchema, provider: true })
      : Promise.resolve()
  void runDataProvider('inited')
  if (props.schema.ws) runWs(props.schema.ws, layerData())
  await pending
  startPolling()
})
watch(
  () => props.schema.dataProvider,
  (curr, prev) => {
    if (curr === prev) return
    runDataProviderUnsubscribe()
    dataProviders.value = initServiceDataProviders(curr, env.trusted === true)
    if (dataProviders.value.inited) void runDataProvider('inited')
  },
)
watch(
  () => [props.schema.api, props.schema.schemaApi, props.data] as const,
  (curr, prev) => {
    if (!prev) return
    const prevData = prev[2] || {}
    const currData = curr[2] || {}
    const apiOut = isApiOutdated(prev[0], curr[0], prevData, currData)
    const schemaOut = isApiOutdated(prev[1], curr[1], prevData, currData)
    if (apiOut || schemaOut) void reload()
  },
)
watch(
  () => [props.schema.interval, props.schema.stopAutoRefreshWhen] as const,
  () => startPolling(),
)
watch(
  () => props.schema.ws,
  (curr, prev) => {
    if (curr === prev) return
    if (!curr) {
      closeWs()
      return
    }
    runWs(curr, layerData())
  },
)
onBeforeUnmount(stopPolling)
onBeforeUnmount(() => {
  closeWs()
  runDataProviderUnsubscribe()
  scoped?.unregister(api)
  hub.remove(store.id)
})
</script>

<template>
  <div data-vamis-service>
    <SchemaRenderer v-if="errorAlert" :key="errorKey" :schema="errorAlert" />
    <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" :extra-data="store.data" />
    <Spinner :schema="spinnerSchema" />
  </div>
</template>
