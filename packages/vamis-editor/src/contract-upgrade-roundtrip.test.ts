// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive } from 'vue'
import { createPinia } from '../../vamis-core/node_modules/pinia'
import { parse as parseYamlText } from 'yaml'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import type { EditorProps } from './types'
import type { UpgradeVariant } from './contract-upgrade-fixtures'

const editorHarness = vi.hoisted(() => ({
  mountedEditors: [] as Array<{ language: string; value: string }>,
}))

function createFakeEditorSession(initialValue: string) {
  let current = initialValue
  const disposable = { dispose() {} }
  const editor = {
    getValue: () => current,
    setValue: (next: string) => {
      current = next
    },
    getModel: () => null,
    layout() {},
    fit() {},
    focus() {},
    updateOptions() {},
    onDidLayoutChange: () => disposable,
    onDidChangeModelContent: () => disposable,
    onDidFocusEditorWidget: () => disposable,
    onDidBlurEditorWidget: () => disposable,
    getLayoutInfo: () => ({ contentLeft: 0, contentWidth: 200, verticalScrollbarWidth: 0 }),
    getTopForLineNumber: () => 0,
    getOption: () => 12,
    getDomNode: () => null,
  }
  return {
    editor,
    monaco: {
      editor: {
        defineTheme() {},
        setTheme() {},
        setModelLanguage() {},
        EditorOption: { fontFamily: 1, fontSize: 2, lineHeight: 3 },
      },
    },
    dispose() {},
  }
}

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: vi.fn(() => 'vamis-vs'),
  editorChrome: (opts: { lineNumbers: string; folding: boolean }) => ({
    lineNumbers: opts.lineNumbers,
    folding: opts.folding,
    foldingStrategy: 'auto',
    showFoldingControls: opts.folding ? 'mouseover' : 'never',
    glyphMargin: false,
    lineDecorationsWidth: opts.folding ? 12 : 0,
    lineNumbersMinChars: opts.lineNumbers === 'off' ? 0 : 3,
  }),
  editorHeight: (size?: unknown) => (size === 'full' ? '100%' : 200),
  normalizeEditorValue: (value: unknown, language?: string) => {
    const raw = value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value, null, 2)
    if (language === 'json' && raw) {
      try {
        return JSON.stringify(JSON.parse(raw), null, 2)
      } catch {
        return raw
      }
    }
    return raw
  },
  registerCustomLang: () => undefined,
  syncEditorPlaceholder: () => undefined,
  syncOverflowHostTheme: () => undefined,
  mountCodeEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string; language?: string }) =>
    createFakeEditorSession(String(opts?.value ?? '')),
  ),
  mountFormEditor: vi.fn(async (_el: HTMLElement, opts: { value?: string; language?: string }) => {
    editorHarness.mountedEditors.push({
      language: String(opts?.language || ''),
      value: String(opts?.value ?? ''),
    })
    return createFakeEditorSession(String(opts?.value ?? ''))
  }),
  mountDiffEditor: vi.fn(async () => createFakeEditorSession('')),
}))

type GenerationMode = UpgradeVariant | 'unsupported'

interface EditorGeneration {
  VamisEditor: unknown
  SharedHostPlugin: typeof import('./contract-upgrade-fixtures').SharedHostPlugin
  createUpgradeFixtureComponent: (typeof import('./contract-upgrade-fixtures'))['createUpgradeFixtureComponent']
  registerRenderer: (typeof import('@maxid-open/vamis-core'))['registerRenderer']
}

async function loadGeneration(
  mode: GenerationMode,
  options: { customProperty?: boolean } = {},
): Promise<EditorGeneration> {
  vi.resetModules()
  vi.doMock('@maxid-open/vamis/contracts', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
    const fixtures = await import('./contract-upgrade-fixtures')
    if (mode === 'unsupported') {
      const base = fixtures.createUpgradeFixtureParts('B')
      const contract = { ...base.contract, protocol: 99 as never }
      const query = actual.createComponentContractQuery([{ contract, locales: base.locales }])
      return {
        ...actual,
        getComponentContract: query.getComponentContract,
        getComponentContractLocales: query.getComponentContractLocales,
      }
    }
    return {
      ...actual,
      ...fixtures.createUpgradeFixtureContracts(mode, actual.createComponentContractQuery, {
        customProperty: options.customProperty,
      }),
    }
  })

  const core = await import('@maxid-open/vamis-core')
  const { default: VamisEditor } = await import('./VamisEditor.vue')
  const fixtures = await import('./contract-upgrade-fixtures')
  const runtimeVariant: UpgradeVariant = mode === 'B' ? 'B' : 'A'
  const fixtureComponent = fixtures.createUpgradeFixtureComponent(runtimeVariant)
  core.registerRenderer({ type: 'action', alias: ['button', 'submit', 'reset'], component: fixtureComponent })
  core.registerRenderer({ type: 'button', component: fixtureComponent })
  return {
    VamisEditor,
    SharedHostPlugin: fixtures.SharedHostPlugin,
    createUpgradeFixtureComponent: fixtures.createUpgradeFixtureComponent,
    registerRenderer: core.registerRenderer,
  }
}

const mountedCleanups: Array<() => void> = []

async function flush(rounds = 5) {
  for (let i = 0; i < rounds; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

function unmountAllEditors() {
  while (mountedCleanups.length) mountedCleanups.pop()?.()
}

afterEach(async () => {
  unmountAllEditors()
  for (let i = 0; i < 3; i += 1) await nextTick()
  document.body.innerHTML = ''
  vi.doUnmock('@maxid-open/vamis/contracts')
})

async function mountEditor(
  gen: EditorGeneration,
  value: SchemaObject,
  vamisEnv: Record<string, unknown>,
  onChange = vi.fn(),
) {
  unmountAllEditors()
  await flush(2)
  const el = document.createElement('div')
  document.body.appendChild(el)
  let exposed: { manager: EditorManager } | null = null
  const app = createApp({
    render: () =>
      h(gen.VamisEditor as never, {
        ref: (instance: unknown) => {
          exposed = instance as { manager: EditorManager } | null
        },
        value: JSON.parse(JSON.stringify(value)),
        plugins: [gen.SharedHostPlugin],
        vamisEnv,
        onChange,
      } as Partial<EditorProps> & Record<string, unknown>),
  })
  app.use(createPinia())
  app.mount(el)
  mountedCleanups.push(() => {
    app.unmount()
    el.remove()
  })
  await flush()
  const manager = () => {
    if (!exposed) throw new Error('VamisEditor instance not exposed')
    return exposed.manager
  }
  return { el, manager, onChange }
}

function labelInput(el: HTMLElement): HTMLInputElement {
  const items = el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-form-item[data-name="label"]')
  expect(items).toHaveLength(1)
  return items[0].querySelector<HTMLInputElement>('input')!
}

async function typeLabel(el: HTMLElement, text: string) {
  const input = labelInput(el)
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

function elQueryAll(el: HTMLElement, selector: string): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(selector))
}

async function switchRightTab(el: HTMLElement, title: string) {
  const candidates =
    title === '属性' ? ['属性', 'Properties'] : title === '外观' ? ['外观', 'Appearance'] : title === '事件' ? ['事件', 'Events'] : [title]
  const button = elQueryAll(el, '.vamis-editor-right-panel button.border-b-2').find(
    (node) => candidates.includes(node.textContent?.trim() || ''),
  )
  expect(button, `right tab ${title}`).toBeTruthy()
  button!.click()
  await flush()
}

function blockSwitchInput(el: HTMLElement): HTMLInputElement {
  const items = el.querySelectorAll<HTMLElement>(
    '.vamis-editor-right-panel .vamis-form-item[data-name="block"]',
  )
  expect(items).toHaveLength(1)
  return items[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
}

describe('contract property readonly + source entry and B->A->B upgrade experiments', () => {
  it('A/B upgrade: B adds only a custom-editor property and bilingual pack; A omits it, B shows one readonly item opening current node source without schema writes', async () => {
    const initial: SchemaObject = {
      type: 'button',
      label: '原按钮文案',
      customLayoutSpec: { preset: 'dense', grid: [2, 4], token: { bg: 'amber-source-token' } },
    }
    const customOption = { customProperty: true }

    const genA = await loadGeneration('A', customOption)
    const onChangeA = vi.fn()
    const editorA = await mountEditor(genA, initial, reactive({ locale: 'zh-CN' }), onChangeA)
    expect(editorA.manager().getPluginProperties('button')?.map((p) => p.name)).toEqual([
      'label',
      'level',
      'size',
      'tooltip',
      'disabledTip',
      'tooltipPlacement',
      'confirmText',
      'confirmTitle',
    ])
    expect(editorA.el.querySelectorAll('[data-contract-readonly][data-field-name="customLayoutSpec"]')).toHaveLength(0)
    expect(editorA.el.textContent).not.toContain('B专用布局参数')
    expect(editorA.el.textContent).not.toContain('customLayoutSpec')
    expect(editorA.manager().value).toEqual(initial)
    expect(editorA.manager().canUndo).toBe(false)
    expect(onChangeA).not.toHaveBeenCalled()

    const genB = await loadGeneration('B', customOption)
    const vamisEnvB = reactive({ locale: 'zh-CN' })
    const onChangeB = vi.fn()
    const editorB = await mountEditor(genB, initial, vamisEnvB, onChangeB)
    expect(editorB.manager().getPluginProperties('button')?.map((p) => p.name)).toEqual([
      'label',
      'level',
      'size',
      'tooltip',
      'disabledTip',
      'tooltipPlacement',
      'confirmText',
      'confirmTitle',
      'block',
      'customLayoutSpec',
    ])

    const readonlyItems = () =>
      elQueryAll(editorB.el, '[data-contract-readonly][data-field-name="customLayoutSpec"]')
    expect(readonlyItems()).toHaveLength(1)
    const readonlyItem = readonlyItems()[0]
    expect(readonlyItem.querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('B专用布局参数')
    expect(readonlyItem.textContent).toContain('暂不支持可视化编辑')
    expect(editorB.el.querySelector('.vamis-form-item[data-name="customLayoutSpec"]')).toBeNull()
    expect(readonlyItem.querySelector('input, textarea, select')).toBeNull()
    expect(editorB.manager().value.customLayoutSpec).toEqual(initial.customLayoutSpec)
    expect(editorB.manager().canUndo).toBe(false)

    await typeLabel(editorB.el, 'B显式改文案')
    const expectedAfterLabelEdit = { ...initial, label: 'B显式改文案' }
    expect(editorB.manager().value).toEqual(expectedAfterLabelEdit)
    expect(editorB.manager().activeNode?.schema.type).toBe('button')
    const activeIdBeforeSource = editorB.manager().activeId

    editorB.el.querySelector<HTMLButtonElement>('button[aria-label="收起左侧面板"]')!.click()
    await flush()
    expect(editorB.el.querySelector('[data-left-panel]')).toBeNull()

    const sourceBtn = readonlyItem.querySelector<HTMLButtonElement>('button[data-open-node-source]')!
    expect(sourceBtn.disabled).toBe(false)
    editorHarness.mountedEditors.length = 0
    sourceBtn.click()
    await flush()

    expect(editorB.el.querySelector('[data-left-panel="source"]')).toBeTruthy()
    expect(editorB.el.querySelector('[data-source-panel]')).toBeTruthy()
    expect(
      editorB.el.querySelector('[data-rail-key="source"]')?.classList.contains('is-active'),
    ).toBe(true)
    expect(editorB.manager().activeId).toBe(activeIdBeforeSource)

    const yamlSessions = editorHarness.mountedEditors.filter((entry) => entry.language === 'yaml')
    expect(yamlSessions.length).toBeGreaterThan(0)
    const sourceDoc = parseYamlText(yamlSessions[yamlSessions.length - 1].value) as SchemaObject
    expect(sourceDoc.type).toBe('button')
    expect(sourceDoc.label).toBe('B显式改文案')
    expect(sourceDoc.customLayoutSpec).toEqual(initial.customLayoutSpec)
    expect(editorB.manager().value).toEqual(expectedAfterLabelEdit)

    const changesBeforeLocale = onChangeB.mock.calls.length
    vamisEnvB.locale = 'en-US'
    await flush()
    expect(readonlyItem.querySelector('.vamis-form-item__label')?.textContent?.trim()).toBe('B Custom Layout Spec')
    expect(readonlyItem.querySelector('button[data-open-node-source]')?.textContent?.trim()).toBe('Open source')
    expect(editorB.manager().value).toEqual(expectedAfterLabelEdit)
    expect(onChangeB.mock.calls.length).toBe(changesBeforeLocale)

    editorB.manager().undo()
    await flush()
    expect(editorB.manager().value).toEqual(initial)
    editorB.manager().redo()
    await flush()
    expect(editorB.manager().value).toEqual(expectedAfterLabelEdit)
    expect(editorB.manager().activeId).toBe(activeIdBeforeSource)
  }, 20000)

  it('B->A->B fidelity: only label edit in A writes that path; block/onEvent/args/unknown enums/themeCss survive; reopen B edits and fires mouseenter once', async () => {
    const initial: SchemaObject = {
      type: 'button',
      label: '保真原始文案',
      block: false,
      level: 'danger',
      size: 'future-xxl',
      title: '原始标题',
      actionType: 'toast',
      msg: '点击默认提示',
      className: 'keep-btn-class',
      themeCss: {
        baseControlClassName: {
          background: 'legacy-theme-grad',
          'font-size': '15px',
          customKey: 'keep-theme-key',
        },
      },
      data: { bizId: 'order-1001', flags: [true, false] },
      onEvent: {
        mouseenter: {
          actions: [
            {
              actionType: 'toast',
              msg: 'enter:${marker}:${bizCode}',
              args: {
                bizCode: 'BIZ-778',
                nested: { tag: 'KEEP-TAG-9', list: [3, 1, 4] },
              },
              data: { mergeKey: 'keep-merge-42' },
            },
          ],
        },
      },
    }
    const initialSnapshot = JSON.parse(JSON.stringify(initial)) as SchemaObject

    const genB1 = await loadGeneration('B')
    const onChangeB1 = vi.fn()
    const b1 = await mountEditor(genB1, initial, reactive({ locale: 'zh-CN' }), onChangeB1)
    expect(b1.manager().value).toEqual(initialSnapshot)
    expect(b1.manager().canUndo).toBe(false)
    expect(blockSwitchInput(b1.el).checked).toBe(false)

    await switchRightTab(b1.el, '事件')
    const enterCardB1 = b1.el.querySelector('[data-event-name="mouseenter"]')
    expect(enterCardB1).toBeTruthy()
    expect(enterCardB1!.querySelector('.vamis-event-item-title')?.textContent?.trim()).toBe('B悬停进入')
    b1.el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    const bMenuNamesB1 = elQueryAll(document.body, '[data-event-option]').map((node) =>
      node.getAttribute('data-event-option'),
    )
    expect(bMenuNamesB1).toEqual(['click', 'mouseenter'])
    b1.el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    expect(b1.manager().value).toEqual(initialSnapshot)
    expect(b1.manager().canUndo).toBe(false)
    const exportedFromB1 = JSON.parse(JSON.stringify(b1.manager().value)) as SchemaObject
    expect(exportedFromB1).toEqual(initialSnapshot)

    const genA = await loadGeneration('A')
    const vamisEnvA = reactive({ locale: 'zh-CN' })
    const onChangeA = vi.fn()
    const editorA = await mountEditor(genA, exportedFromB1, vamisEnvA, onChangeA)
    const mA = editorA.manager
    const activeIdA = mA().activeId
    expect(mA().getPluginProperties('button')?.map((p) => p.name)).toEqual([
      'label',
      'level',
      'size',
      'tooltip',
      'disabledTip',
      'tooltipPlacement',
      'confirmText',
      'confirmTitle',
    ])
    expect(
      editorA.el.querySelectorAll('.vamis-editor-right-panel .vamis-form-item[data-name="block"]'),
    ).toHaveLength(0)
    expect(labelInput(editorA.el).value).toBe('保真原始文案')
    expect(mA().value).toEqual(initialSnapshot)

    await switchRightTab(editorA.el, '事件')
    editorA.el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    const aMenuNames = elQueryAll(document.body, '[data-event-option]').map((node) =>
      node.getAttribute('data-event-option'),
    )
    expect(aMenuNames).not.toContain('mouseenter')
    expect(aMenuNames).toContain('click')
    editorA.el.querySelector<HTMLElement>('[data-add-event]')!.click()
    await flush()
    await switchRightTab(editorA.el, '属性')

    expect(mA().value).toEqual(initialSnapshot)
    expect(mA().canUndo).toBe(false)

    await typeLabel(editorA.el, 'A阶段只改文案')
    const expectedAfterLabel = { ...initialSnapshot, label: 'A阶段只改文案' }
    expect(mA().value).toEqual(expectedAfterLabel)
    expect(mA().activeId).toBe(activeIdA)
    expect(mA().activeNode?.schema.label).toBe('A阶段只改文案')
    expect(onChangeA).toHaveBeenCalled()

    mA().undo()
    await flush()
    expect(mA().value).toEqual(initialSnapshot)
    expect(mA().activeId).toBe(activeIdA)
    mA().redo()
    await flush()
    expect(mA().value).toEqual(expectedAfterLabel)

    const callsAfterExplicitEdits = onChangeA.mock.calls.length
    vamisEnvA.locale = 'en-US'
    await flush()
    await switchRightTab(editorA.el, '外观')
    await switchRightTab(editorA.el, '事件')
    await switchRightTab(editorA.el, '属性')
    expect(labelInput(editorA.el).value).toBe('A阶段只改文案')
    expect(mA().value).toEqual(expectedAfterLabel)
    expect(onChangeA.mock.calls.length).toBe(callsAfterExplicitEdits)

    mA().undo()
    await flush()
    expect(mA().value).toEqual(initialSnapshot)
    mA().redo()
    await flush()
    expect(mA().value).toEqual(expectedAfterLabel)
    expect(mA().activeId).toBe(activeIdA)

    const exportedFromA = JSON.parse(JSON.stringify(mA().value)) as SchemaObject
    expect(exportedFromA).toEqual(expectedAfterLabel)

    const notifyB2 = vi.fn()
    const genB2 = await loadGeneration('B')
    const onChangeB2 = vi.fn()
    const b2 = await mountEditor(
      genB2,
      exportedFromA,
      reactive({ locale: 'zh-CN', notify: notifyB2 }),
      onChangeB2,
    )
    const mB2 = b2.manager
    const activeIdB2 = mB2().activeId
    expect(mB2().value).toEqual(expectedAfterLabel)
    expect(mB2().canUndo).toBe(false)
    expect(labelInput(b2.el).value).toBe('A阶段只改文案')
    expect(blockSwitchInput(b2.el).checked).toBe(false)

    blockSwitchInput(b2.el).click()
    await flush()
    expect(mB2().value).toEqual({ ...expectedAfterLabel, block: true })
    const fixtureBtnB2 = () =>
      b2.el.querySelector<HTMLElement>('[data-editor-canvas] [data-fixture-btn]')!
    expect(fixtureBtnB2().getAttribute('data-block-full')).toBe('true')
    expect(fixtureBtnB2().classList.contains('w-full')).toBe(true)

    mB2().undo()
    await flush()
    expect(mB2().value).toEqual(expectedAfterLabel)
    expect(blockSwitchInput(b2.el).checked).toBe(false)
    expect(fixtureBtnB2().getAttribute('data-block-full')).toBe('false')

    mB2().redo()
    await flush()
    expect(mB2().value).toEqual({ ...expectedAfterLabel, block: true })
    expect(fixtureBtnB2().getAttribute('data-block-full')).toBe('true')

    blockSwitchInput(b2.el).click()
    await flush()
    expect(mB2().value).toEqual(expectedAfterLabel)
    expect(mB2().activeId).toBe(activeIdB2)

    await switchRightTab(b2.el, '外观')
    const levelSingleB2 = b2.el.querySelector(
      '.vamis-editor-right-panel .vamis-form-item[data-name="level"] .vamis-select__single',
    )?.textContent?.trim()
    expect(levelSingleB2).toBe('B危险选项')
    await switchRightTab(b2.el, '事件')
    const enterCardsB2 = b2.el.querySelectorAll('[data-event-name="mouseenter"]')
    expect(enterCardsB2).toHaveLength(1)
    expect(
      enterCardsB2[0].querySelector('.vamis-event-item-title')?.textContent?.trim(),
    ).toBe('B悬停进入')
    expect(mB2().value).toEqual(expectedAfterLabel)

    const beforeMouseenter = JSON.parse(JSON.stringify(mB2().value)) as SchemaObject
    fixtureBtnB2().dispatchEvent(new MouseEvent('mouseenter'))
    const startedAt = Date.now()
    while (notifyB2.mock.calls.length === 0 && Date.now() - startedAt < 2000) {
      await new Promise((resolve) => setTimeout(resolve, 10))
      await nextTick()
    }
    expect(notifyB2).toHaveBeenCalledTimes(1)
    expect(notifyB2.mock.calls[0]?.[1]).toBe('enter:fixture-marker-7:BIZ-778')
    expect(mB2().value).toEqual(beforeMouseenter)
    expect(mB2().value).toEqual(expectedAfterLabel)
    expect(mB2().activeId).toBe(activeIdB2)
  }, 20000)

  it('does not fall back to legacy fake property or event capabilities when component contract protocol is unsupported', async () => {
    const initial: SchemaObject = {
      type: 'button',
      label: '协议过新按钮',
      block: true,
      level: 'danger',
      onEvent: {
        mouseenter: {
          actions: [{ actionType: 'toast', msg: 'keep-unsupported-hover', args: { nested: { code: 'UP-99' } } }],
        },
      },
    }
    const gen = await loadGeneration('unsupported')
    const onChange = vi.fn()
    const editor = await mountEditor(gen, initial, reactive({ locale: 'zh-CN' }), onChange)
    const m = editor.manager

    expect(m().getPluginProperties('button')).toEqual([])
    expect(m().getPluginEvents('button')).toEqual([])
    expect(
      m().getPropertyContractDiagnostics().filter((item) => item.path === 'contract.protocol'),
    ).not.toHaveLength(0)
    expect(
      m().getEventContractDiagnostics().filter((item) => item.path === 'contract.protocol'),
    ).not.toHaveLength(0)

    expect(
      editor.el.querySelectorAll('.vamis-editor-right-panel .vamis-form-item[data-name="block"]'),
    ).toHaveLength(0)
    expect(editor.el.querySelectorAll('[data-contract-readonly][data-field-name="block"]')).toHaveLength(0)

    await switchRightTab(editor.el, '事件')
    const addBtn = editor.el.querySelector<HTMLElement>('[data-add-event]')
    expect(addBtn).toBeTruthy()
    addBtn!.click()
    await flush()
    expect(elQueryAll(document.body, '[data-event-option]')).toHaveLength(0)

    expect(m().value).toEqual(initial)
    expect(m().canUndo).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
  }, 20000)
})
