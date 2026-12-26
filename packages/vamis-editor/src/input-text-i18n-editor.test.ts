// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import type { EditorManager } from './manager'
import VamisEditor from './VamisEditor.vue'
import { buildPanelBody } from './panel-metadata'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string }) => ({
    editor: { getValue: () => String(opts?.value ?? ''), setValue() {} },
    monaco: { editor: {} },
    dispose() {},
  })),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 8; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

async function mountEditor(value: SchemaObject, vamisEnv: Record<string, unknown>) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const app: App = createApp({
    render: () =>
      h(VamisEditor, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        value: JSON.parse(JSON.stringify(value)),
        autoFocus: true,
        vamisEnv,
      }),
  })
  app.use(createPinia())
  app.mount(el)
  cleanups.push(() => {
    app.unmount()
    el.remove()
  })
  await flush()
  return { el, manager: () => exposed!.manager }
}

function fieldItems(el: HTMLElement, name: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"]`))
}

async function switchRightTab(el: HTMLElement, which: 'properties' | 'appearance' | 'events') {
  const labels = which === 'properties' ? ['属性', 'Properties'] : which === 'appearance' ? ['外观', 'Appearance'] : ['事件', 'Events']
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )
  expect(btn, `tab ${which}`).toBeTruthy()
  btn!.click()
  await flush()
}

describe('P-IT InputText editor metadata i18n on one mounted VamisEditor', () => {
  it('switches field labels, placeholder hints, border options, style labels/capabilities and event menu labels zh-en-zh without mutating Schema or onEvent keys', async () => {
    const initial: SchemaObject = {
      type: 'input-text',
      id: 'it-i18n-1',
      name: 'bizName',
      label: '业务标签原文',
      placeholder: '业务占位原文',
      borderMode: 'half',
      onEvent: {
        change: { actions: [{ actionType: 'toast', msg: '业务提示原文' }] },
        customKeepEvt: { actions: [] },
      },
    }
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = await mountEditor(initial, vamisEnv)
    const m = manager()
    const schemaBefore = JSON.stringify(m.value)

    const placeholderLabel = () => fieldItems(el, 'placeholder')[0]?.querySelector('.vamis-form-item__label')?.textContent?.trim()
    const borderLabel = () => fieldItems(el, 'borderMode')[0]?.querySelector('.vamis-form-item__label')?.textContent?.trim()
    expect(placeholderLabel()).toBe('占位提示')
    expect(borderLabel()).toBe('边框模式')
    expect(findFieldNode(buildPanelBody('input-text', { translate: makeTranslator('zh-CN') })!, 'placeholder')?.placeholder).toBe('请输入')

    await switchRightTab(el, 'appearance')
    const appZh = el.querySelector('.vamis-editor-right-panel')!.textContent || ''
    expect(appZh).toContain('输入框样式')
    expect(appZh).toContain('标签样式')
    expect(appZh).toContain('AddOn样式')
    for (const cn of ['inputControlClassName', 'labelClassName', 'addOnClassName']) {
      expect(el.querySelectorAll(`.vamis-editor-right-panel .vamis-theme-base-fields[data-classname="${cn}"]`)).toHaveLength(1)
    }

    await switchRightTab(el, 'events')
    document.querySelector<HTMLButtonElement>('[data-add-event]')!.click()
    await flush()
    const optionTexts = () => Array.from(document.querySelectorAll<HTMLElement>('[data-event-option]')).map((n) => n.textContent?.trim())
    const zhOptions = optionTexts()
    expect(zhOptions).toHaveLength(4)
    for (const label of ['值变化', '获取焦点', '失去焦点', '清空']) {
      expect(zhOptions.some((t) => t?.includes(label)), `zh option ${label}`).toBe(true)
    }
    expect(zhOptions.some((t) => t?.includes('查看密码'))).toBe(false)
    document.querySelector<HTMLButtonElement>('[data-add-event]')!.click()
    await flush()
    expect(document.querySelector('[data-event-menu]')).toBeNull()

    vamisEnv.locale = 'en-US'
    await flush()
    await switchRightTab(el, 'properties')
    expect(placeholderLabel()).toBe('Placeholder')
    expect(borderLabel()).toBe('Border mode')
    fieldItems(el, 'borderMode')[0].querySelector<HTMLElement>('.vamis-select__input')!.click()
    await flush()
    const borderOptionsEn = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).map((o) => o.textContent?.trim())
    expect(borderOptionsEn).toEqual(expect.arrayContaining(['Full border', 'Half border', 'No border']))
    document.querySelector<HTMLInputElement>('.vamis-editor-right-panel input')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    document.body.click()
    await flush()
    expect(findFieldNode(buildPanelBody('input-text', { translate: makeTranslator('en-US') })!, 'placeholder')?.placeholder).toBe('Enter text')

    await switchRightTab(el, 'appearance')
    const appEn = el.querySelector('.vamis-editor-right-panel')!.textContent || ''
    expect(appEn).toContain('Input control style')
    expect(appEn).toContain('Label style')
    expect(appEn).toContain('Add-on style')

    await switchRightTab(el, 'events')
    document.querySelector<HTMLButtonElement>('[data-add-event]')!.click()
    await flush()
    const enOptions = optionTexts()
    expect(enOptions).toEqual(['Value change', 'Focus', 'Blur', 'Clear'])
    document.querySelector<HTMLButtonElement>('[data-add-event]')!.click()
    await flush()
    expect(document.querySelector('[data-event-menu]')).toBeNull()

    expect(JSON.stringify(m.value)).toBe(schemaBefore)
    expect(m.schema.name).toBe('bizName')
    expect(m.schema.label).toBe('业务标签原文')
    expect(m.schema.placeholder).toBe('业务占位原文')
    expect(Object.keys(m.value.onEvent as Record<string, unknown>).sort()).toEqual(['change', 'customKeepEvt'])
    expect(m.canUndo).toBe(false)

    vamisEnv.locale = 'zh-CN'
    await flush()
    await switchRightTab(el, 'properties')
    expect(placeholderLabel()).toBe('占位提示')
    expect(JSON.stringify(m.value)).toBe(schemaBefore)
  })

  it('honors host vamisEnv.translate override on contract labels while leaving business schema strings verbatim', async () => {
    const vamisEnv = reactive({
      locale: 'zh-CN',
      translate: (key: string, data?: Record<string, unknown>) =>
        key === 'InputText.property.placeholder' ? '宿主占位标签' : makeTranslator('zh-CN')(key, data),
    })
    const { el, manager } = await mountEditor({ type: 'input-text', label: '业务标题原文', placeholder: '业务占位原文' }, vamisEnv)
    expect(fieldItems(el, 'placeholder')[0].querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('宿主占位标签')
    expect(manager().schema.label).toBe('业务标题原文')
    expect(manager().schema.placeholder).toBe('业务占位原文')
  })
})

function findFieldNode(nodes: SchemaObject[], name: string): SchemaObject | undefined {
  for (const node of nodes) {
    if (node.name === name && node.type !== 'collapse') return node
    const child = node.body ? findFieldNode(node.body as SchemaObject[], name) : undefined
    if (child) return child
    if (Array.isArray(node.tabs)) {
      for (const tab of node.tabs as SchemaObject[]) {
        const hit = findFieldNode((tab.body as SchemaObject[]) || [], name)
        if (hit) return hit
      }
    }
  }
  return undefined
}
