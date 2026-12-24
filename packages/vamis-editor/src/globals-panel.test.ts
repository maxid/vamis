// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, nextTick, type App } from 'vue'
import { EditorManager } from './manager'
import GlobalVariablesPanel from './GlobalVariablesPanel.vue'

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await nextTick()
  document.body.innerHTML = ''
})

function createTestManager(data: Record<string, unknown> = {}): EditorManager {
  return new EditorManager(
    { disableBultinPlugin: true },
    {
      type: 'page',
      title: 'T',
      data,
      body: [
        { type: 'tpl', tpl: '一' },
        { type: 'tpl', tpl: '二' },
      ],
    },
  )
}

function mountPanel(manager: EditorManager): HTMLElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: App = createApp(GlobalVariablesPanel, { manager })
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

describe('EditorManager root data & selection', () => {
  it('setRootDataValue / removeRootDataValue / replaceRootData commit with undo and key validation', () => {
    const manager = createTestManager({ a: '1' })
    expect(manager.state.schema.data).toMatchObject({ a: '1' })

    manager.setRootDataValue('b', 2)
    expect((manager.value.data as Record<string, unknown>)).toMatchObject({ a: '1', b: 2 })
    expect(manager.state.schema.data.b).toBe(2)
    expect(manager.canUndo).toBe(true)

    manager.undo()
    expect((manager.value.data as Record<string, unknown>).b).toBeUndefined()
    expect(manager.state.schema.data.b).toBeUndefined()

    manager.removeRootDataValue('a')
    expect((manager.value.data as Record<string, unknown>).a).toBeUndefined()

    const versionBeforeMissing = manager.state.version
    manager.removeRootDataValue('not-exist')
    expect(manager.state.version).toBe(versionBeforeMissing)

    manager.replaceRootData({ x: 'v', y: 3 })
    expect(manager.state.schema.data).toEqual({ x: 'v', y: 3 })

    manager.setRootDataValue('__proto__', 1)
    manager.setRootDataValue('bad.name', 1)
    manager.setRootDataValue('constructor', 1)
    expect(manager.state.schema.data).toEqual({ x: 'v', y: 3 })
  })

  it('clears multi-selection when setActiveId is called with the already active id', () => {
    const manager = createTestManager()
    const children = manager.state.schema.body as Array<{ $$id: string }>
    const c1 = children[0].$$id
    const c2 = children[1].$$id

    manager.setActiveId(c1)
    manager.toggleSelection(c2)
    expect(manager.state.selections).toHaveLength(2)
    expect(manager.state.activeId).toBe(c1)

    manager.setActiveId(c1)
    expect(manager.state.selections).toHaveLength(0)
    expect(manager.state.activeId).toBe(c1)
  })
})

describe('GlobalVariablesPanel', () => {
  it('renders empty state and adds a global variable with default name', async () => {
    const manager = createTestManager()
    const host = mountPanel(manager)
    await nextTick()

    expect(host.textContent).toContain('暂无')
    const addBtn = host.querySelector<HTMLButtonElement>('button[data-add-global-var]')
    expect(addBtn).toBeTruthy()
    expect(addBtn!.textContent?.trim()).toBe('新增全局变量')

    addBtn!.click()
    await nextTick()

    expect(manager.state.schema.data).toHaveProperty('var1', '')
    expect(host.querySelector('[data-var-key="var1"]')).toBeTruthy()
    expect(host.textContent).not.toContain('暂无')
  })

  it('updates value with JSON parsing, renames atomically, and removes back to empty', async () => {
    const manager = createTestManager({ var1: '' })
    const host = mountPanel(manager)
    await nextTick()

    const valueInput = host.querySelector<HTMLInputElement>('input[data-var-value="var1"]')!
    expect(valueInput).toBeTruthy()
    valueInput.value = '42'
    valueInput.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    expect(manager.state.schema.data.var1).toBe(42)

    const nameInput = host.querySelector<HTMLInputElement>('input[data-var-name="var1"]')!
    nameInput.value = 'count'
    nameInput.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    expect(manager.state.schema.data.count).toBe(42)
    expect('var1' in manager.state.schema.data).toBe(false)
    expect(manager.state.schema.data).toEqual({ count: 42 })

    const removeBtn = host.querySelector<HTMLButtonElement>('[data-var-key="count"] [data-remove-var]')!
    removeBtn.click()
    await nextTick()
    expect('count' in manager.state.schema.data).toBe(false)
    expect(host.querySelector('p.py-6')?.textContent?.trim()).toBe('暂无')
  })

  it('rejects invalid or duplicate rename by restoring original key', async () => {
    const manager = createTestManager({ first: 1, second: 2 })
    const host = mountPanel(manager)
    await nextTick()

    const nameInput = host.querySelector<HTMLInputElement>('input[data-var-name="first"]')!
    nameInput.value = 'second'
    nameInput.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()

    expect(manager.value.data).toEqual({ first: 1, second: 2 })
    expect(nameInput.value).toBe('first')
  })
})
