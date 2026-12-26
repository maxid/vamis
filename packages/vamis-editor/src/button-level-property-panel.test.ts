// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'
import type { EditorProps } from './types'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 5; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

async function switchRightTab(el: HTMLElement, title: string) {
  const candidates = title === '属性' ? ['属性', 'Properties'] : title === '外观' ? ['外观', 'Appearance'] : [title]
  const tabButton = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (btn) => btn.classList.contains('border-b-2') && candidates.includes(btn.textContent?.trim() || ''),
  )
  expect(tabButton).toBeTruthy()
  tabButton!.click()
  await flush()
}

function levelFormItem(el: HTMLElement): HTMLElement {
  const items = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="level"]')
  expect(items).toHaveLength(1)
  return items[0]
}

function levelFieldTitle(el: HTMLElement): string {
  return (levelFormItem(el).querySelector('.vamis-form-item__label')?.textContent || '').trim()
}

function levelSingleText(el: HTMLElement): string | null {
  const single = levelFormItem(el).querySelector('.vamis-select__single')
  return single ? (single.textContent || '').trim() : null
}

async function openLevelDropdown(el: HTMLElement) {
  const trigger = levelFormItem(el).querySelector<HTMLElement>('.vamis-select__input')!
  expect(trigger).toBeTruthy()
  trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  return Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
}

async function chooseOpenOption(label: string) {
  const options = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
  const target = options.find((node) => (node.textContent || '').trim() === label)
  expect(target, `option ${label} among ${options.map((o) => o.textContent?.trim()).join('|')}`).toBeTruthy()
  target!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
}

function canvasButton(el: HTMLElement): HTMLElement {
  const button = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-action] button[data-slot="button"]')
  expect(button).toBeTruthy()
  return button!
}

function mountEditor(value: SchemaObject, extraProps: Record<string, unknown> = {}) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const app: App = createApp({
    render: () =>
      h(VamisEditor, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        value,
        ...extraProps,
      } as Partial<EditorProps> & Record<string, unknown>),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  return { el, manager: () => exposed!.manager }
}

describe('Button level property contract on real VamisEditor and Action runtime', () => {
  it('keeps missing level empty in select without writing Schema, writes picked level to variant and supports undo/redo', async () => {
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', label: '样式测试' }, { onChange })
    await switchRightTab(el, '外观')

    const m = manager()
    expect(levelFieldTitle(el)).toContain('样式')
    expect(levelSingleText(el)).toBeNull()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'level')).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(canvasButton(el).getAttribute('data-variant')).toBe('outline')

    const options = await openLevelDropdown(el)
    expect(options.map((node) => (node.textContent || '').trim())).toEqual([
      '默认',
      '链接',
      '主色',
      '淡色',
      '深色',
      '提示',
      '成功',
      '警告',
      '严重',
      '次要',
      '加强',
    ])
    await chooseOpenOption('严重')

    expect(m.schema.level).toBe('danger')
    expect(levelSingleText(el)).toBe('严重')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('destructive')
    expect(canvasButton(el).className).toContain('bg-destructive')
    expect(m.canUndo).toBe(true)

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'level')).toBe(false)
    expect(levelSingleText(el)).toBeNull()
    expect(canvasButton(el).getAttribute('data-variant')).toBe('outline')

    m.redo()
    await flush()
    expect(m.schema.level).toBe('danger')
    expect(levelSingleText(el)).toBe('严重')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('destructive')
  })

  it('shows placeholder for missing level under primary:true dynamic fallback and lets explicit level override it', async () => {
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: '主色回退', primary: true },
      { onChange },
    )
    await switchRightTab(el, '外观')

    const m = manager()
    expect(levelSingleText(el)).toBeNull()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'level')).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(canvasButton(el).getAttribute('data-variant')).toBe('default')
    expect(canvasButton(el).className).toContain('bg-primary')

    await openLevelDropdown(el)
    await chooseOpenOption('链接')
    expect(m.schema.level).toBe('link')
    expect(m.schema.primary).toBe(true)
    expect(levelSingleText(el)).toBe('链接')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('link')

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'level')).toBe(false)
    expect(m.schema.primary).toBe(true)
    expect(levelSingleText(el)).toBeNull()
    expect(canvasButton(el).getAttribute('data-variant')).toBe('default')

    m.redo()
    await flush()
    expect(m.schema.level).toBe('link')
    expect(levelSingleText(el)).toBe('链接')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('link')
  })

  it('re-localizes level and activeLevel options plus level label in place without touching schema values or undo history', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: '多语言', level: 'info', active: true },
      { vamisEnv, onChange },
    )
    await switchRightTab(el, '外观')

    const m = manager()
    expect(levelFieldTitle(el)).toContain('样式')
    expect(levelSingleText(el)).toBe('提示')

    await openLevelDropdown(el)
    await chooseOpenOption('成功')
    expect(m.schema.level).toBe('success')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('success')
    expect(m.canUndo).toBe(true)

    const changesBeforeLocale = onChange.mock.calls.length
    const schemaBeforeLocale = JSON.parse(JSON.stringify(m.value))
    const enOptions = ['Default', 'Link', 'Primary', 'Light', 'Dark', 'Info', 'Success', 'Warning', 'Danger', 'Secondary', 'Enhance']

    vamisEnv.locale = 'en-US'
    await flush()
    expect(levelFieldTitle(el)).toContain('Style')
    expect(levelFieldTitle(el)).not.toContain('Action.property.level')
    expect(levelSingleText(el)).toBe('Success')

    const options = await openLevelDropdown(el)
    expect(options.map((node) => (node.textContent || '').trim())).toEqual(enOptions)
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(11)
    levelFormItem(el).querySelector('.vamis-select__input')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
    await flush()
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(0)

    const activeItems = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="activeLevel"]')
    expect(activeItems).toHaveLength(1)
    expect(activeItems[0].querySelector('.vamis-select__single')).toBeNull()
    activeItems[0].querySelector('.vamis-select__input')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
    await flush()
    const activeOptions = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
    expect(activeOptions.map((node) => (node.textContent || '').trim())).toEqual(enOptions)
    activeItems[0].querySelector('.vamis-select__input')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
    await flush()
    expect(document.body.querySelectorAll('[role="option"]')).toHaveLength(0)

    expect(m.value).toEqual(schemaBeforeLocale)
    expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
    expect(m.canUndo).toBe(true)

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(levelFieldTitle(el)).toContain('样式')
    expect(levelSingleText(el)).toBe('成功')

    m.undo()
    await flush()
    expect(m.schema.level).toBe('info')
    expect(levelSingleText(el)).toBe('提示')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('info')
  })

  it('preserves unknown level string across open, locale switch, other-field DOM edits and undo until user picks a new level', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: '未知样式', level: 'brand-custom', tooltip: '原提示' },
      { vamisEnv, onChange },
    )
    await switchRightTab(el, '外观')

    const m = manager()
    expect(levelSingleText(el)).toBe('brand-custom')
    expect(m.schema.level).toBe('brand-custom')
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(canvasButton(el).getAttribute('data-variant')).toBe('outline')

    const options = await openLevelDropdown(el)
    expect(options).toHaveLength(11)
    expect(options.map((node) => (node.textContent || '').trim())).not.toContain('brand-custom')
    levelFormItem(el).querySelector('.vamis-select__input')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
    await flush()

    vamisEnv.locale = 'en-US'
    await flush()
    expect(levelSingleText(el)).toBe('brand-custom')
    expect(m.schema.level).toBe('brand-custom')
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()

    await switchRightTab(el, '属性')
    const tooltipInput = el.querySelector<HTMLInputElement>(
      '.vamis-editor-right-panel .vamis-form-item[data-name="tooltip"] input',
    )!
    expect(tooltipInput).toBeTruthy()
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(tooltipInput, '改后的提示')
    tooltipInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()

    expect(m.schema.tooltip).toBe('改后的提示')
    expect(m.schema.level).toBe('brand-custom')
    await switchRightTab(el, '外观')
    expect(levelSingleText(el)).toBe('brand-custom')

    m.undo()
    await flush()
    expect(m.schema.tooltip).toBe('原提示')
    expect(m.schema.level).toBe('brand-custom')
    expect(levelSingleText(el)).toBe('brand-custom')

    await openLevelDropdown(el)
    await chooseOpenOption('Primary')
    expect(m.schema.level).toBe('primary')
    expect(levelSingleText(el)).toBe('Primary')
    expect(canvasButton(el).getAttribute('data-variant')).toBe('default')

    m.undo()
    await flush()
    expect(m.schema.level).toBe('brand-custom')
    expect(levelSingleText(el)).toBe('brand-custom')
  })
})
