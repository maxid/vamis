// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { extendLocale, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { validateComponentContractLocales, FORM_ITEM_LOCALES, OPTIONS_LOCALES, CONTROL_LOCALES, FORM_ITEM_CONTRACT, OPTIONS_CONTRACT, CONTROL_CONTRACT } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import type { EditorManager } from './manager'
import { registerComponentContractLocales } from './event-locale'
import VamisEditor from './VamisEditor.vue'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: () => ({}),
  editorHeight: () => '100%',
  normalizeEditorValue: (value: unknown) => String(value ?? ''),
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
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

function fieldLabel(el: HTMLElement, name: string): string | undefined {
  return (el.querySelector(`.vamis-editor-right-panel .vamis-form-item[data-name="${name}"] .vamis-form-item__label`) || el.querySelector(`.vamis-editor-right-panel [data-field-name="${name}"] .vamis-form-item__label`))?.textContent?.trim()
}

async function clickTab(el: HTMLElement, labels: string[]) {
  const btn = Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel button')).find(
    (b) => b.classList.contains('border-b-2') && labels.includes(b.textContent?.trim() || ''),
  )
  expect(btn, `tab ${labels.join('/')}`).toBeTruthy()
  btn!.click()
  await flush()
}

describe('G4 shared contract editor i18n and host precedence', () => {
  it('switches field/option/group/style/event labels on one mounted editor without touching Schema or eventName, isolates dual instances and host translate, and honors host pre-set/subsequent extendLocale overrides', async () => {
    expect(validateComponentContractLocales(FORM_ITEM_CONTRACT, FORM_ITEM_LOCALES)).toEqual([])
    expect(validateComponentContractLocales(OPTIONS_CONTRACT, OPTIONS_LOCALES)).toEqual([])
    expect(validateComponentContractLocales(CONTROL_CONTRACT, CONTROL_LOCALES)).toEqual([])
    expect(Object.keys(FORM_ITEM_LOCALES['zh-CN']).sort()).toEqual(Object.keys(FORM_ITEM_LOCALES['en-US']).sort())
    expect(Object.keys(OPTIONS_LOCALES['zh-CN']).sort()).toEqual(Object.keys(OPTIONS_LOCALES['en-US']).sort())

    registerComponentContractLocales('formitem')
    extendLocale('zh-CN', { 'Options.property.delimiter': '宿主预设分隔符' }, true)
    registerComponentContractLocales('options')
    expect(makeTranslator('zh-CN')('Options.property.delimiter')).toBe('宿主预设分隔符')
    extendLocale('zh-CN', { 'Options.property.delimiter': '宿主后改分隔符' }, true)
    registerComponentContractLocales('options')
    expect(makeTranslator('zh-CN')('Options.property.delimiter')).toBe('宿主后改分隔符')
    extendLocale('zh-CN', { 'Options.property.delimiter': OPTIONS_LOCALES['zh-CN']['Options.property.delimiter'] }, true)

    const ctrlInitial: SchemaObject = {
      type: 'control',
      id: 'g4-i18n-ctrl',
      label: '业务外壳标题原文',
      description: '业务描述原文',
      body: { type: 'tpl', tpl: '业务子节点原文' },
      onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务点击原文' }] } },
    }
    const ctrlSnap = JSON.stringify(ctrlInitial)
    const vamisEnv = reactive({ locale: 'zh-CN', translate: undefined as unknown })
    const one = await mountEditor(ctrlInitial, vamisEnv)
    const m = one.manager()
    expect(JSON.stringify(m.value)).toBe(ctrlSnap)
    expect(m.canUndo).toBe(false)

    expect(fieldLabel(one.el, 'label')).toBe('标题')
    expect(fieldLabel(one.el, 'body')).toBe('包裹内容（body）')
    expect(fieldLabel(one.el, 'description')).toBe('描述说明')
    expect(one.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('包裹内容')

    await clickTab(one.el, ['事件', 'Events'])
    document.querySelector<HTMLButtonElement>('[data-add-event]')!.click()
    await flush()
    const clickOptionZh = document.querySelector<HTMLElement>('[data-event-option="click"]')
    expect(clickOptionZh?.textContent?.trim()).toBe('点击')
    document.querySelector<HTMLButtonElement>('[data-add-event]')!.click()
    await flush()

    vamisEnv.locale = 'en-US'
    await flush()
    await clickTab(one.el, ['属性', 'Properties'])
    expect(fieldLabel(one.el, 'label')).toBe('Label')
    expect(fieldLabel(one.el, 'body')).toBe('Wrapped body')
    expect(one.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Wrapped content')

    await clickTab(one.el, ['外观', 'Appearance'])
    expect(one.el.querySelectorAll('.vamis-theme-base-fields[data-classname="descriptionClassName"]')).toHaveLength(1)
    expect(one.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Description style')
    await clickTab(one.el, ['属性', 'Properties'])

    await clickTab(one.el, ['事件', 'Events'])
    document.querySelector<HTMLButtonElement>('[data-add-event]')!.click()
    await flush()
    const clickOptionEn = document.querySelector<HTMLElement>('[data-event-option="click"]')
    expect(clickOptionEn?.textContent?.trim()).toBe('Click')
    expect(document.querySelector('[data-event-option="mouseenter"]')?.textContent?.trim()).toBe('Mouse enter')
    document.querySelector<HTMLButtonElement>('[data-add-event]')!.click()
    await flush()

    expect(JSON.stringify(m.value)).toBe(ctrlSnap)
    expect(m.canUndo).toBe(false)
    expect(Object.keys(m.schema.onEvent as Record<string, unknown>).filter((k) => !k.startsWith('$'))).toEqual(['click'])

    // Second instance in en-US next to a zh-CN instance with host translate override on the second only.
    vamisEnv.locale = 'zh-CN'
    await flush()
    await clickTab(one.el, ['属性', 'Properties'])
    expect(fieldLabel(one.el, 'label')).toBe('标题')

    const hostEnv = reactive({
      locale: 'en-US',
      translate: (key: string, data?: Record<string, unknown>) =>
        key === 'FormItem.property.label' ? 'Host Only Label' : makeTranslator('en-US')(key, data),
    })
    const two = await mountEditor(
      { type: 'input-text', name: 'secondField', label: '第二实例业务标签' },
      hostEnv,
    )
    expect(fieldLabel(two.el, 'label')).toBe('Host Only Label')
    expect(fieldLabel(one.el, 'label')).toBe('标题')
    expect(JSON.stringify(two.manager().value.label)).toBe('"第二实例业务标签"')
    expect(fieldLabel(two.el, 'required')).toBe('Required')
    expect(fieldLabel(one.el, 'required')).toBe('必填')
  }, 60000)
})
