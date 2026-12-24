import { onBeforeUnmount } from 'vue'
import { useScoped, type PlainObject, type ScopedComponent, type SchemaObject } from '@maxid-open/vamis-core'

export interface FormItemComponentApiOptions {
  schema: () => SchemaObject
  getValue: () => unknown
  setValue: (value: unknown) => void
  /** reset 动作的初始值；缺省 schema.resetValue ?? schema.value ?? ''。 */
  getResetValue?: () => unknown
  focus?: () => void | Promise<void>
  reload?: (extra?: PlainObject) => Promise<void> | void
}

/**
 * 表单项组件动作的共享注册（D7）。Amis 各 FormItem 的 `doAction` 都只认
 * clear / reset / focus / setValue（setValue 走内置动作先落到 `setData`），
 * 这里统一注册 scoped 组件，组件只提供取值 / 写值 / focus 三个能力，
 * 不再各自解析动作或另造管线。
 *
 * id 与 name 各注册一条（对齐 Amis `componentId` 按 id、`target` / `componentName`
 * 按 name 查找）；两者相同时只注册一条。
 */
export function useFormItemComponentApi(options: FormItemComponentApiOptions): ScopedComponent | undefined {
  const scoped = useScoped()
  const methods: Omit<ScopedComponent, 'name' | 'id'> = {
    getData: () => ({ value: options.getValue() }),
    setData(values: PlainObject) {
      if (!values || typeof values !== 'object' || Array.isArray(values)) return
      if ('value' in values) {
        options.setValue(values.value)
        return
      }
      const name = options.schema().name
      if (name && Object.prototype.hasOwnProperty.call(values, name)) {
        options.setValue(values[name])
      }
    },
    async doAction(raw: unknown) {
      const action =
        raw && typeof raw === 'object'
          ? (raw as { actionType?: string; value?: unknown; args?: { value?: unknown } })
          : {}
      const type = action.actionType
      if (type === 'clear') {
        options.setValue('')
      } else if (type === 'reset') {
        const next = options.getResetValue
          ? options.getResetValue()
          : options.schema().resetValue ?? options.schema().value ?? ''
        options.setValue(next ?? '')
      } else if (type === 'focus') {
        await options.focus?.()
      } else if (type === 'setValue') {
        const args = action.args
        options.setValue(
          args && Object.prototype.hasOwnProperty.call(args, 'value') ? args.value : action.value,
        )
      }
    },
  }
  if (options.reload) methods.reload = options.reload

  const schema = options.schema()
  const id = schema.id != null && schema.id !== '' ? String(schema.id) : ''
  const name = schema.name != null && schema.name !== '' ? String(schema.name) : ''
  const registrations: ScopedComponent[] = []
  if (id) registrations.push({ ...methods, name: id, id })
  if (name && name !== id) registrations.push({ ...methods, name })
  if (!registrations.length) return undefined
  for (const api of registrations) scoped?.register(api)
  onBeforeUnmount(() => {
    for (const api of registrations) scoped?.unregister(api)
  })
  return registrations[0]
}
