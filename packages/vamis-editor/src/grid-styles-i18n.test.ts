// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import {
  GRID_CONTRACT,
  GRID_LOCALES,
  GRID_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { buildPanelBody } from './panel-metadata'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import {
  chooseSelectOption,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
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

describe('B-L01 CCP-006 Grid root style contract and appearance writeback', () => {
  it('declares only root baseControlClassName style region (column themeCss stays nested) and writes font-size/wrapperCustomStyle via real controls with undo/redo', async () => {
    expect(GRID_STYLES.map((s) => s.className)).toEqual(['baseControlClassName'])
    expect(GRID_STYLES[0].labelKey).toBe('Grid.style.baseControlClassName')
    expect(GRID_STYLES[0].states).toEqual(['default', 'hover', 'active'])
    expect(GRID_STYLES[0].capabilities).toEqual(['font', 'background', 'border', 'radius', 'padding', 'margin'])
    expect(GRID_STYLES[0].selectors?.[0]).toEqual({ labelKey: 'Grid.style.selector.root', selector: 'root', isRoot: true })

    const resolvedStyles = resolveEditorStyles({ type: 'grid' })
    expect(resolvedStyles.source).toBe('contract')
    expect(resolvedStyles.styles).toHaveLength(1)

    const raw = buildPanelBody('grid', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-style' && n.className === 'baseControlClassName')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.baseControlClassName'))).toBe(false)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)

    const sComp = composeStyleContractPanel(raw, resolvedStyles.styles, { type: 'grid', autoCollect: true, enabled: true, strict: false })
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(['baseControlClassName'])

    const built = buildPanelBody('grid', { schema: { type: 'grid', id: 'gs-1' } })!
    const bNodes = allNodes(built)
    expect(bNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)
    expect(bNodes.filter((n) => n.name === 'wrapperCustomStyle[root]')).toHaveLength(1)

    const manager = new EditorManager({ autoFocus: true }, { type: 'grid', id: 'gs-1', label: '分栏', columns: [{ body: [] }] })
    manager.buildPanels()
    manager.getPluginStyles('grid')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)

    const { el, manager: editorManager } = await mountBl01Editor(
      {
        type: 'grid',
        id: 'g-style-1',
        columns: [{ body: [{ type: 'tpl', tpl: 'Grid 样式列' }] }],
        wrapperCustomStyle: { '.keep-grid': { color: 'green' } },
      },
      { vamisEnv: reactive({ locale: 'zh-CN' }) },
    )
    const em = editorManager()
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

    const gridRoot = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-grid]')!
    expect(JSON.stringify(em.schema.themeCss)).toContain('26px')
    expect(gridRoot().classList.contains('baseControlClassName-g-style-1')).toBe(true)
    const styleTag = () => document.getElementById('amis-g-style-1') as HTMLStyleElement | null
    expect(styleTag()?.textContent || '').toContain('font-size: 26px')
    expect(styleTag()?.textContent || '').toContain('.baseControlClassName-g-style-1')

    em.undo()
    await flush()
    expect(styleTag()?.textContent || '').not.toContain('font-size: 26px')
    em.redo()
    await flush()
    expect(styleTag()?.textContent || '').toContain('font-size: 26px')

    const rootCssTextarea = el.querySelector<HTMLTextAreaElement>('.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"] textarea[data-field="css-fallback"]')
    expect(rootCssTextarea).toBeTruthy()
    await setTextareaValue(rootCssTextarea!, 'letter-spacing: 6px;')
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({
      root: { 'letter-spacing': '6px' },
      '.keep-grid': { color: 'green' },
    })
    expect((document.getElementById('amis-wrapperCustomStyle-g-style-1') as HTMLStyleElement | null)?.textContent || '').toContain('letter-spacing: 6px')
    em.undo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toEqual({ '.keep-grid': { color: 'green' } })
    em.redo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({ root: { 'letter-spacing': '6px' }, '.keep-grid': { color: 'green' } })
  }, 30000)

  it('switches grid labels/options/events/style selectors on one mounted instance and across dual instances without schema/event/undo pollution and honors host overrides', async () => {
    expect(GRID_STYLES[0].selectors?.map((s) => s.selector)).toEqual(['root', '.vamis-node'])
    expect(GRID_LOCALES['zh-CN']['Grid.style.selector.child']).toBe('栅格子内容自定义样式')
    expect(GRID_LOCALES['en-US']['Grid.style.selector.child']).toBe('Grid child custom CSS')
    expect(validateComponentContractLocales(GRID_CONTRACT, GRID_LOCALES)).toEqual([])
    expect(Object.keys(GRID_LOCALES['zh-CN'])).toEqual(Object.keys(GRID_LOCALES['en-US']))
    for (const key of Object.keys(GRID_LOCALES['zh-CN'])) expect(key.startsWith('Grid.runtime.')).toBe(false)

    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(
      { type: 'grid', gap: 'sm', columns: [{ body: [{ type: 'tpl', tpl: '栅格业务甲' }] }], onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务' }] } } },
      { vamisEnv: vamisEnv1 },
    )
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'grid', gap: 'sm', columns: [{ body: [{ type: 'tpl', tpl: 'Grid biz 2' }] }] }, { vamisEnv: vamisEnv2 })
    const m2 = inst2.manager()

    expect(fieldItems(inst1.el, 'gap')[0].textContent).toContain('水平间距')
    expect(fieldItems(inst1.el, 'gap')[0].textContent).toContain('小')
    expect(fieldItems(inst2.el, 'gap')[0].textContent).toContain('Gap')
    expect(fieldItems(inst2.el, 'gap')[0].textContent).toContain('Small')

    await chooseSelectOption(inst1.el, 'align', '两端对齐')
    expect(m1.schema.align).toBe('between')
    expect(m1.canUndo).toBe(true)

    vamisEnv1.locale = 'en-US'
    await flush()
    expect(fieldItems(inst1.el, 'gap')[0].textContent).toContain('Small')
    expect(fieldItems(inst1.el, 'align')[0].textContent).toContain('Horizontal align')
    expect(fieldItems(inst1.el, 'align')[0].textContent).toContain('Space between')

    await switchRightTab(inst1.el, 'appearance')
    const panelText = inst1.el.querySelector('.vamis-editor-right-panel')!.textContent!
    expect(panelText).toContain('Grid container style')
    expect(panelText).toContain('Root custom CSS')
    expect(panelText).toContain('Grid child custom CSS')
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel textarea[data-field="css-fallback"]')).toHaveLength(2)

    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(inst1.el, 'properties')

    expect(m1.schema.gap).toBe('sm')
    expect(m1.schema.align).toBe('between')
    expect(cleanNodeSourceValue(m1.schema.columns)).toEqual([{ body: [{ type: 'tpl', tpl: '栅格业务甲' }] }])
    expect(Object.keys(cleanNodeSourceValue(m1.schema.onEvent) as Record<string, unknown>)).toEqual(['click'])
    expect(m1.canUndo).toBe(true)
    expect(inst1.el.querySelector('[data-editor-canvas]')!.textContent).toContain('栅格业务甲')
    m1.undo()
    await flush()
    expect('align' in m1.schema).toBe(false)
    expect(m1.schema.gap).toBe('sm')
    m1.redo()
    await flush()
    expect(m1.schema.align).toBe('between')
    expect(cleanNodeSourceValue(m2.schema.columns)).toEqual([{ body: [{ type: 'tpl', tpl: 'Grid biz 2' }] }])

    vamisEnv2.locale = 'zh-CN'
    await flush()
    expect(fieldItems(inst2.el, 'gap')[0].textContent).toContain('水平间距')
    expect(fieldItems(inst1.el, 'gap')[0].textContent).toContain('Gap')

    const hostOverride = await mountBl01Editor(
      { type: 'grid', columns: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'Grid.property.gap' ? '宿主栅格间距' : makeTranslator('zh-CN')(key, data),
        },
      },
    )
    expect(fieldItems(hostOverride.el, 'gap')[0].textContent).toContain('宿主栅格间距')

    registerLocale('zh-CN', { 'BL01GridPre.key': '宿主Grid预设' })
    registerLocalePack({ 'zh-CN': { 'BL01GridPre.key': '内建Grid默认' } })
    expect(makeTranslator('zh-CN')('BL01GridPre.key')).toBe('宿主Grid预设')
    extendLocale('zh-CN', { 'Grid.property.gap': '宿主Gap覆盖' })
    try {
      expect(makeTranslator('zh-CN')('Grid.property.gap')).toBe('宿主Gap覆盖')
    } finally {
      extendLocale('zh-CN', { 'Grid.property.gap': '水平间距' })
    }
    expect(makeTranslator('zh-CN')('Grid.notRealKey')).toBe('Grid.notRealKey')
  }, 30000)
})
