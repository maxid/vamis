import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'clipboard')
})

function mount(schema: unknown, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, { notify: () => {} })
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 4) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

function setInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function confirmQuickEdit(layer: Element) {
  const buttons = layer.querySelectorAll<HTMLButtonElement>(
    '.vamis-quick-edit-popover__footer [data-slot="button"]',
  )
  buttons[buttons.length - 1]!.click()
}

describe('CopyableHost / QuickEditHost shared table hosts', () => {
  it('Table columns reuse CopyableHost for content, tooltip and clipboard', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { host } = mount(
      {
        type: 'table',
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', copyable: true },
          {
            name: 'browser',
            label: 'Browser',
            copyable: { content: '复制的内容是：${engine}', tooltip: '复制引擎' },
          },
        ],
      },
      { items: [{ id: 1, engine: 'Trident', browser: 'IE' }] },
    )
    await flush()

    const copyables = host.querySelectorAll('.vamis-field--copyable')
    expect(copyables).toHaveLength(2)
    // id 列没开 copyable，不出现复制按钮
    const idCell = host.querySelector('tbody tr td')!
    expect(idCell.querySelector('.vamis-field-copy-btn')).toBeNull()

    const buttons = host.querySelectorAll<HTMLElement>('.vamis-field-copy-btn')
    expect(buttons[0]?.getAttribute('data-tooltip')).toBe('点击复制')
    expect(buttons[0]?.getAttribute('aria-label')).toBe('点击复制')
    expect(buttons[1]?.getAttribute('data-tooltip')).toBe('复制引擎')
    expect(buttons[0]?.querySelector('svg.icon')).toBeTruthy()

    buttons[0]!.click()
    await flush()
    expect(writeText).toHaveBeenLastCalledWith('Trident')
    buttons[1]!.click()
    await flush()
    expect(writeText).toHaveBeenLastCalledWith('复制的内容是：Trident')
  })

  it('Table quickEdit uses QuickEditHost popover and enters the modified bar', async () => {
    const { host, scoped } = mount(
      {
        type: 'table',
        name: 'quickTable',
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', quickEdit: true },
          {
            name: 'grade',
            label: 'Grade',
            quickEdit: { type: 'select', options: [{ label: 'A', value: 'A' }, { label: 'X', value: 'X' }] },
          },
        ],
      },
      { items: [{ id: 1, engine: 'Trident', grade: 'A' }] },
    )
    await flush()

    expect(host.querySelectorAll('.vamis-field--quick-editable')).toHaveLength(2)
    expect(host.querySelector('.vamis-table__edit-btn')).toBeNull()
    expect(host.querySelector('.vamis-table__edit')).toBeNull()

    host.querySelector<HTMLElement>('.vamis-field-quick-edit-btn')!.click()
    await flush()
    const layer = document.querySelector('.vamis-quick-edit-popover')!
    expect(layer).toBeTruthy()
    const input = layer.querySelector<HTMLInputElement>('input')!
    expect(input.value).toBe('Trident')
    setInput(input, 'Vamis')
    await flush()
    confirmQuickEdit(layer)
    await flush(6)

    const table = scoped.getComponentByName('quickTable') as {
      getData?: () => { items: Array<Record<string, unknown>> }
    }
    expect(table.getData?.().items[0]).toMatchObject({ id: 1, engine: 'Vamis', grade: 'A' })
    expect(document.querySelector('.vamis-quick-edit-popover')).toBeNull()
    const heading = host.querySelector('.vamis-table__heading')
    expect(heading?.textContent).toContain('当前有 1 条记录修改但没有提交')
    expect(host.querySelector('tbody')?.textContent).toContain('Vamis')

    // 提交按钮清掉未提交栏
    const submit = [...heading!.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('提交'),
    )!
    submit.click()
    await flush(6)
    expect(host.querySelector('.vamis-table__heading')).toBeNull()
  })

  it('Table inline quickEdit writes each input and discard restores the draft', async () => {
    const { host, scoped } = mount(
      {
        type: 'table',
        name: 'inlineTable',
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', quickEdit: { mode: 'inline' } },
        ],
      },
      { items: [{ id: 1, engine: 'Trident' }] },
    )
    await flush(6)
    const input = host.querySelector<HTMLInputElement>('.vamis-field--quick-editable input')!
    expect(input).toBeTruthy()
    expect(input.value).toBe('Trident')

    setInput(input, 'Gecko')
    await flush(6)
    const table = scoped.getComponentByName('inlineTable') as {
      getData?: () => { items: Array<Record<string, unknown>> }
    }
    expect(table.getData?.().items[0]).toMatchObject({ engine: 'Gecko' })
    expect(host.querySelector('.vamis-table__heading')?.textContent).toContain('1 条记录修改')

    const discard = [...host.querySelectorAll<HTMLButtonElement>('.vamis-table__heading button')].find(
      (button) => button.textContent?.includes('放弃'),
    )!
    discard.click()
    await flush(8)
    const restored = host.querySelector<HTMLInputElement>('.vamis-field--quick-editable input')!
    expect(restored.value).toBe('Trident')
    expect(table.getData?.().items[0]).toMatchObject({ engine: 'Trident' })
    expect(host.querySelector('.vamis-table__heading')).toBeNull()
  })

  it('Table quickEdit saveImmediately skips the modified bar', async () => {
    const { host } = mount(
      {
        type: 'table',
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', quickEdit: { saveImmediately: true } },
        ],
      },
      { items: [{ id: 1, engine: 'Trident' }] },
    )
    await flush()
    host.querySelector<HTMLElement>('.vamis-field-quick-edit-btn')!.click()
    await flush()
    const layer = document.querySelector('.vamis-quick-edit-popover')!
    const input = layer.querySelector<HTMLInputElement>('input')!
    setInput(input, 'Vamis')
    await flush()
    confirmQuickEdit(layer)
    await flush(6)
    expect(host.querySelector('tbody')?.textContent).toContain('Vamis')
    expect(host.querySelector('.vamis-table__heading')).toBeNull()
  })

  it('CRUD cells reuse CopyableHost alongside QuickEditHost', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { host } = mount(
      {
        type: 'crud',
        syncLocation: false,
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', copyable: true, quickEdit: true },
        ],
      },
      { items: [{ id: 1, engine: 'Trident' }] },
    )
    await flush(6)

    // Amis `@Copyable()` 在外、QuickEdit 在内：DOM 顺序为内容、编辑铅笔、复制按钮
    const copyHost = host.querySelector('td .vamis-field--copyable')!
    expect(copyHost).toBeTruthy()
    const editHost = copyHost.querySelector('.vamis-field--quick-editable')!
    expect(editHost).toBeTruthy()
    expect(copyHost.firstElementChild).toBe(editHost)
    const copyBtn = copyHost.querySelector<HTMLElement>('.vamis-field-copy-btn')!
    expect(copyBtn.getAttribute('data-tooltip')).toBe('点击复制')
    expect(
      editHost.compareDocumentPosition(copyBtn) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    copyBtn.click()
    await flush()
    expect(writeText).toHaveBeenLastCalledWith('Trident')

    host.querySelector<HTMLElement>('.vamis-field-quick-edit-btn')!.click()
    await flush()
    const layer = document.querySelector('.vamis-quick-edit-popover')!
    expect(layer).toBeTruthy()
    const input = layer.querySelector<HTMLInputElement>('input')!
    expect(input.value).toBe('Trident')
    setInput(input, 'Vamis')
    await flush()
    confirmQuickEdit(layer)
    await flush(6)
    expect(host.querySelector('tbody')?.textContent).toContain('Vamis')
  })

  it('Static copyable reuses CopyableHost with name, content template and fallback', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { host } = mount(
      {
        type: 'form',
        actions: [],
        body: [
          { type: 'static', name: 'text', label: '可复制', value: '文本', copyable: true },
          {
            type: 'static',
            name: 'text2',
            label: '自定义复制',
            value: '文本',
            copyable: { content: '内容，支持变量 ${id}', tooltip: '复制内容' },
          },
          { type: 'static', label: '兜底', value: '兜底文本', copyable: true },
        ],
      },
      { id: 7 },
    )
    await flush(6)
    const buttons = [...host.querySelectorAll<HTMLElement>('.vamis-field-copy-btn')]
    expect(buttons).toHaveLength(3)
    expect(buttons[0]?.getAttribute('data-tooltip')).toBe('点击复制')
    expect(buttons[0]?.getAttribute('data-tooltip-theme')).toBe('light')
    expect(buttons[0]?.hasAttribute('data-tooltip-arrow')).toBe(true)
    expect(buttons[1]?.getAttribute('data-tooltip')).toBe('复制内容')
    expect(buttons[0]?.querySelector('svg.icon')).toBeTruthy()

    buttons[0]!.click()
    await flush()
    expect(writeText).toHaveBeenLastCalledWith('文本')
    buttons[1]!.click()
    await flush()
    expect(writeText).toHaveBeenLastCalledWith('内容，支持变量 7')
    buttons[2]!.click()
    await flush()
    expect(writeText).toHaveBeenLastCalledWith('兜底文本')
  })
})
