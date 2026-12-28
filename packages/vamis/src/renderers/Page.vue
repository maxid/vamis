<script setup lang="ts">
import { computed, defineComponent, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  isApiOutdated,
  buildCssBlock,
  createVamisEvent,
  evalExpression,
  eventEvalData,
  filterTpl,
  isEffectiveApi,
  requestApi,
  resolveActionMessage,
  pullRefreshEnabled,
  resolvePullRefreshConfig,
  resolveClassName,
  resolveCssVars,
  runOnEvent,
  useEnv,
  useCustomStyle,
  themeStateWeights,
  useOverlay,
  useScope,
  useScoped,
  type CustomStyleClassName,
  type PlainObject,
  type SchemaApi,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { cn } from '@maxid-open/vamis-ui'
import Remark from './rest/Remark.vue'
import Spinner from './Spinner.vue'
import PullRefresh from './PullRefresh.vue'
import { SearchQueryKey } from './data/queryHost'
import { provideActionLoading } from '../actionLoadingContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { PAGE_RUNTIME_LOCALES } from './Page.locale'

registerComponentRuntimeLocales(PAGE_RUNTIME_LOCALES)

const DEFAULT_ASIDE_MIN = 160
const DEFAULT_ASIDE_MAX = 350
const DEFAULT_ASIDE_WIDTH = 160

const props = defineProps<{
  schema: SchemaObject
  data: Record<string, any>
}>()

const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlayHost = useOverlay()
const asideWidth = ref(DEFAULT_ASIDE_WIDTH)

// PullRefresh 关闭时透传 slot，不额外包 DOM（对齐 Amis 直接渲染 PageContent）。
const PageContentShell = defineComponent({
  name: 'PageContentShell',
  inheritAttrs: false,
  setup(_, { slots }) {
    return () => {
      const nodes = slots.default?.() || []
      return nodes.length === 1 ? nodes[0] : nodes
    }
  },
})

const body = computed(() => asArray(props.schema.body || props.schema.children))
const toolbar = computed(() => asArray(props.schema.toolbar))
const aside = computed(() => asArray(props.schema.aside))
const configuredRegions = computed<string[] | null>(() => {
  const raw = props.schema.regions
  if (Array.isArray(raw)) return raw.map(String)
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',').map((item) => item.trim()).filter(Boolean)
  }
  return null
})
function regionEnabled(region: string): boolean {
  return !configuredRegions.value || configuredRegions.value.includes(region)
}
const hasAside = computed(() =>
  configuredRegions.value ? regionEnabled('aside') : aside.value.length > 0,
)
const asideOnLeft = computed(() => props.schema.asidePosition !== 'right')
const asideSticky = computed(() => props.schema.asideSticky !== false)
const asideMinWidth = computed(() => {
  const n = Number(props.schema.asideMinWidth)
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_ASIDE_MIN
})
const asideMaxWidth = computed(() => {
  const n = Number(props.schema.asideMaxWidth)
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_ASIDE_MAX
})
const viewData = computed(() => scope.value?.resolved() ?? { ...props.data })
const cssVars = computed(() =>
  resolveCssVars(props.schema.cssVars as Record<string, string> | undefined),
)
const hasTitleBlock = computed(() =>
  configuredRegions.value
    ? regionEnabled('header')
    : !!(props.schema.title || props.schema.subTitle || props.schema.remark),
)
const hasToolbar = computed(() =>
  configuredRegions.value ? regionEnabled('toolbar') : toolbar.value.length > 0,
)
const hasHeaderRow = computed(() => hasTitleBlock.value && hasToolbar.value)
const mobileUI = computed(() => {
  const explicit = props.schema.mobileUI
  if (explicit === true) return true
  if (explicit === false) return false
  if (props.schema.useMobileUI === false) return false
  return env.mobileUI === true
})
const pullRefreshProps = computed(() => resolvePullRefreshConfig(props.schema.pullRefresh))
const pullRefreshActive = computed(() =>
  pullRefreshEnabled(props.schema.pullRefresh, mobileUI.value),
)
const rootClass = computed(() =>
  cn(
    'vamis-page',
    hasAside.value && 'vamis-page--with-sidebar',
    hasAside.value && asideSticky.value && 'vamis-page--aside-sticky',
    hasAside.value && !asideOnLeft.value && 'vamis-page--right-aside',
  ),
)
const PAGE_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'baseControlClassName', weights: themeStateWeights({ defaultImportant: true }) },
  {
    key: 'headerControlClassName',
    weights: themeStateWeights({ suf: '.vamis-page__header', defaultImportant: false }),
  },
  {
    key: 'titleControlClassName',
    weights: themeStateWeights({ suf: '.vamis-page__title', defaultImportant: false }),
  },
  {
    key: 'toolbarControlClassName',
    weights: themeStateWeights({ suf: '.vamis-page__toolbar', defaultImportant: false }),
  },
  {
    key: 'bodyControlClassName',
    weights: themeStateWeights({ suf: '.vamis-page__body', defaultImportant: false }),
  },
  {
    key: 'asideControlClassName',
    weights: themeStateWeights({ suf: '.vamis-page__aside', defaultImportant: false }),
  },
]
const { themeClass: customThemeClass, wrapperClass: customWrapperClass } = useCustomStyle(
  () => props.schema,
  { classNames: PAGE_CUSTOM_STYLE_CLASSES },
)
const headerClass = computed(() =>
  cn(
    'vamis-page__header',
    resolveClassName(props.schema.headerClassName, viewData.value),
    customThemeClass('headerControlClassName'),
  ),
)
const toolbarClass = computed(() =>
  cn(
    'vamis-page__toolbar',
    resolveClassName(props.schema.toolbarClassName, viewData.value),
    customThemeClass('toolbarControlClassName'),
  ),
)
const bodyClass = computed(() =>
  cn(
    'vamis-page__body',
    resolveClassName(props.schema.bodyClassName, viewData.value),
    customThemeClass('bodyControlClassName'),
  ),
)
const asideClass = computed(() =>
  cn(
    'vamis-page__aside',
    props.schema.asideResizor ? '' : 'vamis-page__aside--with-width',
    resolveClassName(props.schema.asideClassName, viewData.value),
    customThemeClass('asideControlClassName'),
  ),
)
const asideStyle = computed(() =>
  props.schema.asideResizor ? { width: `${asideWidth.value}px` } : undefined,
)
const asideIsTpl = computed(() => typeof props.schema.aside === 'string')
const titleText = computed(() =>
  typeof props.schema.title === 'string' ? filterTpl(props.schema.title, viewData.value) : '',
)
const subTitleText = computed(() =>
  typeof props.schema.subTitle === 'string' ? filterTpl(props.schema.subTitle, viewData.value) : '',
)
const remarkSchema = computed<SchemaObject | null>(() => {
  const remark = props.schema.remark
  const placement = props.schema.remarkPlacement || 'bottom'
  if (typeof remark === 'string' && remark) {
    return { type: 'remark', content: remark, placement }
  }
  if (isNodeObject(remark)) {
    return remark.type ? { placement, ...remark } : { type: 'remark', placement, ...remark }
  }
  return null
})
const cssText = computed(() => buildCssBlock(props.schema.css))
const actionLoadingCount = ref(0)
const actionLoading = computed(() => actionLoadingCount.value > 0)
const spinnerSchema = computed<SchemaObject>(() => ({
  type: 'spinner',
  show: (loading.value && !silentLoading.value) || actionLoading.value,
  overlay: true,
  size: 'lg',
  loadingConfig: props.schema.loadingConfig,
}))

provideActionLoading({
  begin() {
    actionLoadingCount.value += 1
    let active = true
    return {
      end() {
        if (!active) return
        active = false
        actionLoadingCount.value = Math.max(0, actionLoadingCount.value - 1)
      },
      endRequest() {
        if (!active) return
        active = false
        actionLoadingCount.value = Math.max(0, actionLoadingCount.value - 1)
      },
    }
  },
})

function isNodeObject(value: unknown): value is SchemaObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function eventCtx(data: PlainObject, type = '') {
  const event = createVamisEvent(type, data)
  return {
    env,
    data: eventEvalData(data, event),
    scoped,
    overlay: overlayHost,
    scope: scope.value,
    event,
  }
}

function setData(values: PlainObject, replace = false) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return
  scope.value?.merge(values, replace ? 'override' : 'merge')
}

let mounted = false
const loading = ref(false)
const silentLoading = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let dragStartX = 0
let dragStartWidth = DEFAULT_ASIDE_WIDTH

function clearTimer() {
  if (timer != null) {
    clearTimeout(timer)
    timer = undefined
  }
}

function schedulePoll() {
  if (!mounted) return
  const interval = Number(props.schema.interval)
  if (!Number.isFinite(interval) || interval <= 0) return
  const stop = props.schema.stopAutoRefreshWhen
  if (typeof stop === 'string' && evalExpression(stop, viewData.value)) return
  timer = setTimeout(() => {
    void fetchInit({ silent: !!props.schema.silentPolling })
  }, Math.max(interval, 1000))
}

function initApiObject(api: SchemaApi | undefined): SchemaObject | undefined {
  return api && typeof api === 'object' && !Array.isArray(api) ? (api as SchemaObject) : undefined
}

function hasInitApiMessage(api: SchemaApi | undefined, kind: 'success' | 'failed'): boolean {
  const msg = initApiObject(api)?.messages
  if (!msg || typeof msg !== 'object') return false
  const raw = (msg as Record<string, unknown>)[kind]
  return typeof raw === 'string' ? raw.trim().length > 0 : Boolean(raw)
}

function initMessageData(payload: { data?: unknown; msg?: unknown }): PlainObject {
  return {
    ...viewData.value,
    ...(payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? (payload.data as PlainObject)
      : {}),
    responseMsg: typeof payload.msg === 'string' ? payload.msg : '',
  }
}

async function fetchInit(options: { silent?: boolean; initial?: boolean } = {}) {
  const initApi = props.schema.initApi as SchemaApi | undefined
  const allowed = options.initial
    ? isEffectiveApi(initApi, viewData.value, props.schema.initFetch, props.schema.initFetchOn)
    : isEffectiveApi(initApi, viewData.value)
  if (!allowed) return
  if (loading.value) return
  const apiObj = initApiObject(initApi)
  const effectiveSilent = options.silent === true || apiObj?.silent === true
  loading.value = true
  silentLoading.value = effectiveSilent
  clearTimer()
  try {
    const result = await requestApi(initApi, { env, data: viewData.value, reason: 'init' })
    const payload = result.payload
    const ok = !result.skipped && result.ok
    if (ok && result.data && typeof result.data === 'object') {
      scope.value?.merge(result.data as PlainObject, result.replaceData ? 'override' : 'merge')
    }
    const eventData: PlainObject = {
      ...viewData.value,
      ...(payload.data && typeof payload.data === 'object' ? payload.data : {}),
      responseData: payload.data ?? {},
      responseStatus: payload.status ?? (ok ? 0 : 1),
      responseMsg: payload.msg || '',
      error: !ok,
    }
    await runOnEvent(props.schema, 'inited', eventCtx(eventData, 'inited'))
    if (ok) {
      if (!effectiveSilent && hasInitApiMessage(initApi, 'success')) {
        const successMsg = resolveActionMessage('success', payload, {
          api: initApi,
          data: initMessageData(payload),
        })
        if (successMsg) env.notify('success', successMsg)
      }
      schedulePoll()
    } else if (!result.skipped && !effectiveSilent) {
      const failedMsg =
        resolveActionMessage('failed', payload, {
          api: initApi,
          data: initMessageData(payload),
        }) ||
        payload.msg ||
        translateComponentRuntime(env, 'Page.runtime.initFailed')
      if (failedMsg) env.notify('error', failedMsg)
    }
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : translateComponentRuntime(env, 'Page.runtime.initFailed')
    await runOnEvent(
      props.schema,
      'inited',
      eventCtx(
        {
          ...viewData.value,
          responseData: {},
          responseStatus: 1,
          responseMsg: msg,
          error: true,
        },
        'inited',
      ),
    )
    if (!effectiveSilent) {
      const failedMsg =
        resolveActionMessage(
          'failed',
          { status: 1, msg, data: {} },
          { api: initApi, data: { ...viewData.value, responseMsg: msg } },
        ) ||
        msg ||
        translateComponentRuntime(env, 'Page.runtime.initFailed')
      if (failedMsg) env.notify('error', failedMsg)
    }
  } finally {
    loading.value = false
    silentLoading.value = false
  }
}

async function reload(extra?: PlainObject, replace = false) {
  if (extra && typeof extra === 'object') {
    scope.value?.merge(extra, replace ? 'override' : 'merge')
  } else if (replace) {
    scope.value?.merge({}, 'override')
  }
  await fetchInit()
}

async function handleRefresh() {
  const ctx = eventCtx(viewData.value, 'pullRefresh')
  await runOnEvent(props.schema, 'pullRefresh', ctx)
  if (ctx.event.prevented) return
  await reload()
}

const pageApi = {
  name: String(props.schema.id || props.schema.name || ''),
  reload,
  getData: () => scope.value?.resolved() ?? { ...props.data },
  setData,
}

provide(SearchQueryKey, (extra: PlainObject) => reload(extra))
scoped?.register(pageApi)

function onResizeMove(event: MouseEvent) {
  const dx = event.clientX - dragStartX
  const raw = asideOnLeft.value ? dragStartWidth + dx : dragStartWidth - dx
  const min = asideMinWidth.value
  const max = Math.max(min, asideMaxWidth.value)
  asideWidth.value = Math.min(Math.max(raw, min), max)
}

function onResizeUp() {
  document.removeEventListener('mousemove', onResizeMove)
  document.removeEventListener('mouseup', onResizeUp)
  document.body.style.removeProperty('cursor')
  document.body.style.removeProperty('user-select')
}

function onResizeDown(event: MouseEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  dragStartX = event.clientX
  dragStartWidth = asideWidth.value
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
  document.addEventListener('mousemove', onResizeMove)
  document.addEventListener('mouseup', onResizeUp)
}

onMounted(async () => {
  mounted = true
  const min = asideMinWidth.value
  const max = Math.max(min, asideMaxWidth.value)
  asideWidth.value = Math.min(Math.max(DEFAULT_ASIDE_WIDTH, min), max)
  const initCtx = eventCtx(viewData.value, 'init')
  await runOnEvent(props.schema, 'init', initCtx)
  if (initCtx.event.prevented) return
  await fetchInit({ initial: true })
})
watch(
  () => [props.schema.initApi, viewData.value] as const,
  (curr, prev) => {
    if (!prev) return
    const initFetch = props.schema.initFetch
    const initFetchOn = props.schema.initFetchOn
    const becameFetchable =
      typeof initFetchOn === 'string' &&
      initFetch !== false &&
      !isEffectiveApi(curr[0], prev[1], initFetch, initFetchOn) &&
      isEffectiveApi(curr[0], curr[1], initFetch, initFetchOn)
    if (
      becameFetchable ||
      (initFetch !== false && isApiOutdated(prev[0], curr[0], prev[1], curr[1]))
    ) {
      void fetchInit()
    }
  },
)

onBeforeUnmount(() => {
  mounted = false
  clearTimer()
  onResizeUp()
  scoped?.unregister(pageApi)
})
</script>

<template>
  <div :class="[rootClass, customThemeClass('baseControlClassName'), customWrapperClass]" :style="cssVars">
    <component :is="'style'" v-if="cssText">{{ cssText }}</component>
    <div v-if="hasAside" :class="asideClass" :style="asideStyle">
      <div v-if="asideIsTpl" class="vamis-page__aside-tpl">
        <SchemaRenderer v-for="(node, i) in aside" :key="'a' + i" :schema="node" />
      </div>
      <template v-else>
        <SchemaRenderer v-for="(node, i) in aside" :key="'a' + i" :schema="node" />
      </template>
      <div
        v-if="schema.asideResizor"
        class="vamis-page__resizor"
        @mousedown="onResizeDown"
      />
    </div>
    <component
      :is="pullRefreshActive ? PullRefresh : PageContentShell"
      v-bind="pullRefreshActive ? pullRefreshProps : {}"
      @refresh="handleRefresh"
    >
      <div class="vamis-page__content">
        <div class="vamis-page__main">
          <div v-if="hasHeaderRow" class="vamis-page__header-row">
            <div :class="headerClass">
              <h1 v-if="schema.title" :class="['vamis-page__title', customThemeClass('titleControlClassName')]">
                <SchemaRenderer v-if="isNodeObject(schema.title)" :schema="schema.title" />
                <template v-else>{{ titleText }}</template>
                <Remark v-if="remarkSchema" :schema="remarkSchema" :data="viewData" />
              </h1>
              <small v-if="schema.subTitle" class="vamis-page__subtitle">
                <SchemaRenderer v-if="isNodeObject(schema.subTitle)" :schema="schema.subTitle" />
                <template v-else>{{ subTitleText }}</template>
              </small>
            </div>
            <div :class="toolbarClass">
              <SchemaRenderer v-for="(node, i) in toolbar" :key="'t' + i" :schema="node" />
            </div>
          </div>
          <div v-else-if="hasTitleBlock" :class="headerClass">
            <h1 v-if="schema.title" :class="['vamis-page__title', customThemeClass('titleControlClassName')]">
              <SchemaRenderer v-if="isNodeObject(schema.title)" :schema="schema.title" />
              <template v-else>{{ titleText }}</template>
              <Remark v-if="remarkSchema" :schema="remarkSchema" :data="viewData" />
            </h1>
            <small v-if="schema.subTitle" class="vamis-page__subtitle">
              <SchemaRenderer v-if="isNodeObject(schema.subTitle)" :schema="schema.subTitle" />
              <template v-else>{{ subTitleText }}</template>
            </small>
          </div>
          <div v-else-if="hasToolbar" :class="toolbarClass">
            <SchemaRenderer v-for="(node, i) in toolbar" :key="'t' + i" :schema="node" />
          </div>
          <div v-if="regionEnabled('body')" :class="bodyClass">
            <Spinner :schema="spinnerSchema" />
            <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
          </div>
        </div>
      </div>
    </component>
  </div>
</template>
