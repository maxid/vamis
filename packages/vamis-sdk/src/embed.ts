import { createApp, h, nextTick, reactive, ref } from 'vue'
import { createPinia } from 'pinia'
import {
  VamisRoot,
  createDefaultEnv,
  getDefaultLocale,
  parseSchemaText,
  runActions,
  type ApiObject,
  type DirectionInput,
  type Payload,
  type PlainObject,
  type RendererConfig,
  type RendererEnv,
} from '@maxid-open/vamis'
import type { ActionSchema, ScopedContext } from '@maxid-open/vamis-core'

export type { DirectionInput } from '@maxid-open/vamis'

export type EmbedProps = {
  data?: PlainObject
  context?: PlainObject
  locale?: string
  /** 书写方向：`ltr` / `rtl`；缺省 `auto` 按 locale 与宿主 DOM 决定。 */
  direction?: DirectionInput
  /** 实例级局部渲染器覆盖/自定义组件表，不写入全局注册表。 */
  renderers?: Record<string, import('@maxid-open/vamis-core').LocalRendererEntry>
  /** 外观作用域：默认 'document'；嵌入宿主时传 'local' 避免改 documentElement 全局主题。 */
  appearanceScope?: 'local' | 'document'
}

const THEME_PACKS = new Set(['cxd', 'antd', 'ang', 'dark', 'green', 'amber', 'gold'])
const LEGACY_THEME: Record<string, string> = {
  blue: 'cxd',
  sky: 'antd',
  rose: 'cxd',
}

function applyEmbedTheme(host: HTMLElement, theme: string | undefined) {
  if (!theme) return
  const pack = THEME_PACKS.has(theme) ? theme : LEGACY_THEME[theme] || theme
  if (!pack) return
  host.dataset.theme = pack
  host.classList.toggle('dark', pack === 'dark')
  host.dataset.accent = pack === 'green' || pack === 'amber' || pack === 'gold' ? pack : 'blue'
}

export type EmbedEnv = Partial<RendererEnv> & {
  theme?: string
  requestAdaptor?: (api: unknown) => unknown | Promise<unknown>
  responseAdaptor?: (...args: unknown[]) => unknown
  toastPosition?: string
}

export type VamisScoped = {
  updateProps(props: EmbedProps, callback?: () => void): void
  updateSchema(schema: unknown, props?: EmbedProps): void
  unmount(): void
  getComponentByName(name: string): unknown
  getComponentById(id: string): unknown
  getComponents(): unknown[]
  doAction(actions: unknown, ctx?: PlainObject): Promise<void>
}

export function normalizeEmbedSchema(schema: unknown): unknown {
  if (typeof schema === 'string') return parseSchemaText(schema)
  return schema
}

function resolveContainer(container: string | HTMLElement): {
  host: HTMLElement
  created: HTMLElement | null
} {
  const found =
    typeof container === 'string' ? document.querySelector(container) : container
  if (!found || !(found instanceof HTMLElement)) {
    throw new Error(
      `vamis.embed: container not found: ${typeof container === 'string' ? container : '[HTMLElement]'}`,
    )
  }
  if (found === document.body) {
    const host = document.createElement('div')
    document.body.appendChild(host)
    return { host, created: host }
  }
  return { host: found, created: null }
}

function makeEnv(env?: EmbedEnv): RendererEnv {
  const extras = env || {}
  const { requestAdaptor, responseAdaptor, toastPosition: _toastPosition, ...rest } = extras
  const resolved = createDefaultEnv(rest)
  if (!requestAdaptor && !responseAdaptor) return resolved
  const inner = resolved.fetcher
  resolved.fetcher = async (api, data) => {
    const next = requestAdaptor ? await requestAdaptor(api) : api
    const payload = await inner(next as ApiObject, data)
    return responseAdaptor ? (responseAdaptor(payload, api, data) as Payload) : payload
  }
  return resolved
}

export function embed(
  container: string | HTMLElement,
  schema: unknown,
  props?: EmbedProps,
  env?: EmbedEnv,
): VamisScoped {
  const { host, created } = resolveContainer(container)
  host.dataset.density ||= 'compact'
  applyEmbedTheme(host, env?.theme)

  const state = reactive({
    schema: normalizeEmbedSchema(schema),
    data: { ...(props?.data || {}) } as PlainObject,
    locale: props?.locale || env?.locale || getDefaultLocale(),
    direction: props?.direction,
    renderers: props?.renderers,
    appearanceScope: props?.appearanceScope,
    env: makeEnv(env),
  })
  const rootRef = ref<{ scoped?: ScopedContext } | null>(null)

  const app = createApp({
    name: 'VamisEmbed',
    setup() {
      return () =>
        h('div', { class: 'vamis-sdk' }, [
          h(VamisRoot, {
            ref: rootRef,
            schema: state.schema,
            data: state.data,
            locale: state.locale,
            direction: state.direction,
            renderers: state.renderers,
            appearanceScope: state.appearanceScope,
            env: state.env,
          }),
        ])
    },
  })
  app.use(createPinia())
  app.mount(host)

  let alive = true
  function assertAlive() {
    if (!alive) throw new Error('vamis.embed: instance already unmounted')
  }

  function rootScoped(): ScopedContext | undefined {
    return rootRef.value?.scoped
  }

  function asActions(value: unknown): ActionSchema[] {
    if (!value) return []
    if (Array.isArray(value)) return value as ActionSchema[]
    if (typeof value === 'object' && Array.isArray((value as { actions?: ActionSchema[] }).actions)) {
      return (value as { actions: ActionSchema[] }).actions
    }
    if (typeof value === 'object') return [value as ActionSchema]
    return []
  }

  return {
    updateProps(next, callback) {
      assertAlive()
      if (next.data) Object.assign(state.data, next.data)
      if (next.locale !== undefined) state.locale = next.locale
      if (next.direction !== undefined) state.direction = next.direction
      if (next.renderers !== undefined) state.renderers = next.renderers
      if (next.appearanceScope !== undefined) state.appearanceScope = next.appearanceScope
      if (callback) void nextTick(callback)
    },
    updateSchema(nextSchema, nextProps) {
      assertAlive()
      state.schema = normalizeEmbedSchema(nextSchema)
      if (nextProps?.data) Object.assign(state.data, nextProps.data)
      if (nextProps?.locale !== undefined) state.locale = nextProps.locale
      if (nextProps?.direction !== undefined) state.direction = nextProps.direction
      if (nextProps?.renderers !== undefined) state.renderers = nextProps.renderers
      if (nextProps?.appearanceScope !== undefined) state.appearanceScope = nextProps.appearanceScope
    },
    unmount() {
      if (!alive) return
      alive = false
      app.unmount()
      created?.remove()
    },
    getComponentByName(name: string) {
      assertAlive()
      return rootScoped()?.getComponentByName(name)
    },
    getComponentById(id: string) {
      assertAlive()
      return rootScoped()?.getComponentById(id)
    },
    getComponents() {
      assertAlive()
      return rootScoped()?.components || []
    },
    async doAction(actions: unknown, ctx?: PlainObject) {
      assertAlive()
      await runActions(asActions(actions), {
        env: state.env,
        data: { ...state.data, ...(ctx || {}) },
        scoped: rootScoped(),
      })
    },
  }
}

export type { RendererConfig }
