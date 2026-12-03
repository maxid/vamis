import type { ChangeReason } from '../scope'
import { FORM_ITEM_LAZY_CHANGE_MS } from './form-item'

export interface FormItemLazyWriteOptions {
  getCommitted: (name: string) => unknown
  commit: (name: string, value: unknown, reason: ChangeReason) => void
  onTmpChange?: () => void
  delay?: number
  schedule?: (fn: () => void, ms: number) => unknown
  cancel?: (id: unknown) => void
}

export interface FormItemLazyWrite {
  get: (name: string) => unknown
  set: (name: string, value: unknown, reason?: ChangeReason) => void
  flush: () => void
  dispose: () => void
  pending: (name: string) => boolean
}

/**
 * Amis wrapControl：tmp 即时、FormStore trailing 去抖。
 * 只有显式 `reason === 'input'` 才去抖；省略 reason 视为离散写入，立即进 store。
 * `flush` 把未发出的 tmp 一次提交。
 */
export function createFormItemLazyWrite(opts: FormItemLazyWriteOptions): FormItemLazyWrite {
  const delay = opts.delay ?? FORM_ITEM_LAZY_CHANGE_MS
  const schedule = opts.schedule ?? ((fn, ms) => globalThis.setTimeout(fn, ms))
  const cancel = opts.cancel ?? ((id) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>))
  const pending = new Map<string, unknown>()
  const timers = new Map<string, unknown>()

  function bump() {
    opts.onTmpChange?.()
  }

  function clearTimer(name: string) {
    const id = timers.get(name)
    if (id == null) return
    cancel(id)
    timers.delete(name)
  }

  function writeCommitted(name: string, value: unknown, reason: ChangeReason) {
    if (opts.getCommitted(name) === value) return
    opts.commit(name, value, reason)
  }

  function get(name: string) {
    if (pending.has(name)) return pending.get(name)
    return opts.getCommitted(name)
  }

  function set(name: string, value: unknown, reason: ChangeReason = 'action') {
    if (!name) return
    if (reason !== 'input') {
      clearTimer(name)
      pending.delete(name)
      bump()
      writeCommitted(name, value, reason)
      return
    }
    pending.set(name, value)
    bump()
    clearTimer(name)
    timers.set(
      name,
      schedule(() => {
        timers.delete(name)
        if (!pending.has(name)) return
        const next = pending.get(name)
        pending.delete(name)
        bump()
        writeCommitted(name, next, 'input')
      }, delay),
    )
  }

  function flush() {
    const names = [...pending.keys()]
    for (const name of names) {
      clearTimer(name)
      const next = pending.get(name)
      pending.delete(name)
      writeCommitted(name, next, 'input')
    }
    if (names.length) bump()
  }

  function dispose() {
    for (const name of [...timers.keys()]) clearTimer(name)
    pending.clear()
  }

  return {
    get,
    set,
    flush,
    dispose,
    pending: (name) => pending.has(name),
  }
}
