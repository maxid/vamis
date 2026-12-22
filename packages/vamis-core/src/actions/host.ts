import type { ActionSchema, PlainObject } from '../types'
import type { FormApiLike } from '../form-api'
import { actionKind } from '../utils/action'
import { createVamisEvent, eventEvalData, runAction, type ActionContext, type VamisEvent } from './run'
import type { NativeEventLike } from './event'

export interface SchemaOnClickHost {
  data?: PlainObject
  trusted?: boolean
  form?: FormApiLike
  onAction?: (native: unknown, action: ActionSchema) => unknown
}

/**
 * 对齐 Amis `handleAction` / `Action.handleAction` 的 `onClick` 执行：
 * 函数或 `env.trusted` 下的字符串（参数 event / props / data），返回 false 阻止后续 actionType。
 * 实例化按钮与 itemAction / clickAction 共用这份实现，不再各自 new Function。
 */
export async function runSchemaOnClick(
  schema: ActionSchema,
  native: unknown,
  host: SchemaOnClickHost = {},
): Promise<boolean> {
  const raw = schema.onClick
  if (raw == null || raw === '') return true
  const data = host.data || {}
  const formStore = host.form
    ? { setValues: (values: PlainObject) => host.form?.setData?.(values) }
    : undefined
  if (typeof raw === 'function') {
    const result = await (raw as (event: unknown, props: PlainObject) => unknown)(native, {
      ...schema,
      data,
      formStore,
    })
    return result !== false
  }
  if (typeof raw !== 'string' || !host.trusted) return true
  const fn = new Function('event', 'props', 'data', raw)
  const result = await fn(
    native,
    {
      ...schema,
      data,
      onAction: (event: unknown, action: ActionSchema) => host.onAction?.(event, action),
      formStore,
    },
    data,
  )
  return result !== false
}

export interface HostActionOptions {
  /** 事件名，默认 `click`。 */
  eventName?: string
  /** 原始 DOM / 合成事件，进 `event.context.nativeEvent`。 */
  native?: Event | NativeEventLike | null
  /** 合并进事件数据的额外载荷（如 `{ item, index }`）；动作数据仍以 `ctx.data` 为准。 */
  payload?: PlainObject
  /** 调用方已经创建的事件（例如 rowClick 已派发）；无则新建。 */
  event?: VamisEvent
  /** 宿主明确禁用时阻止动作；itemAction 默认不做 disabledOn 判定（Amis 6.13 同行为）。 */
  disabled?: boolean
}

export interface HostActionResult {
  ran: boolean
  event: VamisEvent
}

/**
 * 组件里的 itemAction / clickAction 等旁路动作共享宿主入口：
 * 统一建事件、跑 onClick、走 runAction（可见性 / confirm / 内置动作 / 反馈 / loading），
 * 不再由各组件手拼 ActionContext 或自行 notify。
 */
export async function runHostAction(
  action: ActionSchema | null | undefined,
  ctx: ActionContext,
  options: HostActionOptions = {},
): Promise<HostActionResult> {
  const base = ctx.data || {}
  const payload = options.payload ? { ...base, ...options.payload } : base
  const native = options.native || undefined
  const event =
    options.event ||
    createVamisEvent(options.eventName || 'click', payload, native as NativeEventLike | undefined)
  if (!action || options.disabled || event.prevented) return { ran: false, event }
  const data = eventEvalData(payload, event)
  const actionCtx: ActionContext = { ...ctx, data, event }
  try {
    const allowed = await runSchemaOnClick(action, native, {
      data,
      trusted: ctx.env.trusted,
      form: ctx.form,
      onAction: (_event, next) =>
        runAction(
          { ...next, actionType: next.actionType || actionKind(next) },
          actionCtx,
        ),
    })
    if (!allowed || event.prevented) return { ran: false, event }
    const ran = await runAction(action, actionCtx)
    return { ran, event }
  } catch (error) {
    ctx.env.notify('error', error instanceof Error ? error.message : '操作失败')
    return { ran: false, event }
  }
}
