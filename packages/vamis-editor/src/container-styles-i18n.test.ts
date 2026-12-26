// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import {
  CONTAINER_CONTRACT,
  CONTAINER_LOCALES,
  CONTAINER_PROPERTIES,
  CONTAINER_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { buildPanelBody } from './panel-metadata'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import {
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

describe('B-L01 CCP-002 Container contract style regions and appearance writeback', () => {
  it('declares real baseControlClassName style region, replaces handwritten themeCss/class controls, writes font size and wrapperCustomStyle via real appearance controls with undo/redo', async () => {
    expect(CONTAINER_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['wrapperComponent', 'body', 'bodyClassName']))
    expect(CONTAINER_STYLES.map((s) => s.className)).toEqual(['baseControlClassName'])
    expect(CONTAINER_STYLES[0].labelKey).toBe('Container.style.baseControlClassName')
    expect(CONTAINER_STYLES[0].states).toEqual(['default', 'hover', 'active'])
    expect(CONTAINER_STYLES[0].capabilities).toEqual(['font', 'background', 'border', 'radius', 'padding', 'margin'])
    expect(CONTAINER_STYLES[0].selectors?.[0]).toEqual({
      labelKey: 'Container.style.selector.root',
      selector: 'root',
      isRoot: true,
    })
    const selKeys = CONTAINER_STYLES[0].selectors?.map((s) => s.selector) || []
    expect(new Set(selKeys).size).toBe(selKeys.length)

    const raw = buildPanelBody('container', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-style' && n.className === 'baseControlClassName')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.baseControlClassName'))).toBe(false)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'bodyClassName')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === 'bodyClassName')).toHaveLength(0)

    const resolvedStyles = resolveEditorStyles({ type: 'container' })
    expect(resolvedStyles.source).toBe('contract')
    const sComp = composeStyleContractPanel(raw, resolvedStyles.styles, { type: 'container', autoCollect: true, enabled: true, strict: false })
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(['baseControlClassName'])

    const built = buildPanelBody('container', { schema: { type: 'container', id: 'cs-1' } })!
    const bNodes = allNodes(built)
    expect(bNodes.filter((n) => n.__editorId === 'contract-style:base:baseControlClassName')).toHaveLength(1)
    expect(bNodes.filter((n) => n.__editorId === 'contract-style:css:baseControlClassName')).toHaveLength(1)
    expect(bNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)
    const rootCssField = bNodes.filter((n) => n.name === 'wrapperCustomStyle[root]')
    expect(rootCssField).toHaveLength(1)
    expect(rootCssField[0].selector).toBe('root')

    const manager = new EditorManager({ autoFocus: true }, { type: 'container', id: 'cs-1', label: '容器' })
    manager.buildPanels()
    manager.getPluginStyles('container')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.type === 'theme-base-fields' && n.classname === 'baseControlClassName')).toHaveLength(1)
    expect(manager.getPluginStyles('container')?.map((s) => s.className)).toEqual(['baseControlClassName'])

    const { el, manager: editorManager } = await mountBl01Editor(
      {
        type: 'container',
        id: 'c-style-1',
        body: [{ type: 'tpl', tpl: '样式内容' }],
        wrapperCustomStyle: { '.keep-unknown': { color: 'red' } },
      },
      { vamisEnv: reactive({ locale: 'zh-CN' }) },
    )
    const em = editorManager()
    expect(em.canUndo).toBe(false)
    await switchRightTab(el, 'appearance')

    const themeBase = el.querySelector<HTMLElement>('.vamis-editor-right-panel .vamis-theme-base-fields[data-classname="baseControlClassName"]')!
    expect(themeBase).toBeTruthy()
    const fontTrigger = themeBase.querySelector<HTMLElement>('.vamis-font-size-select .vamis-select__input')!
    expect(fontTrigger).toBeTruthy()
    fontTrigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const option = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find((o) => (o.textContent || '').trim() === '26px')!
    expect(option).toBeTruthy()
    option.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()

    expect(JSON.stringify(em.schema.themeCss)).toContain('26px')
    const bodyBox = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-container-body')!
    expect(bodyBox().classList.contains('baseControlClassName-c-style-1')).toBe(true)
    const styleTag = () => document.getElementById('amis-c-style-1') as HTMLStyleElement | null
    expect(styleTag()?.textContent || '').toContain('font-size: 26px')
    expect(styleTag()?.textContent || '').toContain('.baseControlClassName-c-style-1')
    const fontStateSnapshot = JSON.stringify(cleanNodeSourceValue(em.schema.themeCss))

    em.undo()
    await flush()
    expect(JSON.stringify(cleanNodeSourceValue(em.schema.themeCss || {}))).not.toContain('26px')
    expect(styleTag()?.textContent || '').not.toContain('font-size: 26px')
    em.redo()
    await flush()
    expect(JSON.stringify(cleanNodeSourceValue(em.schema.themeCss))).toBe(fontStateSnapshot)
    expect(styleTag()?.textContent || '').toContain('font-size: 26px')

    await setInputValue(fieldInput(el, 'bodyClassName'), 'my-body-cls')
    expect(em.schema.bodyClassName).toBe('my-body-cls')
    expect(bodyBox().classList.contains('my-body-cls')).toBe(true)
    expect(bodyBox().classList.contains('vamis-container-body')).toBe(true)
    em.undo()
    await flush()
    expect('bodyClassName' in em.schema).toBe(false)
    expect(bodyBox().classList.contains('my-body-cls')).toBe(false)
    em.redo()
    await flush()
    expect(em.schema.bodyClassName).toBe('my-body-cls')

    const rootCssTextarea = el.querySelector<HTMLTextAreaElement>('.vamis-editor-right-panel .vamis-css-code-field[data-name="wrapperCustomStyle[root]"] textarea[data-field="css-fallback"]')
    expect(rootCssTextarea).toBeTruthy()
    await setTextareaValue(rootCssTextarea!, 'letter-spacing: 5px;')
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({
      root: { 'letter-spacing': '5px' },
      '.keep-unknown': { color: 'red' },
    })
    const wrapTag = document.getElementById('amis-wrapperCustomStyle-c-style-1') as HTMLStyleElement | null
    expect(wrapTag?.textContent || '').toContain('letter-spacing: 5px')
    em.undo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toEqual({ '.keep-unknown': { color: 'red' } })
    em.redo()
    await flush()
    expect(cleanNodeSourceValue(em.schema.wrapperCustomStyle)).toMatchObject({
      root: { 'letter-spacing': '5px' },
      '.keep-unknown': { color: 'red' },
    })
    expect(fieldItems(el, 'bodyClassName')).toHaveLength(1)
  }, 30000)

  it('switches field/option/event/style/selector/readonly labels on one mounted instance and keeps dual instances isolated, business data and undo intact, with host translate and locale overrides', async () => {
    expect(CONTAINER_STYLES[0].selectors?.map((s) => s.selector)).toEqual(['root', '.vamis-node'])
    expect(CONTAINER_LOCALES['zh-CN']['Container.style.selector.child']).toBe('子内容自定义样式')
    expect(CONTAINER_LOCALES['en-US']['Container.style.selector.child']).toBe('Child content custom CSS')
    expect(validateComponentContractLocales(CONTAINER_CONTRACT, CONTAINER_LOCALES)).toEqual([])
    expect(Object.keys(CONTAINER_LOCALES['zh-CN'])).toEqual(Object.keys(CONTAINER_LOCALES['en-US']))
    for (const key of Object.keys(CONTAINER_LOCALES['zh-CN'])) {
      expect(key.startsWith('Container.runtime.')).toBe(false)
      expect(CONTAINER_LOCALES['zh-CN'][key].trim()).toBeTruthy()
      expect(CONTAINER_LOCALES['en-US'][key].trim()).toBeTruthy()
    }

    const baseSchema: SchemaObject = {
      type: 'container',
      id: 'c-i18n-1',
      wrapperComponent: 'section',
      body: [{ type: 'tpl', tpl: '业务内容勿译' }],
      onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务点击' }] } },
    }
    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(baseSchema, { vamisEnv: vamisEnv1 })
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'container', body: [{ type: 'tpl', tpl: 'Second biz' }] }, { vamisEnv: vamisEnv2 })
    const m2 = inst2.manager()

    expect(inst1.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('容器标签')
    expect(inst2.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Wrapper tag')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="body"]')!.textContent).toContain('容器内容')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="body"]')!.textContent).toContain('暂不支持可视化编辑')

    await setInputValue(fieldInput(inst1.el, 'wrapperComponent'), 'article')
    expect(m1.schema.wrapperComponent).toBe('article')
    expect(m1.canUndo).toBe(true)

    vamisEnv1.locale = 'en-US'
    await flush()
    expect(inst1.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Wrapper tag')
    expect(fieldInput(inst1.el, 'wrapperComponent').value).toBe('article')
    expect(inst2.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Wrapper tag')

    await switchRightTab(inst1.el, 'appearance')
    expect(inst1.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Content box style')
    const cssLabels = Array.from(inst1.el.querySelectorAll('.vamis-editor-right-panel [data-panel-control="css-code-editor"]')).map((n) => n.textContent || '')
    expect(inst1.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('CSS classes')
    expect(cssLabels.some((t) => t.includes('Root custom CSS'))).toBe(true)
    expect(cssLabels.some((t) => t.includes('Child content custom CSS'))).toBe(true)
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel textarea[data-field="css-fallback"]')).toHaveLength(2)

    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(inst1.el, 'properties')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="body"]')!.textContent).toContain('Visual editing is not supported for this field yet')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="body"]')!.textContent).toContain('Open source')

    expect(m1.schema.wrapperComponent).toBe('article')
    expect(cleanNodeSourceValue(m1.schema.body)).toEqual(baseSchema.body)
    expect(cleanNodeSourceValue(m1.schema.onEvent)).toEqual(baseSchema.onEvent)
    expect(m1.canUndo).toBe(true)
    expect(cleanNodeSourceValue(m2.schema.body)).toEqual([{ type: 'tpl', tpl: 'Second biz' }])

    vamisEnv2.locale = 'zh-CN'
    await flush()
    expect(inst2.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('容器标签')
    expect(inst1.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Wrapper tag')

    m1.undo()
    await flush()
    expect(m1.schema.wrapperComponent).toBe('section')
    m1.redo()
    await flush()
    expect(m1.schema.wrapperComponent).toBe('article')

    const hostTranslateEditor = await mountBl01Editor(
      { type: 'container', body: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'Container.property.wrapperComponent' ? '宿主覆盖容器标签' : makeTranslator('zh-CN')(key, data),
        },
      },
    )
    expect(hostTranslateEditor.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('宿主覆盖容器标签')

    registerLocale('zh-CN', { 'BL01Pre.key': '宿主预设值' })
    registerLocalePack({ 'zh-CN': { 'BL01Pre.key': '内建默认值' } })
    expect(makeTranslator('zh-CN')('BL01Pre.key')).toBe('宿主预设值')
    extendLocale('zh-CN', { 'Container.style.selector.root': '宿主后改根样式' })
    try {
      expect(makeTranslator('zh-CN')('Container.style.selector.root')).toBe('宿主后改根样式')
    } finally {
      extendLocale('zh-CN', { 'Container.style.selector.root': '根容器自定义样式' })
    }
    expect(makeTranslator('zh-CN')('Container.notARealLocaleKey')).toBe('Container.notARealLocaleKey')
  }, 30000)
})
