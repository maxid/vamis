import { afterEach, vi, expect } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import * as contractsNamespace from '@maxid-open/vamis/contracts'
import { cleanNodeSourceValue } from './node-source'
import { filterBl01Contract, type Bl01VariantFilter } from './bl01-roundtrip-fixtures'
import type { EditorManager } from './manager'

type ContractsModule = typeof import('@maxid-open/vamis/contracts')
type Filter = Bl01VariantFilter

export interface BfWriteAction {
  kind: 'input' | 'textarea' | 'switch' | 'select'
  name: string
  value?: string
  optionLabel?: string
}

export interface BfRoundtripOptions {
  canonical: string
  type?: string
  initial: SchemaObject
  filter: Filter
  bEventNames: readonly string[]
  bOnlyPropName?: string
  bOnlyEventName?: string
  bWrite?: BfWriteAction & { expectValue: unknown }
  aWrite: BfWriteAction & { expectValue: unknown }
  eventTarget?: (el: HTMLElement) => Element | null
  skipEvents?: boolean
  mountExtraProps?: (vamisEnv: Record<string, unknown>) => Record<string, unknown>
  configureManager?: (m: EditorManager, resolveProps: (type: string) => any) => void
}

const cleanups: Array<() => void> = []
const mountedRefs: Array<{ el: HTMLElement; manager: () => EditorManager }> = []

afterEach(async () => {
  await unmountBf01All()
  activeContractContext.canonical = ''
  activeContractContext.filter = null
})

/**
 * 收敛 flush 轮数：Vue 同步响应式更新在首轮 nextTick 已刷新组件树，原 10+4 次连续无状态变更的 nextTick 大量为空转。
 * 保留最多 2 次前置 nextTick + 1 次 setTimeout(0) 宏任务边界（排空异步 watcher / 定时器）+ 2 次收尾 nextTick。
 */
export async function bfFlush(rounds = 2) {
  const count = Math.max(1, Math.min(rounds, 2))
  for (let i = 0; i < count; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 2; i += 1) await nextTick()
}

export async function unmountBf01All() {
  while (cleanups.length) cleanups.pop()?.()
  mountedRefs.length = 0
  await bfFlush(3)
}

/**
 * 同一测试文件内模块图只加载一次，避免原实现每个用例的 B1/A/B2 三代各调一次 vi.resetModules() 并重导全量渲染器与编辑器。
 * 通过 vi.spyOn 对共享的 contracts 命名空间对象做实时属性替换（Vite SSR 下所有模块每次调用都读取该命名空间属性），
 * 因此即使宿主测试顶部已静态引入 panel-metadata / manager，也能实时按当前 A/B 上下文过滤契约，无需重载任何模块。
 */
const activeContractContext: { canonical: string; filter: Filter | null } = { canonical: '', filter: null }
let contractSpiesInstalled = false
let sharedGenerationBundle: Promise<{ VamisEditor: unknown; resolveProps: (type: string) => any }> | null = null

function ensureContractSpies() {
  if (contractSpiesInstalled) return
  contractSpiesInstalled = true
  const originalGet = contractsNamespace.getComponentContract.bind(contractsNamespace)
  const originalGetLocales = contractsNamespace.getComponentContractLocales.bind(contractsNamespace)
  const wrapContract = (lookup: ReturnType<ContractsModule['getComponentContract']>) => {
    if (!activeContractContext.filter || lookup.status !== 'found' || lookup.canonicalType.toLowerCase() !== activeContractContext.canonical.toLowerCase()) return lookup
    return { ...lookup, contract: filterBl01Contract(lookup.contract, activeContractContext.filter) }
  }
  vi.spyOn(contractsNamespace, 'getComponentContract').mockImplementation((type: string) => wrapContract(originalGet(type)))
  vi.spyOn(contractsNamespace, 'getComponentContractLocales').mockImplementation((type: string) => {
    const found = wrapContract(originalGet(type))
    if (found.status !== 'found') return originalGetLocales(type)
    const loc = originalGetLocales(type)
    return loc.status === 'found' ? { ...loc, locales: loc.locales } : loc
  })
}

function getGenerationBundle() {
  ensureContractSpies()
  if (!sharedGenerationBundle) {
    sharedGenerationBundle = (async () => {
      await import('@maxid-open/vamis')
      const { default: VamisEditor } = await import('./VamisEditor.vue')
      const propMod = await import('./property-contract')
      return {
        VamisEditor,
        resolveProps: (type: string) => propMod.resolveEditorProperties({ type }).properties,
      }
    })()
  }
  return sharedGenerationBundle
}

async function loadGeneration(canonical: string, variant: 'A' | 'B', filter: Filter) {
  activeContractContext.canonical = canonical
  activeContractContext.filter = variant === 'A' ? filter : null
  return getGenerationBundle()
}

async function mountGeneration(VamisEditor: unknown, value: SchemaObject, extraProps: Record<string, unknown>) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const app: App = createApp({
    render: () =>
      h(VamisEditor as never, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        value: JSON.parse(JSON.stringify(value)),
        autoFocus: true,
        ...extraProps,
      }),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  await bfFlush()
  const manager = () => exposed!.manager
  mountedRefs.push({ el, manager })
  return { el, manager }
}

function fieldItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
}

function fieldInput(el: HTMLElement, name: string): HTMLInputElement {
  const item = fieldItems(el, name)[0]
  if (!item) throw new Error(`Field item not found: ${name}`)
  const input = item.querySelector<HTMLInputElement>('input:not(.vamis-switch__input):not(.vamis-number__native)') || item.querySelector<HTMLInputElement>('input')
  if (!input) throw new Error(`Input not found: ${name}`)
  return input
}

async function applyWrite(el: HTMLElement, action: BfWriteAction) {
  if (action.kind === 'switch') {
    const sw = fieldItems(el, action.name)[0]?.querySelector<HTMLInputElement>('input.vamis-switch__input')
    if (!sw) throw new Error(`Switch not found: ${action.name}`)
    sw.click()
  } else if (action.kind === 'input') {
    const input = fieldInput(el, action.name)
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, action.value ?? '')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  } else if (action.kind === 'textarea') {
    const ta = fieldItems(el, action.name)[0]?.querySelector<HTMLTextAreaElement>('textarea')
    if (!ta) throw new Error(`Textarea not found: ${action.name}`)
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(ta, action.value ?? '')
    ta.dispatchEvent(new Event('input', { bubbles: true }))
  } else if (action.kind === 'select') {
    const trigger = fieldItems(el, action.name)[0]?.querySelector<HTMLElement>('.vamis-select__input')
    if (!trigger) throw new Error(`Select trigger not found: ${action.name}`)
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await bfFlush()
    const target = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (node) => (node.textContent || '').trim() === action.optionLabel,
    )
    if (!target) throw new Error(`Select option not found: ${action.optionLabel}`)
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }
  await bfFlush()
}

function hasContractField(el: HTMLElement, name: string): boolean {
  return fieldItems(el, name).length > 0 || el.querySelector(`[data-contract-readonly][data-field-name="${name}"]`) !== null
}

async function switchTab(el: HTMLElement, which: 'properties' | 'events' | 'appearance') {
  const labels = which === 'properties' ? ['属性', 'Properties'] : which === 'appearance' ? ['外观', 'Appearance'] : ['事件', 'Events']
  const tabs = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).filter((b) =>
    b.classList.contains('border-b-2'),
  )
  const btn =
    tabs.find((b) => labels.includes(b.textContent?.trim() || '')) ||
    (which === 'properties' ? tabs[0] : undefined)
  if (!btn) throw new Error(`Right tab button not found for ${which}`)
  btn.click()
  await bfFlush()
}

async function eventMenuNames(el: HTMLElement): Promise<string[]> {
  if (el.querySelectorAll('.vamis-editor-right-panel [data-event-option]').length === 0) {
    const addBtns = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel [data-add-event]')
    const addBtn = addBtns[addBtns.length - 1]
    if (!addBtn) throw new Error('No [data-add-event] button found')
    addBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await bfFlush()
  }
  return Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel [data-event-option]')).map(
    (node) => node.getAttribute('data-event-option') || '',
  )
}

function assertOnlyTargetChanged(before: SchemaObject, after: SchemaObject, target: string) {
  const a = cleanNodeSourceValue(before) as Record<string, unknown>
  const b = cleanNodeSourceValue(after) as Record<string, unknown>
  expect(Object.keys(b).filter((k) => k !== target).sort()).toEqual(Object.keys(a).filter((k) => k !== target).sort())
  for (const key of Object.keys(a)) {
    if (key === target) continue
    expect(b[key], `non-target key ${key} changed`).toEqual(a[key])
  }
}

export async function runBf01Roundtrip(opts: BfRoundtripOptions) {
  const initial = JSON.parse(JSON.stringify(opts.initial)) as SchemaObject
  const initialClean = cleanNodeSourceValue(initial)
  const lookup = getComponentContract(opts.canonical)
  if (lookup.status !== 'found') throw new Error(`Canonical contract missing: ${opts.canonical}`)
  const fullPropNames = (lookup.contract.properties || []).map((p) => p.name)
  const targetType = opts.type || String(initial.type || opts.canonical)

  const notify = vi.fn()
  const vamisEnv = reactive({ locale: 'zh-CN', notify })
  const mountWith = async (gen: { VamisEditor: unknown; resolveProps: (type: string) => any }, value: SchemaObject) => {
    const props = opts.mountExtraProps
      ? opts.mountExtraProps(vamisEnv)
      : { vamisEnv }
    const mounted = await mountGeneration(gen.VamisEditor, value, props)
    if (opts.configureManager) {
      opts.configureManager(mounted.manager(), gen.resolveProps)
      mounted.manager().rebuild()
      await bfFlush()
    }
    return mounted
  }

  // B1 full editor generation
  const genB1 = await loadGeneration(opts.canonical, 'B', opts.filter)
  const b1 = await mountWith(genB1, initial)
  const mB1 = b1.manager()
  expect(mB1.getPluginProperties(opts.canonical)?.map((p) => p.name)).toEqual(fullPropNames)
  expect(mB1.getPropertyContractDiagnostics()).toEqual([])
  if (opts.bOnlyPropName) expect(hasContractField(b1.el, opts.bOnlyPropName)).toBe(true)
  let b1Events: string[] = []
  if (!opts.skipEvents) {
    await switchTab(b1.el, 'events')
    b1Events = await eventMenuNames(b1.el)
    expect(b1Events).toEqual([...opts.bEventNames])
    await switchTab(b1.el, 'properties')
    if (opts.bOnlyEventName) expect(b1Events).toContain(opts.bOnlyEventName)
  }

  if (opts.bWrite) {
    const beforeB = cleanNodeSourceValue(mB1.schema) as Record<string, unknown>
    await applyWrite(b1.el, opts.bWrite)
    expect(mB1.schema[opts.bWrite.name]).toEqual(opts.bWrite.expectValue)
    assertOnlyTargetChanged(beforeB as SchemaObject, cleanNodeSourceValue(mB1.schema) as SchemaObject, opts.bWrite.name)
    mB1.undo()
    await bfFlush()
    expect(cleanNodeSourceValue(mB1.schema)).toEqual(beforeB)
    mB1.redo()
    await bfFlush()
    expect(mB1.schema[opts.bWrite.name]).toEqual(opts.bWrite.expectValue)
    mB1.undo()
    await bfFlush()
    expect(cleanNodeSourceValue(mB1.schema)).toEqual(beforeB)
  }

  const b1PropsCount = mB1.getPluginProperties(opts.canonical)?.length || 0
  const b1StyleNamesSnapshot = mB1.getPluginStyles(opts.canonical)?.map((s) => s.className) || []
  expect(mB1.getStyleContractDiagnostics()).toEqual([])
  await unmountBf01All()

  // A generation with contract-only filter
  const genA = await loadGeneration(opts.canonical, 'A', opts.filter)
  const a = await mountWith(genA, initial)
  const mA = a.manager()
  const aPropNames = mA.getPluginProperties(opts.canonical)?.map((p) => p.name) || []
  for (const excluded of opts.filter.excludeProps || []) {
    expect(aPropNames).not.toContain(excluded)
    expect(hasContractField(a.el, excluded), `A DOM leaked ${excluded}`).toBe(false)
  }
  expect(mA.getPropertyContractDiagnostics()).toEqual([])
  expect(mA.getStyleContractDiagnostics()).toEqual([])
  expect(mA.getEventContractDiagnostics()).toEqual([])
  let aEvents: string[] = []
  if (!opts.skipEvents) {
    await switchTab(a.el, 'events')
    aEvents = await eventMenuNames(a.el)
    for (const excluded of opts.filter.excludeEvents || []) expect(aEvents).not.toContain(excluded)
    await switchTab(a.el, 'properties')
  }
  if (opts.filter.excludeOptionValues) {
    const aProps = mA.getPluginProperties(opts.canonical) || []
    for (const [propName, excludedVals] of Object.entries(opts.filter.excludeOptionValues)) {
      const prop = aProps.find((p) => p.name === propName)
      for (const val of excludedVals) expect(prop?.options?.some((o) => o.value === val) ?? false).toBe(false)
    }
  }

  let aAppearanceText = ''
  if ((opts.filter.excludeStyles || []).length) {
    await switchTab(a.el, 'appearance')
    aAppearanceText = a.el.textContent || ''
    await switchTab(a.el, 'properties')
    expect(mA.getStyleContractDiagnostics()).toEqual([])
  }

  await applyWrite(a.el, opts.aWrite)
  expect(mA.schema[opts.aWrite.name]).toEqual(opts.aWrite.expectValue)
  assertOnlyTargetChanged(initial, cleanNodeSourceValue(mA.schema) as SchemaObject, opts.aWrite.name)
  const afterAEdit = cleanNodeSourceValue(mA.schema)
  mA.undo()
  await bfFlush()
  expect(cleanNodeSourceValue(mA.schema)).toEqual(initialClean)
  mA.redo()
  await bfFlush()
  expect(cleanNodeSourceValue(mA.schema)).toEqual(afterAEdit)
  const schemaFromA = JSON.parse(JSON.stringify(mA.schema)) as SchemaObject
  const aStyleNamesSnapshot = mA.getPluginStyles(opts.canonical)?.map((s) => s.className) || []
  await unmountBf01All()

  // B2 reopened from A result
  const genB2 = await loadGeneration(opts.canonical, 'B', opts.filter)
  const b2 = await mountWith(genB2, schemaFromA)
  const mB2 = b2.manager()
  expect(mB2.getPluginProperties(opts.canonical)).toHaveLength(fullPropNames.length)
  expect(b1PropsCount).toBe(fullPropNames.length)
  expect(mB2.schema[opts.aWrite.name]).toEqual(opts.aWrite.expectValue)
  assertOnlyTargetChanged(afterAEdit as SchemaObject, cleanNodeSourceValue(mB2.schema) as SchemaObject, opts.aWrite.name)
  if (opts.bOnlyPropName) expect(hasContractField(b2.el, opts.bOnlyPropName)).toBe(true)
  if (!opts.skipEvents) {
    await switchTab(b2.el, 'events')
    expect(await eventMenuNames(b2.el)).toEqual([...opts.bEventNames])
    await switchTab(b2.el, 'properties')
  }
  expect(mB2.getPropertyContractDiagnostics()).toEqual([])

  if (!opts.skipEvents && opts.eventTarget) {
    const beforeEvtSchema = cleanNodeSourceValue(mB2.schema)
    const evtTarget = opts.eventTarget(b2.el)
    expect(evtTarget, `event target for ${targetType}`).toBeTruthy()
    evtTarget!.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.waitFor(() => expect(notify.mock.calls.some((c) => String(c[1]).startsWith('BF01-MENTER|'))).toBe(true), { timeout: 5000 })
    await bfFlush(5)
    expect(notify.mock.calls.filter((c) => c[1] === 'BF01-MENTER|mouseenter')).toHaveLength(1)
    expect(cleanNodeSourceValue(mB2.schema)).toEqual(beforeEvtSchema)
  }

  return {
    b1Events,
    aEvents,
    aPropNames,
    fullPropNames,
    b2: b2.el,
    managerB2: mB2,
    b1StyleNames: b1StyleNamesSnapshot,
    aStyleNames: aStyleNamesSnapshot,
    aAppearanceText,
    b2StyleNames: mB2.getPluginStyles(opts.canonical)?.map((s) => s.className) || [],
  }
}
