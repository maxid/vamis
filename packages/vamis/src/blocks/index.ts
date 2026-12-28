import { computed, onBeforeUnmount, ref, toValue, type Component, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import {
  dataMapping,
  evalExpression,
  formItemStatic,
  isDisabled,
  statusStaticOf,
  useData,
  useEnv,
  useFormApi,
  useRendererApi,
  useScoped,
} from '@maxid-open/vamis-core'
import type {
  BlockContract,
  ChangeReason,
  PlainObject,
  RendererApi,
  RendererConfig,
  SchemaObject,
  VamisEvent,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../formContext'

export type { BlockContract, BlockSlotContract, BlockEventContract, BlockActionContract } from '@maxid-open/vamis-core'
export { resolveBlockProps, blockContracts } from '@maxid-open/vamis-core'

export interface BlockValueApi {
  name: ComputedRef<string>
  value: ComputedRef<unknown>
  setValue(value: unknown, reason?: ChangeReason): void
  commit(value: unknown, reason?: ChangeReason): Promise<boolean>
  flush(): void
  disabled: ComputedRef<boolean>
  readonly: ComputedRef<boolean>
  static: ComputedRef<boolean>
  error: ComputedRef<string>
  validate(): { error: string; value: unknown } | undefined
}

export interface BlockValueOptions {
  disabled?: MaybeRefOrGetter<boolean | undefined>
}

export interface BlockEventsApi {
  emitEvent(event: string, payload?: unknown, native?: Parameters<RendererApi['dispatch']>[2]): Promise<VamisEvent | undefined>
}

export type BlockActionHandler = (args: PlainObject, ctx: BlockActionCallContext) => unknown | Promise<unknown>

export interface BlockActionCallContext {
  schema: SchemaObject
  data: PlainObject
}

export interface BlockActionsApi {
  doAction(action: unknown, data?: PlainObject): Promise<boolean>
}

export interface BlockActionsOptions {
  valueApi?: BlockValueApi
}

export interface VamisBlockDefinition {
  renderer: RendererConfig
  contract: BlockContract
}

function isPlainRecord(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Block 值绑定：统一走现有 `useFieldValue`（Form store / ValueHost / 数据域、pipeIn/pipeOut 与 250ms flush 语义全部继承）。
 * 与内置控件一致：有 `name` 时读写表单或外层数据域的同名变量（初值由 Form `data` 或宿主 `:data` 提供）；无 `name` 时读写组件本地值（初值取 `schema.value`）。
 * `setValue` 直接写值；`commit` 先派 `change` 事件并尊重 `event.prevented`（与内置 Switch 的 onToggle 一致）。
 */
export function useBlockValue(
  schema: MaybeRefOrGetter<SchemaObject>,
  options?: BlockValueOptions,
): BlockValueApi {
  const fieldApi = useFieldValue(schema)
  const data = useData()
  const env = useEnv()
  const formApi = useFormApi()
  const form = useForm()

  const name = computed(() => {
    const s = toValue(schema)
    return s && s.name != null && s.name !== '' ? String(s.name) : ''
  })
  const localValue = ref<unknown>(undefined)
  const hasLocal = ref(false)

  const value = computed(() => {
    if (name.value) return fieldApi.getValue(name.value)
    if (hasLocal.value) return localValue.value
    return toValue(schema)?.value
  })

  function setValue(next: unknown, reason: ChangeReason = 'action'): void {
    if (name.value) {
      fieldApi.setValue(name.value, next, reason)
      return
    }
    hasLocal.value = true
    localValue.value = next
  }

  const isStatic = computed(() => {
    const s = toValue(schema)
    return formItemStatic(s, data.value, form?.isStatic?.() === true, statusStaticOf(s, data.value))
  })
  const disabled = computed(() => {
    if (options?.disabled !== undefined) return Boolean(toValue(options.disabled))
    return isDisabled(toValue(schema), data.value, { env })
  })
  const readonly = computed(() => {
    const s = toValue(schema)
    if (isStatic.value || s.readOnly === true) return true
    if (typeof s.readOnlyOn === 'string' && s.readOnlyOn) return evalExpression(s.readOnlyOn, data.value, { env })
    return false
  })

  const emitEvent = useBlockEvents().emitEvent

  async function commit(next: unknown, reason: ChangeReason = 'action'): Promise<boolean> {
    if (disabled.value || readonly.value) return false
    const payload: PlainObject = { value: next, ...(name.value ? { [name.value]: next } : {}) }
    const event = await emitEvent('change', payload)
    if (event?.prevented) return false
    setValue(next, reason)
    return true
  }

  return {
    name,
    value,
    setValue,
    commit,
    flush: () => fieldApi.flush(),
    disabled,
    readonly,
    static: isStatic,
    error: computed(() => {
      const key = name.value
      if (!key || !formApi?.getErrors) return ''
      const errs = formApi.getErrors()
      return errs && typeof errs[key] === 'string' ? errs[key] : ''
    }),
    validate() {
      const key = name.value
      if (!key || !formApi?.validateItem) return undefined
      return formApi.validateItem(key)
    },
  }
}

/** Block 事件派发：走 `SchemaRenderer` 为当前节点提供的 `RendererApi.dispatch`，完整接入 `onEvent`、动作链与 `preventDefault`。 */
export function useBlockEvents(): BlockEventsApi {
  const api = useRendererApi()
  return {
    async emitEvent(event, payload, native) {
      if (!api) return undefined
      return api.dispatch(event, payload, native)
    },
  }
}

/**
 * Block 专有动作桥：在 scoped 注册当前节点（按 `name` / `id` 查找，卸载自动注销），支持：
 * - `target` / `componentId` 的外部动作以 `actionType` 调用 handlers 中的同名方法（`args` 按数据域求值）；
 * - 内置 `setValue` 动作经 scoped `setData` 落到 `options.valueApi`；
 * - 组件模板也可调用返回的 `doAction` 主动触发。
 */
export function useBlockActions(
  schema: MaybeRefOrGetter<SchemaObject>,
  handlers: Record<string, BlockActionHandler>,
  options?: BlockActionsOptions,
): BlockActionsApi {
  const scoped = useScoped()
  const fallbackData = useData()

  async function doAction(action: unknown, actionData?: PlainObject): Promise<boolean> {
    const raw: PlainObject = isPlainRecord(action)
      ? action
      : { actionType: typeof action === 'string' ? action : '' }
    const type = typeof raw.actionType === 'string' ? raw.actionType : ''
    const data = actionData && typeof actionData === 'object' ? actionData : fallbackData.value
    const handler = type ? handlers[type] : undefined
    if (typeof handler === 'function') {
      const rawArgs = isPlainRecord(raw.args) ? raw.args : raw.args !== undefined ? { value: raw.args } : {}
      const mappedArgs = dataMapping(rawArgs, data)
      await handler(isPlainRecord(mappedArgs) ? mappedArgs : {}, { schema: toValue(schema), data })
      return true
    }
    if (type === 'setValue' && options?.valueApi) {
      const next = raw.value ?? (isPlainRecord(raw.args) ? raw.args.value : undefined)
      options.valueApi.setValue(next)
      return true
    }
    return false
  }

  const valueApi = options?.valueApi
  const scopedApi = {
    get name() { return toValue(schema)?.name != null ? String(toValue(schema).name) : undefined },
    get id() { return toValue(schema)?.id != null ? String(toValue(schema).id) : undefined },
    get schema() { return toValue(schema) as unknown as PlainObject },
    doAction: async (raw: unknown) => { await doAction(raw) },
    setData(values: PlainObject) {
      if (!valueApi) return
      const fieldName = String(toValue(schema)?.name || '')
      if (fieldName && isPlainRecord(values) && Object.prototype.hasOwnProperty.call(values, fieldName)) {
        valueApi.setValue(values[fieldName])
      } else if (isPlainRecord(values) && 'value' in values) {
        valueApi.setValue(values.value)
      }
    },
    getData() {
      const v = valueApi?.value
      const fieldName = String(toValue(schema)?.name || '')
      return fieldName ? { value: v, [fieldName]: v } : { value: v }
    },
  }

  scoped?.register(scopedApi)
  onBeforeUnmount(() => {
    scoped?.unregister(scopedApi)
  })

  return { doAction }
}

/** 一次生成可直接传给 `:renderers` / `EmbedProps.renderers` 的 `RendererConfig` 与传给 `validateSchema` 的 `BlockContract`。 */
export function defineVamisBlock(options: {
  type: string
  component: Component
  contract: Omit<BlockContract, 'type'> & { type?: string }
  renderer?: Partial<RendererConfig>
}): VamisBlockDefinition {
  const { type: _ignoredType, ...rest } = options.contract
  const contract: BlockContract = { ...rest, protocol: 1, type: options.type }
  const renderer: RendererConfig = {
    ...(options.renderer || {}),
    type: options.type,
    component: options.component,
    ...(contract.formItem !== undefined && options.renderer?.isFormItem === undefined
      ? { isFormItem: contract.formItem }
      : {}),
  }
  return { renderer, contract }
}
