// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import {
  SWITCH_CONTAINER_CONTRACT,
  SWITCH_CONTAINER_LOCALES,
  SWITCH_CONTAINER_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { buildPanelBody } from './panel-metadata'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import {
  fieldInput,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  openReadonlySourceAndParseYaml,
  setInputValue,
  setTextareaValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}

describe('B-L01 CCP-015 SwitchContainer contract style region and appearance writeback', () => {
  it('declares baseControlClassName style region on real root and writes font-size/wrapperCustomStyle via real appearance controls, while items stays complex readonly YAML', async () => {
    expect(SWITCH_CONTAINER_STYLES.map((s) => s.className)).toEqual(['baseControlClassName'])
    expect(SWITCH_CONTAINER_STYLES[0].labelKey).toBe('SwitchContainer.style.baseControlClassName')
    expect(SWITCH_CONTAINER_STYLES[0].states).toEqual(['default', 'hover', 'active'])
    expect(SWITCH_CONTAINER_STYLES[0].capabilities).toEqual(['font', 'background', 'border', 'radius', 'padding', 'margin'])
    expect(SWITCH_CONTAINER_STYLES[0].selectors?.[0]).toEqual({ labelKey: 'SwitchContainer.style.selector.root', selector: 'root', isRoot: true })

    const raw = buildPanelBody('switch-container', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-style' && n.className === 'baseControlClassName')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.baseControlClassName'))).toBe(false)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)

    const resolvedStyles = resolveEditorStyles({ type: 'switch-container' })
    expect(resolvedStyles.source).toBe('contract')
    const sComp = composeStyleContractPanel(raw, resolvedStyles.styles, { type: 'switch-container', autoCollect: true, enabled: true, strict: false })
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(['baseControlClassName'])

    const built = buildPanelBody('switch-container', { schema: { type: 'switch-container', id: 'sc-1' } })!
    const bNodes = allNodes(built)
    expect(bNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)
    expect(bNodes.filter((n) => n.name === 'wrapperCustomStyle[root]')).toHaveLength(1)

    const manager = new EditorManager({ autoFocus: true }, { type: 'switch-container', id: 'sc-1', label: '状态容器' })
    manager.buildPanels()
    manager.getPluginStyles('switch-container')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)

    const items = [
      { title: '状态一', visibleOn: 'step === 1', body: [{ type: 'tpl', tpl: '第一态内容' }] },
      { title: '状态二', visibleOn: 'step === 2', body: [{ type: 'tpl', tpl: '第二态内容' }] },
    ]
    const { el, manager: editorManager } = await mountBl01Editor(
      {
        type: 'switch-container',
        id: 'sc-style-1',
        items,
        wrapperCustomStyle: { '.keep-sc': { color: 'purple' } },
      },
      { vamisEnv: reactive({ locale: 'zh-CN' }) },
    )
    const em = editorManager()
    expect(em.canUndo).toBe(false)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="items"]')).toHaveLength(1)
    const doc = await openReadonlySourceAndParseYaml(el, 'items')
    expect(doc.items).toEqual(items)
    expect(Array.isArray(doc.items)).toBe(true)
    expect(em.canUndo).toBe(false)

    await switchRightTab(el, 'appearance')
    const themeBase = el.querySelector<HTMLElement>('.vamis-editor-right-panel .vamis-theme-base-fields[data-classname="baseControlClassName"]')!
    expect(themeBase).toBeTruthy()
    const fontTrigger = themeBase.querySelector<HTMLElement>('.vamis-font-size-select .vamis-select__input')!
    fontTrigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const option = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find((o) => (o.textContent || '').trim() === '26px')!
    expect(option).toBeTruthy()
    option.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()

    const rootBox = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-switch-container]')!
    expect(JSON.stringify(em.schema.themeCss)).toContain('26px')
    expect(rootBox().classList.contains('baseControlClassName-sc-style-1')).toBe(true)
    const styleTag = () => document.getElementById('amis-sc-style-1') as HTMLStyleElement | null
    expect(styleTag()?.textContent || '').toContain('font-size: 26px')
    expect(styleTag()?.textContent || '').toContain('.baseControlClassName-sc-style-1')
    em.undo()
    await flush()
    expect(styleTag()?.textContent || '').not.toContain('font-size: 26px')
    em.redo()
    await flush()
    expect(styleTag()?.textContent || '').toContain('font-size: 26px')

    const rootCssTextarea = el.querySelector<HTMLTextAreaElement>('.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"] textarea[data-field="css-fallback"]')
    expect(rootCssTextarea).toBeTruthy()
    await setTextareaValue(rootCssTextarea!, 'letter-spacing: 5px;')
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({
      root: { 'letter-spacing': '5px' },
      '.keep-sc': { color: 'purple' },
    })
    em.undo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toEqual({ '.keep-sc': { color: 'purple' } })
    em.redo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({ root: { 'letter-spacing': '5px' }, '.keep-sc': { color: 'purple' } })
  }, 30000)

  it('switches style/selector/property/readonly/event labels on one mounted instance and dual instances without schema or undo changes, with host overrides and fallback', async () => {
    const sels = SWITCH_CONTAINER_STYLES[0].selectors?.map((s) => s.selector) || []
    expect(sels).toEqual(expect.arrayContaining(['root', '.vamis-node']))
    expect(new Set(sels).size).toBe(sels.length)
    expect(SWITCH_CONTAINER_LOCALES['zh-CN']['SwitchContainer.style.selector.child']).toBe('当前状态子节点样式')
    expect(SWITCH_CONTAINER_LOCALES['en-US']['SwitchContainer.style.selector.child']).toBe('Active child custom CSS')
    expect(validateComponentContractLocales(SWITCH_CONTAINER_CONTRACT, SWITCH_CONTAINER_LOCALES)).toEqual([])
    expect(Object.keys(SWITCH_CONTAINER_LOCALES['zh-CN'])).toEqual(Object.keys(SWITCH_CONTAINER_LOCALES['en-US']))
    for (const key of Object.keys(SWITCH_CONTAINER_LOCALES['zh-CN'])) expect(key.startsWith('SwitchContainer.runtime.')).toBe(false)

    const items = [{ title: '业务状态标题', body: [{ type: 'tpl', tpl: '状态业务内容' }] }]
    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(
      { type: 'switch-container', items, onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务' }] } } },
      { vamisEnv: vamisEnv1 },
    )
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'switch-container', items }, { vamisEnv: vamisEnv2 })
    const m2 = inst2.manager()

    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="items"]')!.textContent).toContain('状态列表')
    expect(inst2.el.querySelector('[data-contract-readonly][data-field-name="items"]')!.textContent).toContain('State items')
    await switchRightTab(inst1.el, 'appearance')
    expect(inst1.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('状态容器样式')
    expect(inst1.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('当前状态子节点样式')

    await setInputValue(fieldInput(inst1.el, 'className'), 'sc-i18n-cls')
    expect(m1.schema.className).toBe('sc-i18n-cls')
    expect(m1.canUndo).toBe(true)

    vamisEnv1.locale = 'en-US'
    await flush()
    const panelTextEn = inst1.el.querySelector('.vamis-editor-right-panel')!.textContent!
    expect(panelTextEn).toContain('Switch container style')
    expect(panelTextEn).toContain('Root custom CSS')
    expect(panelTextEn).toContain('Active child custom CSS')
    expect(fieldInput(inst1.el, 'className').value).toBe('sc-i18n-cls')

    await switchRightTab(inst1.el, 'properties')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="items"]')!.textContent).toContain('State items')
    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    expect(m1.schema.className).toBe('sc-i18n-cls')
    expect(cleanNodeSourceValue(m1.schema.items)).toEqual(items)
    expect(Object.keys(cleanNodeSourceValue(m1.schema.onEvent) as Record<string, unknown>)).toEqual(['click'])
    expect(m1.canUndo).toBe(true)
    m1.undo()
    await flush()
    expect('className' in m1.schema).toBe(false)
    expect(cleanNodeSourceValue(m2.schema.items)).toEqual(items)

    vamisEnv2.locale = 'zh-CN'
    await flush()
    expect(inst2.el.querySelector('[data-contract-readonly][data-field-name="items"]')!.textContent).toContain('状态列表')
    await switchRightTab(inst1.el, 'properties')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="items"]')!.textContent).toContain('State items')

    const hostOverride = await mountBl01Editor(
      { type: 'switch-container', items: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'SwitchContainer.property.items' ? '宿主状态列表' : makeTranslator('zh-CN')(key, data),
        },
      },
    )
    expect(hostOverride.el.querySelector('[data-contract-readonly][data-field-name="items"]')!.textContent).toContain('宿主状态列表')

    registerLocale('zh-CN', { 'BL01ScPre.key': '宿主SC预设' })
    registerLocalePack({ 'zh-CN': { 'BL01ScPre.key': '内建SC默认' } })
    expect(makeTranslator('zh-CN')('BL01ScPre.key')).toBe('宿主SC预设')
    extendLocale('zh-CN', { 'SwitchContainer.style.baseControlClassName': '宿主SC样式名' })
    try {
      expect(makeTranslator('zh-CN')('SwitchContainer.style.baseControlClassName')).toBe('宿主SC样式名')
    } finally {
      extendLocale('zh-CN', { 'SwitchContainer.style.baseControlClassName': '状态容器样式' })
    }
    expect(makeTranslator('zh-CN')('SwitchContainer.notRealKey')).toBe('SwitchContainer.notRealKey')
  }, 30000)
})
