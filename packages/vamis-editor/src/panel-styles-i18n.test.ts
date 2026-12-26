// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import {
  PANEL_CONTRACT,
  PANEL_LOCALES,
  PANEL_NON_PROPERTY_FIELDS,
  PANEL_PROPERTIES,
  PANEL_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { buildPanelBody } from './panel-metadata'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import {
  chooseSelectOption,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  setTextareaValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const STYLE_CNS = ['baseControlClassName', 'headerControlClassName', 'bodyControlClassName', 'titleControlClassName', 'footerControlClassName']
const FIVE_STATES = ['default', 'hover', 'active', 'focused', 'disabled']
const SIX_CAPS = ['font', 'background', 'border', 'radius', 'padding', 'margin']
const TEN_CLASS_PROPS = [
  'headerClassName',
  'bodyClassName',
  'footerClassName',
  'footerWrapClassName',
  'actionsClassName',
  'headerControlClassName',
  'bodyControlClassName',
  'headerTitleControlClassName',
  'actionsControlClassName',
  'panelClassName',
]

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

describe('B-L01 CCP-011 Panel 5 style regions and region class contract layout', () => {
  it('declares only the 5 real useCustomStyle regions with 5 states and replaces handwritten themeCss/class lists, verifying build/Manager uniqueness and real appearance controls', async () => {
    expect(PANEL_STYLES.map((s) => s.className)).toEqual(STYLE_CNS)
    for (const s of PANEL_STYLES) {
      expect(s.states).toEqual(FIVE_STATES)
      expect(s.capabilities).toEqual(SIX_CAPS)
    }
    expect(PANEL_STYLES.map((s) => s.selectors?.map((sel) => sel.selector))).toEqual([
      ['root', '.vamis-node'],
      ['.vamis-panel-heading'],
      ['.vamis-panel-body'],
      ['h3'],
      ['.vamis-panel-footer'],
    ])
    expect(PANEL_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(TEN_CLASS_PROPS))
    for (const name of TEN_CLASS_PROPS) {
      expect(PANEL_PROPERTIES.find((p) => p.name === name)).toMatchObject({ valueType: 'string', edit: 'auto' })
    }
    const propNames = new Set(PANEL_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(PANEL_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)

    const raw = buildPanelBody('panel', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const cn of STYLE_CNS) {
      expect(rawNodes.filter((n) => n.type === 'contract-style' && n.className === cn)).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(rawNodes.some((n) => typeof n.name === 'string' && (n.name.startsWith('themeCss.') || n.name.startsWith('wrapperCustomStyle')))).toBe(false)
    for (const prop of PANEL_PROPERTIES) {
      if (prop.name === 'headerControlClassName') {
        expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === prop.name)).toHaveLength(0)
      } else {
        expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === prop.name), prop.name).toHaveLength(1)
      }
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === prop.name)).toEqual([])
    }

    const propsRes = resolveEditorProperties({ type: 'panel' })
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'panel', autoCollect: true, enabled: true, strict: false })
    const styleRes = resolveEditorStyles({ type: 'panel' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'panel', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(STYLE_CNS)

    const built = buildPanelBody('panel', { schema: { type: 'panel', id: 'ps-1' } })!
    const bNodes = allNodes(built)
    for (const prop of PANEL_PROPERTIES) {
      expect(bNodes.filter((n) => n.__editorContractField === prop.name), prop.name).toHaveLength(1)
    }
    for (const prop of PANEL_PROPERTIES.filter((p) => p.edit === 'auto')) {
      expect(bNodes.filter((n) => n.name === prop.name), `auto ${prop.name}`).toHaveLength(1)
    }
    expect(bNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(5)
    expect(bNodes.filter((n) => n.type === 'css-code-editor')).toHaveLength(6)
    const expectedCssNames = [
      'wrapperCustomStyle[root]',
      'wrapperCustomStyle[.vamis-node]',
      'wrapperCustomStyle[.vamis-panel-heading]',
      'wrapperCustomStyle[.vamis-panel-body]',
      'wrapperCustomStyle[h3]',
      'wrapperCustomStyle[.vamis-panel-footer]',
    ]
    for (const cssName of expectedCssNames) {
      expect(bNodes.filter((n) => n.name === cssName), cssName).toHaveLength(1)
    }

    const manager = new EditorManager({ autoFocus: true }, { type: 'panel', id: 'ps-1', label: '面板', title: '标题', footer: ['确定'] })
    manager.buildPanels()
    manager.getPluginProperties('panel')
    manager.getPluginStyles('panel')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = allNodes(mBody)
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(mNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(5)
    for (const prop of PANEL_PROPERTIES) {
      expect(mNodes.filter((n) => n.__editorContractField === prop.name), `manager ${prop.name}`).toHaveLength(1)
    }
    expect(manager.getPluginStyles('panel')?.map((s) => s.className)).toEqual(STYLE_CNS)

    const { el, manager: editorManager } = await mountBl01Editor(
      {
        type: 'panel',
        id: 'p-style-1',
        title: '样式面板标题',
        footer: [{ type: 'tpl', tpl: '底部内容文字' }],
        actions: ['保存'],
        wrapperCustomStyle: { '.keep-panel': { color: 'red' } },
      },
      { vamisEnv: reactive({ locale: 'zh-CN' }) },
    )
    const em = editorManager()
    expect(em.canUndo).toBe(false)
    await switchRightTab(el, 'appearance')
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(5)

    const setFontSize = async (cn: string, sizeLabel: string) => {
      const base = el.querySelector<HTMLElement>(`.vamis-editor-right-panel .vamis-theme-base-fields[data-classname="${cn}"]`)!
      expect(base).toBeTruthy()
      base.querySelector<HTMLElement>('.vamis-font-size-select .vamis-select__input')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      await flush()
      const opt = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find((o) => (o.textContent || '').trim() === sizeLabel)!
      expect(opt, `font option ${sizeLabel}`).toBeTruthy()
      opt.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      await flush()
    }
    const panelStyleTag = () => document.getElementById('amis-p-style-1') as HTMLStyleElement | null

    await setFontSize('bodyControlClassName', '26px')
    expect(em.schema.themeCss).toMatchObject({ bodyControlClassName: expect.any(Object) })
    expect(el.querySelector('[data-editor-canvas] [data-vamis-panel-body]')!.classList.contains('bodyControlClassName-p-style-1')).toBe(true)
    expect(panelStyleTag()?.textContent || '').toContain('bodyControlClassName-p-style-1')
    expect(panelStyleTag()?.textContent || '').toContain('font-size: 26px')
    em.undo()
    await flush()
    expect(panelStyleTag()?.textContent || '').not.toContain('font-size: 26px')
    em.redo()
    await flush()
    expect(panelStyleTag()?.textContent || '').toContain('font-size: 26px')

    await setFontSize('titleControlClassName', '28px')
    expect(el.querySelector('[data-editor-canvas] [data-vamis-panel-title]')!.classList.contains('titleControlClassName-p-style-1')).toBe(true)
    expect(panelStyleTag()?.textContent || '').toContain('titleControlClassName-p-style-1')
    expect(panelStyleTag()?.textContent || '').toContain('font-size: 28px')

    await chooseSelectOption(el, 'panelClassName', '主色')
    expect(em.schema.panelClassName).toBe('Panel--primary')
    const panelBox = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel]')!
    expect(panelBox().classList.contains('Panel--primary')).toBe(true)
    expect(panelBox().classList.contains('Panel--default')).toBe(false)
    em.undo()
    await flush()
    expect('panelClassName' in em.schema).toBe(false)
    expect(panelBox().classList.contains('Panel--default')).toBe(true)

    await setInputValue(fieldInput(el, 'headerTitleControlClassName'), 'my-title-author-cls')
    const h3 = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-title]')!
    expect(h3().classList.contains('my-title-author-cls')).toBe(true)
    expect(cleanNodeSourceValue(em.schema.themeCss)).toMatchObject({ titleControlClassName: expect.any(Object) })
    em.undo()
    await flush()
    expect('headerTitleControlClassName' in em.schema).toBe(false)
    expect(h3().classList.contains('my-title-author-cls')).toBe(false)

    const headingEl = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-heading]')!
    expect(headingEl().classList.contains('vamis-panel-heading')).toBe(true)
    await setInputValue(fieldInput(el, 'headerClassName'), 'my-header-author-cls')
    expect(headingEl().classList.contains('my-header-author-cls')).toBe(true)
    expect(headingEl().classList.contains('vamis-panel-heading')).toBe(false)
    em.undo()
    await flush()
    expect('headerClassName' in em.schema).toBe(false)
    expect(headingEl().classList.contains('vamis-panel-heading')).toBe(true)

    const rootCssTextarea = el.querySelector<HTMLTextAreaElement>('.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"] textarea[data-field="css-fallback"]')
    expect(rootCssTextarea).toBeTruthy()
    await setTextareaValue(rootCssTextarea!, 'letter-spacing: 3px;')
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toEqual({
      '.keep-panel': { color: 'red' },
      root: { 'letter-spacing': '3px' },
    })
    const wrapTag = document.getElementById('amis-wrapperCustomStyle-p-style-1') as HTMLStyleElement | null
    expect(wrapTag?.textContent || '').toContain('letter-spacing: 3px')
    em.undo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toEqual({ '.keep-panel': { color: 'red' } })
    em.redo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({ root: { 'letter-spacing': '3px' }, '.keep-panel': { color: 'red' } })
    expect(fieldItems(el, 'panelClassName')).toHaveLength(1)
  }, 30000)

  it('adds mobileUI property and switches Panel field/option/event/style/selector/state labels on zh->en->zh and dual instances without Schema or undo changes, with host overrides', async () => {
    expect(PANEL_PROPERTIES.find((p) => p.name === 'mobileUI')).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(PANEL_PROPERTIES.find((p) => p.name === 'mobileUI')?.defaultValue).toBeUndefined()
    expect(PANEL_LOCALES['zh-CN']['Panel.property.mobileUI']).toBe('移动端模式')
    expect(PANEL_LOCALES['en-US']['Panel.property.mobileUI']).toBe('Mobile UI')
    expect(validateComponentContractLocales(PANEL_CONTRACT, PANEL_LOCALES)).toEqual([])
    expect(Object.keys(PANEL_LOCALES['zh-CN'])).toEqual(Object.keys(PANEL_LOCALES['en-US']))
    for (const key of Object.keys(PANEL_LOCALES['zh-CN'])) {
      expect(key).not.toBe('Panel.collapse')
      expect(key.startsWith('Panel.runtime.')).toBe(false)
    }

    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(
      {
        type: 'panel',
        id: 'p-i18n-1',
        title: '业务标题保留',
        collapsible: true,
        footer: [{ type: 'tpl', tpl: '业务底部' }],
        body: [{ type: 'tpl', tpl: '正文内容' }],
        onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务点击' }] } },
      },
      { vamisEnv: vamisEnv1 },
    )
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'panel', title: 'Second biz panel', body: [{ type: 'tpl', tpl: 'Biz 2' }] }, { vamisEnv: vamisEnv2 })
    const m2 = inst2.manager()

    expect(fieldItems(inst1.el, 'title')[0].textContent).toContain('面板标题')
    expect(fieldItems(inst1.el, 'mobileUI')).toHaveLength(1)
    expect(fieldItems(inst1.el, 'mobileUI')[0].textContent).toContain('移动端模式')
    expect(fieldItems(inst2.el, 'title')[0].textContent).toContain('Panel title')
    expect(fieldItems(inst2.el, 'mobileUI')[0].textContent).toContain('Mobile UI')

    await setInputValue(fieldInput(inst1.el, 'title'), '业务新标题')
    expect(m1.schema.title).toBe('业务新标题')
    expect(m1.canUndo).toBe(true)

    vamisEnv1.locale = 'en-US'
    await flush()
    expect(fieldItems(inst1.el, 'title')[0].textContent).toContain('Panel title')
    expect(fieldItems(inst1.el, 'mobileUI')[0].textContent).toContain('Mobile UI')
    expect(fieldItems(inst1.el, 'subFormMode')[0].textContent).toContain('Form mode')
    expect(inst1.el.querySelector('[data-editor-canvas] [data-vamis-panel-arrow-wrap]')?.getAttribute('aria-label')).toBe('Collapse')

    await switchRightTab(inst1.el, 'appearance')
    const appEnText = inst1.el.querySelector('.vamis-editor-right-panel')!.textContent!
    for (const expected of ['Base style', 'Header region style', 'Body region style', 'Title text style', 'Footer region style', 'Header region class', 'CSS classes']) {
      expect(appEnText).toContain(expected)
    }
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(5)
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel .vamis-css-code-field')).toHaveLength(6)
    await chooseSelectOption(inst1.el, 'panelClassName', 'Primary')
    expect(m1.schema.panelClassName).toBe('Panel--primary')

    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(inst1.el, 'properties')

    vamisEnv1.locale = 'zh-CN'
    await flush()
    expect(fieldItems(inst1.el, 'title')[0].textContent).toContain('面板标题')
    expect(fieldItems(inst1.el, 'mobileUI')[0].textContent).toContain('移动端模式')
    await switchRightTab(inst1.el, 'appearance')
    expect(fieldItems(inst1.el, 'panelClassName')[0].textContent).toContain('面板色档')
    await switchRightTab(inst1.el, 'properties')
    expect(inst1.el.querySelector('[data-editor-canvas] [data-vamis-panel-arrow-wrap]')?.getAttribute('aria-label')).toBe('折叠')

    const builtEn = buildPanelBody('panel', { schema: { type: 'panel' }, translate: makeTranslator('en-US') })!
    const fieldsEn = allNodes(builtEn).filter((n) => n.type === 'theme-base-fields')
    expect(fieldsEn).toHaveLength(5)
    expect((fieldsEn[0].stateOptions as Array<{ label: string; value: string }>).map((o) => o.value)).toEqual(FIVE_STATES)
    expect((fieldsEn[0].stateOptions as Array<{ label: string }>)[0].label).toBe('Default')
    expect(fieldsEn[0].stateLabel).toBe('State')

    expect(m1.schema.title).toBe('业务新标题')
    expect(m1.schema.panelClassName).toBe('Panel--primary')
    expect(cleanNodeSourceValue(m1.schema.body)).toEqual([{ type: 'tpl', tpl: '正文内容' }])
    expect(Object.keys(cleanNodeSourceValue(m1.schema.onEvent) as Record<string, unknown>)).toEqual(['click'])
    expect(m1.canUndo).toBe(true)
    expect(inst1.el.querySelector('[data-editor-canvas] [data-vamis-panel-title]')!.textContent).toContain('业务新标题')
    m1.undo()
    await flush()
    expect('panelClassName' in m1.schema).toBe(false)
    expect(m1.schema.title).toBe('业务新标题')
    m1.undo()
    await flush()
    expect(m1.schema.title).toBe('业务标题保留')
    expect(cleanNodeSourceValue(m2.schema.body)).toEqual([{ type: 'tpl', tpl: 'Biz 2' }])

    vamisEnv2.locale = 'zh-CN'
    await flush()
    expect(fieldItems(inst2.el, 'title')[0].textContent).toContain('面板标题')
    expect(fieldItems(inst1.el, 'title')[0].textContent).toContain('面板标题')
    vamisEnv1.locale = 'en-US'
    await flush()
    expect(fieldItems(inst1.el, 'title')[0].textContent).toContain('Panel title')
    expect(fieldItems(inst2.el, 'title')[0].textContent).toContain('面板标题')

    const hostOverride = await mountBl01Editor(
      { type: 'panel', title: '原业务', body: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'Panel.property.title' ? '宿主标题标签' : makeTranslator('zh-CN')(key, data),
        },
      },
    )
    expect(fieldItems(hostOverride.el, 'title')[0].textContent).toContain('宿主标题标签')

    registerLocale('zh-CN', { 'BL01PanelPre.key': '宿主Panel预设' })
    registerLocalePack({ 'zh-CN': { 'BL01PanelPre.key': '内建Panel默认' } })
    expect(makeTranslator('zh-CN')('BL01PanelPre.key')).toBe('宿主Panel预设')
    extendLocale('zh-CN', { 'Panel.property.mobileUI': '宿主MobileUI' })
    try {
      expect(makeTranslator('zh-CN')('Panel.property.mobileUI')).toBe('宿主MobileUI')
    } finally {
      extendLocale('zh-CN', { 'Panel.property.mobileUI': '移动端模式' })
    }
    expect(makeTranslator('zh-CN')('Panel.notRealKey')).toBe('Panel.notRealKey')
  }, 30000)
})
