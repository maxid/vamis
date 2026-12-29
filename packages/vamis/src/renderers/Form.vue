<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  LazyComponent,
  apiResultErrorInfo,
  applyServerErrors,
  asArray,
  autoFillMapping,
  clearHiddenFormValues,
  collectFormItems,
  createObject,
  createStoreId,
  createVamisEvent,
  eventEvalData,
  exceptionErrorInfo,
  evalExpression,
  filterTpl,
  formAsyncFinished,
  formBodyHidesDefaultActions,
  formCheckInterval,
  formClosesDialogOnSubmit,
  formFinishedField,
  formHorizontalFromSchema,
  formItemStatic,
  formIsModified,
  formItemSubmitOnChange,
  formItemValidateOnChange,
  formPromptPageLeaveMessage,
  getPathValue,
  hideEventFields,
  initFormStoreData,
  isApiOutdated,
  isEffectiveApi,
  isVisible,
  mergeApiData,
  panelAffixFooter,
  publicScopeData,
  provideFormApi,
  requestApi,
  resolveActionMessage,
  resolveClassName,
  resolveSchemaRef,
  runOnEvent,
  setPathValue,
  statusStaticOf,
  unmatchedFormErrorMessages,
  syncFormItemsOnTrack,
  syncInheritedParentData,
  until,
  validateApiMessage,
  useEnv,
  useOverlay,
  useRendererHub,
  useDefinitions,
  useCustomStyle,
  themeStateWeights,
  useScope,
  useScoped,
  provideScoped,
  validateValue,
  compileFormOnValidate,
  runFormOnValidate,
  type ApiResult,
  type ChangeReason,
  type CustomStyleClassName,
  type SchemaCollection,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { Button, Card, CardContent, CardFooter, CardHeader, CardTitle, cn } from '@maxid-open/vamis-ui'
import { provideForm, useForm } from '../formContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { FORM_RUNTIME_LOCALES } from './Form.locale'
import { runAutoFillRequest } from '../formAutoFill'
import { provideActionLoading } from '../actionLoadingContext'
import { registerWizardForm, registerWizardValidate, useWizardGate } from '../wizardGate'
import FormRow from './form/FormRow.vue'
import Spinner from './Spinner.vue'

const props = defineProps<{
  schema: SchemaObject
  data: Record<string, any>
  /** SchemaRenderer 一律传入；声明以免落到根上的 LazyComponent fragment。 */
  disabled?: boolean
}>()

const env = useEnv()
registerComponentRuntimeLocales(FORM_RUNTIME_LOCALES)
const hub = useRendererHub()
const parentScoped = useScoped()
const scoped = provideScoped(parentScoped)
const overlay = useOverlay()
const scope = useScope()
const wizardGate = useWizardGate()
const definitions = useDefinitions()
const persistKey = computed(() =>
  typeof props.schema.persistData === 'string' ? props.schema.persistData : '',
)

/** Amis persistData：localStorage 恢复 + 只存 persistDataKeys（缺省全存）。 */
function readPersisted(defaults: Record<string, any>): Record<string, any> {
  if (!persistKey.value || typeof localStorage === 'undefined') return cloneData(defaults)
  try {
    const raw = localStorage.getItem(persistKey.value)
    if (!raw) return defaults
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults
    const keys = asArray(props.schema.persistDataKeys).map(String)
    const picked: Record<string, any> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (!keys.length || keys.includes(key)) picked[key] = value
    }
    return cloneData({ ...defaults, ...picked })
  } catch {
    return cloneData(defaults)
  }
}

function persistNow() {
  if (!persistKey.value || typeof localStorage === 'undefined') return
  try {
    const keys = asArray(props.schema.persistDataKeys).map(String)
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(store.data)) {
      if (key.startsWith('__')) continue
      if (keys.length && !keys.includes(key)) continue
      out[key] = value
    }
    localStorage.setItem(persistKey.value, JSON.stringify(out))
  } catch {
    /* 隐私模式 / QuotaExceeded 时静默 */
  }
}

function clearPersisted() {
  if (!persistKey.value || typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(persistKey.value)
  } catch {
    /* ignore */
  }
}

function formItemsFrom(nodes: SchemaCollection | null | undefined) {
  return collectFormItems(asArray(nodes).map((node) => resolveSchemaRef(node, definitions?.value)))
}

const parentData = { ...(props.data || {}) }
const initialFormData = initFormStoreData(
  formItemsFrom(props.schema.body || props.schema.controls),
  parentData,
  props.schema.data,
  props.schema.canAccessSuperData !== false,
  props.schema.inheritData !== false,
)

function cloneData(data: Record<string, any>): Record<string, any> {
  try {
    return structuredClone(data)
  } catch {
    return JSON.parse(JSON.stringify(data))
  }
}

const store = hub.add({
  id: createStoreId('form'),
  type: 'form',
  name: props.schema.name,
  data: readPersisted(initialFormData),
})
store.pristine = cloneData(store.data)
let savedData: Record<string, any> | undefined
let unBlockRouting: (() => void) | undefined

function snapshotPristine() {
  store.pristine = cloneData(store.data)
}

function markSaved() {
  savedData = cloneData(store.data)
}

function formDirty(): boolean {
  return formIsModified(store.data, store.pristine || {}, savedData)
}

function blockRouting(): void | string {
  if (!props.schema.promptPageLeave) return
  // 输入 trailing 懒写（默认 250ms）尚未落 store 时立即离开，也要先把待写值 flush 再判脏。
  flushPendingFields()
  if (!formDirty()) return
  return formPromptPageLeaveMessage(props.schema, (key) => env.translate(key))
}

function beforePageUnload(event: BeforeUnloadEvent) {
  if (!blockRouting()) return
  event.preventDefault()
  event.returnValue = ''
}

const rootEl = ref<HTMLElement | null>(null)
let initedFired = false
let mounted = false
let pollTimer: ReturnType<typeof setTimeout> | undefined
let cancelAsyncPoll: (() => void) | undefined
let checkingRemote = false

function clearInitInterval() {
  if (pollTimer != null) {
    clearTimeout(pollTimer)
    pollTimer = undefined
  }
}

function stopAsyncPoll() {
  cancelAsyncPoll?.()
  cancelAsyncPoll = undefined
}

function scheduleInitInterval(ok: boolean) {
  clearInitInterval()
  if (!ok || !mounted) return
  const interval = Number(props.schema.interval)
  if (!Number.isFinite(interval) || interval <= 0) return
  const stop = props.schema.stopAutoRefreshWhen
  const data = { ...props.data, ...store.data }
  if (typeof stop === 'string' && stop && evalExpression(stop, data)) return
  pollTimer = setTimeout(() => {
    void runInitApi('reload', undefined, false, !!props.schema.silentPolling)
  }, Math.max(interval, 1000))
}

async function checkRemote(api: SchemaObject['initApi']): Promise<Record<string, unknown> | undefined> {
  if (checkingRemote) return undefined
  checkingRemote = true
  try {
    const result = await requestApi(api, { env, data: { ...props.data, ...store.data }, reason: 'reload' })
    if (result.skipped) return undefined
    if (!result.ok) {
      throw new Error(resolveActionMessage('failed', result.payload, { api, fallback: env.translate('fetchFailed') }))
    }
    mergeApiData(store.data, result)
    if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
      scope.value?.merge(result.data as Record<string, unknown>, result.replaceData ? 'override' : 'merge', 'api')
    }
    return result.data && typeof result.data === 'object' && !Array.isArray(result.data)
      ? (result.data as Record<string, unknown>)
      : {}
  } finally {
    checkingRemote = false
  }
}

async function pollFinished(kind: 'init' | 'submit', api: SchemaObject['initApi']): Promise<boolean> {
  const field = formFinishedField(props.schema, kind)
  if (!isEffectiveApi(api, { ...props.data, ...store.data })) return false
  // Amis：initApi / 提交合并后若 finished 已真，跳过 until，也不派 asyncApiFinished。
  if (formAsyncFinished(store.data, field)) return false
  stopAsyncPoll()
  await until(
    () => checkRemote(api),
    ret => formAsyncFinished(ret, field),
    cancel => {
      cancelAsyncPoll = cancel
    },
    formCheckInterval(props.schema, kind),
  )
  return true
}
const body = computed(() => asArray(props.schema.body || props.schema.controls))
const actions = computed(() => asArray(props.schema.actions))
const actionsDefined = computed(() => Array.isArray(props.schema.actions))
const hasCustomActions = computed(() => actionsDefined.value && actions.value.length > 0)
const wrapWithPanel = computed(() => props.schema.wrapWithPanel !== false)
function schemaHidesButtons(node: unknown): boolean {
  return !!node && typeof node === 'object' && !Array.isArray(node) && (node as SchemaObject).hideButtons === true
}
/** Amis：`submitText: ""` 去掉默认提交钮；`false` / 未写仍是「提交」。 */
const hideDefaultSubmit = computed(() => props.schema.submitText === '')
const defaultSubmitLabel = computed(() => {
  const text = props.schema.submitText
  if (text == null || text === false) return env.translate('Form.submit')
  return String(text)
})
const showActionBar = computed(() => {
  // Amis：wrapWithPanel false 时 title / actions 都失效
  if (!wrapWithPanel.value) return false
  if (actionsDefined.value) return actions.value.length > 0
  if (hideDefaultSubmit.value && props.schema.reset !== true) return false
  const items = body.value.filter((node) => node && typeof node === 'object')
  if (items.length > 0 && items.every(schemaHidesButtons)) return false
  // Amis buildActions：body 已有 submit/button/reset/toolbar 时不注入默认提交
  if (formBodyHidesDefaultActions(items)) return false
  return true
})
const lazyLoad = computed(() => props.schema.lazyLoad === true)
const isInline = computed(() => String(props.schema.mode || '') === 'inline')
const isRow = computed(() => String(props.schema.mode || '') === 'row')
/** Amis Form `columnCount`：body 直接子项按 N 列 flex。0 / 未写关闭。 */
const columnCount = computed(() => {
  const raw = props.schema.columnCount
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n < 1) return 0
  return Math.min(10, Math.floor(n))
})
const columnPad = computed(() => {
  if (!columnCount.value) return 0
  const n = body.value.length
  return (columnCount.value - (n % columnCount.value)) % columnCount.value
})
const panelTitle = computed(() => {
  const title = props.schema.title
  if (title === false || title === '') return ''
  if (title == null) return wrapWithPanel.value ? env.translate('Form.title') : ''
  return String(title)
})
const showReset = computed(() => props.schema.reset === true)
/** Amis Form 把 affixFooter 交给 Panel `Panel-fixedBottom`。true / always。 */
const affixFooter = computed(() => panelAffixFooter(props.schema))
const FORM_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'panelClassName', weights: themeStateWeights({ defaultImportant: true }) },
  { key: 'formControlClassName', weights: themeStateWeights({ defaultImportant: false }) },
  { key: 'headerControlClassName', weights: themeStateWeights({ defaultImportant: true }) },
  { key: 'headerTitleControlClassName', weights: themeStateWeights({ defaultImportant: true }) },
  { key: 'bodyControlClassName', weights: themeStateWeights({ defaultImportant: true }) },
  { key: 'actionsControlClassName', weights: themeStateWeights({ defaultImportant: true }) },
  {
    key: 'itemClassName',
    weights: themeStateWeights({ defaultImportant: false, inner: '.vamis-form-item' }),
  },
  {
    key: 'itemLabelClassName',
    weights: themeStateWeights({ defaultImportant: false, inner: '.vamis-form-item__label' }),
  },
]
const { themeClass: customThemeClass, wrapperClass: customWrapperClass } = useCustomStyle(
  () => props.schema,
  { classNames: FORM_CUSTOM_STYLE_CLASSES },
)
const panelClass = computed(() =>
  cn(
    'vamis-form-panel w-full min-w-0 mb-[var(--panel-margin-bottom)] shadow-none',
    affixFooter.value ? 'overflow-visible' : 'overflow-hidden',
    resolveClassName(props.schema.panelClassName, props.data),
    customThemeClass('panelClassName'),
    customWrapperClass.value,
  ),
)
const headerClass = computed(() =>
    cn(
      'vamis-form-panel__header',
      resolveClassName(props.schema.headerClassName, props.data),
      customThemeClass('headerControlClassName'),
    ),
)
const titleClass = computed(() =>
  cn(resolveClassName(props.schema.titleClassName, props.data), customThemeClass('headerTitleControlClassName')),
)
const bodyClass = computed(() =>
  cn(
    'space-y-0',
    columnCount.value ? `vamis-form-body--column vamis-form-body--column-${columnCount.value}` : '',
    resolveClassName(props.schema.bodyClassName, props.data),
    customThemeClass('bodyControlClassName'),
  ),
)
const footerWrapClass = computed(() =>
  cn(
    'vamis-form-footer-wrap',
    resolveClassName(props.schema.footerWrapClassName, props.data),
  ),
)
const actionsClass = computed(() =>
  cn(
    'vamis-form-actions',
    resolveClassName(props.schema.actionsClassName, props.data),
    customThemeClass('actionsControlClassName'),
  ),
)
const rootCustomClasses = computed(() => [
  customThemeClass('formControlClassName'),
  customThemeClass(['itemClassName', 'itemLabelClassName']),
  wrapWithPanel.value ? '' : customWrapperClass.value,
])
const debugSchema = computed<SchemaObject>(() => {
  const config = props.schema.debugConfig
  const overrides = config && typeof config === 'object' && !Array.isArray(config)
    ? config as SchemaObject
    : {}
  return {
    type: 'json',
    value: publicScopeData(store.data),
    ellipsisThreshold: 120,
    className: 'vamis-form-debug',
    ...overrides,
  }
})
const actionLoadingCount = ref(0)
const actionLoading = computed(() => actionLoadingCount.value > 0)
const formSpinnerSchema = computed<SchemaObject>(() => ({
  type: 'spinner',
  show: store.saving || store.fetching || actionLoading.value,
  overlay: true,
  loadingConfig: props.schema.loadingConfig,
}))
/** Amis Form-restError：路径 key 没落到实际 FormItem 时在表单底部列出。 */
const restErrors = computed(() =>
  unmatchedFormErrorMessages(
    store.errors,
    asArray(body.value)
      .map((node) => resolveSchemaRef(node, definitions?.value))
      .filter((node): node is SchemaObject => !!node),
  ),
)
const labelWidthStyle = computed(() => {
  const w = props.schema.labelWidth
  if (w == null || w === '' || w === false) return undefined
  const px = typeof w === 'number' ? `${w}px` : /^\d+(\.\d+)?$/.test(String(w)) ? `${w}px` : String(w)
  return { '--form-label-width': px }
})
const parentForm = useForm()
const wrapTag = computed(() => {
  const raw = props.schema.wrapperComponent
  if (typeof raw === 'string') {
    const name = raw.trim().toLowerCase()
    if (name === 'form' || name === 'div') return name
  }
  return parentForm ? 'div' : 'form'
})
const nativeForm = computed(() => wrapTag.value === 'form')
const submitButtonType = computed(() => (nativeForm.value ? 'submit' : 'button'))

function onNestedEnter(event: KeyboardEvent) {
  if (props.schema.preventEnterSubmit === true) {
    event.preventDefault()
    event.stopPropagation()
    return
  }
  if (nativeForm.value) return
  const el = event.target as HTMLElement | null
  if (!el) return
  const tag = el.tagName
  if (tag === 'TEXTAREA' || el.isContentEditable) return
  if (tag !== 'INPUT' && tag !== 'SELECT') return
  event.preventDefault()
  event.stopPropagation()
  void submit()
}

function onDefaultSubmitClick() {
  if (!nativeForm.value) void submit()
}

function formItems() {
  return formItemsFrom(body.value)
}

function itemByName(name: string) {
  return formItems().find((item) => item.name === name)
}

function getValue(name: string) {
  return getPathValue(store.data, name)
}

function setValue(name: string, value: unknown, reason: ChangeReason = 'input') {
  setPathValue(store.data, name, value)
  scope.value?.set(name, value, reason)
  const item = itemByName(name)
  if (item && formItemValidateOnChange(item, props.schema)) {
    const message = validateValue(item, getPathValue(store.data, name), store.data, env.translate)
    if (message) store.errors[name] = message
    else {
      delete store.errors[name]
      void runValidateApi(item)
    }
  } else if (store.errors[name]) {
    delete store.errors[name]
  }
  if (item) scheduleAutoFill(item, value)
  void emitFormEvent('change')
  if (item && formItemSubmitOnChange(item, props.schema)) void submit()
}

const autoFillTimers = new Map<string, ReturnType<typeof setTimeout>>()

function scheduleAutoFill(item: SchemaObject, value: unknown) {
  const name = String(item.name || '')
  if (!name || !autoFillMapping(item)) return
  const prev = autoFillTimers.get(name)
  if (prev) clearTimeout(prev)
  autoFillTimers.set(
    name,
    setTimeout(() => {
      autoFillTimers.delete(name)
      void runAutoFill(item, value)
    }, 250),
  )
}

async function runValidateApi(item: SchemaObject): Promise<boolean> {
  const name = String(item.name || '')
  if (!name || !isEffectiveApi(item.validateApi, store.data)) return true
  const ctx = { ...store.data, [name]: getPathValue(store.data, name) }
  const result = await requestApi(item.validateApi, { env, data: ctx, reason: 'action' })
  if (result.skipped) return true
  if (!result.ok) {
    store.errors[name] = validateApiMessage(
      result.payload,
      translateComponentRuntime(env, 'Form.runtime.validateApiFailed', { data: { name } }),
    )
    return false
  }
  delete store.errors[name]
  return true
}

function applyFormBulkValues(values: Record<string, unknown>, reason: ChangeReason = 'input') {
  let changed = false
  for (const [key, next] of Object.entries(values || {})) {
    if (!key || key.startsWith('__')) continue
    if (Object.is(getPathValue(store.data, key), next)) continue
    setPathValue(store.data, key, next)
    scope.value?.set(key, next, reason)
    if (store.errors[key]) delete store.errors[key]
    changed = true
  }
  if (changed) void emitFormEvent('change')
  return changed
}

async function runAutoFill(item: SchemaObject, value: unknown) {
  const name = String(item.name || '')
  if (!name) return
  await runAutoFillRequest({
    schema: item,
    name,
    value,
    env,
    buildRequestData: (extra) => ({ ...store.data, ...extra }),
    buildResultContext: (_ctx, row) => createObject(store.data, { ...row, items: [row] }),
    applyValues: (values) => {
      applyFormBulkValues(values)
    },
  })
}

function setError(name: string, message: string) {
  store.errors[name] = message
}

function clearErrors() {
  store.errors = {}
}

function getErrors() {
  return { ...store.errors }
}

function validateItem(name: string): { error: string; value: unknown } {
  flushPendingFields()
  const itemName = String(name || '')
  const value = itemName ? getPathValue(store.data, itemName) : undefined
  if (!itemName) return { error: '', value }
  const item = itemByName(itemName)
  if (!item || !isVisible(item, store.data)) {
    delete store.errors[itemName]
    return { error: '', value }
  }
  const message = validateValue(item, value, store.data, env.translate)
  if (message) {
    store.errors[itemName] = message
    void emitFormEvent('formItemValidateError', {
      __formName: itemName,
      __formValue: value,
      __errors: message,
    })
    return { error: message, value }
  }
  delete store.errors[itemName]
  void emitFormEvent('formItemValidateSucc', {
    __formName: itemName,
    __formValue: value,
  })
  return { error: '', value }
}

async function doAction(action: unknown) {
  const type =
    action && typeof action === 'object'
      ? String((action as { actionType?: string }).actionType || '')
      : ''
  if (type === 'clearError' || type === 'clearErrors') {
    clearErrors()
    return
  }
  if (type === 'validate') {
    await validateAsync()
    return
  }
  if (type === 'submit') {
    await submit()
    return
  }
  if (type === 'reset') reset()
  else if (type === 'clear') clear()
}

function formEventCtx(eventName: string, extra: Record<string, unknown> = {}) {
  const own = { ...store.data, ...extra }
  const event = createVamisEvent(eventName, own)
  return {
    env,
    // __rendererData 走 form.getData()（不含 result）；公式里的 event.data 才带接口 data。
    data: eventEvalData({ ...props.data, ...store.data }, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  }
}

/** 对齐 Amis onEvent：inited / change / validate* / submit* / initApiFinished。 */
async function emitFormEvent(
  eventName: string,
  extra: Record<string, unknown> = {},
  hidden?: Record<string, unknown>,
) {
  const ctx = formEventCtx(eventName, extra)
  if (hidden) hideEventFields(ctx.event.data, hidden)
  await runOnEvent(props.schema, eventName, ctx)
  return ctx.event
}

function messageOf(key: 'saveSuccess' | 'saveFailed' | 'validateFailed' | 'fetchSuccess' | 'fetchFailed', fallback: string) {
  const messages = props.schema.messages
  if (messages && typeof messages === 'object' && !Array.isArray(messages)) {
    const value = (messages as Record<string, unknown>)[key]
    if (typeof value === 'string' && value) return filterTpl(value, store.data)
  }
  return fallback
}

function validationFailedMessage() {
  return messageOf('validateFailed', env.translate('Form.validateFailed'))
}

/**
 * 对齐 Amis FormStore.saveRemote：
 * 服务端 msg 优先，其次是显式 messages.saveSuccess，最后才是 defaultMsg。
 * 没有成功文案时保持沉默，不能生成默认“保存成功”。
 */
function successMessage(payload: { msg?: string; defaultMsg?: string }): string {
  return payload.msg || messageOf('saveSuccess', '') || payload.defaultMsg || ''
}

function trimDeep(value: unknown): unknown {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) return value.map(trimDeep)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) out[key] = trimDeep(item)
    return out
  }
  return value
}

const pendingValidators = new Map<
  PropertyKey,
  () => boolean | string | Promise<boolean | string>
>()
const flushHooks = new Set<() => void>()

function registerPendingValidator(
  key: PropertyKey,
  validate: () => boolean | string | Promise<boolean | string>,
) {
  pendingValidators.set(key, validate)
}

function unregisterPendingValidator(key: PropertyKey) {
  pendingValidators.delete(key)
}

function registerFlushHook(fn: () => void) {
  flushHooks.add(fn)
}

function unregisterFlushHook(fn: () => void) {
  flushHooks.delete(fn)
}

function flushPendingFields() {
  for (const flush of flushHooks) flush()
}

function collectValidate(extraRequired: string[] = []): boolean {
  flushPendingFields()
  store.errors = {}
  let ok = true
  const extra = new Set(extraRequired)
  for (const item of formItems()) {
    if (!item.name) continue
    if (!isVisible(item, store.data)) continue
    const itemName = String(item.name)
    const itemValue = getPathValue(store.data, itemName)
    const schema = extra.has(itemName) ? { ...item, required: true } : item
    const message = validateValue(schema, itemValue, store.data, env.translate)
    if (message) {
      store.errors[itemName] = message
      ok = false
      void emitFormEvent('formItemValidateError', {
        __formName: itemName,
        __formValue: itemValue,
        __errors: message,
      })
    } else {
      void emitFormEvent('formItemValidateSucc', {
        __formName: itemName,
        __formValue: itemValue,
      })
    }
  }
  // Amis rules：组合校验，`name` 命中则高亮对应表单项，否则错误挂在表单底部。
  for (const raw of asArray(props.schema.rules)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue
    const rule = raw as Record<string, unknown>
    const expr = typeof rule.rule === 'string' ? rule.rule : ''
    if (!expr) continue
    let passed = true
    try {
      passed = !!evalExpression(expr, { ...store.data, data: store.data })
    } catch {
      passed = true
    }
    if (passed) continue
    ok = false
    const message =
      typeof rule.message === 'string' && rule.message
        ? rule.message
        : translateComponentRuntime(env, 'Form.runtime.ruleFailed')
    const rawNames = Array.isArray(rule.name) ? rule.name : rule.name == null ? [] : [rule.name]
    const names = rawNames.map(String).filter(Boolean)
    if (names.length) {
      for (const next of names) store.errors[next] = message
    } else {
      store.errors.__form = message
    }
  }
  return ok
}

function isThenable(value: unknown): value is Promise<boolean | string> {
  return !!value && typeof value === 'object' && 'then' in value
}

/** 同步 boolean，给 Combo 单测 / action.required / Wizard。异步 pending 跳过。 */
function validate(extraRequired: string[] = []): boolean {
  let ok = collectValidate(extraRequired)
  for (const validatePending of pendingValidators.values()) {
    const result = validatePending()
    if (isThenable(result)) continue
    if (result !== true) ok = false
  }
  void emitFormEvent(ok ? 'validateSucc' : 'validateError')
  return ok
}

/** 独立异步契约：await FormItem.validate / Form.onValidate / pending。 */
async function validateAsync(extraRequired: string[] = []): Promise<boolean> {
  let ok = collectValidate(extraRequired)
  for (const validatePending of pendingValidators.values()) {
    const result = await validatePending()
    if (result !== true) ok = false
  }
  if (Object.keys(store.errors).length) ok = false
  void emitFormEvent(ok ? 'validateSucc' : 'validateError')
  return ok
}

let errorJumpWindowTimer: ReturnType<typeof setTimeout> | null = null

const ERROR_FOCUSABLE_SELECTOR =
  'input:not([type="hidden"]):not([disabled]):not(:disabled), textarea:not([disabled]):not(:disabled), select:not([disabled]):not(:disabled), [tabindex]:not([tabindex="-1"])'

function jumpToFirstError() {
  const root = rootEl.value
  if (!root || typeof root.querySelector !== 'function') return
  let itemEl = root.querySelector<HTMLElement>('.vamis-form-item.is-error')
  if (!itemEl) {
    const firstErrorName = Object.keys(store.errors).find((name) => name !== '__form' && store.errors[name])
    if (firstErrorName) {
      const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(firstErrorName)
        : firstErrorName.replace(/["\\]/g, '\\$&')
      const byName = root.querySelector<HTMLElement>(`.vamis-form-item[data-name="${escaped}"]`)
      if (byName) itemEl = byName
    }
  }
  if (!itemEl) itemEl = root.querySelector<HTMLElement>('.is-error')
  if (!itemEl) return

  const valueHost = itemEl.querySelector<HTMLElement>('.vamis-form-item__value') || itemEl
  const focusEl = valueHost.querySelector<HTMLElement>(ERROR_FOCUSABLE_SELECTOR)
    || itemEl.querySelector<HTMLElement>(ERROR_FOCUSABLE_SELECTOR)
  if (focusEl && typeof focusEl.focus === 'function') {
    try {
      focusEl.focus()
    } catch {
      // 某些自定义控件 focus 可能抛错，不阻断滚动。
    }
  }
  if (typeof itemEl.scrollIntoView === 'function') {
    try {
      itemEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
    } catch {
      // happy-dom / 旧宿主无平滑滚动实现时静默降级。
    }
  }
}

/** 对齐 Amis lazyJumpToErrorComponent：250ms 窗口内 leading 只跳一次。 */
function scheduleJumpToFirstError() {
  if (errorJumpWindowTimer !== null) return
  errorJumpWindowTimer = setTimeout(() => {
    errorJumpWindowTimer = null
  }, 250)
  void nextTick(() => {
    if (!mounted) return
    jumpToFirstError()
  })
}

function reset() {
  store.data = cloneData(store.pristine || initialFormData)
  store.errors = {}
}

function clear() {
  for (const item of formItems()) {
    if (!item.name) continue
    setPathValue(store.data, String(item.name), '')
    scope.value?.set(String(item.name), '', 'action')
  }
  store.errors = {}
}

let dialogFormBound = false
let dialogFormKey: number | undefined

function beginActionLoading() {
  actionLoadingCount.value += 1
  let active = true
  return () => {
    if (!active) return
    active = false
    actionLoadingCount.value = Math.max(0, actionLoadingCount.value - 1)
  }
}

provideActionLoading({
  begin(actionType) {
    if (actionType !== 'ajax') return { end() {} }
    const end = beginActionLoading()
    return { end, endRequest: end }
  },
})

function closeOverlayDialog(values: Record<string, unknown>, close = true) {
  if (!formClosesDialogOnSubmit(props.schema, close) || !dialogFormBound || !overlay?.state.dialog) return false
  if (
    dialogFormKey != null &&
    overlay.getActiveDialogKey &&
    overlay.getActiveDialogKey() !== dialogFormKey
  ) return false
  overlay.closeDialog({ ...values })
  return true
}

function setDialogStatus(status: { loading?: boolean; error?: string }) {
  if (dialogFormKey == null) return
  overlay?.setDialogStatus?.(dialogFormKey, status)
}

let submitInFlight = false

/** 同步单飞守卫：同一微任务内连点或弹层底部按钮重复触发时直接忽略，避免发出第二次写请求。 */
async function submit(closeDialog = true): Promise<boolean> {
  if (submitInFlight || store.saving) return false
  submitInFlight = true
  try {
    return await runSubmit(closeDialog)
  } finally {
    submitInFlight = false
  }
}

function copyFailResultData(value: unknown): unknown {
  if (value == null) return {}
  if (Array.isArray(value)) return value.slice()
  if (typeof value === 'object') return { ...(value as Record<string, unknown>) }
  return value
}

/** submitFail 增量失败上下文：保留原 error，补齐 result/responseData/responseStatus/responseMsg/errorInfo。 */
function buildSubmitFailExtra(
  error: unknown,
  message: string,
  failedResult?: ApiResult,
): Record<string, unknown> {
  if (failedResult && !failedResult.skipped) {
    const data = failedResult.data ?? failedResult.payload?.data
    const responseMsg =
      typeof failedResult.payload?.msg === 'string' && failedResult.payload.msg
        ? failedResult.payload.msg
        : message
    return {
      error,
      result: copyFailResultData(data),
      responseData: copyFailResultData(data),
      responseStatus: typeof failedResult.payload?.status === 'number' ? failedResult.payload.status : -1,
      responseMsg,
      errorInfo: apiResultErrorInfo(failedResult, responseMsg),
    }
  }
  return {
    error,
    result: {},
    responseData: {},
    responseStatus: -1,
    responseMsg: message,
    errorInfo: exceptionErrorInfo(error, message),
  }
}

async function runSubmit(closeDialog = true): Promise<boolean> {
  flushPendingFields()
  setDialogStatus({ loading: true, error: '' })
  if (props.schema.trimValues === true) {
    store.data = trimDeep(store.data) as Record<string, any>
  }
  if (!(await validateAsync())) {
    scheduleJumpToFirstError()
    const message = validationFailedMessage()
    setDialogStatus({ loading: false, error: message })
    env.notify('error', message)
    return false
  }
  let remoteOk = true
  for (const item of formItems()) {
    if (!item.name || !isVisible(item, store.data)) continue
    if (!(await runValidateApi(item))) remoteOk = false
  }
  if (!remoteOk) {
    scheduleJumpToFirstError()
    setDialogStatus({ loading: false, error: validationFailedMessage() })
    env.notify('error', validationFailedMessage())
    return false
  }
  const target = typeof props.schema.target === 'string' ? props.schema.target.trim() : ''
  if (target) {
    await scoped.reload(target, store.data)
    await runOnEvent(props.schema, 'submit', formEventCtx('submit'))
    closeOverlayDialog(store.data, closeDialog)
    return true
  }
  const api = props.schema.api
  if (!api) {
    if (props.schema.reload) {
      await scoped.reload(props.schema.reload, store.data)
    } else if (!dialogFormBound) {
      const messages = props.schema.messages as Record<string, unknown> | undefined
      const customSuccess = messages && typeof messages.saveSuccess === 'string' ? messages.saveSuccess : undefined
      if (customSuccess !== undefined) {
        const text = filterTpl(env.translate(customSuccess), store.data)
        if (text) env.notify('success', text)
      } else {
        env.notify('success', env.translate('Form.submitWithoutApi'))
      }
    }
    await runOnEvent(props.schema, 'submit', formEventCtx('submit'))
    closeOverlayDialog(store.data, closeDialog)
    return true
  }
  store.saving = true
  let failedResult: ApiResult | undefined
  try {
    if (isEffectiveApi(props.schema.asyncApi, { ...props.data, ...store.data })) {
      store.data[formFinishedField(props.schema, 'submit')] = false
    }
    const result = await requestApi(api, { env, data: store.data, reason: 'submit' }, {
      defaultMethod: 'post',
      autoAppend: true,
    })
    if (result.skipped) {
      setDialogStatus({ loading: false, error: '' })
      return false
    }
    if (!result.ok) {
      failedResult = result
      applyServerErrors(result.payload.errors, store.errors)
      throw new Error(resolveActionMessage('failed', result.payload, { api, fallback: env.translate('Form.saveFailed') }))
    }
    mergeApiData(store.data, result)
    if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
      scope.value?.merge(result.data as Record<string, unknown>, result.replaceData ? 'override' : 'merge', 'api')
    }
    if (props.schema.reload) {
      await scoped.reload(props.schema.reload, store.data)
    }
    await runOnEvent(props.schema, 'submit', formEventCtx('submit'))
    // 对齐 Amis saveRemote onSuccess：先 submitSucc（event.data.result = 接口 data），再等 asyncApi，prevented 才跳过「保存成功」。
    const succ = await emitFormEvent('submitSucc', { result: result.data })
    const polled = await pollFinished('submit', props.schema.asyncApi)
    if (polled) await emitFormEvent('asyncApiFinished')
    const success = successMessage(result.payload)
    if (!succ.prevented && success) {
      env.notify('success', success)
    }
    if (props.schema.clearPersistDataAfterSubmit !== false) clearPersisted()
    if (props.schema.resetAfterSubmit === true) reset()
    markSaved()
    const redirect = props.schema.redirect
    if (typeof redirect === 'string' && redirect) {
      const payload = (result.payload || {}) as unknown as Record<string, unknown>
      env.jumpTo(filterTpl(redirect, { ...store.data, ...payload }))
    }
    closeOverlayDialog(store.data, closeDialog)
    return true
  } catch (error) {
    const message = error instanceof Error ? error.message : env.translate('Form.saveFailed')
    setDialogStatus({ loading: false, error: messageOf('saveFailed', message) })
    void emitFormEvent('submitFail', buildSubmitFailExtra(error, message, failedResult))
    env.notify('error', messageOf('saveFailed', message))
    return false
  } finally {
    store.saving = false
    setDialogStatus({ loading: false })
  }
}

async function runInitApi(
  trigger: 'init' | 'reload',
  extra?: Record<string, any>,
  replace = false,
  silent = false,
): Promise<Record<string, unknown> | null> {
  if (extra && typeof extra === 'object') {
    if (replace) {
      for (const key of Object.keys(store.data)) delete store.data[key]
    }
    Object.assign(store.data, extra)
  }
  if (!isEffectiveApi(props.schema.initApi, { ...props.data, ...store.data })) return null
  let last: Record<string, unknown> | null = null
  let ok = false
  clearInitInterval()
  if (isEffectiveApi(props.schema.initAsyncApi, { ...props.data, ...store.data })) {
    store.data[formFinishedField(props.schema, 'init')] = false
  }
  if (!silent) store.fetching = true
  try {
    const result = await requestApi(props.schema.initApi, { env, data: { ...props.data, ...store.data }, reason: 'init' })
    if (!result.skipped) {
      const payload = (result.payload || {}) as unknown as Record<string, unknown>
      last = {
        responseData: result.data,
        responseStatus: payload.status,
        responseMsg: payload.msg,
        error: !result.ok,
      }
      if (result.ok) {
        mergeApiData(store.data, result)
        if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
          scope.value?.merge(result.data as Record<string, unknown>, result.replaceData ? 'override' : 'merge', 'api')
        }
        await pollFinished('init', props.schema.initAsyncApi)
        ok = true
        if (trigger === 'init') snapshotPristine()
      } else {
        env.notify(
          'error',
          messageOf(
            'fetchFailed',
            resolveActionMessage('failed', result.payload, {
              api: props.schema.initApi,
              fallback: env.translate('fetchFailed'),
            }),
          ),
        )
      }
    }
  } finally {
    store.fetching = false
  }
  // Amis：init 在 fetchInitData.then 后必派（含失败）；reload 只有 result.ok。
  // payload 是 store.data，__trigger 走 injectObjectChain，不进 |json。
  if (last && (trigger === 'init' || ok)) {
    await emitFormEvent('initApiFinished', {}, { __trigger: trigger })
  }
  scheduleInitInterval(ok)
  return last
}

const formApi = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id == null || props.schema.id === '' ? undefined : String(props.schema.id),
  type: 'form',
  schema: props.schema,
  context: scoped,
  getValue,
  setValue,
  setValues: applyFormBulkValues,
  reset,
  clear,
  clearErrors,
  getErrors,
  validateItem,
  doAction,
  reload: async (extra?: Record<string, any>, replace = false) => {
    await runInitApi('reload', extra, replace)
  },
  getData: () => ({ ...store.data }),
  setData: (values: Record<string, any>, replace = false, reason: ChangeReason = 'action') => {
    if (replace) {
      for (const key of Object.keys(store.data)) delete store.data[key]
    }
    Object.assign(store.data, values)
    scope.value?.merge(values, replace ? 'override' : 'merge', reason)
  },
  submit,
  validate,
  validateAsync,
  isStatic: () =>
    formItemStatic(
      props.schema,
      { ...props.data, ...store.data },
      false,
      statusStaticOf(props.schema, { ...props.data, ...store.data }),
    ),
}

const formOnValidateKey = Symbol('form-on-validate')

async function runFormOnValidateHook() {
  const fn = compileFormOnValidate(props.schema.onValidate, env.trusted === true)
  if (!fn) return true
  const names = formItems()
    .map((item) => item.name)
    .filter((name): name is string => typeof name === 'string' && !!name)
  const extra = await runFormOnValidate(fn, store.data, formApi, names)
  let failed = false
  for (const [key, message] of Object.entries(extra)) {
    if (key === '__form' && message === '') {
      failed = true
      if (!store.errors.__form) store.errors.__form = validationFailedMessage()
      continue
    }
    if (message) {
      store.errors[key] = message
      failed = true
    }
  }
  return failed ? false : true
}

registerPendingValidator(formOnValidateKey, runFormOnValidateHook)

provideForm({
  store,
  mode: String(props.schema.mode || 'normal'),
  horizontal: formHorizontalFromSchema(props.schema),
  labelAlign: props.schema.labelAlign === 'left' ? 'left' : 'right',
  get labelOverflow() {
    return props.schema.labelOverflow as string | undefined
  },
  labelWidth: props.schema.labelWidth,
  isStatic: formApi.isStatic,
  getValue,
  setValue,
  submit,
  reset,
  clear,
  setError,
  clearErrors,
  validateItem,
  registerPendingValidator,
  unregisterPendingValidator,
  registerFlushHook,
  unregisterFlushHook,
})
provideFormApi(formApi)
parentScoped?.register(formApi)
registerWizardValidate(validate)
registerWizardForm({
  validate,
  validateAsync,
  getData: () => ({ ...store.data }),
  getErrors,
  setErrors: (errors) => applyServerErrors(errors, store.errors),
  setData: (values, replace) => formApi.setData(values, replace, 'action'),
  reset,
  clear,
})

function focusFirstField() {
  const root = rootEl.value
  if (!root) return
  const candidates = root.querySelectorAll<HTMLElement>(
    'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])',
  )
  for (const el of candidates) {
    if (el.offsetParent !== null) {
      el.focus()
      return
    }
  }
}

onMounted(async () => {
  mounted = true
  // 必须在首个 await 之前同步注册：否则 inited / nextTick 完成前用户离开会绕过未保存保护。
  if (props.schema.promptPageLeave) {
    window.addEventListener('beforeunload', beforePageUnload)
    unBlockRouting = env.blockRouting?.(blockRouting)
  }
  if (overlay?.state.dialog) {
    dialogFormKey =
      overlay.registerDialogForm(
        submit,
        beginActionLoading,
        formClosesDialogOnSubmit(props.schema),
      ) || undefined
    dialogFormBound = true
  }
  let initResult: Record<string, unknown> | null = null
  if (
    isEffectiveApi(
      props.schema.initApi,
      { ...props.data, ...store.data },
      props.schema.initFetch,
      props.schema.initFetchOn,
    )
  ) {
    initResult = await runInitApi('init')
  }
  if (!initedFired) {
    initedFired = true
    await emitFormEvent('inited', initResult ? { ...initResult } : { error: false })
  }
  await nextTick()
  if (props.schema.autoFocus === true) focusFirstField()
  if (props.schema.submitOnInit === true) void submit()
})
watch(
  () => store.data,
  () => {
    const cleared = clearHiddenFormValues(formItems(), store.data)
    for (const name of cleared) scope.value?.set(name, undefined, 'hide')
    persistNow()
    wizardGate?.notifyValues({ ...store.data })
  },
  { deep: true },
)
watch(
  persistKey,
  (next, previous) => {
    if (next && next !== previous) persistNow()
  },
  { immediate: true },
)
watch(
  () => [props.schema.trackExpression, props.data] as const,
  (curr, prev) => {
    if (!prev) return
    if (props.schema.inheritData === false) {
      syncInheritedParentData(
        store.data,
        curr[1] || {},
        formItems().map((item) => String(item.name || '')),
      )
      return
    }
    if (props.schema.canAccessSuperData === false) return
    syncFormItemsOnTrack(formItems(), store.data, curr[0], prev[1] || {}, curr[1] || {})
  },
  { deep: true },
)
watch(
  () => [props.schema.initApi, props.data, store.data] as const,
  (curr, prev) => {
    if (!prev) return
    const prevData = { ...(prev[1] || {}), ...(prev[2] || {}) }
    const currData = { ...(curr[1] || {}), ...(curr[2] || {}) }
    if (isApiOutdated(prev[0], curr[0], prevData, currData)) void formApi.reload()
  },
)
onBeforeUnmount(() => {
  mounted = false
  if (errorJumpWindowTimer !== null) {
    clearTimeout(errorJumpWindowTimer)
    errorJumpWindowTimer = null
  }
  clearInitInterval()
  stopAsyncPoll()
  window.removeEventListener('beforeunload', beforePageUnload)
  unBlockRouting?.()
  unBlockRouting = undefined
  if (dialogFormBound) overlay?.unregisterDialogForm(submit)
  dialogFormBound = false
  dialogFormKey = undefined
  parentScoped?.unregister(formApi)
  hub.remove(store.id)
  for (const timer of autoFillTimers.values()) clearTimeout(timer)
  autoFillTimers.clear()
})
</script>

<template>
  <LazyComponent :default-visible="!lazyLoad">
    <component
      ref="rootEl"
      :is="wrapTag"
      class="w-full min-w-0"
      :class="[cn('vamis-form', isInline && 'vamis-form--inline', isRow && 'vamis-form--row'), rootCustomClasses]"
      :style="labelWidthStyle"
      @submit.prevent="submit"
      @keydown.enter="onNestedEnter"
    >
      <Spinner :schema="formSpinnerSchema" />
      <Card
        v-if="wrapWithPanel"
        :class="panelClass"
      >
        <CardHeader v-if="panelTitle" :class="headerClass">
          <CardTitle :class="titleClass">{{ panelTitle }}</CardTitle>
        </CardHeader>
        <CardContent :class="bodyClass">
          <SchemaRenderer
            v-if="schema.debug"
            :schema="debugSchema"
            :extra-data="store.data"
          />
          <FormRow v-if="isRow" :nodes="body" :extra-data="store.data" />
          <template v-else>
            <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" :extra-data="store.data" />
            <div
              v-for="i in columnPad"
              :key="'col-pad-'+i"
              class="vamis-form-col-pad"
              aria-hidden="true"
            />
          </template>
          <ul
            v-if="store.errors.__form || restErrors.length"
            class="vamis-form__error vamis-form-rest-error"
          >
            <li v-if="store.errors.__form">{{ store.errors.__form }}</li>
            <li v-for="(message, i) in restErrors" :key="i">{{ message }}</li>
          </ul>
        </CardContent>
        <div
          v-if="showActionBar"
          :class="footerWrapClass"
          :data-affix="affixFooter ? 'true' : undefined"
        >
          <CardFooter :class="actionsClass">
            <template v-if="hasCustomActions">
              <SchemaRenderer v-for="(node, i) in actions" :key="'a'+i" :schema="node" :extra-data="store.data" />
            </template>
            <template v-else>
              <Button
                v-if="!hideDefaultSubmit"
                :type="submitButtonType"
                :disabled="store.saving"
                @click="onDefaultSubmitClick"
              >
                {{ store.saving ? env.translate('Form.submitting') : defaultSubmitLabel }}
              </Button>
              <Button v-if="showReset" type="button" variant="outline" @click="reset">
                {{ env.translate('reset') }}
              </Button>
            </template>
          </CardFooter>
        </div>
      </Card>
      <template v-else>
        <div :class="bodyClass">
          <SchemaRenderer
            v-if="schema.debug"
            :schema="debugSchema"
            :extra-data="store.data"
          />
          <FormRow v-if="isRow" :nodes="body" :extra-data="store.data" />
          <template v-else>
            <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" :extra-data="store.data" />
            <div
              v-for="i in columnPad"
              :key="'col-pad-'+i"
              class="vamis-form-col-pad"
              aria-hidden="true"
            />
          </template>
          <ul
            v-if="store.errors.__form || restErrors.length"
            class="vamis-form__error vamis-form-rest-error"
          >
            <li v-if="store.errors.__form">{{ store.errors.__form }}</li>
            <li v-for="(message, i) in restErrors" :key="i">{{ message }}</li>
          </ul>
        </div>
        <div v-if="showActionBar" :class="cn(actionsClass, 'flex gap-2 border-t-0 pt-3')">
          <template v-if="hasCustomActions">
            <SchemaRenderer v-for="(node, i) in actions" :key="'a'+i" :schema="node" :extra-data="store.data" />
          </template>
          <template v-else>
            <Button
              v-if="!hideDefaultSubmit"
              :type="submitButtonType"
              :disabled="store.saving"
              @click="onDefaultSubmitClick"
            >
              {{ store.saving ? env.translate('Form.submitting') : defaultSubmitLabel }}
            </Button>
            <Button v-if="showReset" type="button" variant="outline" @click="reset">
              {{ env.translate('reset') }}
            </Button>
          </template>
        </div>
      </template>
    </component>
  </LazyComponent>
</template>
