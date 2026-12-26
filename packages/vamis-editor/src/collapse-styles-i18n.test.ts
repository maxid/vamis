// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import {
  COLLAPSE_CONTRACT,
  COLLAPSE_LOCALES,
  COLLAPSE_NON_PROPERTY_FIELDS,
  COLLAPSE_PROPERTIES,
  COLLAPSE_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { buildPanelBody } from './panel-metadata'
import {
  allPanelNodes,
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 collapse class fields, fieldset style property and appearance i18n', () => {
  it('adds headingClassName/bodyClassName/enableFieldSetStyle with title/body style groups and zero fake themeCss controls, writing real classes and switching labels zh->en->zh', async () => {
    const three = ['headingClassName', 'bodyClassName', 'enableFieldSetStyle']
    expect(COLLAPSE_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(three))
    const byName = new Map(COLLAPSE_PROPERTIES.map((p) => [p.name, p]))
    expect(byName.get('headingClassName')).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(byName.get('bodyClassName')).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(byName.get('enableFieldSetStyle')).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })
    for (const key of Object.keys(COLLAPSE_NON_PROPERTY_FIELDS)) expect(byName.has(key)).toBe(false)
    expect(COLLAPSE_STYLES).toEqual([])
    expect(validateComponentContractLocales(COLLAPSE_CONTRACT, COLLAPSE_LOCALES)).toEqual([])
    expect('Panel.collapse' in COLLAPSE_LOCALES['zh-CN']).toBe(false)

    const exprBuilt = buildPanelBody('collapse', { schema: { type: 'collapse', enableFieldSetStyle: '${fsEnabled}' } })!
    expect(allPanelNodes(exprBuilt).find((n) => n.__editorContractField === 'enableFieldSetStyle')?.type).toBe('contract-property-readonly')

    const vamisEnv = reactive({ locale: 'zh-CN' })
    const { el, manager } = await mountBl01Editor(
      { type: 'collapse', title: '业务标题不动', body: [{ type: 'tpl', tpl: '正文' }] },
      { vamisEnv },
    )
    const m = manager()
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)

    await switchRightTab(el, 'appearance')
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    expect(fieldItems(el, 'headingClassName')).toHaveLength(1)
    expect(fieldItems(el, 'bodyClassName')).toHaveLength(1)

    await setInputValue(fieldInput(el, 'headingClassName'), 'biz-heading-cls')
    expect(m.schema.headingClassName).toBe('biz-heading-cls')
    expect(el.querySelector('[data-editor-canvas] .vamis-collapse__header')!.classList.contains('biz-heading-cls')).toBe(true)
    m.undo()
    await flush()
    expect('headingClassName' in m.schema).toBe(false)

    await setInputValue(fieldInput(el, 'bodyClassName'), 'biz-body-cls')
    expect(m.schema.bodyClassName).toBe('biz-body-cls')
    expect(el.querySelector('[data-editor-canvas] .vamis-collapse__body')!.classList.contains('biz-body-cls')).toBe(true)

    await switchRightTab(el, 'properties')
    expect(fieldItems(el, 'enableFieldSetStyle')).toHaveLength(1)
    const fsSwitch = fieldItems(el, 'enableFieldSetStyle')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(fsSwitch.checked).toBe(true)
    expect('enableFieldSetStyle' in m.schema).toBe(false)
    await clickSwitch(el, 'enableFieldSetStyle')
    expect(m.schema.enableFieldSetStyle).toBe(false)
    expect(m.schema.bodyClassName).toBe('biz-body-cls')
    m.undo()
    await flush()
    expect('enableFieldSetStyle' in m.schema).toBe(false)

    const jsonBeforeLocale = JSON.stringify(m.value)
    vamisEnv.locale = 'en-US'
    await flush()
    expect(fieldItems(el, 'enableFieldSetStyle')[0].textContent).toContain('FieldSet style')
    await switchRightTab(el, 'appearance')
    const appText = el.querySelector('.vamis-editor-right-panel')!.textContent!
    expect(appText).toContain('Header style')
    expect(appText).toContain('Body style')
    expect(fieldItems(el, 'headingClassName')[0].textContent).toContain('Header class name')
    expect(fieldItems(el, 'bodyClassName')[0].textContent).toContain('Body class name')

    vamisEnv.locale = 'zh-CN'
    await flush()
    expect(el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('标题区样式')
    expect(JSON.stringify(m.value)).toBe(jsonBeforeLocale)
  }, 30000)
})
