// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, createApp, h, nextTick, reactive, ref, shallowReactive, type App } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { EnvKey, makeTranslator, registerRenderer, resetToasts, useToastState, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import InputText from '../../vamis/src/renderers/form/InputText.vue'
import Textarea from '../../vamis/src/renderers/form/Textarea.vue'
import InputNumber from '../../vamis/src/renderers/form/InputNumber.vue'
import Switch from '../../vamis/src/renderers/form/Switch.vue'
import Select from '../../vamis/src/renderers/form/Select.vue'
import ButtonGroupSelect from '../../vamis/src/renderers/form/ButtonGroupSelect.vue'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => {
  const normalizeEditorValue = (value: unknown) => (typeof value === 'string' ? value : String(value ?? ''))
  return {
    mountCodeEditor: vi.fn(),
    mountDiffEditor: vi.fn(),
    editorHeight: () => '220px',
    normalizeEditorValue,
    syncEditorPlaceholder: vi.fn(),
    syncOverflowHostTheme: vi.fn(),
    applyEditorTheme: vi.fn(),
    mountFormEditor: vi.fn(async (el: HTMLElement, opts: { value?: string }) => {
      const textarea = document.createElement('textarea')
      textarea.setAttribute('data-fake-source-editor', '')
      textarea.value = normalizeEditorValue(opts?.value)
      el.appendChild(textarea)
      return {
        monaco: { editor: { setModelLanguage() {} } },
        editor: {
          getValue: () => textarea.value,
          setValue: (next: string) => { textarea.value = next },
          getModel: () => ({ getValue: () => textarea.value }),
          updateOptions() {},
          layout() {},
          onDidLayoutChange: () => ({ dispose() {} }),
          onDidChangeModelContent: () => ({ dispose() {} }),
          onDidFocusEditorWidget: () => ({ dispose() {} }),
          onDidBlurEditorWidget: () => ({ dispose() {} }),
        },
        dispose() { textarea.remove() },
      }
    }),
  }
})

import { EDITOR_LOCALES, EditorTranslateKey, registerEditorLocales } from './editor-i18n'
import EventEditor from './EventEditor.vue'
import EventActionDialog from './EventActionDialog.vue'
import VamisEditor from './VamisEditor.vue'
import ContextDataDialog from './ContextDataDialog.vue'
import EditorScaffoldDialog from './EditorScaffoldDialog.vue'
import { EditorManager, type ScaffoldRequest } from './manager'
import { contextLayerDisplayLabel } from './context-data'
import EditorInsertDrawer from './EditorInsertDrawer.vue'
import EditorSubRendererPicker from './EditorSubRendererPicker.vue'
import EditorQuickEditPopover from './EditorQuickEditPopover.vue'
import EditorSourcePanel from './EditorSourcePanel.vue'
import EditorPaletteItem from './EditorPaletteItem.vue'
import type { SubRendererInfo } from './plugin'
import { localizeTplWrapperFormatOptions } from './interactions'
import './builtins'

registerRenderer({ type: 'input-text', isFormItem: true, component: InputText })
registerRenderer({ type: 'textarea', isFormItem: true, component: Textarea })
registerRenderer({ type: 'input-number', isFormItem: true, component: InputNumber })
registerRenderer({ type: 'switch', isFormItem: true, component: Switch })
registerRenderer({ type: 'select', isFormItem: true, component: Select })
registerRenderer({ type: 'button-group-select', isFormItem: true, component: ButtonGroupSelect })

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

function interpolationKeys(text: string): string[] {
  const keys = new Set<string>()
  for (const match of text.matchAll(/(\\)?\{\{([^{}]+?)\}\}/g)) {
    if (!match[1] && match[2].trim()) keys.add(match[2].trim())
  }
  return Array.from(keys).sort()
}

describe('G3D-b editor public copy i18n', () => {
  it('keeps raw EDITOR_LOCALES zh-CN/en-US key sets, non-empty values, English-only en copy and interpolation params aligned', () => {
    registerEditorLocales()
    const zh = EDITOR_LOCALES['zh-CN']
    const en = EDITOR_LOCALES['en-US']
    const zhKeys = Object.keys(zh).sort()
    const enKeys = Object.keys(en).sort()

    expect(zhKeys.length).toBeGreaterThan(100)
    expect(enKeys).toEqual(zhKeys)
    for (const key of zhKeys) {
      expect(key.startsWith('Editor.')).toBe(true)
      expect(typeof zh[key] === 'string' && zh[key].trim().length > 0).toBe(true)
      expect(typeof en[key] === 'string' && en[key].trim().length > 0).toBe(true)
      expect(en[key]).not.toMatch(/[一-龥]/)
      expect(interpolationKeys(zh[key])).toEqual(interpolationKeys(en[key]))
    }

    const zt = makeTranslator('zh-CN')
    const et = makeTranslator('en-US')
    expect(zt('Editor.event.addEvent')).toBe('添加事件')
    expect(et('Editor.event.addEvent')).toBe('Add Event')
    expect(zt('Editor.actionDialog.title')).toBe('动作配置')
    expect(et('Editor.actionDialog.title')).toBe('Action Configuration')
    expect(et('Editor.event.settingsTitle', { label: 'Click' })).toBe('Click - Event Settings')
  })

  function mountWithLocale(renderRoot: () => unknown, initialLocale = 'zh-CN') {
    const state = reactive({ locale: initialLocale })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      setup() {
        return () => renderRoot()
      },
    })
    app.use(createPinia())
    app.provide(EditorTranslateKey, computed(() => makeTranslator(state.locale)))
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    return { el, state }
  }

  async function flush() {
    for (let i = 0; i < 6; i += 1) await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    for (let i = 0; i < 3; i += 1) await nextTick()
  }

  function dialogBody(): HTMLElement {
    const nodes = Array.from(document.body.querySelectorAll<HTMLElement>('[role="dialog"]'))
    const found = nodes[nodes.length - 1]
    if (!found) throw new Error('expected open dialog')
    return found
  }

  function setInput(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
    const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  it('EventEditor translates chrome, menu/empty hints, action labels and settings dialog validation across zh↔en without touching onEvent keys', async () => {
    const initial: Record<string, any> = {
      click: { actions: [{ actionType: 'toast', msg: 'hi' }] },
    }
    const model = ref<Record<string, any>>(JSON.parse(JSON.stringify(initial)))
    const changes: Array<Record<string, any>> = []
    const { el, state } = mountWithLocale(() =>
      h(EventEditor, {
        value: model.value,
        componentType: 'button',
        onChange: (next: Record<string, any>) => {
          changes.push(next)
          model.value = next
        },
      }),
    )
    await flush()

    expect(el.querySelector('[data-add-event]')?.textContent?.trim()).toBe('添加事件')
    expect(el.querySelector('[data-event-add-action]')?.getAttribute('aria-label')).toBe('添加动作')
    expect(el.querySelector('[data-action-label]')?.textContent).toBe('消息提醒')

    state.locale = 'en-US'
    await flush()

    expect(el.querySelector('[data-add-event]')?.textContent?.trim()).toBe('Add Event')
    expect(el.querySelector('[data-event-add-action]')?.getAttribute('aria-label')).toBe('Add action')
    expect(el.querySelector('[data-event-settings]')?.getAttribute('title')).toBe('Event settings')
    expect(el.querySelector('[data-event-toggle]')?.getAttribute('aria-label')).toBe('Collapse')
    expect(el.querySelector('[data-action-label]')?.textContent).toBe('Toast Message')
    expect(el.querySelector('[data-action-edit]')?.getAttribute('aria-label')).toBe('Edit action')
    expect(el.querySelector('[data-action-copy]')?.getAttribute('aria-label')).toBe('Duplicate action')
    expect(el.querySelector('[data-action-delete]')?.getAttribute('aria-label')).toBe('Remove action')
    expect(changes).toHaveLength(0)

    el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(el.querySelector('[data-event-option="click"]')?.getAttribute('title')).toBe('This event has already been added')

    el.querySelector<HTMLElement>('[data-event-settings]')!.click()
    await flush()
    let settingsDialog = dialogBody()
    expect(settingsDialog.querySelector('.vamis-event-dialog-title')?.textContent).toBe('Click - Event Settings')
    expect(settingsDialog.textContent).toContain('Debounce event')

    settingsDialog.querySelector<HTMLElement>(`[data-name="track.open"] input.vamis-switch__input`)!.click()
    await flush()
    settingsDialog = dialogBody()
    expect(settingsDialog.textContent).toContain('Event tracking')
    settingsDialog.querySelector<HTMLButtonElement>('[data-event-setting-confirm]')!.click()
    await flush()
    settingsDialog = dialogBody()
    expect(settingsDialog.querySelector('[data-event-setting-error]')?.textContent).toBe('Please fill in track-id and track-name')

    state.locale = 'zh-CN'
    await flush()
    settingsDialog = dialogBody()
    expect(settingsDialog.querySelector('.vamis-event-dialog-title')?.textContent).toBe('点击-事件配置')
    expect(settingsDialog.querySelector('[data-event-setting-error]')?.textContent).toBe('请填写 track-id 和 track-name')
    expect(settingsDialog.querySelector('[data-event-setting-cancel]')?.textContent?.trim()).toBe('取消')
    settingsDialog.querySelector<HTMLButtonElement>('[data-event-setting-cancel]')!.click()
    await flush()

    expect(model.value).toEqual(initial)
    expect(changes).toHaveLength(0)
  })

  it('EventActionDialog switches title/search/groups/sections/advanced/JSON hints in place while cancel drops uncommitted draft', async () => {
    const openState = reactive({ open: true })
    const confirmed: SchemaObject[] = []
    const closed: boolean[] = []
    const { state } = mountWithLocale(() =>
      h(EventActionDialog, {
        open: openState.open,
        initialAction: null,
        'onUpdate:open': (next: boolean) => {
          openState.open = next
          closed.push(next)
        },
        onConfirm: (action: SchemaObject) => confirmed.push(action),
      }),
    )
    await flush()

    let dialog = dialogBody()
    expect(dialog.getAttribute('data-event-action-dialog') !== null).toBe(true)
    expect(dialog.querySelector('.vamis-event-dialog-title')?.textContent?.trim()).toBe('动作配置')
    expect(dialog.querySelector<HTMLInputElement>('[data-action-search]')?.placeholder).toBe('请搜索执行动作')
    expect(dialog.querySelector('[data-action-empty-placeholder]')?.textContent).toContain('请选择执行动作')
    expect(dialog.querySelector('[data-dialog-cancel]')?.textContent?.trim()).toBe('取消')
    expect(dialog.querySelector('[data-dialog-confirm]')?.textContent?.trim()).toBe('确认')

    const searchInput = dialog.querySelector<HTMLInputElement>('[data-action-search]')!
    setInput(searchInput, 'zzzz-no-match')
    await flush()
    expect(dialogBody().querySelector('.vamis-action-tree-no-result')?.textContent?.trim()).toBe('未匹配到数据')

    dialogBody().querySelector<HTMLElement>('.vamis-action-search-clear')!.click()
    await flush()
    dialog = dialogBody()
    expect(dialog.querySelector('[data-action-group="弹窗消息"]')?.textContent).toContain('弹窗消息')

    dialog.querySelector<HTMLElement>('[data-action-type-option="dialog"]')!.click()
    await flush()
    dialog = dialogBody()
    expect(dialog.textContent).toContain('动作说明')
    expect(dialog.textContent).toContain('基础设置')
    expect(dialog.textContent).toContain('高级设置')
    expect(dialog.querySelector('[data-name="dialog.title"]')?.textContent).toContain('标题')

    setInput(dialog.querySelector<HTMLTextAreaElement>('[data-name="description"] textarea')!, '未提交动作描述')
    await flush()
    dialog = dialogBody()
    setInput(dialog.querySelector<HTMLInputElement>('[data-name="dialog.title"] input')!, '未提交标题草稿')
    await flush()
    dialog = dialogBody()
    setInput(dialog.querySelector<HTMLTextAreaElement>('[data-field="dialog.body"] textarea')!, 'bad-json')
    await flush()
    dialog = dialogBody()
    expect(dialogBody().textContent).toContain('JSON 格式不正确，暂未写入 Schema')

    state.locale = 'en-US'
    await flush()
    dialog = dialogBody()
    expect(dialog.querySelector('.vamis-event-dialog-title')?.textContent?.trim()).toBe('Action Configuration')
    expect(dialog.querySelector<HTMLInputElement>('[data-action-search]')?.placeholder).toBe('Search actions to execute')
    expect(dialog.querySelector('[data-action-group="弹窗消息"]')?.textContent).toContain('Dialog & Message')
    expect(dialog.textContent).toContain('Action Description')
    expect(dialog.textContent).toContain('Basic Settings')
    expect(dialog.textContent).toContain('Advanced Settings')
    expect(dialog.querySelector('[data-name="dialog.title"]')?.textContent).toContain('Title')
    expect(dialog.querySelector('.vamis-action-ignore-remark')?.textContent).toBe('Tolerate missing component; abort only on action execution failure')
    expect(dialog.textContent).toContain('Invalid JSON format. Not written to Schema yet.')
    expect(dialog.querySelector<HTMLTextAreaElement>('[data-name="description"] textarea')?.value).toBe('未提交动作描述')
    expect(dialog.querySelector<HTMLInputElement>('[data-name="dialog.title"] input')?.value).toBe('未提交标题草稿')
    expect(dialog.querySelector('[data-dialog-confirm]')?.textContent?.trim()).toBe('Confirm')
    expect(dialog.querySelector('[data-dialog-cancel]')?.textContent?.trim()).toBe('Cancel')

    dialog.querySelector<HTMLElement>('[data-action-type-option="close"]')!.click()
    await flush()
    dialog = dialogBody()
    expect(dialog.querySelector('[data-action-no-settings]')?.textContent).toContain('No configuration options')

    dialog.querySelector<HTMLButtonElement>('[data-dialog-cancel]')!.click()
    await flush()
    expect(openState.open).toBe(false)
    expect(closed).toContain(false)
    expect(confirmed).toEqual([])
  })

  it('ContextDataDialog and EditorScaffoldDialog switch titles/layers/footer/required errors without mutating schema or undo', async () => {
    const en = makeTranslator('en-US')
    expect(contextLayerDisplayLabel(0, en)).toBe('Current')
    expect(contextLayerDisplayLabel(1, en)).toBe('Parent')
    expect(contextLayerDisplayLabel(3, en)).toBe('3 levels up')

    const manager = new EditorManager({}, { type: 'page', body: [{ type: 'button', label: '按钮业务名' }] })
    manager.rebuild()
    const node = manager.getNodeByPath('body.0')!
    manager.openContextData(node.id)

    const form = {
      title: '',
      body: [],
      stepsBody: true,
      canSkip: true,
      modalWidth: 640,
      steps: [
        { title: '基础信息', body: [{ type: 'input-text', name: 'dataName', label: '数据源名称', required: true }] },
        { title: '完成', body: [] },
      ],
    }
    const scaffoldState = shallowReactive<{ current: ScaffoldRequest | null }>({
      current: {
        form,
        value: { type: 'form' },
        targetId: node.id,
        region: 'body',
        mode: 'insert',
      },
    })
    const beforeModel = JSON.stringify(manager.value)
    const beforeUndo = manager.canUndo
    const { state } = mountWithLocale(() => [
      h(ContextDataDialog, {
        node: manager.state.contextDataNodeId ? node : null,
        manager,
      }),
      h(EditorScaffoldDialog, {
        request: scaffoldState.current,
        manager,
      }),
    ])
    await flush()

    const ctxDialog = () => document.body.querySelector<HTMLElement>('[data-context-data-dialog]')!
    expect(ctxDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('上下文数据')
    expect(ctxDialog().querySelector('[data-layer-index="0"]')?.textContent?.trim()).toBe('当前')
    expect(ctxDialog().querySelector('[data-context-confirm]')?.textContent?.trim()).toBe('确认')
    expect(ctxDialog().querySelector('[data-context-cancel]')?.textContent?.trim()).toBe('取消')

    const scaffoldDialog = () => document.body.querySelector<HTMLElement>('[data-scaffold-dialog]')!
    expect(scaffoldDialog().querySelector('.vamis-editor-scaffold-dialog__title')?.textContent).toBe('配置组件')
    expect(scaffoldDialog().querySelector('[data-scaffold-steps]')?.getAttribute('aria-label')).toBe('向导步骤')
    expect(Array.from(scaffoldDialog().querySelectorAll<HTMLButtonElement>('[data-scaffold-footer] button')).map((b) => b.textContent?.trim())).toEqual([
      '跳过向导', '下一步', '取消',
    ])

    scaffoldDialog().querySelector<HTMLButtonElement>('[data-scaffold-action="next"]')!.click()
    await flush()
    expect(scaffoldDialog().querySelector('[data-scaffold-error]')?.textContent).toContain('数据源名称不能为空')

    state.locale = 'en-US'
    await flush()

    expect(ctxDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('Context Data')
    expect(ctxDialog().querySelector('[data-layer-index="0"]')?.textContent?.trim()).toBe('Current')
    expect(ctxDialog().querySelector('[data-context-confirm]')?.textContent?.trim()).toBe('Confirm')
    expect(ctxDialog().querySelector('[data-context-cancel]')?.textContent?.trim()).toBe('Cancel')

    expect(scaffoldDialog().querySelector('.vamis-editor-scaffold-dialog__title')?.textContent).toBe('Configure Component')
    expect(scaffoldDialog().querySelector('[data-scaffold-steps]')?.getAttribute('aria-label')).toBe('Wizard steps')
    expect(Array.from(scaffoldDialog().querySelectorAll<HTMLButtonElement>('[data-scaffold-footer] button')).map((b) => b.textContent?.trim())).toEqual([
      'Skip wizard', 'Next', 'Cancel',
    ])
    expect(scaffoldDialog().querySelector('[data-scaffold-error]')?.textContent).toBe('数据源名称 is required')

    scaffoldDialog().querySelector<HTMLButtonElement>('[data-scaffold-action="cancel"]')!.click()
    ctxDialog().querySelector<HTMLButtonElement>('[data-context-cancel]')!.click()
    await flush()

    expect(manager.state.scaffoldRequest).toBeNull()
    expect(manager.state.contextDataNodeId).toBe('')
    expect(JSON.stringify(manager.value)).toBe(beforeModel)
    expect(manager.canUndo).toBe(beforeUndo)
  })

  it('EditorInsertDrawer, EditorSubRendererPicker and EditorQuickEditPopover switch fixed chrome on locale change', async () => {
    const optsEn = localizeTplWrapperFormatOptions(makeTranslator('en-US'))
    expect(optsEn.map((item) => item.value)).toEqual([
      'plain-text', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'rich-text',
    ])
    expect(optsEn[0].label).toBe('Plain text')
    expect(optsEn[8].label).toBe('Rich text')

    const manager = new EditorManager({}, { type: 'page', body: [{ type: 'tpl', tpl: '业务原文' }] })
    const rootId = String(manager.schema.$$id)
    const tplNode = manager.getNodeByPath('body.0')!
    manager.openInsertPanel({ mode: 'insert', targetId: rootId, region: 'body' })
    manager.openNodePopOverForm(tplNode.id)
    const beforeModel = JSON.stringify(manager.value)

    const state = reactive({ locale: 'zh-CN' })
    const subRequest = reactive<{ current: { mode: 'replace' | 'insert'; targetId: string; region: string } | null }>({
      current: { mode: 'replace', targetId: rootId, region: 'body' },
    })
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app2: App = createApp({
      setup() {
        return () =>
          h('div', [
            h(EditorInsertDrawer, { request: manager.state.insertPanelRequest, manager }),
            h(EditorSubRendererPicker, { request: subRequest.current, manager }),
            h(EditorQuickEditPopover, {
              node: manager.state.quickEditId ? manager.getNodeByPath('body.0') : undefined,
              manager,
            }),
          ])
      },
    })
    app2.provide(EditorTranslateKey, computed(() => makeTranslator(state.locale)))
    app2.use(createPinia())
    app2.mount(el)
    cleanups.push(() => {
      app2.unmount()
      el.remove()
    })
    await flush()

    const drawer = () => document.body.querySelector<HTMLElement>('.vamis-editor-insert-drawer')!
    const subPicker = () => document.body.querySelector<HTMLElement>('[data-testid="sub-renderer-picker"]')!
    const popover = () => document.body.querySelector<HTMLElement>('[data-quick-edit-popover]')!

    expect(drawer().querySelector('[data-slot="sheet-title"]')?.textContent?.trim() || drawer().textContent).toContain('插入组件面板')
    expect(drawer().querySelector<HTMLInputElement>('input')?.placeholder).toBe('输入关键字查询组件')
    expect(drawer().textContent).toContain('系统组件')
    expect(drawer().textContent).toContain('自定义组件')

    expect(subPicker().textContent).toContain('更改组件类型')
    expect(subPicker().querySelector<HTMLInputElement>('input')?.placeholder).toBe('输入关键字可过滤组件')
    expect(subPicker().textContent).toContain('详情')
    expect(subPicker().querySelector('.vamis-editor-sub-picker__footer')?.textContent).toContain('替换')
    expect(subPicker().querySelector('.vamis-editor-sub-picker__footer')?.textContent).toContain('取消')

    expect(popover().querySelector('.vamis-editor-quick-label')?.textContent?.trim()).toBe('内容')
    expect(popover().querySelector('[data-quick-format="bold"]')?.getAttribute('aria-label')).toBe('加粗')
    expect(popover().textContent).toContain('文字格式')

    state.locale = 'en-US'
    await flush()

    expect(drawer().querySelector('[data-slot="sheet-title"]')?.textContent?.trim()).toBe('Insert Component')
    expect(drawer().querySelector<HTMLInputElement>('input')?.placeholder).toBe('Enter keyword to search components')
    expect(drawer().querySelector<HTMLInputElement>('input')?.getAttribute('aria-label')).toBe('Search components to insert')
    expect(drawer().textContent).toContain('System Components')
    expect(drawer().textContent).toContain('Custom Components')
    expect(drawer().querySelector<HTMLButtonElement>('.vamis-editor-insert-drawer__close, button[aria-label]')?.getAttribute('aria-label')).toBeTruthy()

    expect(subPicker().textContent).toContain('Change Component Type')
    expect(subPicker().querySelector<HTMLInputElement>('input')?.placeholder).toBe('Enter keyword to filter components')
    expect(subPicker().querySelector('.vamis-editor-sub-picker__footer')?.textContent).toContain('Replace')
    expect(subPicker().querySelector('.vamis-editor-sub-picker__footer')?.textContent).toContain('Cancel')

    expect(popover().querySelector('.vamis-editor-quick-label')?.textContent?.trim()).toBe('Content')
    expect(popover().querySelector('[data-quick-format="bold"]')?.getAttribute('aria-label')).toBe('Bold')
    expect(popover().querySelector('[data-quick-format="italic"]')?.getAttribute('aria-label')).toBe('Italic')
    expect(popover().querySelector('[data-quick-format="paragraph"]')?.getAttribute('aria-label')).toBe('Paragraph tag')
    expect(popover().textContent).toContain('Text format')
    expect(popover().querySelector('[data-quick-edit-close]')?.getAttribute('aria-label')).toBe('Close')

    expect(JSON.stringify(manager.value)).toBe(beforeModel)
  })

  it('EventActionDialog confirm writes canonical actionType and user text while common-use-actions value stays stable across locales', async () => {
    localStorage.removeItem('common-use-actions')
    try {
      const openState = reactive({ open: true })
      const confirmed: SchemaObject[] = []
      const { state } = mountWithLocale(() =>
        h(EventActionDialog, {
          open: openState.open,
          initialAction: null,
          'onUpdate:open': (next: boolean) => { openState.open = next },
          onConfirm: (action: SchemaObject) => {
            confirmed.push(action)
            openState.open = false
          },
        }),
      )
      await flush()

      dialogBody().querySelector<HTMLButtonElement>('[data-dialog-confirm]')!.click()
      await flush()
      expect(document.body.querySelector('[data-action-submit-error]')?.textContent?.trim()).toBe('请选择执行动作')

      state.locale = 'en-US'
      await flush()
      expect(document.body.querySelector('[data-action-submit-error]')?.textContent?.trim()).toBe('Please select an action to execute')

      document.body.querySelector<HTMLElement>('[data-action-type-option="toast"]')!.click()
      await flush()
      const msgArea = Array.from(document.body.querySelectorAll<HTMLTextAreaElement>('[data-name="msg"] textarea'))[0]!
      setInput(msgArea, 'User custom toast')
      await flush()
      document.body.querySelector<HTMLButtonElement>('[data-dialog-confirm]')!.click()
      await flush()

      expect(confirmed).toHaveLength(1)
      expect(confirmed[0]).toMatchObject({ actionType: 'toast', msg: 'User custom toast' })
      const stored = JSON.parse(localStorage.getItem('common-use-actions') || '[]')
      expect(stored[0].value).toBe('toast')

      state.locale = 'zh-CN'
      openState.open = true
      await flush()
      const tag = document.body.querySelector<HTMLElement>('[data-common-action-tag="toast"]')!
      expect(tag.textContent?.trim()).toBe('消息提醒')

      state.locale = 'en-US'
      await flush()
      expect(document.body.querySelector<HTMLElement>('[data-common-action-tag="toast"]')?.textContent?.trim()).toBe('Toast Message')
    } finally {
      localStorage.removeItem('common-use-actions')
    }
  })

  it('resolves manager clipboard notifications via per-instance translate hook while context-free managers keep Chinese', () => {
    resetToasts()
    const bodies = () => useToastState().items.map((item) => item.body)
    const schema = (): SchemaObject => ({ type: 'page', body: [{ type: 'button', label: '业务按钮' }] })

    const plain = new EditorManager({}, schema())
    plain.copy(plain.getNodeByPath('body.0')!.id)
    plain.cut(plain.getNodeByPath('body.0')!.id)
    expect(bodies().slice(-2)).toEqual(['配置项已复制', '配置项已剪切'])

    resetToasts()
    const emptyPlain = new EditorManager({}, schema())
    emptyPlain.paste(emptyPlain.getNodeByPath('')!.id, 'body')
    expect(bodies()).toEqual(['剪切板内容为空'])

    resetToasts()
    const en = new EditorManager({ translate: makeTranslator('en-US') }, schema())
    en.copy(en.getNodeByPath('body.0')!.id)
    en.cut(en.getNodeByPath('body.0')!.id)
    expect(bodies().slice(-2)).toEqual(['Configuration copied', 'Configuration cut'])
    const emptyEn = new EditorManager({ translate: makeTranslator('en-US') }, schema())
    emptyEn.paste(emptyEn.getNodeByPath('')!.id, 'body')
    expect(bodies().at(-1)).toBe('Clipboard is empty')

    resetToasts()
    const baseEn = makeTranslator('en-US')
    const hostCustom = new EditorManager(
      { translate: (key, data) => (key === 'Editor.notify.copied' ? '宿主定制复制通知' : baseEn(key, data)) },
      schema(),
    )
    hostCustom.copy(hostCustom.getNodeByPath('body.0')!.id)
    expect(bodies()).toEqual(['宿主定制复制通知'])
    resetToasts()
  })

  function mountRealEditor(props: Record<string, unknown>) {
    let exposed: { manager: EditorManager } | null = null
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      render: () =>
        h(VamisEditor, {
          ref: (instance: unknown) => { exposed = instance as { manager: EditorManager } | null },
          ...props,
        }),
    })
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    return { el, get manager() { return exposed!.manager } }
  }

  it('VamisEditor shell tooltips, rail, palette chrome, shortcut dialog and notifications follow instance locale and host translate', async () => {
    resetToasts()
    const vamisEnv = reactive<{
      locale: string
      translate?: (key: string, data?: Record<string, unknown>) => string
    }>({ locale: 'zh-CN' })
    const schema: SchemaObject = { type: 'page', title: '业务页面', body: [{ type: 'button', label: '业务按钮' }] }
    const beforeModel = JSON.stringify(schema)
    const { el, manager } = mountRealEditor({ value: schema, vamisEnv })
    await flush()

    const desktopBtn = () => el.querySelector('[data-mode="desktop"]')!
    const shortcutBtn = () => el.querySelector<HTMLButtonElement>('[data-shortcut-trigger]')!
    const railTip = (key: string) => el.querySelector(`[data-rail-key="${key}"]`)?.getAttribute('data-tooltip')

    expect(el.querySelector('.vamis-editor-header-brand')?.textContent?.trim()).toBe('Vamis 可视化编辑器')
    expect(desktopBtn().getAttribute('aria-label')).toBe('桌面')
    expect(desktopBtn().getAttribute('data-tooltip')).toBe('桌面预览')
    expect(shortcutBtn().getAttribute('data-tooltip')).toBe('点击查看当前可用快捷键')
    expect([railTip('components'), railTip('globals'), railTip('outline'), railTip('source')]).toEqual(['组件', '全局变量', '大纲', '代码'])
    expect(el.querySelector('.vamis-editor-panel-pin')?.getAttribute('aria-label')).toBe('开启悬浮模式')

    vamisEnv.locale = 'en-US'
    await flush()

    expect(el.querySelector('.vamis-editor-header-brand')?.textContent?.trim()).toBe('Vamis Visual Editor')
    expect(desktopBtn().getAttribute('aria-label')).toBe('Desktop')
    expect(desktopBtn().getAttribute('data-tooltip')).toBe('Desktop preview')
    expect(el.querySelector('[data-mode="mobile"]')?.getAttribute('data-tooltip')).toBe('Mobile preview')
    expect(shortcutBtn().getAttribute('aria-label')).toBe('Available Shortcuts')
    expect(shortcutBtn().getAttribute('data-tooltip')).toBe('Click to view available shortcuts')
    expect([railTip('components'), railTip('globals'), railTip('outline'), railTip('source')]).toEqual(['Components', 'Global Variables', 'Outline', 'Code'])
    expect(el.querySelector('.vamis-editor-panel-pin')?.getAttribute('aria-label')).toBe('Float panel')
    expect(el.querySelector('.vamis-editor-panel-collapse--left')?.getAttribute('aria-label')).toBe('Collapse left panel')
    expect(el.querySelector('.vamis-editor-panel-collapse--right')?.getAttribute('aria-label')).toBe('Collapse right panel')
    expect(el.querySelector('.vamis-editor-palette-group') || el.textContent).toBeTruthy()

    const scopeButtons = Array.from(el.querySelectorAll('.vamis-editor-left-panel .grid-cols-2 button')).map((b) => b.textContent?.trim())
    expect(scopeButtons.slice(0, 2)).toEqual(['System Components', 'Custom Components'])
    const paletteInput = el.querySelector<HTMLInputElement>('.vamis-editor-left-panel input')!
    expect(paletteInput.placeholder).toBe('Enter keyword to search components')
    expect(paletteInput.getAttribute('aria-label')).toBe('Search components')

    shortcutBtn().click()
    await flush()
    const shortcutDialog = () => document.body.querySelector<HTMLElement>('.vamis-editor-shortcut-dialog')!
    expect(shortcutDialog()).toBeTruthy()
    expect(shortcutDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('Available Shortcuts')
    expect(shortcutDialog().querySelector('[data-shortcut-id="copy"] span')?.textContent?.trim()).toBe('Copy')
    expect(shortcutDialog().querySelector('[data-shortcut-id="move-up"] span')?.textContent?.trim()).toBe('Move up')

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(shortcutDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('当前可用快捷键')
    expect(shortcutDialog().querySelector('[data-shortcut-id="copy"] span')?.textContent?.trim()).toBe('复制')
    expect(shortcutDialog().querySelector('[data-shortcut-id="preview"] span')?.textContent?.trim()).toBe('预览/编辑')
    shortcutDialog().querySelector<HTMLButtonElement>('[data-slot="dialog-content"] button')!.click()
    await flush()

    vamisEnv.locale = 'en-US'
    await flush()
    const childId = manager.getNodeByPath('body.0')!.id
    manager.copy(childId)
    expect(useToastState().items.at(-1)?.body).toBe('Configuration copied')

    const baseEn = makeTranslator('en-US')
    vamisEnv.translate = (key, data) => (key === 'Editor.notify.copied' ? 'Host Toast Copy' : baseEn(key, data))
    await flush()
    manager.copy(childId)
    expect(useToastState().items.at(-1)?.body).toBe('Host Toast Copy')

    expect(JSON.stringify(schema)).toBe(beforeModel)
    resetToasts()
  })

  function ancestorProps(startEl: Element, pred: (props: Record<string, unknown>) => boolean): Record<string, unknown> | null {
    let vm = (startEl as unknown as { __vueParentComponent?: { vnode?: { props?: Record<string, unknown> | null }; parent?: unknown } }).__vueParentComponent
    while (vm) {
      const props = vm.vnode?.props || {}
      if (pred(props)) return props as Record<string, unknown>
      vm = (vm as { parent?: typeof vm }).parent
    }
    return null
  }

  it('EditorSourcePanel and EditorPaletteItem forward current locale and unified translate into inner VamisRoot instances', async () => {
    const envState = reactive({ locale: 'zh-CN' })
    const item: SubRendererInfo = {
      id: 'probe-button',
      name: '业务按钮',
      type: 'button',
      rendererName: 'button',
      previewSchema: { type: 'button', label: '预览文案' },
    } as unknown as SubRendererInfo

    const el = document.createElement('div')
    document.body.appendChild(el)
    const app: App = createApp({
      setup() {
        return () =>
          h('div', [
            h(EditorSourcePanel, {
              schema: { type: 'button', label: '原按钮' },
              format: 'yaml',
            }),
            h(EditorPaletteItem, { item }),
          ])
      },
    })
    app.provide(
      EnvKey,
      reactive({
        get locale() { return envState.locale },
        translate: (key: string, data?: Record<string, unknown>) => makeTranslator(envState.locale)(key, data),
      }) as never,
    )
    app.use(createPinia())
    app.mount(el)
    cleanups.push(() => {
      app.unmount()
      el.remove()
    })
    await flush()

    const sourceHost = el.querySelector('.vamis-editor-node-source')!
    const sourceRootProps = () =>
      ancestorProps(sourceHost, (props) => Boolean('locale' in props && 'translate' in props && props.schema && (props.schema as SchemaObject).type === 'tpl'))
    expect(sourceRootProps()?.locale).toBe('zh-CN')

    envState.locale = 'en-US'
    await flush()

    const sourceProps = sourceRootProps()!
    expect(sourceProps.locale).toBe('en-US')
    expect((sourceProps.translate as TranslateFn)('Editor.action.confirm')).toBe('Confirm')

    const helpBtn = el.querySelector<HTMLElement>('.vamis-editor-palette-help')!
    expect(helpBtn.getAttribute('aria-label')).toBe('业务按钮 details')
    expect(el.querySelector<HTMLElement>('.vamis-editor-palette-main')?.getAttribute('aria-label')).toBe('Add 业务按钮')
    helpBtn.dispatchEvent(new Event('pointerenter', { bubbles: false }))
    await new Promise((resolve) => setTimeout(resolve, 250))
    await flush()

    const previewInner = document.body.querySelector('.vamis-editor-renderer-preview-inner')!
    expect(previewInner).toBeTruthy()
    const previewRootEl = previewInner.querySelector('.vamis-root') || previewInner
    const previewProps = ancestorProps(previewRootEl, (props) => Boolean(props.schema && (props.schema as SchemaObject).type === 'button'))!
    expect(previewProps.locale).toBe('en-US')
    expect((previewProps.translate as TranslateFn)('Editor.action.confirm')).toBe('Confirm')
    expect(document.body.querySelector('.vamis-editor-renderer-link')?.textContent?.trim()).toBe('Details')
  })

  it('real VamisEditor same-instance zh→en→zh switches event menu/empty, action dialog, ContextDataDialog and shortcut dialog without touching schema/undo/selection/rightTab/drafts', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN' })
    const onChange = vi.fn()
    const schema: SchemaObject = { type: 'button', label: '业务按钮原名', onEvent: {} }
    const { el, manager } = mountRealEditor({ value: schema, vamisEnv, onChange })
    await flush()

    const rightTabButtons = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel > div.grid button.border-b-2'))
    rightTabButtons()[2].click()
    await flush()
    expect(rightTabButtons()[2].className).toContain('border-primary')
    expect(el.querySelector('[data-editor-event-designer]')).toBeTruthy()

    const addEventBtn = () => el.querySelector<HTMLButtonElement>('[data-add-event]')!
    expect(addEventBtn().textContent?.trim()).toBe('添加事件')
    expect(el.querySelector('[data-event-empty-hint]')?.textContent?.trim()).toBe('快去添加事件，让你的产品动起来吧')

    addEventBtn().click()
    await flush()
    expect(document.querySelector('[data-event-menu]')).toBeTruthy()
    expect(el.querySelector('[data-event-option="click"] .vamis-event-menu-link')?.textContent?.trim()).toBe('点击')

    vamisEnv.locale = 'en-US'
    await flush()
    expect(addEventBtn().textContent?.trim()).toBe('Add Event')
    expect(el.querySelector('[data-event-empty-hint]')?.textContent?.trim()).toBe('Add an event to bring your product to life')
    expect(el.querySelector('[data-event-option="click"] .vamis-event-menu-link')?.textContent?.trim()).toBe('Click')

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(el.querySelector('[data-event-option="click"] .vamis-event-menu-link')?.textContent?.trim()).toBe('点击')
    el.querySelector<HTMLElement>('[data-event-option="click"]')!.click()
    await flush()
    expect(el.querySelector('[data-event-name="click"]')).toBeTruthy()
    expect(el.querySelector('[data-event-empty-hint]')).toBeNull()

    const designerBefore = el.querySelector('[data-editor-event-designer]')!
    const managerBefore = manager
    const activeIdBefore = manager.activeId
    const modelSnapshot = JSON.stringify(manager.value)
    const undoDepthBefore = (manager as unknown as { undoStack: unknown[] }).undoStack.length
    const changesBefore = onChange.mock.calls.length

    el.querySelector<HTMLElement>('[data-event-add-action]')!.click()
    await flush()
    const actionDialog = () => document.body.querySelector<HTMLElement>('[data-event-action-dialog]')!
    expect(actionDialog().querySelector('.vamis-event-dialog-title')?.textContent?.trim()).toBe('动作配置')
    expect(actionDialog().querySelector<HTMLInputElement>('[data-action-search]')?.placeholder).toBe('请搜索执行动作')
    expect(actionDialog().querySelector('[data-action-empty-placeholder]')?.textContent).toContain('请选择执行动作')
    expect(actionDialog().querySelector('[data-dialog-cancel]')?.textContent?.trim()).toBe('取消')
    expect(actionDialog().querySelector('[data-dialog-confirm]')?.textContent?.trim()).toBe('确认')

    actionDialog().querySelector<HTMLElement>('[data-action-type-option="setValue"]')!.click()
    await flush()
    expect(actionDialog().textContent).toContain('基础设置')
    expect(actionDialog().querySelector('[data-name="componentId"]')?.textContent).toContain('目标组件')
    setInput(actionDialog().querySelector<HTMLInputElement>('[data-name="componentId"] input')!, '未提交XYZ')
    await flush()

    vamisEnv.locale = 'en-US'
    await flush()

    expect(el.querySelector('[data-editor-event-designer]')).toBe(designerBefore)
    expect(actionDialog().querySelector('.vamis-event-dialog-title')?.textContent?.trim()).toBe('Action Configuration')
    expect(actionDialog().querySelector<HTMLInputElement>('[data-action-search]')?.placeholder).toBe('Search actions to execute')
    expect(actionDialog().querySelector('[data-dialog-cancel]')?.textContent?.trim()).toBe('Cancel')
    expect(actionDialog().querySelector('[data-dialog-confirm]')?.textContent?.trim()).toBe('Confirm')
    expect(actionDialog().textContent).toContain('Basic Settings')
    expect(actionDialog().textContent).toContain('Advanced Settings')
    expect(actionDialog().querySelector('[data-name="componentId"]')?.textContent).toContain('Target Component')
    expect(actionDialog().querySelector<HTMLInputElement>('[data-name="componentId"] input')?.value).toBe('未提交XYZ')
    expect(addEventBtn().textContent?.trim()).toBe('Add Event')
    expect(manager).toBe(managerBefore)
    expect(manager.activeId).toBe(activeIdBefore)
    expect(rightTabButtons()[2].className).toContain('border-primary')
    expect(rightTabButtons()[2].textContent?.trim()).toBe('Events')
    expect(JSON.stringify(manager.value)).toBe(modelSnapshot)
    expect((manager as unknown as { undoStack: unknown[] }).undoStack.length).toBe(undoDepthBefore)
    expect(onChange.mock.calls.length).toBe(changesBefore)

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(actionDialog().querySelector('.vamis-event-dialog-title')?.textContent?.trim()).toBe('动作配置')
    expect(actionDialog().querySelector<HTMLInputElement>('[data-name="componentId"] input')?.value).toBe('未提交XYZ')
    actionDialog().querySelector<HTMLButtonElement>('[data-dialog-cancel]')!.click()
    await flush()

    expect(document.body.querySelector('[data-event-action-dialog]')).toBeNull()
    expect(JSON.stringify(manager.value)).toBe(modelSnapshot)
    expect((manager as unknown as { undoStack: unknown[] }).undoStack.length).toBe(undoDepthBefore)

    el.querySelector<HTMLElement>('[data-event-add-action]')!.click()
    await flush()
    actionDialog().querySelector<HTMLElement>('[data-action-type-option="setValue"]')!.click()
    await flush()
    setInput(actionDialog().querySelector<HTMLInputElement>('[data-name="componentId"] input')!, '真实目标ID')
    await flush()
    actionDialog().querySelector<HTMLButtonElement>('[data-dialog-confirm]')!.click()
    await flush()

    expect(document.body.querySelector('[data-event-action-dialog]')).toBeNull()
    const written = (manager.value.onEvent as Record<string, any>).click.actions[0]
    expect(written).toMatchObject({ actionType: 'setValue', componentId: '真实目标ID' })
    expect(el.querySelector('[data-action-label]')?.textContent?.trim()).toBe('变量赋值')
    manager.undo()
    await flush()
    expect((manager.value.onEvent as Record<string, any>).click.actions).toHaveLength(0)
    manager.redo()
    await flush()
    expect((manager.value.onEvent as Record<string, any>).click.actions[0].componentId).toBe('真实目标ID')

    manager.openContextData(activeIdBefore)
    await flush()
    const ctxDialog = () => document.body.querySelector<HTMLElement>('[data-context-data-dialog]')!
    expect(ctxDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('上下文数据')
    vamisEnv.locale = 'en-US'
    await flush()
    expect(ctxDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('Context Data')
    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(ctxDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('上下文数据')
    ctxDialog().querySelector<HTMLButtonElement>('[data-context-cancel]')!.click()
    await flush()
    expect(manager.state.contextDataNodeId).toBe('')

    el.querySelector<HTMLButtonElement>('[data-shortcut-trigger]')!.click()
    await flush()
    const shortcutDialog = () => document.body.querySelector<HTMLElement>('.vamis-editor-shortcut-dialog')!
    expect(shortcutDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('当前可用快捷键')
    vamisEnv.locale = 'en-US'
    await flush()
    expect(shortcutDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('Available Shortcuts')
    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(shortcutDialog().querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('当前可用快捷键')
    shortcutDialog().querySelector<HTMLButtonElement>('[data-slot="dialog-content"] button')!.click()
    await flush()

    expect(manager.activeId).toBe(activeIdBefore)
    expect(rightTabButtons()[2].className).toContain('border-primary')
    expect((manager.value.onEvent as Record<string, any>).click.actions[0]).toMatchObject({ actionType: 'setValue', componentId: '真实目标ID' })
    expect(JSON.stringify(schema).includes('业务按钮原名')).toBe(true)
  })

  it('side-by-side VamisEditor instances with different locales keep simultaneous public dialogs isolated and honor host translate override', async () => {
    const envA = reactive({ locale: 'zh-CN' })
    const baseEnB = makeTranslator('en-US')
    const envB = reactive<{
      locale: string
      translate?: (key: string, data?: Record<string, unknown>) => string
    }>({
      locale: 'en-US',
      translate: (key, data) => (key === 'Editor.actionDialog.title' ? 'Host Custom Action Dialog' : baseEnB(key, data)),
    })

    const wrap = document.createElement('div')
    document.body.appendChild(wrap)
    const managers: EditorManager[] = []
    const app: App = createApp({
      render: () =>
        h('div', { class: 'dual-editors' }, [
          h(VamisEditor, {
            key: 'a',
            value: { type: 'button', label: '甲按钮', onEvent: { click: { actions: [] } } },
            vamisEnv: envA,
            ref: (inst: unknown) => { if (inst) managers[0] = (inst as { manager: EditorManager }).manager },
          }),
          h(VamisEditor, {
            key: 'b',
            value: { type: 'button', label: '乙按钮', onEvent: { click: { actions: [] } } },
            vamisEnv: envB,
            ref: (inst: unknown) => { if (inst) managers[1] = (inst as { manager: EditorManager }).manager },
          }),
        ])
    })
    app.use(createPinia())
    app.mount(wrap)
    cleanups.push(() => {
      app.unmount()
      wrap.remove()
    })
    await flush()

    const editorRoots = Array.from(wrap.querySelectorAll<HTMLElement>('.vamis-editor-shell'))
    expect(editorRoots).toHaveLength(2)
    const [rootA, rootB] = editorRoots
    for (const root of [rootA, rootB]) {
      root.querySelectorAll<HTMLButtonElement>('.vamis-editor-right-panel > div.grid button.border-b-2')[2].click()
    }
    await flush()

    rootA.querySelector<HTMLElement>('[data-event-add-action]')!.click()
    rootB.querySelector<HTMLElement>('[data-event-add-action]')!.click()
    await flush()

    const dialogs = () => Array.from(document.body.querySelectorAll<HTMLElement>('[data-event-action-dialog]'))
    expect(dialogs()).toHaveLength(2)
    const dialogA = () => dialogs().find((d) => d.querySelector('.vamis-event-dialog-title')?.textContent?.trim() === '动作配置')!
    const dialogB = () => dialogs().find((d) => d.querySelector('.vamis-event-dialog-title')?.textContent?.trim() === 'Host Custom Action Dialog')!
    expect(dialogA()).toBeTruthy()
    expect(dialogB()).toBeTruthy()
    expect(dialogA().querySelector<HTMLInputElement>('[data-action-search]')?.placeholder).toBe('请搜索执行动作')
    expect(dialogA().querySelector('[data-dialog-cancel]')?.textContent?.trim()).toBe('取消')
    expect(dialogB().querySelector<HTMLInputElement>('[data-action-search]')?.placeholder).toBe('Search actions to execute')
    expect(dialogB().querySelector('[data-dialog-cancel]')?.textContent?.trim()).toBe('Cancel')
    expect(dialogB().querySelector('[data-dialog-confirm]')?.textContent?.trim()).toBe('Confirm')

    envA.locale = 'en-US'
    await flush()
    const plainEnDialog = () => dialogs().find((d) => d.querySelector('.vamis-event-dialog-title')?.textContent?.trim() === 'Action Configuration')!
    expect(plainEnDialog()).toBeTruthy()
    expect(plainEnDialog().querySelector('[data-dialog-confirm]')?.textContent?.trim()).toBe('Confirm')
    expect(dialogB().querySelector('.vamis-event-dialog-title')?.textContent?.trim()).toBe('Host Custom Action Dialog')

    const newHostTranslate = (key: string, data?: Record<string, unknown>) =>
      key === 'Editor.actionDialog.title' ? '宿主覆盖动作弹窗' : baseEnB(key, data)
    envB.translate = newHostTranslate
    await flush()
    const switchedHostDialog = () => dialogs().find((d) => d.querySelector('.vamis-event-dialog-title')?.textContent?.trim() === '宿主覆盖动作弹窗')!
    expect(switchedHostDialog()).toBeTruthy()
    expect(plainEnDialog().querySelector('.vamis-event-dialog-title')?.textContent?.trim()).toBe('Action Configuration')

    envA.locale = 'zh-CN'
    await flush()
    expect(dialogs().find((d) => d.querySelector('.vamis-event-dialog-title')?.textContent?.trim() === '动作配置')).toBeTruthy()

    managers[0].openContextData(managers[0].getNodeByPath('')!.id)
    managers[1].openContextData(managers[1].getNodeByPath('')!.id)
    await flush()
    const ctxDialogs = Array.from(document.body.querySelectorAll<HTMLElement>('[data-context-data-dialog]'))
    expect(ctxDialogs).toHaveLength(2)
    expect(ctxDialogs.map((d) => d.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).sort()).toEqual(['Context Data', '上下文数据'])
  })
})
