import type { ActionSchema, PlainObject, RendererEnv, SchemaObject } from '../types'
import { notifyActionMessage, requestApi, resolveActionMessage, type ApiResult } from '../utils/api'
import { apiResultErrorInfo, exceptionErrorInfo, type ActionErrorInfo } from './error-info'
import { resolveActionHandler, resolveLocalActionHandler, type ActionHandlerFn, type InvokeActionOutput } from './invoke'
import { evalExpression, filterTpl, isVisible, resolveValue } from '../formula'
import { makeTranslator } from '../locale'
import { tableConditionMatch } from '../utils/table'
import { dataMapping } from '../utils/data-mapping'
import { printElements } from './print'
import { createEventDebounce, type EventDebounceConfig } from '../event-debounce'
import { isVamisDebugEnabled, reportDiagnostic } from '../diagnostic'
import { pushDebugLog } from '../debug'
import { sanitizeDebugValue } from '../debug-sanitize'
import { publicScopeData, setByPathCopy } from '../scope'
import { resolveTargets, type ScopedComponent, type ScopedContext } from '../scoped'
import type { OverlayApi } from '../overlay'
import type { FormApiLike, FormItemValidateResult } from '../form-api'
import type { Scope } from '../scope'
import {
  actionBlank,
  actionCopyFormat,
  actionJumpUrl,
  actionMailto,
  actionRequiredNames,
  copyToClipboard,
  fileNameFromUrl,
  triggerBlobDownload,
  triggerSaveAs,
} from '../utils/action'
import { notifyToasts } from '../utils/toast'
import { setStatusDisabled, setStatusStatic, setStatusVisible } from '../status-store'
import { createVamisEvent, eventEvalData, type VamisEvent } from './event'
import { getAction, registerAction } from './registry'
import { isFormItemType } from '../factory'

export type { VamisEvent } from './event'
export { createVamisEvent, eventEvalData, hideEventFields } from './event'
export { registerAction, getAction, unregisterAction } from './registry'

type LoopFlow = { status: 'normal' | 'break' | 'continue' }

/** CRUD 行内动作的当前页导航上下文（Amis CRUD.handleAction 的 index / items）。 */
export interface ActionRowNav {
  items: PlainObject[]
  index: number
  /** CRUD 层数据（不含行字段）；操作并下一个重开浮层时作为底。 */
  baseData?: PlainObject
}

export type ActionOutcome = 'ok' | 'skipped' | 'failed'

export interface ActionOutcomeResult {
  /** 三态结局是否为 ok（等价于 outcome === 'ok'）。 */
  ok: boolean
  outcome: ActionOutcome
  cancelled?: boolean
  errorInfo?: ActionErrorInfo
}

export interface ActionContext {
  env: RendererEnv
  data: PlainObject
  scoped?: ScopedContext
  overlay?: OverlayApi
  rowNav?: ActionRowNav
  loading?: {
    begin(actionType?: string): {
      end(): void
      endRequest?(): void
    }
  }
  form?: FormApiLike
  scope?: Scope
  event?: VamisEvent
  loopFlow?: LoopFlow
  /** @internal 单次动作调用的局部执行帧（每次 runAction 新建并随 execCtx 浅拷贝传递，并发调用互不共享）。 */
  _execFrame?: {
    outcome: ActionOutcome
    cancelled: boolean
    outputWritten: boolean
    errorInfo?: ActionErrorInfo
  }
  /** @internal sequence 子树内共享的失败收口状态（抑制子动作即时通知/console.error，保证整条链只收口一次）。 */
  _sequence?: {
    feedbackHandled: boolean
    onErrorRan: boolean
    failureSeq: number
    lastErrorInfo?: ActionErrorInfo
  }
}

async function withActionLoading<T>(
  ctx: ActionContext,
  actionType: string,
  task: (endRequest?: () => void) => Promise<T>,
): Promise<T> {
  const handle = ctx.loading?.begin(actionType)
  try {
    return await task(() => handle?.endRequest?.())
  } finally {
    handle?.end()
  }
}

function asRecord(value: unknown): PlainObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as PlainObject) : {}
}

function dialogConfig(action: ActionSchema): PlainObject {
  const dialog = action.dialog
  if (dialog && typeof dialog === 'object' && !Array.isArray(dialog)) return dialog as PlainObject
  return asRecord(action.args)
}

function tplText(value: unknown, data: PlainObject): string {
  if (value == null || value === false) return ''
  return filterTpl(String(value), data)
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

function actionBaseData(action: ActionSchema, ctx: ActionContext): PlainObject {
  const base = { ...ctx.data, ...(ctx.event?.data || {}) }
  const extra = action.data && typeof action.data === 'object' ? dataMapping(action.data, base) as PlainObject : {}
  return { ...base, ...extra }
}

function actionData(action: ActionSchema, ctx: ActionContext): PlainObject {
  const mapped = actionBaseData(action, ctx)
  const args = action.args && typeof action.args === 'object' ? dataMapping(action.args, mapped) as PlainObject : {}
  if (action.actionType === 'custom' && action.args?.script != null) args.script = action.args.script
  return { ...mapped, ...args }
}

/** Amis Action.ts `dataMapping(action.args, mergeData)`：status / visibility 等读映射后的 args。 */
function resolveActionArgs(action: ActionSchema, ctx: ActionContext): ActionSchema {
  const raw = action.args
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return action
  const mapped = dataMapping(raw, actionBaseData(action, ctx)) as PlainObject
  if (action.actionType === 'custom' && (raw as PlainObject).script != null) {
    mapped.script = (raw as PlainObject).script
  }
  // Amis CmptIgnoreMap：combo / table / list / cards 等把 condition 当行条件表达式交给组件，
  // 不能在动作层先按父域数据求值成布尔。
  if (Object.prototype.hasOwnProperty.call(raw, 'condition')) {
    mapped.condition = (raw as PlainObject).condition
  }
  return { ...action, args: mapped }
}

function feedbackDialog(raw: ActionSchema['feedback']): SchemaObject | null {
  if (!raw) return null
  return (typeof raw === 'string' ? { title: raw } : raw) as SchemaObject
}

async function openActionFeedback(
  action: ActionSchema,
  ctx: ActionContext,
  data: PlainObject,
): Promise<boolean | null> {
  const feedback = feedbackDialog(action.feedback)
  if (!feedback || !ctx.overlay || !isVisible(feedback, data)) return null
  const pending = ctx.scoped
    ? ctx.overlay.openDialog(feedback, data, ctx.scoped)
    : ctx.overlay.openDialog(feedback, data)
  return (await pending) !== false
}

function skipAfterFeedback(
  action: ActionSchema,
  ctx: ActionContext,
  confirmed: boolean,
): boolean {
  const feedback = feedbackDialog(action.feedback) as PlainObject | null
  if (!feedback) return false
  const skip =
    (feedback.skipRestOnCancel === true && !confirmed) ||
    (feedback.skipRestOnConfirm === true && confirmed)
  if (skip) ctx.event?.stopPropagation()
  return skip
}

interface TopOverlay {
  kind: 'dialog' | 'drawer'
  schema: SchemaObject
  data: PlainObject
  key?: number
  scoped?: ScopedContext
}

/** 对齐 Amis ModalManager currentModal：多个浮层并存时只认最后打开的一层。 */
function topOverlay(ctx: ActionContext): TopOverlay | null {
  const state = ctx.overlay?.state
  if (!state) return null
  const dialog = state.dialogs?.at(-1)
  const drawer = state.drawers?.at(-1)
  if (dialog || drawer) {
    if (dialog && drawer) {
      const top = dialog.key > drawer.key ? dialog : drawer
      return {
        kind: top === dialog ? 'dialog' : 'drawer',
        schema: top.schema,
        data: top.data || {},
        key: top.key,
        scoped: top.scoped,
      }
    }
    const top = dialog || drawer!
    return {
      kind: dialog ? 'dialog' : 'drawer',
      schema: top.schema,
      data: top.data || {},
      key: top.key,
      scoped: top.scoped,
    }
  }
  if (state.dialog) {
    return { kind: 'dialog', schema: state.dialog, data: state.data || {} }
  }
  if (state.drawer) {
    return { kind: 'drawer', schema: state.drawer, data: state.data || {} }
  }
  return null
}

async function dispatchDialogEvent(
  eventName: 'confirm' | 'cancel',
  ctx: ActionContext,
): Promise<VamisEvent | undefined> {
  const top = topOverlay(ctx)
  if (!top || top.kind !== 'dialog') return undefined
  const data = top.data || {}
  const event = createVamisEvent(eventName, data)
  await runOnEvent(top.schema, eventName, {
    env: ctx.env,
    data: eventEvalData(data, event),
    scoped: top.scoped || ctx.scoped,
    overlay: ctx.overlay,
    event,
  })
  return event
}

async function dispatchDrawerEvent(
  eventName: 'confirm' | 'cancel',
  ctx: ActionContext,
): Promise<VamisEvent | undefined> {
  const top = topOverlay(ctx)
  if (!top || top.kind !== 'drawer') return undefined
  const data = top.data || {}
  const event = createVamisEvent(eventName, data)
  await runOnEvent(top.schema, eventName, {
    env: ctx.env,
    data: eventEvalData(data, event),
    scoped: top.scoped || ctx.scoped,
    overlay: ctx.overlay,
    event,
  })
  return event
}

async function submitDialogAction(
  action: ActionSchema,
  ctx: ActionContext,
  eventName?: 'confirm',
): Promise<boolean | undefined> {
  const top = topOverlay(ctx)
  const overlay = ctx.overlay
  if (!top || top.kind !== 'dialog' || !overlay) return undefined
  if (eventName) {
    const event = await dispatchDialogEvent(eventName, ctx)
    if (event?.prevented) return false
  }

  const close = action.close !== false
  const data = { ...(overlay.state.data || {}) }
  const feedback = feedbackDialog(action.feedback)
  let found = false
  let ok = true
  let closeOnSubmit = true
  if (overlay.submitDialogFormResult) {
    const result = await overlay.submitDialogFormResult(feedback ? false : close)
    found = result.found
    ok = result.ok
    closeOnSubmit = result.closeOnSubmit !== false
  } else {
    found = (await overlay.submitDialogForm?.()) === true
  }
  if (found && !ok) return false

  const confirmed = await openActionFeedback(action, ctx, data)
  if (confirmed != null && skipAfterFeedback(action, ctx, confirmed)) return false
  if (found) {
    if (feedback && close && closeOnSubmit) overlay.closeDialog({ ...data })
    return true
  }
  if (close) overlay.closeDialog({ ...data })
  return true
}

function truthyFlag(value: unknown, data: PlainObject): boolean {
  if (value === true) return true
  if (value === false || value == null || value === '') return false
  if (typeof value === 'string') return evalExpression(value, data)
  return Boolean(value)
}

/** D4：`event` + `__rendererData`。无 native 时仍带空 context。 */
export function withNativeEvent(data: PlainObject, nativeEvent?: { type: string }): PlainObject {
  const event = createVamisEvent(nativeEvent?.type || '', data, nativeEvent)
  return eventEvalData(data, event)
}

type ListenerDebouncer = {
  signature: string
  handler: ReturnType<typeof createEventDebounce>
}

const listenerDebouncers = new WeakMap<SchemaObject, Map<string, ListenerDebouncer>>()

function debounceSignature(config: EventDebounceConfig): string {
  return [
    config.wait ?? '',
    config.maxWait ?? '',
    config.leading ?? '',
    config.trailing ?? '',
  ].join('|')
}

function listenerDebounce(schema: SchemaObject, eventName: string, config?: EventDebounceConfig) {
  if (!config) return undefined
  let handlers = listenerDebouncers.get(schema)
  if (!handlers) {
    handlers = new Map()
    listenerDebouncers.set(schema, handlers)
  }
  const signature = debounceSignature(config)
  let entry = handlers.get(eventName)
  if (!entry || entry.signature !== signature) {
    entry?.handler.cancel()
    entry = { signature, handler: createEventDebounce(config) }
    handlers.set(eventName, entry)
  }
  return entry.handler
}

export function cancelEventDebounce(schema: SchemaObject): void {
  const handlers = listenerDebouncers.get(schema)
  if (!handlers) return
  for (const entry of handlers.values()) entry.handler.cancel()
  listenerDebouncers.delete(schema)
}

export async function runOnEvent(
  schema: SchemaObject | undefined,
  eventName: string,
  ctx: ActionContext,
): Promise<void> {
  if (!schema?.onEvent) return
  // 隐藏节点仍可能被父级广播或组件事件命中，事件监听也必须走同一可见性闸门。
  if (!isVisible(schema, ctx.data)) return
  const conf = schema.onEvent[eventName]
  const ownData = ctx.form?.getData?.() || ctx.scope?.data
  if (ownData) {
    let rendererData = publicScopeData(ownData)
    // 对齐 Amis `resolveEventData`：`__rendererData` 只补当前 `name`，不要把事件 payload 的 `value` 写进数据域快照。
    const name = typeof schema.name === 'string' ? schema.name : ''
    if (name && ctx.event?.data && Object.prototype.hasOwnProperty.call(ctx.event.data, name)) {
      rendererData = setByPathCopy(rendererData, name, ctx.event.data[name])
    }
    ctx = { ...ctx, data: { ...ctx.data, __rendererData: rendererData } }
  }
  if (conf?.track) {
    ctx.env.tracker?.({
      eventType: eventName,
      eventData: { trackId: conf.track.id, trackName: conf.track.name },
    })
  }
  const debouncer = listenerDebounce(schema, eventName, conf?.debounce)
  if (debouncer) await debouncer.run(() => runActions(asActions(conf), ctx))
  else await runActions(asActions(conf), ctx)
}

export async function runActions(actions: ActionSchema[] | undefined, ctx: ActionContext): Promise<void> {
  if (!actions?.length) return
  for (const action of actions) {
    if (ctx.event?.stopped) break
    await runAction(action, ctx)
  }
}

/**
 * Amis `Action.ts` 用 `dataMapping(action.componentId, mergeData)` 解析目标：
 * `componentId: "select_2_${index}"` / `target: "field_${name}"` 这类表达式先求值，
 * 再交给 status / close / visibility 等内置动作，避免拿原始模板串查不到组件。
 */
function resolveActionTargets(action: ActionSchema, data: PlainObject): ActionSchema {
  const resolve = (raw: unknown): unknown => (
    typeof raw === 'string' && raw.includes('${') ? filterTpl(raw, data) : raw
  )
  const componentId = resolve(action.componentId)
  const componentName = resolve(action.componentName)
  if (
    componentId === action.componentId
    && componentName === action.componentName
  ) {
    return action
  }
  return {
    ...action,
    componentId,
    componentName,
  } as ActionSchema
}

export async function runAction(action: ActionSchema, ctx: ActionContext): Promise<boolean> {
  return executeAction(action, ctx, { outcome: 'ok', cancelled: false, outputWritten: false })
}

/** 与 runAction 同一执行语义，额外返回单次调用的内部结局（区分条件跳过、用户取消与执行失败），并发调用帧互相隔离。 */
export async function runActionWithOutcome(action: ActionSchema, ctx: ActionContext): Promise<ActionOutcomeResult> {
  const frame: NonNullable<ActionContext['_execFrame']> = { outcome: 'ok', cancelled: false, outputWritten: false }
  await executeAction(action, ctx, frame)
  const result: ActionOutcomeResult = { ok: frame.outcome === 'ok', outcome: frame.outcome }
  if (frame.cancelled) result.cancelled = true
  if (frame.errorInfo) result.errorInfo = frame.errorInfo
  return result
}

async function executeAction(action: ActionSchema, ctx: ActionContext, frame: NonNullable<ActionContext['_execFrame']>): Promise<boolean> {
  const execCtx: ActionContext = { ...ctx, _execFrame: frame }
  const data = actionData(action, execCtx)
  action = resolveActionTargets(action, data)
  // 状态动作的 `args.value` 直接决定开关，必须先按当前数据求值（对齐 Amis Action.ts dataMapping(args)）。
  if (action.actionType === 'visibility' || action.actionType === 'usability') {
    action = resolveActionArgs(action, execCtx)
  }
  // itemAction / clickAction / doAction 等旁路可能绕过 SchemaRenderer，动作入口统一再校验一次。
  if (!isVisible(action, data)) {
    frame.outcome = 'skipped'
    return false
  }
  if (action.expression != null) {
    const pass =
      typeof action.expression === 'boolean'
        ? action.expression
        : tableConditionMatch(action.expression, data)
    if (!pass) {
      frame.outcome = 'skipped'
      return false
    }
  }
  if (action.confirmText && !action.ignoreConfirm) {
    const title = typeof action.confirmTitle === 'string' ? filterTpl(action.confirmTitle, data) : undefined
    if (!(await ctx.env.confirm(filterTpl(action.confirmText, data), title))) {
      frame.outcome = 'skipped'
      frame.cancelled = true
      return false
    }
  }

  const type =
    action.actionType || (action.type === 'submit' ? 'submit' : action.type === 'reset' ? 'reset' : '')
  const required = actionRequiredNames(action)
  if (required.length && ctx.form?.validate && !ctx.form.validate(required)) {
    frame.outcome = 'failed'
    const msg = ctx.env.translate?.('Form.validateFailed') || '依赖的部分字段没有通过验证'
    frame.errorInfo = { message: msg }
    if (!ctx._sequence) ctx.env.notify('error', msg)
    return false
  }
  const handler = getAction(type)
  const localActionTypeHandler = handler ? undefined : resolveLocalActionHandler(ctx.env, type)
  const hasTarget = !!(action.componentId || action.componentName || action.target)
  const debug = isVamisDebugEnabled(ctx.env) && (!!handler || !!localActionTypeHandler || hasTarget)
  if (debug) {
    const args = action.args && typeof action.args === 'object' ? dataMapping(action.args, data) : {}
    const logData = publicScopeData(data)
    delete logData.event
    pushDebugLog('action', `run action ${type}`, { args, data: logData })
    if (typeof console !== 'undefined') {
      console.group?.(`[vamis] run action ${type}`)
      const rawDebug = ctx.env.rawDiagnosticDetail === true
      console.debug(
        `[${type}] action args, data`,
        rawDebug ? args : sanitizeDebugValue(args),
        rawDebug ? logData : sanitizeDebugValue(logData),
      )
    }
  }
  let actionResult: unknown = true
  try {
    // 对齐 Amis runActions：找不到内置动作时走组件专有 doAction（preview / zoom / … + componentId）。
    if (handler) {
      actionResult = await handler(action, execCtx)
      // Amis Dialog/Drawer.handleAction 的兜底分支：通用动作跑完再按 close 关当前层 / 指定名字。
      // 自己管 close 的动作（ajax / submit / close / dialog / next …）不在这里重复关。
      if (action.close && !CLOSE_MANAGED_ACTIONS.has(type)) closeAfterAction(action, execCtx)
    } else if (localActionTypeHandler) {
      const baseData = actionBaseData(action, execCtx)
      const mappedArgs = action.args && typeof action.args === 'object' ? dataMapping(action.args, baseData) : {}
      actionResult = await runNamedActionEnvelope(action, execCtx, localActionTypeHandler, asRecord(mappedArgs))
      if (action.close && frame.outcome !== 'failed') closeAfterAction(action, execCtx)
    } else {
      actionResult = await runComponentAction(action, execCtx)
      if (action.close) closeAfterAction(action, execCtx)
      if (type && actionResult === false && !action.close) {
        reportDiagnostic(ctx.env, {
          type: 'action',
          message: `未处理的动作 ${type}`,
          detail: {
            actionType: type,
            componentId: action.componentId,
            componentName: action.componentName,
            target: action.target,
          },
        })
      }
    }
  } catch (error) {
    frame.outcome = 'failed'
    if (!frame.errorInfo) {
      frame.errorInfo = exceptionErrorInfo(error, translateCoreRuntimeKey(ctx.env, 'Action.requestFailed'))
    }
    if (action.ignoreError) return false
    if (ctx._sequence) return false
    // 对齐 Amis runActions：默认停后续、不把异常抛出页面。
    ctx.event?.preventDefault()
    ctx.event?.stopPropagation()
    if (typeof console !== 'undefined') {
      console.error(
        `${type} 动作执行失败，原因：${error instanceof Error ? error.message : '未知'}`,
      )
    }
    return false
  } finally {
    if (debug) {
      if (typeof console !== 'undefined') {
        console.debug(`[${type}] action end event`, ctx.env.rawDiagnosticDetail === true ? ctx.event : sanitizeDebugValue(ctx.event))
        console.groupEnd?.()
      }
      pushDebugLog(
        'action',
        'action end event',
        ctx.event
          ? {
              type: ctx.event.type,
              data: ctx.event.data,
              prevented: ctx.event.prevented,
              stopped: ctx.event.stopped,
              context: ctx.event.context,
            }
          : undefined,
      )
    }
  }

  // 对齐 Amis Action.ts：confirmDialog 取消则 preventDefault + 停后续。
  if (type === 'confirmDialog' && !actionResult) {
    frame.outcome = 'skipped'
    frame.cancelled = true
    ctx.event?.preventDefault()
    ctx.event?.stopPropagation()
    return false
  }

  if (!frame.outputWritten && typeof action.outputVar === 'string' && action.outputVar.trim()) {
    writeActionOutput(execCtx, action, actionResult === undefined ? true : actionResult, action.outputVar)
  }

  if (truthyFlag(action.preventDefault, data)) ctx.event?.preventDefault()
  if (truthyFlag(action.stopPropagation, data)) ctx.event?.stopPropagation()
  // sequence 节点已执行即向 switch 等调用方返回 true（使其停止后续分支）；三态结局由 runActionWithOutcome 读取。
  return frame.outcome === 'failed' && type !== 'sequence' ? false : true
}


/** Amis CmptAction：`componentId` 跨域按 id 找（form 外也能点到 form 内）；name/target 只沿父链。 */
function findTargetComponent(ctx: ActionContext, action: ActionSchema, name: string) {
  if (!ctx.scoped) return undefined
  if (action.componentId) {
    return ctx.scoped.getComponentById?.(name) ?? ctx.scoped.getComponentByName(name)
  }
  return ctx.scoped.getComponentByName(name)
}

function failedValidateMessage(ctx: ActionContext) {
  return ctx.env.translate?.('Form.validateFailed') || '依赖的部分字段没有通过验证'
}

function formErrorMap(errors: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  if (!errors || typeof errors !== 'object' || Array.isArray(errors)) return out
  for (const [key, value] of Object.entries(errors as Record<string, unknown>)) {
    if (value == null || value === '') continue
    out[key] = Array.isArray(value) ? value.map(String) : [String(value)]
  }
  return out
}

type ActionTarget = (ScopedComponent | FormApiLike) & {
  schema?: PlainObject
  type?: string
  validateFormItem?(): FormItemValidateResult | Promise<FormItemValidateResult>
}

function actionComponents(action: ActionSchema, ctx: ActionContext): Array<ActionTarget | undefined> {
  const target = action.componentId || action.componentName || action.target
  if (!target) return [ctx.form]
  return resolveTargets(target, actionData(action, ctx)).map((item) =>
    findTargetComponent(ctx, action, item.name),
  )
}

/** 统一动作输出写入入口：显式 outputVar 优先，缺省回退 defaultKey；标记当前局部帧已写入以防通用兜底覆盖。 */
function writeActionOutput(
  ctx: ActionContext,
  action: ActionSchema,
  value: unknown,
  defaultKey: string,
  extra?: PlainObject,
): void {
  const key = String(action.outputVar || defaultKey)
  if (ctx._execFrame) ctx._execFrame.outputWritten = true
  ctx.event?.setData({ ...(extra || {}), [key]: value })
}

/** 命名 handler 统一执行管道：`invoke` 与实例级自定义 `actionType` 共用同一套 outputVar / errorInfo / sequence 结局语义。 */
async function runNamedActionEnvelope(
  action: ActionSchema,
  ctx: ActionContext,
  fn: ActionHandlerFn,
  inputObj: PlainObject,
): Promise<InvokeActionOutput> {
  const writeOut = (output: InvokeActionOutput) => {
    if (typeof action.outputVar === 'string' && action.outputVar.trim()) {
      writeActionOutput(ctx, action, output, action.outputVar)
    }
    return output
  }
  const fail = (msg: string, errorInfo?: ActionErrorInfo): InvokeActionOutput => {
    const info = errorInfo || { message: msg }
    if (ctx._execFrame) {
      ctx._execFrame.outcome = 'failed'
      ctx._execFrame.errorInfo = info
    }
    if (!ctx._sequence && !action.ignoreError) {
      ctx.event?.preventDefault()
      ctx.event?.stopPropagation()
    }
    return writeOut({ ok: false, value: undefined, msg, errorInfo: info })
  }

  const signal = (ctx as ActionContext & { signal?: AbortSignal }).signal
  try {
    const raw = await fn(inputObj, {
      env: ctx.env,
      data: publicScopeData(ctx.data),
      ...(signal ? { signal } : {}),
    })
    if (raw && typeof raw === 'object' && !Array.isArray(raw) && typeof (raw as PlainObject).ok === 'boolean') {
      const envelope = raw as PlainObject
      if (envelope.ok === true) {
        const value = envelope.value !== undefined ? envelope.value : envelope.data
        const msg = typeof envelope.msg === 'string' ? envelope.msg : ''
        return writeOut({ ok: true, value, msg })
      }
      const msg =
        typeof envelope.msg === 'string' && envelope.msg
          ? envelope.msg
          : translateCoreRuntimeKey(ctx.env, 'Action.requestFailed')
      const rawInfo =
        envelope.errorInfo && typeof envelope.errorInfo === 'object' && !Array.isArray(envelope.errorInfo)
          ? (envelope.errorInfo as ActionErrorInfo)
          : undefined
      const info: ActionErrorInfo = rawInfo
        ? { ...rawInfo, message: rawInfo.message || msg }
        : {
            message: msg,
            ...(typeof envelope.status === 'number' ? { status: envelope.status } : {}),
          }
      return fail(msg, info)
    }
    return writeOut({ ok: true, value: raw, msg: '' })
  } catch (error) {
    const info = exceptionErrorInfo(error, translateCoreRuntimeKey(ctx.env, 'Action.requestFailed'))
    return fail(info.message, info)
  }
}

function writeFormActionResult(
  action: ActionSchema,
  ctx: ActionContext,
  ok: boolean,
  payload: PlainObject,
  errors?: Record<string, unknown>,
) {
  const defaultKey = `${action.actionType || 'validate'}Result`
  if (ok) {
    writeActionOutput(ctx, action, { error: '', payload }, defaultKey)
    return
  }
  writeActionOutput(
    ctx,
    action,
    {
      error: failedValidateMessage(ctx),
      errors: formErrorMap(errors),
      payload,
    },
    defaultKey,
  )
}

function closeAfterAction(action: ActionSchema, ctx: ActionContext) {
  if (!action.close) return
  if (action.close === true) {
    const top = topOverlay(ctx)
    if (top?.kind === 'dialog' || (!top && ctx.overlay?.state.dialog)) ctx.overlay?.closeDialog()
    else ctx.overlay?.closeDrawer()
    return
  }
  const target = filterTpl(String(action.close), actionData(action, ctx))
  // 对齐 Amis Dialog.handleAction → closeTarget → scoped.close(name)：走共享 scope 链，
  // 关闭注册的祖先 Dialog / Drawer（连同其上嵌套层）；无注册项时回退 overlay 帧名匹配。
  const closed = ctx.scoped?.close?.(target)
  if (!closed) ctx.overlay?.closeById(target)
}

async function reloadAfterAction(action: ActionSchema, data: PlainObject, ctx: ActionContext) {
  if (!action.reload) return
  if (action.reload === 'window') {
    if (typeof window !== 'undefined') window.location.reload()
    return
  }
  await ctx.scoped?.reload(String(action.reload), data)
}

async function finishAjax(action: ActionSchema, data: PlainObject, resultData: unknown, ctx: ActionContext) {
  const merged =
    resultData && typeof resultData === 'object' && !Array.isArray(resultData)
      ? { ...data, ...(resultData as PlainObject) }
      : data
  if (action.redirect) {
    ctx.env.jumpTo(filterTpl(String(action.redirect), merged), { blank: actionBlank(action) })
  }
  const confirmed = await openActionFeedback(action, ctx, merged)
  if (confirmed != null && skipAfterFeedback(action, ctx, confirmed)) return
  await reloadAfterAction(action, merged, ctx)
  closeAfterAction(action, ctx)
}

function applySetValue(action: ActionSchema, data: PlainObject, ctx: ActionContext) {
  const raw =
    action.value ??
    action.args?.value ??
    (action.args && !action.args.value ? action.args : undefined)
  const target = action.componentId || action.componentName || action.target
  const args = (action.args && typeof action.args === 'object' ? action.args : {}) as PlainObject
  const hasArg = (key: string) => (
    !!action.args
    && Object.prototype.hasOwnProperty.call(action.args, key)
  )
  const index = hasArg('index') ? data.index : undefined
  const condition = hasArg('condition') ? args.condition : undefined
  const replace = action.dataMergeMode === 'override' || args.replace === true
  const dialog = ctx.overlay?.state.dialog
  const dialogTarget =
    target && dialog
      ? resolveTargets(target, data).some((item) =>
          [dialog.id, dialog.name].some((name) => name != null && String(name) === item.name),
        )
      : false
  const assign = (values: PlainObject) => {
    if (dialogTarget) {
      if (ctx.overlay?.setData) ctx.overlay.setData(values, replace)
      else Object.entries(values).forEach(([key, value]) => ctx.overlay?.setValue(key, value))
      return
    }
    if (target) {
      for (const item of resolveTargets(target, data)) {
        const component = findTargetComponent(ctx, action, item.name)
        if (index != null || condition != null) {
          component?.setData?.(values, replace, index, condition)
        } else {
          component?.setData?.(values, replace)
        }
      }
      return
    }
    if (ctx.form?.setData) {
      ctx.form.setData(values)
      return
    }
    if (ctx.form?.setValue) {
      Object.entries(values).forEach(([key, value]) => ctx.form?.setValue?.(key, value))
      return
    }
    ctx.scope?.merge(values, replace ? 'override' : 'merge')
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    assign(dataMapping(raw, data) as PlainObject)
    return
  }
  if (target) {
    assign({ value: resolveValue(raw, data) })
    return
  }
  if (action.name) {
    assign({ [action.name]: raw })
  }
}

async function runComponentAction(action: ActionSchema, ctx: ActionContext): Promise<boolean> {
  const target = action.componentId || action.componentName || action.target
  if (!target) return false
  const data = actionData(action, ctx)
  let found = false
  for (const item of resolveTargets(target, data)) {
    const component = findTargetComponent(ctx, action, item.name)
    if (!component?.doAction) continue
    await component.doAction(action, data)
    found = true
  }
  return found
}

/** 自己负责 close 语义的动作：不要在 handler 返回后再关一次。 */
const CLOSE_MANAGED_ACTIONS = new Set([
  'ajax', 'download', 'submit', 'confirm', 'confirmDialog',
  'close', 'cancel', 'closeDialog', 'closeDrawer',
  'dialog', 'drawer', 'reset', 'clear', 'clear-and-submit', 'reset-and-submit',
  'reload', 'next', 'prev',
])


interface OverlayNavMeta {
  kind: 'dialog' | 'drawer'
  items: PlainObject[]
  index: number
  hasNext: boolean
  hasPrev: boolean
  nextIndex: number
  prevIndex: number
  nextCondition?: unknown
  action: ActionSchema
  schema: SchemaObject
  baseData: PlainObject
  scoped?: ScopedContext
  openData: PlainObject
}

/** nextCondition 缺省 true；字符串 / 布尔按当前候选行求值。 */
function nextConditionPass(condition: unknown, rowData: PlainObject): boolean {
  if (condition == null || condition === '') return true
  if (typeof condition === 'boolean') return condition
  return truthyFlag(condition, rowData)
}

/** 从 from 起沿 direction 找下一条满足 nextCondition 的行（默认相邻行）。 */
function findNavIndex(
  items: PlainObject[],
  from: number,
  direction: 1 | -1,
  condition: unknown,
): number {
  for (let i = from + direction; i >= 0 && i < items.length; i += direction) {
    if (nextConditionPass(condition, { ...(items[i] || {}), index: i })) return i
  }
  return -1
}

function navOpenData(
  meta: Pick<OverlayNavMeta, 'items' | 'baseData' | 'nextCondition' | 'action'>,
  index: number,
): { openData: PlainObject; hasNext: boolean; hasPrev: boolean; nextIndex: number; prevIndex: number } {
  const items = meta.items
  const row = items[index] || {}
  const base: PlainObject = {
    ...(meta.baseData || {}),
    ...row,
    index,
  }
  const next = findNavIndex(items, index, 1, meta.nextCondition)
  const hasNext = next >= 0
  const hasPrev = index > 0
  const prevIndex = hasPrev ? index - 1 : -1
  const navFields = {
    hasNext,
    nextIndex: hasNext ? next : index + 1,
    hasPrev,
    prevIndex,
  }
  const mappedExtra =
    meta.action.data && typeof meta.action.data === 'object' && !Array.isArray(meta.action.data)
      ? dataMapping(meta.action.data, { ...base, ...navFields }) as PlainObject
      : {}
  return {
    openData: { ...base, ...navFields, ...mappedExtra },
    hasNext,
    hasPrev,
    nextIndex: hasNext ? next : -1,
    prevIndex,
  }
}

/**
 * Amis CRUD.handleAction 的 `actionType: 'dialog'` 分支：给弹框数据补
 * index / hasNext / nextIndex / hasPrev / prevIndex，并挂上 next / prev 重开所需的上下文。
 * nextCondition 过滤“下一条数据”（Amis 6.13.0 只声明未实现，语义按官方文档补）。
 */
function withRowNav(
  action: ActionSchema,
  ctx: ActionContext,
  kind: 'dialog' | 'drawer',
  schema: SchemaObject,
  mapped: PlainObject,
): { data: PlainObject; meta?: OverlayNavMeta } {
  const rowNav = ctx.rowNav
  if (!rowNav || !Array.isArray(rowNav.items) || rowNav.index < 0 || rowNav.index >= rowNav.items.length) {
    return { data: mapped }
  }
  const baseData = rowNav.baseData ? { ...rowNav.baseData } : {}
  const seed: Pick<OverlayNavMeta, 'items' | 'baseData' | 'nextCondition' | 'action'> = {
    items: rowNav.items,
    baseData,
    nextCondition: action.nextCondition,
    action,
  }
  const computed = navOpenData(seed, rowNav.index)
  const data = { ...mapped, ...computed.openData }
  const meta: OverlayNavMeta = {
    ...seed,
    kind,
    index: rowNav.index,
    hasNext: computed.hasNext,
    hasPrev: computed.hasPrev,
    nextIndex: computed.nextIndex,
    prevIndex: computed.prevIndex,
    schema,
    scoped: ctx.scoped,
    openData: data,
  }
  return { data, meta }
}

/**
 * `actionType: 'next' | 'prev'`：对齐 Amis Dialog.handleAction → CRUD.handleChildFinished，
 * 关掉当前层后用相邻 / nextCondition 命中的下一行重开同一个弹框。
 * `type: 'submit'` 时先提交当前弹框表单，校验失败不导航。
 */
async function navigateOverlay(
  direction: 1 | -1,
  action: ActionSchema,
  ctx: ActionContext,
): Promise<boolean> {
  const overlay = ctx.overlay
  const top = overlay?.getTopLayerMeta?.()
  const meta = top?.meta as OverlayNavMeta | undefined
  if (!overlay || !top || !meta || !Array.isArray(meta.items)) return false
  if (action.type === 'submit') {
    if (overlay.submitDialogFormResult) {
      const result = await overlay.submitDialogFormResult(false)
      if (result.found && !result.ok) return false
    } else if (overlay.submitDialogForm) {
      await overlay.submitDialogForm()
    }
  }
  const targetIndex = direction > 0 ? meta.nextIndex : meta.prevIndex
  overlay.closeByKey?.(top.key)
  if (targetIndex == null || targetIndex < 0 || targetIndex >= meta.items.length) return true
  const seed: Pick<OverlayNavMeta, 'items' | 'baseData' | 'nextCondition' | 'action'> = {
    items: meta.items,
    baseData: meta.baseData,
    nextCondition: meta.nextCondition,
    action: meta.action,
  }
  const computed = navOpenData(seed, targetIndex)
  const nextMeta: OverlayNavMeta = {
    ...seed,
    kind: meta.kind,
    index: targetIndex,
    hasNext: computed.hasNext,
    hasPrev: computed.hasPrev,
    nextIndex: computed.nextIndex,
    prevIndex: computed.prevIndex,
    schema: meta.schema,
    scoped: meta.scoped,
    openData: computed.openData,
  }
  if (meta.kind === 'dialog') {
    void overlay.openDialog(meta.schema, computed.openData, meta.scoped, nextMeta as unknown as PlainObject)
  } else {
    void overlay.openDrawer(meta.schema, computed.openData, meta.scoped, nextMeta as unknown as PlainObject)
  }
  return true
}

let builtins = false

function translateCoreRuntimeKey(env: RendererEnv, key: string): string {
  const direct = env.translate?.(key)
  if (direct && direct !== key) return direct
  const local = makeTranslator(env.locale)(key)
  return local || key
}

function registerBuiltinActions() {
  if (builtins) return
  builtins = true

  registerAction('ajax', async (action, ctx) => {
    const api = action.api || action.args?.api
    if (!api) return
    const data = actionData(action, ctx)
    const silent =
      action.options?.silent === true || (typeof api === 'object' && api.silent === true)
    const loading = ctx.loading?.begin('ajax')
    try {
      const result = await requestApi(
        api,
        { env: ctx.env, data, reason: 'action' },
        { autoAppend: true, emptyDataIfUnset: true },
      )
      loading?.endRequest?.()
      if (result.skipped) return
      const responseData = result.data
      const responseObject =
        responseData && typeof responseData === 'object' && !Array.isArray(responseData)
          ? (responseData as PlainObject)
          : {}
      writeActionOutput(
        ctx,
        action,
        {
          ...responseObject,
          responseData,
          responseStatus: result.payload.status,
          responseMsg: result.payload.msg,
        },
        'responseResult',
        { ...responseObject, responseData },
      )
      const messageOptions = {
        api,
        action,
        data: { ...data, ...responseObject },
      }
      if (!result.ok) {
        const failed = resolveActionMessage('failed', result.payload, {
          ...messageOptions,
          fallback: translateCoreRuntimeKey(ctx.env, 'Action.requestFailed'),
        })
        const failMsg = String(failed)
        if (ctx._sequence) {
          // sequence 子链内：把失败信封挂到当前子动作局部帧供 sequence 提取 errorInfo，即时 toast 统一由 sequence 收口。
          // silent 失败在 sequence 内同样判定为 failed 以触发短路（未声明 ignoreError 时）；非 sequence 场景完全不变。
          if (!action.ignoreError && ctx._execFrame) {
            ctx._execFrame.errorInfo = apiResultErrorInfo(result, failMsg)
            if (silent) ctx._execFrame.outcome = 'failed'
          }
          if (silent || action.ignoreError) return
          throw new Error(failMsg)
        }
        if (!silent) {
          ctx.env.notify('error', failMsg)
          throw new Error(failMsg)
        }
        return
      }
      notifyActionMessage(ctx.env, 'success', result.payload, {
        ...messageOptions,
        silent,
      })
      if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
        if (ctx.form?.setData) ctx.form.setData(result.data as PlainObject, false, 'api')
        else ctx.scope?.merge(result.data as PlainObject, 'merge', 'api')
      }
      await finishAjax(action, data, result.data, ctx)
    } finally {
      loading?.end()
    }
  })

  registerAction('download', async (action, ctx) => {
    const rawApi = action.api || action.args?.api
    if (!rawApi) return
    const data = actionData(action, ctx)
    const api =
      typeof rawApi === 'string'
        ? { url: rawApi, responseType: 'blob' as const, downloadFileName: action.downloadFileName }
        : { ...rawApi, responseType: 'blob' as const, downloadFileName: action.downloadFileName || rawApi.downloadFileName }
    const result = await requestApi(api, { env: ctx.env, data, reason: 'action' }, { autoAppend: true, emptyDataIfUnset: true })
    if (result.skipped) return
    if (!result.ok) {
      const failed = resolveActionMessage('failed', result.payload, {
        api: rawApi,
        action,
        data,
        fallback: translateCoreRuntimeKey(ctx.env, 'Action.requestFailed'),
      })
      ctx.env.notify('error', String(failed))
      throw new Error(String(failed))
    }
    const blob = result.data instanceof Blob ? result.data : new Blob([result.data == null ? '' : String(result.data)])
    const name = filterTpl(String(action.downloadFileName || result.payload.fileName || 'download'), data)
    triggerBlobDownload(blob, name)
    await finishAjax(action, data, result.data instanceof Blob ? data : result.data, ctx)
  })

  registerAction('saveAs', async (action, ctx) => {
    const target = action.componentId || action.componentName || action.target
    if (target && (await runComponentAction(action, ctx))) return
    const data = actionData(action, ctx)
    const api = action.api
    const url = typeof api === 'string' ? filterTpl(api, data) : filterTpl(api?.url || '', data)
    if (!url) return
    const fileName = filterTpl(String(action.fileName || ''), data) || fileNameFromUrl(url)
    triggerSaveAs(url, fileName)
  })

  registerAction('toast', async (action, ctx) => {
    notifyToasts(ctx.env.notify, action, actionData(action, ctx), {
      translate: (key) => translateCoreRuntimeKey(ctx.env, key),
    })
  })

  registerAction('alert', async (action, ctx) => {
    const data = actionData(action, ctx)
    const modal = dialogConfig(action)
    ctx.env.alert(
      tplText(modal.msg ?? action.msg ?? action.message ?? action.args?.msg, data),
      tplText(modal.title ?? action.title ?? action.args?.title, data) || undefined,
      tplText(modal.className ?? action.args?.className, data) || undefined,
    )
  })

  registerAction('confirmDialog', async (action, ctx) => {
    const data = actionData(action, ctx)
    const modal = dialogConfig(action)
    let confirmed = false
    if (!modal.type) {
      confirmed = await ctx.env.confirm(
        tplText(modal.msg ?? action.args?.msg, data),
        tplText(modal.title ?? action.args?.title, data) || undefined,
        {
          closeOnEsc: modal.closeOnEsc === true || action.args?.closeOnEsc === true,
          size: String(modal.size ?? action.args?.size ?? ''),
          confirmText: tplText(modal.confirmText ?? action.args?.confirmText, data) || undefined,
          cancelText: tplText(modal.cancelText ?? action.args?.cancelText, data) || undefined,
          confirmBtnLevel: String(modal.confirmBtnLevel ?? action.args?.confirmBtnLevel ?? '') || undefined,
          cancelBtnLevel: String(modal.cancelBtnLevel ?? action.args?.cancelBtnLevel ?? '') || undefined,
          className: tplText(modal.className, data),
        },
      )
    } else {
      const result = ctx.scoped
        ? await ctx.overlay?.openDialog(modal as SchemaObject, data, ctx.scoped)
        : await ctx.overlay?.openDialog(modal as SchemaObject, data)
      confirmed = result !== false
      if (result && typeof result === 'object') ctx.event?.setData(result)
    }
    return confirmed
  })

  registerAction('confirm', async (action, ctx) => {
    const runConfirm = async () => {
      const top = topOverlay(ctx)
      if (top?.kind === 'dialog') {
        const dialogResult = await submitDialogAction(action, ctx, 'confirm')
        if (dialogResult !== undefined) return dialogResult
      }
      if (top?.kind === 'drawer') {
        const event = await dispatchDrawerEvent('confirm', ctx)
        if (event?.prevented) return false
        if (top.key != null && ctx.overlay?.closeDrawerByKey) {
          ctx.overlay.closeDrawerByKey(top.key, top.data || {})
        } else {
          ctx.overlay?.closeDrawer(top.data || {})
        }
        return true
      }
      const data = actionData(action, ctx)
      const ok = await ctx.env.confirm(
        filterTpl(action.msg || action.confirmText || '', data),
        typeof action.title === 'string' ? action.title : undefined,
      )
      if (!ok) ctx.event?.stopPropagation()
    }
    if (topOverlay(ctx)?.kind === 'dialog') {
      return withActionLoading(ctx, 'confirm', runConfirm)
    }
    return runConfirm()
  })

  registerAction('setValue', async (action, ctx) => {
    applySetValue(action, actionData(action, ctx), ctx)
  })
  registerAction('setData', async (action, ctx) => {
    applySetValue(action, actionData(action, ctx), ctx)
  })
  registerAction('setState', async (action, ctx) => {
    applySetValue(action, actionData(action, ctx), ctx)
  })

  registerAction('reload', async (action, ctx) => {
    const data = actionData(action, ctx)
    const extra =
      action.data && typeof action.data === 'object' && !Array.isArray(action.data)
        ? dataMapping(action.data, data) as PlainObject
        : undefined
    await ctx.scoped?.reload(
      action.target || action.componentId || action.componentName || action.args?.target,
      extra,
      action.dataMergeMode === 'override',
      data,
    )
    // Amis Dialog.handleAction reload 分支：reload 完按 close 关层。
    if (action.close) closeAfterAction(action, ctx)
  })

  registerAction('dialog', async (action, ctx) => {
    const dialog = (action.dialog || action.args?.dialog || action) as SchemaObject
    const nav = withRowNav(action, ctx, 'dialog', dialog, actionData(action, ctx))
    const pending = ctx.overlay?.openDialog(
      dialog,
      nav.data,
      ctx.scoped,
      nav.meta as unknown as PlainObject | undefined,
    )
    if (!action.waitForAction || !pending) return
    const value = await pending
    const confirmed = value !== false
    writeActionOutput(
      ctx,
      action,
      { confirmed, value: confirmed ? value : undefined },
      'dialogResponse',
    )
  })

  registerAction('drawer', async (action, ctx) => {
    const drawer = (action.drawer || action.args?.drawer || action) as SchemaObject
    const nav = withRowNav(action, ctx, 'drawer', drawer, actionData(action, ctx))
    const pending = ctx.overlay?.openDrawer(
      drawer,
      nav.data,
      ctx.scoped,
      nav.meta as unknown as PlainObject | undefined,
    )
    if (!action.waitForAction || !pending) return
    const value = await pending
    const confirmed = value !== false
    writeActionOutput(
      ctx,
      action,
      { confirmed, value: confirmed ? value : undefined },
      'drawerResponse',
    )
  })

  registerAction('closeDialog', async (action, ctx) => {
    const id = action.componentId
    if (id) ctx.overlay?.closeById(String(id))
    else ctx.overlay?.closeDialog()
  })
  registerAction('closeDrawer', async (action, ctx) => {
    const id = action.componentId
    if (id) ctx.overlay?.closeById(String(id))
    else ctx.overlay?.closeDrawer()
  })
  registerAction('next', async (action, ctx) => {
    const target = action.componentId || action.componentName || action.target
    if (target && (await runComponentAction(action, ctx))) return
    await navigateOverlay(1, action, ctx)
  })
  registerAction('prev', async (action, ctx) => {
    const target = action.componentId || action.componentName || action.target
    if (target && (await runComponentAction(action, ctx))) return
    await navigateOverlay(-1, action, ctx)
  })
  registerAction('cancel', async (_action, ctx) => {
    const top = topOverlay(ctx)
    if (top?.kind === 'dialog' || (!top && ctx.overlay?.state.dialog)) {
      const event = await dispatchDialogEvent('cancel', ctx)
      if (event?.prevented) return false
      ctx.overlay?.closeDialog()
      return
    }
    if (top?.kind === 'drawer') {
      const event = await dispatchDrawerEvent('cancel', ctx)
      if (event?.prevented) return false
      if (top.key != null && ctx.overlay?.closeDrawerByKey) ctx.overlay.closeDrawerByKey(top.key)
      else ctx.overlay?.closeDrawer()
      return
    }
    ctx.overlay?.closeDrawer()
  })
  registerAction('close', async (_action, ctx) => {
    const top = topOverlay(ctx)
    if (top?.kind === 'dialog' || (!top && ctx.overlay?.state.dialog)) {
      const event = await dispatchDialogEvent('cancel', ctx)
      if (event?.prevented) return false
      ctx.overlay?.closeDialog()
      return
    }
    if (top?.kind === 'drawer') {
      const event = await dispatchDrawerEvent('cancel', ctx)
      if (event?.prevented) return false
      if (top.key != null && ctx.overlay?.closeDrawerByKey) ctx.overlay.closeDrawerByKey(top.key)
      else ctx.overlay?.closeDrawer()
      return
    }
    ctx.overlay?.closeDrawer()
  })

  registerAction('submit', async (action, ctx) => {
    const dialogResult = await submitDialogAction(action, ctx)
    if (dialogResult !== undefined) return dialogResult
    const target = action.componentId || action.componentName || action.target
    const form = target
      ? actionComponents(action, ctx).find((item) => item?.submit) || ctx.form
      : ctx.form
    if (!form?.submit) return
    const ok = await form.submit()
    writeFormActionResult(
      { ...action, actionType: action.actionType || 'submit' },
      ctx,
      ok !== false,
      form.getData?.() || {},
      form.getErrors?.(),
    )
  })
  registerAction('validate', async (action, ctx) => {
    const components = actionComponents(action, ctx)
    let failedInSequence = false
    for (const component of components) {
      if (!component?.validate && !component?.validateAsync) continue
      const valid = await (component.validateAsync?.() ?? component.validate?.())
      const payload = component.getData?.() || {}
      writeFormActionResult(action, ctx, !!valid, payload, component.getErrors?.())
      if (!valid) {
        if (ctx._sequence) {
          if (!action.ignoreError) failedInSequence = true
        } else {
          ctx.env.notify('error', failedValidateMessage(ctx))
        }
      }
    }
    if (failedInSequence && ctx._execFrame) {
      ctx._execFrame.outcome = 'failed'
      ctx._execFrame.errorInfo = { message: failedValidateMessage(ctx) }
    }
  })
  registerAction('validateFormItem', async (action, ctx) => {
    for (const component of actionComponents(action, ctx)) {
      if (!component) continue
      const type = String(component.schema?.type || component.type || '')
      if (type && !isFormItemType(type) && !component.validateFormItem) continue
      const name = String(component.schema?.name || '')
      const result = component.validateFormItem
        ? await component.validateFormItem()
        : name && ctx.form?.validateItem
          ? ctx.form.validateItem(name)
          : { error: '', value: component.getData?.()?.value }
      writeActionOutput(
        ctx,
        action,
        {
          error: result?.error || '',
          value: result?.value,
        },
        'validateFormItemResult',
      )
    }
  })
  registerAction('clearError', async (action, ctx) => {
    for (const component of actionComponents(action, ctx)) {
      if (component?.clearErrors) component.clearErrors()
      else await component?.doAction?.(action)
    }
  })
  registerAction('reset', async (action, ctx) => {
    if (!(await runComponentAction(action, ctx))) ctx.form?.reset?.()
  })
  registerAction('clear', async (action, ctx) => {
    if (!(await runComponentAction(action, ctx))) ctx.form?.clear?.()
  })
  registerAction('focus', async (action, ctx) => {
    await runComponentAction(action, ctx)
  })
  registerAction('clear-and-submit', async (_action, ctx) => {
    ctx.form?.clear?.()
    if (ctx.overlay?.state.dialog) await submitDialogAction(_action, ctx)
    else await ctx.form?.submit?.()
  })
  registerAction('reset-and-submit', async (_action, ctx) => {
    ctx.form?.reset?.()
    if (ctx.overlay?.state.dialog) await submitDialogAction(_action, ctx)
    else await ctx.form?.submit?.()
  })

  registerAction('link', async (action, ctx) => {
    const data = actionData(action, ctx)
    ctx.env.jumpTo(actionJumpUrl(action, data) || '#', {
      blank: actionBlank(action),
      actionType: 'link',
    })
  })
  registerAction('url', async (action, ctx) => {
    const data = actionData(action, ctx)
    ctx.env.jumpTo(actionJumpUrl(action, data) || '#', {
      blank: actionBlank(action),
      actionType: 'url',
    })
  })
  registerAction('jump', async (action, ctx) => {
    const data = actionData(action, ctx)
    ctx.env.jumpTo(actionJumpUrl(action, data) || '#', {
      blank: actionBlank(action),
      actionType: 'jump',
    })
  })

  registerAction('goBack', async () => {
    if (typeof window !== 'undefined') window.history.back()
  })
  registerAction('goPage', async (action) => {
    if (typeof window === 'undefined') return
    const delta = Number(action.args?.delta ?? 0)
    window.history.go(Number.isFinite(delta) ? delta : 0)
  })
  registerAction('refresh', async () => {
    if (typeof window !== 'undefined') window.location.reload()
  })
  registerAction('print', async (action, ctx) => {
    if (action.componentId) {
      await runComponentAction(action, ctx)
      return
    }
    if (typeof document === 'undefined') return
    const ids = action.args?.ids || (action.args?.id ? [action.args.id] : [])
    if (!Array.isArray(ids)) return
    const elements = ids
      .map((id) => {
        const key = String(id)
        return (
          document.querySelector(`[data-id="${key}"]`) ||
          document.getElementById(key)
        )
      })
      .filter((element): element is Element => !!element)
    printElements(elements)
  })

  registerAction('copy', async (action, ctx) => {
    const data = actionData(action, ctx)
    const text = filterTpl(action.copy || action.content || action.args?.content || '', data)
    await copyToClipboard(text, actionCopyFormat({ ...action, copyFormat: action.args?.copyFormat ?? action.copyFormat }))
  })

  registerAction('email', async (action, ctx) => {
    const data = actionData(action, ctx)
    ctx.env.jumpTo(actionMailto({ ...action, ...action.args }, data))
  })

  registerAction('broadcast', async (action, ctx) => {
    const eventName = String(action.args?.eventName || action.eventName || '')
    if (!eventName) return
    const patch = action.data && typeof action.data === 'object' ? dataMapping(action.data, actionData(action, ctx)) as PlainObject : {}
    ctx.event?.setData(patch)
    await ctx.env.bus?.emit(eventName, { ...(ctx.event?.data || ctx.data), ...patch })
  })

  registerAction('custom', async (action, ctx) => {
    const raw = action.args?.script ?? action.script
    if (typeof raw !== 'function' && !ctx.env.trusted) return
    if (typeof raw !== 'string' && typeof raw !== 'function') return
    const script = typeof raw === 'string'
      ? new Function('context', 'doAction', 'event', `return (async () => { ${raw}\n })()`)
      : null
    const fn = (script || raw) as (
      context: ActionContext,
      doAction: (next: unknown) => Promise<void>,
      event?: VamisEvent,
    ) => unknown
    const proxy = new Proxy({}, {
      get(_target, key) {
        return typeof key === 'string' ? ctx.scoped?.getComponentByName(key) : undefined
      },
    })
    const doAction = async (next: unknown) => {
      await runActions(asActions(next), ctx)
    }
    await fn.call(proxy, ctx, doAction, ctx.event)
  })

  registerAction('static', async (action) => {
    setStatusStatic(action.componentId || action.componentName, true)
  })
  registerAction('nonstatic', async (action) => {
    setStatusStatic(action.componentId || action.componentName, false)
  })
  registerAction('show', async (action) => {
    setStatusVisible(action.componentId || action.componentName, true)
  })
  registerAction('hidden', async (action) => {
    setStatusVisible(action.componentId || action.componentName, false)
  })
  registerAction('enabled', async (action) => {
    setStatusDisabled(action.componentId || action.componentName, false)
  })
  registerAction('disabled', async (action) => {
    setStatusDisabled(action.componentId || action.componentName, true)
  })
  registerAction('visibility', async (action) => {
    setStatusVisible(action.componentId || action.componentName, action.args?.value !== false)
  })
  registerAction('usability', async (action) => {
    setStatusDisabled(action.componentId || action.componentName, action.args?.value === false)
  })

  registerAction('setEventData', async (action, ctx) => {
    const key = String(action.args?.key ?? action.key ?? '')
    if (!key || !ctx.event) return
    let value: unknown = action.args?.value ?? action.value
    if (typeof value === 'string') value = filterTpl(value, actionData(action, ctx))
    ctx.event.setData(setByPathCopy(ctx.event.data, key, value))
  })

  registerAction('wait', async (action) => {
    const ms = Number(action.args?.time ?? action.args?.timeMs ?? action.time ?? 0)
    if (!Number.isFinite(ms) || ms <= 0) return
    await new Promise((resolve) => setTimeout(resolve, ms))
  })

  registerAction('loop', async (action, ctx) => {
    const data = actionData(action, ctx)
    const loopName = String(action.args?.loopName || '')
    const items = resolveValue(loopName, data)
    if (!Array.isArray(items) || !action.children?.length) return
    const originalEventData = ctx.event ? { ...ctx.event.data } : undefined
    for (const item of items) {
      const loopFlow: LoopFlow = { status: 'normal' }
      const itemData = item && typeof item === 'object' && !Array.isArray(item) ? item as PlainObject : { item }
      ctx.event?.setData(itemData)
      const loopCtx: ActionContext = { ...ctx, data: { ...data, ...itemData }, loopFlow }
      for (const child of action.children) {
        await runAction(child, loopCtx)
        if (loopFlow.status !== 'normal' || ctx.event?.stopped) break
      }
      if (loopFlow.status === 'break') {
        ctx.event?.stopPropagation()
        break
      }
      if (ctx.event?.stopped) break
    }
    if (ctx.event && originalEventData) {
      ctx.event.data = originalEventData
    }
  })
  registerAction('break', async (_action, ctx) => {
    if (ctx.loopFlow) ctx.loopFlow.status = 'break'
  })
  registerAction('continue', async (_action, ctx) => {
    if (ctx.loopFlow) ctx.loopFlow.status = 'continue'
  })
  registerAction('switch', async (action, ctx) => {
    for (const branch of action.children || []) {
      if (branch.expression == null) continue
      if (await runAction(branch, ctx)) break
    }
  })
  registerAction('sequence', async (action, ctx) => {
    const parentSeq = ctx._sequence
    const isRootSequence = !parentSeq
    const seqState = parentSeq || { feedbackHandled: false, onErrorRan: false, failureSeq: 0 }
    const childCtx: ActionContext = { ...ctx, _sequence: seqState }
    const rawList = Array.isArray(action.children)
      ? action.children
      : Array.isArray(action.actions)
        ? (action.actions as unknown[])
        : []
    const children = rawList.filter(
      (item: unknown): item is ActionSchema => !!item && typeof item === 'object' && !Array.isArray(item),
    )
    const stopOnError = action.stopOnError !== false
    const selfFrame = ctx._execFrame
    let lastErrorInfo: ActionErrorInfo | undefined

    for (let i = 0; i < children.length; i++) {
      if (ctx.event?.stopped || (ctx.loopFlow && ctx.loopFlow.status !== 'normal')) break
      const child = children[i]
      const failureSeqBefore = seqState.failureSeq
      const res = await runActionWithOutcome(child, childCtx)

      if (res.cancelled) {
        // 用户取消子步骤确认：终止当前序列并向上传递取消/终止信号，不误报为业务失败。
        if (selfFrame) {
          selfFrame.cancelled = true
          selfFrame.outcome = 'skipped'
        }
        ctx.event?.stopPropagation()
        break
      }

      // 直接子动作失败，或子动作（如 switch）内部嵌套的 sequence 失败：统一按失败处理。
      const nestedSeqFailed = seqState.failureSeq !== failureSeqBefore
      const childFailed = res.outcome === 'failed' || nestedSeqFailed
      if (childFailed && !child.ignoreError) {
        lastErrorInfo =
          res.errorInfo ||
          seqState.lastErrorInfo || { message: translateCoreRuntimeKey(ctx.env, 'Action.requestFailed') }
        if (selfFrame) {
          selfFrame.outcome = 'failed'
          selfFrame.errorInfo = lastErrorInfo
        }
        ctx.event?.setData({ errorInfo: lastErrorInfo })
        if (stopOnError) break
        continue
      }

      // 显式 stop / break / continue 信号向上传递，不误报为业务失败。
      if (ctx.event?.stopped || (ctx.loopFlow && ctx.loopFlow.status !== 'normal')) break
    }

    const failed = selfFrame?.outcome === 'failed'
    if (failed) {
      const info = lastErrorInfo || { message: translateCoreRuntimeKey(ctx.env, 'Action.requestFailed') }
      lastErrorInfo = info
      ctx.event?.setData({ errorInfo: info })
      if (!seqState.feedbackHandled) {
        const onErrorActions = asActions(action.onError)
        if (onErrorActions.length) {
          seqState.feedbackHandled = true
          seqState.onErrorRan = true
          await runActions(onErrorActions, { ...ctx, _sequence: undefined })
        } else if (action.notifyOnError !== false) {
          seqState.feedbackHandled = true
          ctx.env.notify('error', info.message)
        }
      }
      // 标记本序列已失败：若外层隔着 switch 等容器，外层 sequence 仍可据此短路而不丢失失败。
      seqState.failureSeq += 1
      seqState.lastErrorInfo = info
      // 仅最外层 sequence 负责把未由 onError 接管的失败向上终止外层 runActions（嵌套层交给父 sequence 的 stopOnError 决定）。
      if (isRootSequence && !seqState.onErrorRan) {
        ctx.event?.preventDefault()
        ctx.event?.stopPropagation()
      }
    }

    const outcome: ActionOutcome = failed ? 'failed' : selfFrame?.outcome === 'skipped' ? 'skipped' : 'ok'
    const summary: PlainObject = { ok: outcome === 'ok', outcome }
    if (lastErrorInfo) summary.errorInfo = lastErrorInfo
    return summary
  })
  registerAction('invoke', async (action, ctx) => {
    const baseData = actionBaseData(action, ctx)
    const rawHandler = action.handler
    const handlerName = typeof rawHandler === 'string' ? filterTpl(rawHandler, baseData).trim() : ''
    const notFound = (name: unknown) =>
      runNamedActionEnvelope(
        action,
        ctx,
        async () => {
          const tpl = translateCoreRuntimeKey(ctx.env, 'Action.invokeNotFound')
          const msg = (tpl && tpl !== 'Action.invokeNotFound' ? tpl : 'Action handler not registered: {name}').replace(
            '{name}',
            String(name ?? ''),
          )
          return { ok: false, msg }
        },
        {},
      )

    if (!handlerName) return notFound(rawHandler)
    const fn = resolveActionHandler(ctx.env, handlerName)
    if (!fn) return notFound(handlerName)

    const mappedInput = dataMapping(action.input == null ? {} : action.input, baseData)
    return runNamedActionEnvelope(action, ctx, fn, asRecord(mappedInput))
  })
  registerAction('parallel', async (action, ctx) => {
    // parallel 保持既有并发语义：直接子项不继承外层 sequence 的失败通知抑制，
    // 非静默失败仍自行提示并置 event.stopped，外层 sequence 依据 stopped 终止而不叠加 toast。
    const childCtx = ctx._sequence ? { ...ctx, _sequence: undefined } : ctx
    await Promise.all((action.children || []).map((child: ActionSchema) => runAction(child, childCtx)))
  })

  registerAction('preventDefault', async (_action, ctx) => {
    ctx.event?.preventDefault()
  })
  registerAction('stop', async (_action, ctx) => {
    ctx.event?.stopPropagation()
  })
  registerAction('stopPropagation', async (_action, ctx) => {
    ctx.event?.stopPropagation()
  })
}

registerBuiltinActions()
