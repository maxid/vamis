// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import {
  FLEX_CONTRACT,
  FLEX_LOCALES,
  FLEX_STYLES,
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

describe('B-L01 CCP-005 Flex contract style regions and appearance writeback', () => {
  it('declares baseControlClassName style region on real flex root and writes font-size/wrapperCustomStyle via real appearance controls with cleanup and undo/redo', async () => {
    expect(FLEX_STYLES.map((s) => s.className)).toEqual(['baseControlClassName'])
    expect(FLEX_STYLES[0].labelKey).toBe('Flex.style.baseControlClassName')
    expect(FLEX_STYLES[0].states).toEqual(['default', 'hover', 'active'])
    expect(FLEX_STYLES[0].capabilities).toEqual(['font', 'background', 'border', 'radius', 'padding', 'margin'])
    expect(FLEX_STYLES[0].selectors?.[0]).toEqual({ labelKey: 'Flex.style.selector.root', selector: 'root', isRoot: true })

    const raw = buildPanelBody('flex', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-style' && n.className === 'baseControlClassName')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.baseControlClassName'))).toBe(false)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)

    const resolvedStyles = resolveEditorStyles({ type: 'flex' })
    expect(resolvedStyles.source).toBe('contract')
    const sComp = composeStyleContractPanel(raw, resolvedStyles.styles, { type: 'flex', autoCollect: true, enabled: true, strict: false })
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(['baseControlClassName'])

    const built = buildPanelBody('flex', { schema: { type: 'flex', id: 'fs-1' } })!
    const bNodes = allNodes(built)
    expect(bNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)
    expect(bNodes.filter((n) => n.__editorId === 'contract-style:css:baseControlClassName')).toHaveLength(1)
    expect(bNodes.filter((n) => n.name === 'wrapperCustomStyle[root]')).toHaveLength(1)

    const manager = new EditorManager({ autoFocus: true }, { type: 'flex', id: 'fs-1', label: 'Flex' })
    manager.buildPanels()
    manager.getPluginStyles('flex')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)

    const { el, manager: editorManager } = await mountBl01Editor(
      {
        type: 'flex',
        id: 'f-style-1',
        items: [{ type: 'tpl', tpl: 'Flex 样式内容' }],
        wrapperCustomStyle: { '.keep-flex': { color: 'blue' } },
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

    const flexInner = () => el.querySelector<HTMLElement>('[data-editor-canvas] div[style*="flex-direction"]')!
    expect(JSON.stringify(em.schema.themeCss)).toContain('26px')
    expect(flexInner().classList.contains('baseControlClassName-f-style-1')).toBe(true)
    const styleTag = () => document.getElementById('amis-f-style-1') as HTMLStyleElement | null
    expect(styleTag()?.textContent || '').toContain('font-size: 26px')
    expect(styleTag()?.textContent || '').toContain('.baseControlClassName-f-style-1')

    em.undo()
    await flush()
    expect(styleTag()?.textContent || '').not.toContain('font-size: 26px')
    expect(em.schema.themeCss === undefined || !JSON.stringify(em.schema.themeCss).includes('26px')).toBe(true)
    em.redo()
    await flush()
    expect(styleTag()?.textContent || '').toContain('font-size: 26px')

    const rootCssTextarea = el.querySelector<HTMLTextAreaElement>('.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"] textarea[data-field="css-fallback"]')
    expect(rootCssTextarea).toBeTruthy()
    await setTextareaValue(rootCssTextarea!, 'letter-spacing: 4px;')
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({
      root: { 'letter-spacing': '4px' },
      '.keep-flex': { color: 'blue' },
    })
    expect((document.getElementById('amis-wrapperCustomStyle-f-style-1') as HTMLStyleElement | null)?.textContent || '').toContain('letter-spacing: 4px')
    em.undo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toEqual({ '.keep-flex': { color: 'blue' } })
    em.redo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({ root: { 'letter-spacing': '4px' }, '.keep-flex': { color: 'blue' } })
  }, 30000)

  it('switches labels/options/events/style selectors between zh-CN and en-US on one mounted instance and across dual instances without touching schema values, event names or undo stack, and honors host overrides', async () => {
    expect(FLEX_STYLES[0].selectors?.map((s) => s.selector)).toEqual(['root', '.vamis-node'])
    expect(FLEX_LOCALES['zh-CN']['Flex.style.selector.child']).toBe('弹性子节点自定义样式')
    expect(FLEX_LOCALES['en-US']['Flex.style.selector.child']).toBe('Flex child custom CSS')
    expect(validateComponentContractLocales(FLEX_CONTRACT, FLEX_LOCALES)).toEqual([])
    expect(Object.keys(FLEX_LOCALES['zh-CN'])).toEqual(Object.keys(FLEX_LOCALES['en-US']))
    for (const key of Object.keys(FLEX_LOCALES['zh-CN'])) {
      expect(key.startsWith('Flex.runtime.')).toBe(false)
    }

    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(
      { type: 'flex', direction: 'column', items: [{ type: 'tpl', tpl: '业务 Flex 内容' }], onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务点击' }] } } },
      { vamisEnv: vamisEnv1 },
    )
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'flex', direction: 'column', items: [{ type: 'tpl', tpl: 'Second flex biz' }] }, { vamisEnv: vamisEnv2 })
    const m2 = inst2.manager()

    expect(fieldItems(inst1.el, 'direction')[0].textContent).toContain('主轴方向')
    expect(fieldItems(inst1.el, 'direction')[0].textContent).toContain('纵向')
    expect(fieldItems(inst2.el, 'direction')[0].textContent).toContain('Direction')
    expect(fieldItems(inst2.el, 'direction')[0].textContent).toContain('Column')

    await chooseSelectOption(inst1.el, 'justify', '等距分布')
    expect(m1.schema.justify).toBe('space-evenly')
    expect(m1.canUndo).toBe(true)

    vamisEnv1.locale = 'en-US'
    await flush()
    expect(fieldItems(inst1.el, 'direction')[0].textContent).toContain('Direction')
    expect(fieldItems(inst1.el, 'direction')[0].textContent).toContain('Column')
    expect(fieldItems(inst2.el, 'direction')[0].textContent).toContain('Direction')

    await switchRightTab(inst1.el, 'appearance')
    const panelText = inst1.el.querySelector('.vamis-editor-right-panel')!.textContent!
    expect(panelText).toContain('Flex container style')
    expect(panelText).toContain('Root custom CSS')
    expect(panelText).toContain('Flex child custom CSS')
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel textarea[data-field="css-fallback"]')).toHaveLength(2)

    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(inst1.el, 'properties')

    const optsZh = buildPanelBody('flex', { schema: { type: 'flex' }, translate: makeTranslator('zh-CN') })!
    const optLabels = (allNodes(optsZh).find((n) => n.name === 'direction')?.options as Array<{ label: string; value: string }>) || []
    expect(optLabels.map((o) => o.label)).toEqual(['横向', '纵向', '横向反向', '纵向反向'])
    const builtEn = buildPanelBody('flex', { schema: { type: 'flex' }, translate: makeTranslator('en-US') })!
    const allEn = allNodes(builtEn)
    expect((allEn.find((n) => n.name === 'direction')?.options as Array<{ label: string }>).map((o) => o.label)).toEqual([
      'Row',
      'Column',
      'Row reverse',
      'Column reverse',
    ])

    expect(m1.schema.direction).toBe('column')
    expect(m1.schema.justify).toBe('space-evenly')
    expect(cleanNodeSourceValue(m1.schema.items)).toEqual([{ type: 'tpl', tpl: '业务 Flex 内容' }])
    expect(Object.keys(cleanNodeSourceValue(m1.schema.onEvent) as Record<string, unknown>)).toEqual(['click'])
    expect(m1.canUndo).toBe(true)
    expect(m1.schema.direction).toBe('column')
    expect(inst1.el.querySelector('[data-editor-canvas]')!.textContent).toContain('业务 Flex 内容')
    m1.undo()
    await flush()
    expect('justify' in m1.schema).toBe(false)
    expect(m1.schema.direction).toBe('column')
    m1.redo()
    await flush()
    expect(m1.schema.justify).toBe('space-evenly')
    expect(cleanNodeSourceValue(m2.schema.items)).toEqual([{ type: 'tpl', tpl: 'Second flex biz' }])

    vamisEnv2.locale = 'zh-CN'
    await flush()
    expect(fieldItems(inst2.el, 'direction')[0].textContent).toContain('主轴方向')
    expect(fieldItems(inst1.el, 'direction')[0].textContent).toContain('Direction')

    const hostOverride = await mountBl01Editor(
      { type: 'flex', body: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'Flex.property.direction' ? '宿主主轴方向' : makeTranslator('zh-CN')(key, data),
        },
      },
    )
    expect(fieldItems(hostOverride.el, 'direction')[0].textContent).toContain('宿主主轴方向')

    registerLocale('zh-CN', { 'BL01FlexPre.key': '宿主Flex预设' })
    registerLocalePack({ 'zh-CN': { 'BL01FlexPre.key': '内建Flex默认' } })
    expect(makeTranslator('zh-CN')('BL01FlexPre.key')).toBe('宿主Flex预设')
    extendLocale('zh-CN', { 'Flex.property.justify': '宿主Justify覆盖' })
    try {
      expect(makeTranslator('zh-CN')('Flex.property.justify')).toBe('宿主Justify覆盖')
    } finally {
      extendLocale('zh-CN', { 'Flex.property.justify': '主轴对齐' })
    }
    expect(makeTranslator('zh-CN')('Flex.notRealKey')).toBe('Flex.notRealKey')
  }, 30000)
})
