// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip, bfFlush, unmountBf01All } from './bf01-roundtrip-harness-fixtures'
import { filterBl01Contract, type Bl01VariantFilter } from './bl01-roundtrip-fixtures'
import { cleanNodeSourceValue } from './node-source'
import type { EditorManager } from './manager'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const HOST = ['click', 'mouseenter', 'mouseleave']

function roundtripField(el: HTMLElement, name: string): HTMLElement {
  const items = Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
  if (!items[0]) throw new Error(`Field not found: ${name}`)
  return items[0]
}

async function roundtripInput(el: HTMLElement, name: string, value: string) {
  const input = roundtripField(el, name).querySelector<HTMLInputElement>('input')!
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await bfFlush()
}

async function roundtripSelect(el: HTMLElement, name: string, optionLabel: string) {
  const trigger = roundtripField(el, name).querySelector<HTMLElement>('.vamis-select__input')!
  trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await bfFlush()
  const options = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
  const target = options.find((node) => (node.textContent || '').trim() === optionLabel)
  if (!target) throw new Error(`Option not found: ${optionLabel}`)
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await bfFlush()
}

const cleanupApps: Array<() => void> = []
afterEach(async () => {
  while (cleanupApps.length) cleanupApps.pop()?.()
  await bfFlush(3)
  vi.doUnmock('@maxid-open/vamis/contracts')
})

describe('B-Feed1 A/B and B->A->B fidelity for alert/spinner/avatar', () => {
  it('alert upgrades msg and close only in B, keeps unknown schema through A and restores full events in B2', async () => {
    const initial: SchemaObject = {
      type: 'alert',
      level: 'info',
      title: '旧标题',
      body: '旧内容',
      msg: '旧消息',
      unknownAlert: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEnum: 'legacy-alert-value',
      themeCss: { unknownAlertTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-alert': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customAlertEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-ALERT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'alert',
      initial,
      filter: { excludeProps: ['msg'], excludeEvents: ['close'] },
      bEventNames: [...HOST, 'close'],
      bOnlyPropName: 'msg',
      bOnlyEventName: 'close',
      bWrite: { kind: 'input', name: 'msg', value: 'B改消息', expectValue: 'B改消息' },
      aWrite: { kind: 'input', name: 'title', value: 'A改标题', expectValue: 'A改标题' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-alert')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(12)
    expect(res.aPropNames).not.toContain('msg')
    expect(await import('@maxid-open/vamis/contracts').then((ns) => ns.getComponentContract('alert').status)).toBe('found')
  }, 90000)

  it('spinner upgrades tipPlacement and mouseenter only in B, keeps unknown schema through A and restores in B2', async () => {
    const initial: SchemaObject = {
      type: 'spinner',
      show: true,
      showOn: 'this.loading',
      body: { type: 'tpl', tpl: '内容' },
      size: 'sm',
      tip: '加载中',
      tipPlacement: 'top',
      unknownSpinner: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEnum: 'legacy-spinner-value',
      themeCss: { unknownSpinnerTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-spinner': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customSpinnerEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-SPINNER' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'spinner',
      initial,
      filter: { excludeProps: ['tipPlacement'], excludeEvents: ['mouseenter'] },
      bEventNames: HOST,
      bOnlyPropName: 'tipPlacement',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'select', name: 'tipPlacement', optionLabel: '右', expectValue: 'right' },
      aWrite: { kind: 'input', name: 'tip', value: 'A提示', expectValue: 'A提示' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-spinner-wrap')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(12)
    expect(res.aPropNames).not.toContain('tipPlacement')
  }, 90000)

  it('avatar upgrades draggable and mouseenter only in B, keeps unknown schema through A and restores in B2', async () => {
    const initial: SchemaObject = {
      type: 'avatar',
      src: '/a.png',
      text: '头像',
      shape: 'circle',
      draggable: false,
      badge: { mode: 'dot' },
      unknownAvatar: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEnum: 'legacy-avatar-value',
      themeCss: { unknownAvatarTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-avatar': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customAvatarEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-AVATAR' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'avatar',
      initial,
      filter: { excludeProps: ['draggable'], excludeEvents: ['mouseenter'] },
      bEventNames: HOST,
      bOnlyPropName: 'draggable',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'switch', name: 'draggable', expectValue: true },
      aWrite: { kind: 'input', name: 'alt', value: 'A替代', expectValue: 'A替代' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] [data-vamis-avatar]')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(14)
    expect(res.aPropNames).not.toContain('draggable')
  }, 90000)
})

type ContractsModule = typeof import('@maxid-open/vamis/contracts')

async function loadHostGeneration(canonical: string, variant: 'A' | 'B', filter: Bl01VariantFilter) {
  vi.resetModules()
  vi.doMock('@maxid-open/vamis/contracts', async (importOriginal) => {
    const actual = await importOriginal<ContractsModule>()
    const wrap = (lookup: ReturnType<ContractsModule['getComponentContract']>) => {
      if (lookup.status !== 'found' || lookup.canonicalType.toLowerCase() !== canonical.toLowerCase()) return lookup
      return { ...lookup, contract: variant === 'A' ? filterBl01Contract(lookup.contract, filter) : lookup.contract }
    }
    return {
      ...actual,
      getComponentContract: (type: string) => wrap(actual.getComponentContract(type)),
      getComponentContractLocales: (type: string) => actual.getComponentContractLocales(type),
    }
  })
  await import('@maxid-open/vamis')
  const { default: VamisEditor } = await import('./VamisEditor.vue')
  const propMod = await import('./property-contract')
  const pm = await import('./panel-metadata')
  return {
    VamisEditor,
    resolveProps: (type: string) => propMod.resolveEditorProperties({ type }).properties,
    layouts: {
      toast: pm.toastHostPropertyPanelLayout(),
      badge: pm.badgeHostPropertyPanelLayout(),
    },
  }
}

async function mountHostGeneration(
  gen: Awaited<ReturnType<typeof loadHostGeneration>>,
  initial: SchemaObject,
  hostType: 'button' | 'avatar',
  contractType: 'toast' | 'badge',
) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
  const app: App = createApp({
    render: () =>
      h(gen.VamisEditor as never, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        value: clone(initial),
        autoFocus: true,
        vamisEnv,
      }),
  })
  app.use(createPinia())
  app.mount(el)
  cleanupApps.push(() => {
    app.unmount()
    el.remove()
  })
  await bfFlush()
  const m = exposed!.manager
  const plugin = m.plugins.find(
    (item) => item.rendererName === hostType && (item as unknown as { contractPanelLayout?: boolean }).contractPanelLayout === true,
  ) as unknown as { panelBody: SchemaObject[] } | undefined
  expect(plugin, `${hostType} plugin`).toBeTruthy()
  plugin!.panelBody = gen.layouts[contractType]
  m.pluginProperties[hostType] = () => gen.resolveProps(contractType)
  m.rebuild()
  await bfFlush()
  const nodes = [...(m as unknown as { nodes: Map<string, { id: string; schema: SchemaObject }> }).nodes.values()]
  const node = nodes.find((item) => item.schema?.id === initial.id) || nodes.find((item) => item.schema?.type === hostType)
  expect(node, `${hostType} node`).toBeTruthy()
  m.setActiveId(node!.id)
  await bfFlush()
  return { el, m }
}

function clean(value: unknown) {
  return cleanNodeSourceValue(clone(value) as SchemaObject)
}

function withTarget(before: SchemaObject, path: readonly string[], value: unknown) {
  const expected = clean(before) as Record<string, any>
  let cursor = expected
  for (const key of path.slice(0, -1)) cursor = cursor[key]
  cursor[path[path.length - 1]] = value
  return expected
}

describe('B-Feed1 A/B and B->A->B fidelity for host-path toast/badge', () => {
  it('toast upgrades the center position option only in B, writes toast.position with exact undo/redo, and preserves unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'button',
      id: 'feed1-rt-toast',
      label: '提示',
      actionType: 'toast',
      msg: '按钮提示',
      toast: {
        items: [{ body: '原提示' }],
        position: 'top-center',
        timeout: 1000,
        closeButton: false,
        showIcon: true,
        level: 'info',
        unknownToastKeep: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      },
      unknownButton: { keep: [0, '', false, null] },
      unknownEnum: 'legacy-toast-value',
      themeCss: { unknownToastTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-toast': { padding: '1px' } },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'KEEP-BUTTON' }] },
        customToastEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TOAST' }] },
      },
    }
    const filter: Bl01VariantFilter = { excludeOptionValues: { position: ['center'] } }
    const genB = await loadHostGeneration('toast', 'B', filter)
    expect(genB.resolveProps('toast')).toHaveLength(9)
    const b1 = await mountHostGeneration(genB, initial, 'button', 'toast')
    expect(b1.m.getPropertyContractDiagnostics()).toEqual([])
    const before = clone(b1.m.schema)
    await roundtripSelect(b1.el, 'toast.position', '居中')
    expect((b1.m.schema.toast as Record<string, unknown>).position).toBe('center')
    expect(clean(b1.m.schema)).toEqual(withTarget(before, ['toast', 'position'], 'center'))
    b1.m.undo()
    await bfFlush()
    expect(clean(b1.m.schema)).toEqual(clean(initial))
    b1.m.redo()
    await bfFlush()
    expect((b1.m.schema.toast as Record<string, unknown>).position).toBe('center')
    b1.m.undo()
    await bfFlush()

    const genA = await loadHostGeneration('toast', 'A', filter)
    const aProps = genA.resolveProps('toast')
    expect(aProps).toHaveLength(9)
    expect(aProps.find((p) => p.name === 'position')?.options?.some((o) => o.value === 'center')).toBe(false)
    const a = await mountHostGeneration(genA, initial, 'button', 'toast')
    expect(a.m.getPropertyContractDiagnostics()).toEqual([])
    await roundtripInput(a.el, 'toast.msg', 'A降级消息')
    expect((a.m.schema.toast as Record<string, unknown>).msg).toBe('A降级消息')
    const afterA = clean(a.m.schema)
    a.m.undo()
    await bfFlush()
    expect(clean(a.m.schema)).toEqual(clean(initial))
    a.m.redo()
    await bfFlush()
    expect(clean(a.m.schema)).toEqual(afterA)
    const schemaFromA = clone(a.m.schema)

    const genB2 = await loadHostGeneration('toast', 'B', filter)
    const b2 = await mountHostGeneration(genB2, schemaFromA, 'button', 'toast')
    expect(b2.m.getPropertyContractDiagnostics()).toEqual([])
    expect((b2.m.schema.toast as Record<string, unknown>).msg).toBe('A降级消息')
    expect(((clean(b2.m.schema) as SchemaObject).toast as Record<string, unknown>).unknownToastKeep).toEqual({
      zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null],
    })
    expect((clean(b2.m.schema) as SchemaObject).unknownEnum).toBe('legacy-toast-value')
    expect((clean(b2.m.schema) as SchemaObject).themeCss).toEqual({ unknownToastTheme: { color: 'navy' } })
    expect((clean(b2.m.schema) as SchemaObject).wrapperCustomStyle).toEqual({ '.keep-toast': { padding: '1px' } })
    expect(Object.keys(((clean(b2.m.schema) as SchemaObject).onEvent as Record<string, unknown>) || {})).toEqual([
      'click', 'customToastEvent',
    ])
    expect(genB2.resolveProps('toast').find((p) => p.name === 'position')?.options?.some((o) => o.value === 'center')).toBe(true)
  }, 120000)

  it('badge upgrades the bottom-left position option only in B, writes badge.position with exact undo/redo, and preserves unknown schema through A', async () => {
    const initial: SchemaObject = {
      type: 'avatar',
      id: 'feed1-rt-badge',
      src: '/a.png',
      badge: {
        mode: 'text',
        text: '3',
        size: 16,
        level: 'danger',
        overflowCount: 99,
        position: 'top-right',
        animation: false,
        visibleOn: 'this.x',
        unknownBadgeKeep: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      },
      unknownAvatar: { keep: [0, '', false, null] },
      unknownEnum: 'legacy-badge-value',
      themeCss: { unknownBadgeTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-badge': { padding: '1px' } },
      onEvent: {
        click: { actions: [{ actionType: 'toast', msg: 'KEEP-AVATAR' }] },
        customBadgeEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-BADGE' }] },
      },
    }
    const filter: Bl01VariantFilter = { excludeOptionValues: { position: ['bottom-left'] } }
    const genB = await loadHostGeneration('badge', 'B', filter)
    expect(genB.resolveProps('badge')).toHaveLength(12)
    const b1 = await mountHostGeneration(genB, initial, 'avatar', 'badge')
    expect(b1.m.getPropertyContractDiagnostics()).toEqual([])
    const before = clone(b1.m.schema)
    await roundtripSelect(b1.el, 'badge.position', '左下')
    expect((b1.m.schema.badge as Record<string, unknown>).position).toBe('bottom-left')
    expect(clean(b1.m.schema)).toEqual(withTarget(before, ['badge', 'position'], 'bottom-left'))
    b1.m.undo()
    await bfFlush()
    expect(clean(b1.m.schema)).toEqual(clean(initial))
    b1.m.redo()
    await bfFlush()
    expect((b1.m.schema.badge as Record<string, unknown>).position).toBe('bottom-left')
    b1.m.undo()
    await bfFlush()

    const genA = await loadHostGeneration('badge', 'A', filter)
    const aProps = genA.resolveProps('badge')
    expect(aProps).toHaveLength(12)
    expect(aProps.find((p) => p.name === 'position')?.options?.some((o) => o.value === 'bottom-left')).toBe(false)
    const a = await mountHostGeneration(genA, initial, 'avatar', 'badge')
    expect(a.m.getPropertyContractDiagnostics()).toEqual([])
    await roundtripInput(a.el, 'badge.visibleOn', 'this.y > 1')
    expect((a.m.schema.badge as Record<string, unknown>).visibleOn).toBe('this.y > 1')
    const afterA = clean(a.m.schema)
    a.m.undo()
    await bfFlush()
    expect(clean(a.m.schema)).toEqual(clean(initial))
    a.m.redo()
    await bfFlush()
    expect(clean(a.m.schema)).toEqual(afterA)
    const schemaFromA = clone(a.m.schema)

    const genB2 = await loadHostGeneration('badge', 'B', filter)
    const b2 = await mountHostGeneration(genB2, schemaFromA, 'avatar', 'badge')
    expect(b2.m.getPropertyContractDiagnostics()).toEqual([])
    expect((b2.m.schema.badge as Record<string, unknown>).visibleOn).toBe('this.y > 1')
    expect(((clean(b2.m.schema) as SchemaObject).badge as Record<string, unknown>).unknownBadgeKeep).toEqual({
      zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null],
    })
    expect((clean(b2.m.schema) as SchemaObject).unknownEnum).toBe('legacy-badge-value')
    expect((clean(b2.m.schema) as SchemaObject).themeCss).toEqual({ unknownBadgeTheme: { color: 'navy' } })
    expect((clean(b2.m.schema) as SchemaObject).wrapperCustomStyle).toEqual({ '.keep-badge': { padding: '1px' } })
    expect(Object.keys(((clean(b2.m.schema) as SchemaObject).onEvent as Record<string, unknown>) || {})).toEqual([
      'click', 'customBadgeEvent',
    ])
    expect(genB2.resolveProps('badge').find((p) => p.name === 'position')?.options?.some((o) => o.value === 'bottom-left')).toBe(true)
  }, 120000)
})
