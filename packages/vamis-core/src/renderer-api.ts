import { inject, provide, type InjectionKey } from 'vue'
import type { ActionSchema, PlainObject, RendererEnv, SchemaObject } from './types'
import type { ScopedComponent, ScopedContext } from './scoped'
import type { Scope } from './scope'
import type { OverlayApi } from './overlay'
import type { FormApiLike } from './form-api'
import { createVamisEvent, eventEvalData, runAction, runOnEvent, type VamisEvent } from './actions/run'
import type { NativeEventLike } from './actions/event'

/**
 * D7 渲染器上下文 API。`SchemaRenderer` 为每个渲染器节点 provide 一份，
 * 渲染器通过 `useRendererApi()` 注入；事件 / 动作一律走这里，不在组件里另建管线。
 */
export interface RendererApi {
  /**
   * 走共享 `onEvent` 管线派发本渲染器的事件：`data = {...当前数据, ...payload}`，
   * 构造 VamisEvent 并执行 `schema.onEvent[event]`。返回事件供 `prevented` 判断。
   */
  dispatch(event: string, payload?: unknown, native?: NativeEventLike): Promise<VamisEvent>
  /** 重新加载当前渲染器（按 schema id / name 找已注册的 scoped 组件并调用 reload）。 */
  reload(extra?: PlainObject): Promise<void>
  /** 写当前渲染器的数据域（有自己 scope 时写本层，否则写最近 scope）。 */
  setData(values: PlainObject): void
  /** 经统一动作入口 `runAction` 执行一个动作。 */
  doAction(action: ActionSchema): Promise<void>
  /** 在当前 scoped 上下文按 name / id 查找组件。 */
  component(name: string): ScopedComponent | undefined
}

export const RendererApiKey: InjectionKey<RendererApi> = Symbol('vamis-renderer-api')

export function provideRendererApi(api: RendererApi): void {
  provide(RendererApiKey, api)
}

export function useRendererApi(): RendererApi | undefined {
  return inject(RendererApiKey, undefined)
}

export interface RendererApiHost {
  getSchema: () => SchemaObject | undefined
  getData: () => PlainObject
  env: RendererEnv
  scoped?: ScopedContext
  overlay?: OverlayApi
  form?: FormApiLike
  getScope?: () => Scope | undefined
  /** 可选：组件自定义 setData 实现；缺省写当前 scope。 */
  setData?: (values: PlainObject) => void
  /** 可选：组件自定义 reload 实现；缺省按 schema id / name 找 scoped 组件。 */
  reload?: (extra?: PlainObject) => Promise<void> | void
}

function isPlainRecord(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function ownComponent(host: RendererApiHost): ScopedComponent | undefined {
  const scoped = host.scoped
  const schema = host.getSchema()
  if (!scoped || !schema) return undefined
  const id = schema.id != null && schema.id !== '' ? String(schema.id) : ''
  const name = schema.name != null && schema.name !== '' ? String(schema.name) : ''
  return (
    (id ? scoped.getComponentById?.(id) : undefined)
    || (name ? scoped.getComponentByName?.(name) : undefined)
    || (id ? scoped.getComponentByName?.(id) : undefined)
  )
}

/** 纯工厂：方便 core 单测直接构造，SchemaRenderer 只负责把当前节点状态接进来。 */
export function createRendererApi(host: RendererApiHost): RendererApi {
  return {
    async dispatch(eventName, payload, native) {
      const schema = host.getSchema()
      const base = host.getData() || {}
      const extra = isPlainRecord(payload)
        ? payload
        : payload === undefined
          ? {}
          : { value: payload }
      const payloadData: PlainObject = { ...base, ...extra }
      const event = createVamisEvent(eventName, payloadData, native)
      if (!schema) return event
      await runOnEvent(schema, eventName, {
        env: host.env,
        data: eventEvalData(payloadData, event),
        scoped: host.scoped,
        overlay: host.overlay,
        form: host.form,
        scope: host.getScope?.(),
        event,
      })
      return event
    },
    async reload(extra) {
      if (host.reload) {
        await host.reload(extra)
        return
      }
      const own = ownComponent(host)
      if (own?.reload) {
        await own.reload(extra)
        return
      }
      const schema = host.getSchema()
      const target =
        schema?.id != null && schema.id !== ''
          ? String(schema.id)
          : schema?.name != null && schema.name !== ''
            ? String(schema.name)
            : ''
      if (target && host.scoped) await host.scoped.reload(target, extra)
    },
    setData(values) {
      if (!isPlainRecord(values)) return
      if (host.setData) {
        host.setData(values)
        return
      }
      host.getScope?.()?.merge(values)
    },
    async doAction(action) {
      const data = host.getData() || {}
      const event = createVamisEvent('doAction', data)
      await runAction(action, {
        env: host.env,
        data: eventEvalData(data, event),
        scoped: host.scoped,
        overlay: host.overlay,
        form: host.form,
        scope: host.getScope?.(),
        event,
      })
    },
    component(name) {
      return host.scoped?.getComponentByName(name) ?? host.scoped?.getComponentById(name)
    },
  }
}
