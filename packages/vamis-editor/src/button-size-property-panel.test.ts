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

function sizeFormItem(el: HTMLElement): HTMLElement {
  const items = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="size"]')
  expect(items).toHaveLength(1)
  return items[0]
}

function sizeFieldTitle(el: HTMLElement): string {
  return (sizeFormItem(el).querySelector('.vamis-form-item__label')?.textContent || '').trim()
}

function sizeButtons(el: HTMLElement): HTMLButtonElement[] {
  return Array.from(sizeFormItem(el).querySelectorAll<HTMLButtonElement>('[data-vamis-button-group] button'))
}

function sizeButtonTexts(el: HTMLElement): string[] {
  return sizeButtons(el).map((btn) => (btn.textContent || '').trim())
}

function activeSizeTexts(el: HTMLElement): string[] {
  return sizeButtons(el)
    .filter((btn) => btn.classList.contains('ButtonGroup-button--active'))
    .map((btn) => (btn.textContent || '').trim())
}

async function clickSizeOption(el: HTMLElement, label: string) {
  const target = sizeButtons(el).find((btn) => (btn.textContent || '').trim() === label)
  expect(target, `size button ${label} among ${sizeButtonTexts(el).join('|')}`).toBeTruthy()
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

describe('Button size property contract on real VamisEditor and Action runtime', () => {
  it('keeps missing size unselected without writing Schema, writes xs/sm/md/lg via real button-group clicks with undo/redo', async () => {
    const onChange = vi.fn()
    const { el, manager } = mountEditor({ type: 'button', label: '尺寸测试' }, { onChange })
    await switchRightTab(el, '外观')

    const m = manager()
    expect(sizeFieldTitle(el)).toContain('尺寸')
    expect(sizeButtonTexts(el)).toEqual(['极小', '小', '中', '大'])
    expect(activeSizeTexts(el)).toEqual([])
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'size')).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(canvasButton(el).getAttribute('data-size')).toBe('default')

    for (const [label, value, css] of [
      ['极小', 'xs', 'h-[var(--button-h-xs)]'],
      ['小', 'sm', 'h-[var(--button-h-sm)]'],
      ['中', 'md', 'h-[var(--button-h-md)]'],
      ['大', 'lg', 'h-[var(--button-h-lg)]'],
    ] as const) {
      await clickSizeOption(el, label)
      expect(m.schema.size).toBe(value)
      expect(activeSizeTexts(el)).toEqual([label])
      expect(canvasButton(el).getAttribute('data-size')).toBe(value)
      expect(canvasButton(el).className).toContain(css)
    }

    m.undo()
    await flush()
    expect(m.schema.size).toBe('md')
    expect(activeSizeTexts(el)).toEqual(['中'])
    expect(canvasButton(el).getAttribute('data-size')).toBe('md')

    m.undo()
    await flush()
    expect(m.schema.size).toBe('sm')
    expect(activeSizeTexts(el)).toEqual(['小'])
    expect(canvasButton(el).getAttribute('data-size')).toBe('sm')

    m.redo()
    await flush()
    expect(m.schema.size).toBe('md')
    expect(activeSizeTexts(el)).toEqual(['中'])
    expect(canvasButton(el).getAttribute('data-size')).toBe('md')
  })

  it('keeps icon-only button at runtime icon default without size and maps picked md to icon-md until undo', async () => {
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', icon: 'fa-check', label: '' },
      { onChange },
    )
    await switchRightTab(el, '外观')

    const m = manager()
    expect(sizeButtons(el)).toHaveLength(4)
    expect(activeSizeTexts(el)).toEqual([])
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'size')).toBe(false)
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(canvasButton(el).getAttribute('data-size')).toBe('icon')

    await clickSizeOption(el, '中')
    expect(m.schema.size).toBe('md')
    expect(activeSizeTexts(el)).toEqual(['中'])
    expect(canvasButton(el).getAttribute('data-size')).toBe('icon-md')

    m.undo()
    await flush()
    expect(Object.prototype.hasOwnProperty.call(m.schema, 'size')).toBe(false)
    expect(activeSizeTexts(el)).toEqual([])
    expect(canvasButton(el).getAttribute('data-size')).toBe('icon')

    m.redo()
    await flush()
    expect(m.schema.size).toBe('md')
    expect(canvasButton(el).getAttribute('data-size')).toBe('icon-md')
  })

  it('re-localizes size field label and four button labels on locale switch without touching schema or history', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: '尺寸多语言', size: 'sm' },
      { vamisEnv, onChange },
    )
    await switchRightTab(el, '外观')

    const m = manager()
    expect(sizeFieldTitle(el)).toContain('尺寸')
    expect(sizeButtonTexts(el)).toEqual(['极小', '小', '中', '大'])
    expect(activeSizeTexts(el)).toEqual(['小'])

    await clickSizeOption(el, '大')
    expect(m.schema.size).toBe('lg')
    expect(activeSizeTexts(el)).toEqual(['大'])
    expect(m.canUndo).toBe(true)

    const schemaBeforeLocale = JSON.parse(JSON.stringify(m.value))
    const changesBeforeLocale = onChange.mock.calls.length

    vamisEnv.locale = 'en-US'
    await flush()
    expect(sizeFieldTitle(el)).toContain('Size')
    expect(sizeFieldTitle(el)).not.toContain('Action.property.size')
    expect(sizeButtonTexts(el)).toEqual(['Extra small', 'Small', 'Medium', 'Large'])
    expect(activeSizeTexts(el)).toEqual(['Large'])
    expect(m.value).toEqual(schemaBeforeLocale)
    expect(m.schema.size).toBe('lg')
    expect(onChange.mock.calls.length).toBe(changesBeforeLocale)
    expect(m.canUndo).toBe(true)
    expect(canvasButton(el).getAttribute('data-size')).toBe('lg')

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(sizeFieldTitle(el)).toContain('尺寸')
    expect(sizeButtonTexts(el)).toEqual(['极小', '小', '中', '大'])
    expect(activeSizeTexts(el)).toEqual(['大'])

    m.undo()
    await flush()
    expect(m.schema.size).toBe('sm')
    expect(activeSizeTexts(el)).toEqual(['小'])
    expect(canvasButton(el).getAttribute('data-size')).toBe('sm')
  })

  it('preserves unknown size string across open, locale switch, other-field DOM edits and undo without first-option overwrite', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const { el, manager } = mountEditor(
      { type: 'button', label: '未知尺寸', size: 'legacy-xxl', tooltip: '原提示' },
      { vamisEnv, onChange },
    )
    await switchRightTab(el, '外观')

    const m = manager()
    expect(sizeButtonTexts(el)).toEqual(['极小', '小', '中', '大'])
    expect(activeSizeTexts(el)).toEqual([])
    expect(m.schema.size).toBe('legacy-xxl')
    expect(m.canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
    expect(canvasButton(el).getAttribute('data-size')).toBe('default')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(sizeButtonTexts(el)).toEqual(['Extra small', 'Small', 'Medium', 'Large'])
    expect(activeSizeTexts(el)).toEqual([])
    expect(m.schema.size).toBe('legacy-xxl')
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
    expect(m.schema.size).toBe('legacy-xxl')

    m.undo()
    await flush()
    expect(m.schema.tooltip).toBe('原提示')
    expect(m.schema.size).toBe('legacy-xxl')

    await switchRightTab(el, '外观')
    expect(activeSizeTexts(el)).toEqual([])
    await clickSizeOption(el, 'Small')
    expect(m.schema.size).toBe('sm')
    expect(activeSizeTexts(el)).toEqual(['Small'])

    m.undo()
    await flush()
    expect(m.schema.size).toBe('legacy-xxl')
    expect(activeSizeTexts(el)).toEqual([])
  })
})
