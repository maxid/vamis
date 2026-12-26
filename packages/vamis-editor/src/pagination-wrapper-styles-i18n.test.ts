// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack } from '@maxid-open/vamis-core'
import {
  PAGINATION_WRAPPER_CONTRACT,
  PAGINATION_WRAPPER_LOCALES,
  PAGINATION_WRAPPER_NON_PROPERTY_FIELDS,
  PAGINATION_WRAPPER_PROPERTIES,
  PAGINATION_WRAPPER_RUNTIME_LOCALES,
  PAGINATION_WRAPPER_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { buildPanelBody } from './panel-metadata'
import {
  allPanelNodes,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 pagination-wrapper empty style mounting and metadata i18n', () => {
  it('has zero themeCss controls for unmounted styles and switches group/field/readonly/event labels zh->en->zh with Schema and undo stable plus host locale overrides', async () => {
    expect(PAGINATION_WRAPPER_STYLES).toEqual([])
    expect(PAGINATION_WRAPPER_CONTRACT.styles).toEqual([])
    const propNames = new Set(PAGINATION_WRAPPER_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(PAGINATION_WRAPPER_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)
    for (const required of ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn', 'disabled']) {
      expect(PAGINATION_WRAPPER_NON_PROPERTY_FIELDS[required]).toBeTruthy()
    }
    expect(validateComponentContractLocales(PAGINATION_WRAPPER_CONTRACT, PAGINATION_WRAPPER_LOCALES)).toEqual([])
    expect(Object.keys(PAGINATION_WRAPPER_LOCALES['zh-CN'])).toEqual(Object.keys(PAGINATION_WRAPPER_LOCALES['en-US']))
    expect(PAGINATION_WRAPPER_RUNTIME_LOCALES['zh-CN']['PaginationWrapper.placeholder']).toBe('请配置内容')
    expect(PAGINATION_WRAPPER_LOCALES['zh-CN']['PaginationWrapper.placeholder']).toBe('请配置内容')
    expect('PaginationWrapper.property.perPage' in PAGINATION_WRAPPER_RUNTIME_LOCALES['zh-CN']).toBe(false)

    const built = buildPanelBody('pagination-wrapper', { schema: { type: 'pagination-wrapper' } })!
    expect(allPanelNodes(built).filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(allPanelNodes(built).filter((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle['))).toHaveLength(0)

    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(
      {
        type: 'pagination-wrapper',
        perPage: 2,
        position: 'bottom',
        inputName: 'rows',
        body: [{ type: 'tpl', tpl: '业务行原文' }],
        onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务点击原文' }] } },
      },
      { vamisEnv: vamisEnv1 },
    )
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'pagination-wrapper', body: [] }, { vamisEnv: vamisEnv2 })
    const beforeEditJson = JSON.stringify(m1.value)

    expect(fieldItems(inst1.el, 'perPage')[0].textContent).toContain('每页条数')
    expect(fieldItems(inst1.el, 'position')[0].textContent).toContain('分页位置')
    expect(inst2.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Items per page')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="body"]')!.textContent).toContain('分页内容')

    await setInputValue(inst1.el.querySelector('[data-name="inputName"] input') as HTMLInputElement, 'rowsNext')
    expect(m1.schema.inputName).toBe('rowsNext')
    expect(m1.canUndo).toBe(true)

    vamisEnv1.locale = 'en-US'
    await flush()
    const rightText = () => inst1.el.querySelector('.vamis-editor-right-panel')!.textContent!
    expect(rightText()).toContain('Paging & position')
    expect(rightText()).toContain('Data field mapping')
    expect(rightText()).toContain('Pagination content')
    expect(fieldItems(inst1.el, 'perPage')[0].textContent).toContain('Items per page')
    expect(fieldItems(inst1.el, 'inputName')[0].textContent).toContain('Input field name')
    const readonlyCard = inst1.el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="body"]')!
    expect(readonlyCard.textContent).toContain('Pagination body')
    expect(readonlyCard.textContent).toContain('Visual editing is not supported for this field yet')
    expect(readonlyCard.textContent).toContain('Open source')
    expect(inst2.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Items per page')
    expect(inst1.el.querySelector('.vamis-editor-right-panel')!.textContent).toContain('Items per page')

    await switchRightTab(inst1.el, 'appearance')
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel .vamis-css-code-field')).toHaveLength(0)
    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => [i.name, i.label])).toEqual([
      ['click', 'Click'],
      ['mouseenter', 'Mouse enter'],
      ['mouseleave', 'Mouse leave'],
    ])
    await switchRightTab(inst1.el, 'properties')

    vamisEnv1.locale = 'zh-CN'
    await flush()
    expect(rightText()).toContain('分页与位置')
    expect(fieldItems(inst1.el, 'perPage')[0].textContent).toContain('每页条数')
    expect(m1.schema.inputName).toBe('rowsNext')
    m1.undo()
    await flush()
    expect(m1.schema.inputName).toBe('rows')
    expect(JSON.stringify(m1.value)).toBe(beforeEditJson)

    const hostOverride = await mountBl01Editor(
      { type: 'pagination-wrapper', body: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (k: string, d?: Record<string, unknown>) =>
            k === 'PaginationWrapper.property.perPage' ? '宿主每页标签' : makeTranslator('zh-CN')(k, d),
        },
      },
    )
    expect(fieldItems(hostOverride.el, 'perPage')[0].textContent).toContain('宿主每页标签')

    registerLocale('zh-CN', { 'BL02PwPre.key': '宿主PW预设' })
    registerLocalePack({ 'zh-CN': { 'BL02PwPre.key': '内建PW默认' } })
    expect(makeTranslator('zh-CN')('BL02PwPre.key')).toBe('宿主PW预设')
    extendLocale('zh-CN', { 'PaginationWrapper.property.perPage': '宿主后改每页' })
    expect(makeTranslator('zh-CN')('PaginationWrapper.property.perPage')).toBe('宿主后改每页')
    expect(makeTranslator('zh-CN')('PaginationWrapper.nonexistent.key')).toBe('PaginationWrapper.nonexistent.key')
    extendLocale('zh-CN', { 'PaginationWrapper.property.perPage': '每页条数' })
  }, 30000)
})
