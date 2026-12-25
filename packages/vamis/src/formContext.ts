import {
  inject,
  onBeforeUnmount,
  provide,
  reactive,
  ref,
  toValue,
  type InjectionKey,
  type MaybeRefOrGetter,
} from 'vue'
import {
  applyPipeIn,
  applyPipeOut,
  createFormItemLazyWrite,
  FieldValueOverrideKey,
  getByPath,
  useData,
  useEnv,
  useScope,
  useValueHost,
} from '@maxid-open/vamis-core'
import type { FieldValueOverride, FormHorizontal, NodeState, SchemaObject } from '@maxid-open/vamis-core'
import type { ChangeReason, PlainObject } from '@maxid-open/vamis-core'

export interface FormContext {
  store: NodeState
  mode?: string
  horizontal?: FormHorizontal | null
  labelAlign?: string
  /** Amis `formLabelOverflow`：表单级 `labelOverflow`，项级未写时落到 label。 */
  labelOverflow?: string
  /** Amis `formLabelWidth`：表单级 `labelWidth`，项级未写时落到 label。 */
  labelWidth?: unknown
  isStatic?: () => boolean
  getValue: (name: string) => unknown
  setValue: (name: string, value: unknown, reason?: ChangeReason) => void
  /** 批量写值：对齐 Amis `onBulkChange`（一次写入后派一次 change）。autoFill 用。 */
  setValues?: (values: PlainObject, reason?: ChangeReason) => void
  submit: (closeDialog?: boolean) => Promise<boolean>
  reset: () => void
  clear: () => void
  setError: (name: string, message: string) => void
  clearErrors?: () => void
  validateItem?: (name: string) => { error: string; value: unknown }
  registerPendingValidator?: (
    key: PropertyKey,
    validate: () => boolean | string | Promise<boolean | string>,
  ) => void
  unregisterPendingValidator?: (key: PropertyKey) => void
  /** Amis wrapControl addHook('flush')：提交前把 tmp 写进 store。 */
  registerFlushHook?: (fn: () => void) => void
  unregisterFlushHook?: (fn: () => void) => void
}

export const FormContextKey: InjectionKey<FormContext> = Symbol('vamis-form')

export function provideForm(ctx: FormContext) {
  provide(FormContextKey, ctx)
}

/**
 * 局部表单排版（Panel / FieldSet / 列级 `mode` / `horizontal`）：
 * 独立于 FormContext，没有祖先 Form 时 font 控件也能拿到 Amis `formMode` / `formHorizontal`。
 */
export interface FormLayout {
  mode?: string
  horizontal?: FormHorizontal | null
}

export const FormLayoutKey: InjectionKey<FormLayout> = Symbol('vamis-form-layout')

export function provideFormLayout(layout: FormLayout) {
  provide(FormLayoutKey, layout)
}

export function useFormLayout(): FormLayout | undefined {
  return inject(FormLayoutKey, undefined)
}

/** 切断祖先 Form，给 QuickEdit 浮层草稿用。Teleport 仍走 provide 链。 */
export function isolateFormContext() {
  provide(FormContextKey, undefined as unknown as FormContext)
}

/**
 * QuickEdit 浮层自己的写域：确认前控件写这里，不进父 Form，也不走 250ms tmp。
 * 必须提供完整 FormContext（不要 `provide(undefined)`），否则 inject 会穿过 Teleport 吃到父表单。
 */
export function provideQuickEditDraft(
  draft: PlainObject,
  onSet?: (name: string, value: unknown) => void,
): FormContext {
  const store = reactive({
    data: draft,
    errors: {} as Record<string, string>,
  }) as FormContext['store']
  const ctx: FormContext = {
    store,
    getValue(name) {
      return name ? draft[name] : undefined
    },
    setValue(name, value) {
      if (!name) return
      draft[name] = value
      onSet?.(name, value)
    },
    submit: async () => true,
    reset() {
      return undefined
    },
    clear() {
      return undefined
    },
    setError(name, message) {
      store.errors[name] = message
    },
    clearErrors() {
      store.errors = {}
    },
    validateItem(name) {
      return { error: '', value: name ? draft[name] : undefined }
    },
  }
  provideForm(ctx)
  return ctx
}

export function useForm(): FormContext | undefined {
  return inject(FormContextKey, undefined)
}

export interface FieldValueApi {
  getValue: (name: string) => unknown
  setValue: (name: string, value: unknown, reason?: ChangeReason) => void
  flush: () => void
}

/**
 * 表单项的取值 / 写值口，表单项一律走它，不要直接 `form?.setValue`。
 * 有祖先表单且该表单能在提交前 flush 时，对齐 Amis wrapControl：
 * 连续输入传 `reason: 'input'` → tmp 即时、store 250ms trailing；省略 reason 立即写。
 * Combo 行域 / 表格 ValueHost 没有 submit flush，立即写以免同行字段不同步。
 */
export function useFieldValue(schema?: MaybeRefOrGetter<SchemaObject | undefined>): FieldValueApi {
  const form = useForm()
  const data = useData()
  const env = useEnv()
  const host = useValueHost()
  const scope = useScope()
  const valueOverride = inject(FieldValueOverrideKey, undefined)
  const tick = ref(0)
  const lazy =
    form?.registerFlushHook &&
    createFormItemLazyWrite({
      getCommitted: (name) => form.getValue(name),
      commit: (name, value, reason) => form.setValue(name, value, reason),
      onTmpChange: () => {
        tick.value += 1
      },
    })

  let base: FieldValueApi

  if (form?.registerFlushHook && lazy) {
    form.registerFlushHook(lazy.flush)
    onBeforeUnmount(() => {
      lazy.flush()
      form.unregisterFlushHook?.(lazy.flush)
      lazy.dispose()
    })
    base = {
      getValue(name) {
        tick.value
        return name ? lazy.get(name) : undefined
      },
      setValue(name, value, reason = 'action') {
        if (!name) return
        lazy.set(name, value, reason)
      },
      flush: () => lazy.flush(),
    }
  } else if (form) {
    base = {
      getValue: form.getValue,
      setValue: form.setValue,
      flush: () => undefined,
    }
  } else {
    base = {
      getValue: (name) => (name ? getByPath(data.value, name) : undefined),
      setValue(name, value, reason = 'action') {
        if (!name) return
        if (host) host.setValue(name, value, reason)
        else scope.value?.set(name, value, reason)
      },
      flush: () => undefined,
    }
  }

  /** 只有控件自己的字段才走它自己 schema 上的 pipeIn / pipeOut（Amis wrapControl）。 */
  function ownSchema(name: string): SchemaObject | undefined {
    if (!schema || !name) return undefined
    const raw = toValue(schema)
    if (!raw || raw.name == null) return undefined
    return String(raw.name) === name ? raw : undefined
  }

  function ownOverride(name: string): FieldValueOverride | undefined {
    const own = ownSchema(name)
    const override = valueOverride?.value
    return own && override?.active ? override : undefined
  }

  return {
    getValue(name) {
      const own = ownSchema(name)
      const override = ownOverride(name)
      const value = override ? override.value : base.getValue(name)
      if (!own || own.pipeIn == null) return value
      return applyPipeIn(own, value, {
        store: form?.store,
        data: data.value,
        trusted: env?.trusted === true,
      })
    },
    setValue(name, value, reason = 'action') {
      const override = ownOverride(name)
      const own = ownSchema(name)
      const oldValue = base.getValue(name)
      override?.clear()
      if (own && own.pipeOut != null) {
        value = applyPipeOut(own, value, oldValue, {
          data: data.value,
          trusted: env?.trusted === true,
        })
      }
      base.setValue(name, value, reason)
    },
    flush: () => base.flush(),
  }
}

/** Combo `multiple` 把 `type: radio` 互斥写回整列。返回 false 时 Radio 不再自己写字段。 */
export interface ComboRadioApi {
  index: number
  onChange?: (ctx: {
    index: number
    name: string
    trueValue: unknown
    falseValue: unknown
  }) => false | void
}

export const ComboRadioKey: InjectionKey<ComboRadioApi> = Symbol('vamis-combo-radio')

export function provideComboRadio(api: ComboRadioApi) {
  provide(ComboRadioKey, api)
}

export function useComboRadio(): ComboRadioApi | undefined {
  return inject(ComboRadioKey, undefined)
}

/**
 * Combo unique：Amis ComboStore UniqueGroup + FormItem.syncOptions。
 * Host 挂在 Combo，行级 API 由 NestedFormScope 带 index 再 provide。
 */
export interface ComboUniqueHost {
  usedValues(name: string, exceptIndex: number): unknown[]
  bindOptions(name: string, index: number, options: unknown[], selectedCount: number): void
  unbindOptions(name: string, index: number): void
}

export const ComboUniqueHostKey: InjectionKey<ComboUniqueHost> = Symbol('vamis-combo-unique-host')

export function provideComboUniqueHost(api: ComboUniqueHost) {
  provide(ComboUniqueHostKey, api)
}

export function useComboUniqueHost(): ComboUniqueHost | undefined {
  return inject(ComboUniqueHostKey, undefined)
}

export interface ComboUniqueApi {
  index: number
  usedValues(name: string): unknown[]
  bindOptions(name: string, options: unknown[], selectedCount: number): void
  unbindOptions(name: string): void
}

export const ComboUniqueKey: InjectionKey<ComboUniqueApi> = Symbol('vamis-combo-unique')

export function provideComboUnique(api: ComboUniqueApi) {
  provide(ComboUniqueKey, api)
}

export function useComboUnique(): ComboUniqueApi | undefined {
  return inject(ComboUniqueKey, undefined)
}

export function useFormData(): PlainObject {
  return useForm()?.store.data || {}
}

/** 表单控件 v-model：未知值收成 Input / Textarea 能吃的标量。 */
export function controlInputValue(raw: unknown): string | number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (raw == null) return ''
  return String(raw)
}
