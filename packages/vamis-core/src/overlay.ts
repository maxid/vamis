import { inject, markRaw, provide, reactive, type InjectionKey } from 'vue'
import { getByPath, setByPathCopy } from './scope'
import type { ScopedContext } from './scoped'
import type { PlainObject, SchemaObject } from './types'
import { dataMapping } from './utils/data-mapping'

export interface OverlayLayerState {
  key: number
  level?: number
  schema: SchemaObject
  data: PlainObject
  loading: boolean
  error: string
  scoped?: ScopedContext
  /** 发起动作带来的导航上下文（CRUD 操作并下一个 / nextCondition）。 */
  meta?: PlainObject
}

export interface OverlayState {
  /** 壳级局部暗色主题下指定弹层 Teleport 目标容器（未设置时走默认 body），仅运行时内存状态。 */
  modalPortalTarget?: HTMLElement
  dialog: SchemaObject | null
  drawer: SchemaObject | null
  dialogs?: OverlayLayerState[]
  drawers?: OverlayLayerState[]
  data: PlainObject
  seq: number
}

export interface OverlaySubmitResult {
  found: boolean
  ok: boolean
  /** Form `closeDialogOnSubmit !== false`。无表单时省略。 */
  closeOnSubmit?: boolean
}

export interface OverlayApi {
  state: OverlayState
  openDialog: (
    schema: SchemaObject,
    data?: PlainObject,
    scoped?: ScopedContext,
    meta?: PlainObject,
  ) => Promise<PlainObject | false>
  openDrawer: (
    schema: SchemaObject,
    data?: PlainObject,
    scoped?: ScopedContext,
    meta?: PlainObject,
  ) => Promise<PlainObject | false>
  closeDialog: (result?: PlainObject | false) => void
  closeDrawer: (result?: PlainObject | false) => void
  closeDialogByKey?: (key: number, result?: PlainObject | false) => void
  closeDrawerByKey?: (key: number, result?: PlainObject | false) => void
  /** 对齐 Amis `closeDialog(component)` 递归关闭：从该层起连同其上 dialog / drawer 一起关。 */
  closeByKey?: (key: number, result?: PlainObject | false) => void
  /** 对齐 Amis `scoped.closeById`：关掉指定 id 及其之上的嵌套层。 */
  closeById: (id: string) => void
  /** 顶层浮层的 key / kind / meta（next / prev 导航读取发起动作的上下文）。 */
  getTopLayerMeta?: () => {
    key: number
    kind: 'dialog' | 'drawer'
    meta?: PlainObject
  } | undefined
  close: () => void
  /** 浮层里脱离表单的表单项写回当前层 data。对齐 Amis `Dialog.handleFormChange`。 */
  setValue: (name: string, value: unknown) => void
  setValueAt?: (key: number, name: string, value: unknown) => void
  setData?: (values: PlainObject, replace?: boolean) => void
  setDataAt?: (key: number, values: PlainObject, replace?: boolean) => void
  setDialogStatus?: (key: number, status: { loading?: boolean; error?: string }) => void
  beginDialogFormLoading?: (key: number) => () => void
  hasDialogForm?: (key: number) => boolean
  getActiveDialogKey?: () => number | undefined
  registerDialogForm: (
    submit: (close?: boolean) => Promise<boolean | void> | boolean | void,
    beginLoading?: () => () => void,
    closeOnSubmit?: boolean,
  ) => number | void
  unregisterDialogForm: (submit: (close?: boolean) => Promise<boolean | void> | boolean | void) => void
  submitDialogForm: () => Promise<boolean>
  submitDialogFormResult?: (close?: boolean) => Promise<OverlaySubmitResult>
}

export const OverlayKey: InjectionKey<OverlayApi> = Symbol('vamis-overlay')

interface OverlayFrame {
  key: number
  level?: number
  schema: SchemaObject
  data: PlainObject
  loading: boolean
  error: string
  scoped?: ScopedContext
  meta?: PlainObject
  resolve?: (value: PlainObject | false) => void
  submitForm?: (close?: boolean) => Promise<boolean | void> | boolean | void
  beginFormLoading?: () => () => void
  closeOnSubmit?: boolean
}

function overlayPayload(data: PlainObject = {}): PlainObject {
  const out: PlainObject = {}
  for (const [key, value] of Object.entries(data)) {
    if (key === 'event' || key.startsWith('__')) continue
    out[key] = value
  }
  return out
}

function frameData(schema: SchemaObject, parent: PlainObject | undefined, incoming: PlainObject = {}): PlainObject {
  const base = { ...(parent || {}), ...overlayPayload(incoming) }
  const mapped =
    schema.data && typeof schema.data === 'object' && !Array.isArray(schema.data)
      ? dataMapping(schema.data, base)
      : null
  return mapped && typeof mapped === 'object' && !Array.isArray(mapped)
    ? { ...base, ...(mapped as PlainObject) }
    : base
}

function layerState(frame: OverlayFrame): OverlayLayerState {
  return {
    key: frame.key,
    level: frame.level,
    schema: frame.schema,
    data: frame.data,
    loading: frame.loading,
    error: frame.error,
    // scope 不能进 reactive：代理后的 components 元素是 Proxy，unregister 的引用比较会失败。
    scoped: frame.scoped ? markRaw(frame.scoped) : undefined,
    meta: frame.meta,
  }
}

export function createOverlay(): OverlayApi {
  const dialogs: OverlayFrame[] = []
  const drawers: OverlayFrame[] = []
  const state = reactive<OverlayState>({
    dialog: null,
    drawer: null,
    dialogs: [],
    drawers: [],
    data: {},
    seq: 0,
  })

  function sync() {
    state.dialog = dialogs.at(-1)?.schema ?? null
    state.drawer = drawers.at(-1)?.schema ?? null
    state.dialogs = dialogs.map(layerState)
    state.drawers = drawers.map(layerState)
    const top = [...dialogs, ...drawers].sort((a, b) => b.key - a.key)[0]
    state.data = top?.data ?? {}
  }

  function closeAt(
    frames: OverlayFrame[],
    key: number,
    result?: PlainObject | false,
  ) {
    const index = frames.findIndex((frame) => frame.key === key)
    if (index < 0) return
    while (frames.length > index) {
      const frame = frames.pop()
      frame?.resolve?.(frame.key === key ? (result === undefined ? false : result) : false)
    }
    sync()
  }

  function findFrame(key: number): OverlayFrame | undefined {
    return dialogs.find((frame) => frame.key === key) ?? drawers.find((frame) => frame.key === key)
  }

  /**
   * 关掉指定层及其上所有 dialog / drawer。Amis `closeDialog(component)` 会先递归关掉
   * 子 dialog / drawer 再关自己；overlay 栈按 key 递增，key 更大的层都在它上面。
   */
  function closeFrom(key: number, result?: PlainObject | false): boolean {
    let matched = false
    const popAbove = (frames: OverlayFrame[]) => {
      while (frames.length) {
        const frame = frames[frames.length - 1]
        if (frame.key < key) break
        frames.pop()
        frame.resolve?.(frame.key === key ? (result === undefined ? false : result) : false)
        if (frame.key === key) matched = true
      }
    }
    popAbove(dialogs)
    popAbove(drawers)
    if (matched) sync()
    return matched
  }

  function topFrame(): { frame: OverlayFrame; kind: 'dialog' | 'drawer' } | undefined {
    const dialog = dialogs.at(-1)
    const drawer = drawers.at(-1)
    if (dialog && drawer) {
      return dialog.key > drawer.key
        ? { frame: dialog, kind: 'dialog' }
        : { frame: drawer, kind: 'drawer' }
    }
    if (dialog) return { frame: dialog, kind: 'dialog' }
    if (drawer) return { frame: drawer, kind: 'drawer' }
    return undefined
  }

  async function submitTopDialog(close = true): Promise<OverlaySubmitResult> {
    const top = dialogs.at(-1)
    if (!top?.submitForm) return { found: false, ok: false }
    const result = await top.submitForm(close)
    return { found: true, ok: result !== false, closeOnSubmit: top.closeOnSubmit !== false }
  }

  return {
    state,
    openDialog(schema, data = {}, scoped, meta) {
      let resolve!: (value: PlainObject | false) => void
      const done = new Promise<PlainObject | false>((r) => {
        resolve = r
      })
      state.seq += 1
      dialogs.push({
        key: state.seq,
        level: dialogs.length + drawers.length + 1,
        schema,
        data: frameData(schema, dialogs.at(-1)?.data, data),
        loading: false,
        error: '',
        scoped,
        meta,
        resolve,
      })
      sync()
      return done
    },
    openDrawer(schema, data = {}, scoped, meta) {
      let resolve!: (value: PlainObject | false) => void
      const done = new Promise<PlainObject | false>((r) => {
        resolve = r
      })
      state.seq += 1
      drawers.push({
        key: state.seq,
        level: dialogs.length + drawers.length + 1,
        schema,
        data: frameData(schema, drawers.at(-1)?.data, data),
        loading: false,
        error: '',
        scoped,
        meta,
        resolve,
      })
      sync()
      return done
    },
    closeDialog(result) {
      const frame = dialogs.pop()
      frame?.resolve?.(result === undefined ? false : result)
      sync()
    },
    closeDialogByKey(key, result) {
      closeAt(dialogs, key, result)
    },
    closeDrawerByKey(key, result) {
      closeAt(drawers, key, result)
    },
    closeDrawer(result) {
      const frame = drawers.pop()
      frame?.resolve?.(result === undefined ? false : result)
      sync()
    },
    closeByKey(key, result) {
      closeFrom(key, result)
    },
    closeById(id) {
      if (!id) return
      const matches = (frame: OverlayFrame) =>
        String(frame.schema.id || '') === id || String(frame.schema.name || '') === id
      const found = [...dialogs, ...drawers]
        .filter(matches)
        .sort((a, b) => a.key - b.key)[0]
      if (found) closeFrom(found.key)
    },
    getTopLayerMeta() {
      const top = topFrame()
      if (!top) return undefined
      return { key: top.frame.key, kind: top.kind, meta: top.frame.meta }
    },
    close() {
      while (dialogs.length) dialogs.pop()?.resolve?.(false)
      while (drawers.length) drawers.pop()?.resolve?.(false)
      state.data = {}
      sync()
    },
    setValue(name, value) {
      const top = dialogs.at(-1) ?? drawers.at(-1)
      if (!top || !name) return
      if (getByPath(top.data, name) === value) return
      top.data = setByPathCopy(top.data, name, value)
      sync()
    },
    setValueAt(key, name, value) {
      const frame = findFrame(key)
      if (!frame || !name) return
      if (getByPath(frame.data, name) === value) return
      frame.data = setByPathCopy(frame.data, name, value)
      sync()
    },
    setData(values, replace = false) {
      const top = dialogs.at(-1) ?? drawers.at(-1)
      if (!top) return
      top.data = replace ? overlayPayload(values) : { ...top.data, ...overlayPayload(values) }
      sync()
    },
    setDataAt(key, values, replace = false) {
      const frame = findFrame(key)
      if (!frame) return
      frame.data = replace ? overlayPayload(values) : { ...frame.data, ...overlayPayload(values) }
      sync()
    },
    setDialogStatus(key, status) {
      const frame = dialogs.find((item) => item.key === key)
      if (!frame) return
      if (typeof status.loading === 'boolean') frame.loading = status.loading
      if (typeof status.error === 'string') frame.error = status.error
      sync()
    },
    beginDialogFormLoading(key) {
      return findFrame(key)?.beginFormLoading?.() ?? (() => {})
    },
    hasDialogForm(key) {
      return !!findFrame(key)?.beginFormLoading
    },
    getActiveDialogKey() {
      return dialogs.at(-1)?.key
    },
    registerDialogForm(submit, beginLoading, closeOnSubmit = true) {
      const top = dialogs.at(-1)
      if (!top) return
      top.submitForm = submit
      top.beginFormLoading = beginLoading
      top.closeOnSubmit = closeOnSubmit
      return top.key
    },
    unregisterDialogForm(submit) {
      const bound = [...dialogs].reverse().find((frame) => frame.submitForm === submit)
      if (bound) {
        bound.submitForm = undefined
        bound.beginFormLoading = undefined
        bound.closeOnSubmit = undefined
      }
    },
    async submitDialogForm() {
      return (await submitTopDialog()).found
    },
    async submitDialogFormResult(close = true) {
      return submitTopDialog(close)
    },
  }
}

export function provideOverlay(): OverlayApi {
  const api = createOverlay()
  provide(OverlayKey, api)
  return api
}

export function useOverlay(): OverlayApi | undefined {
  return inject(OverlayKey, undefined)
}
