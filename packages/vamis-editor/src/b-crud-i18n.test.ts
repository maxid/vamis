// @vitest-environment happy-dom
import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { registerComponentContractLocales } from './event-locale'
import { buildPanelBody } from './panel-metadata'
import { eventsForType } from './event-actions'
import {
  allPanelNodes,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const restorePairs: Array<{ locale: 'zh-CN' | 'en-US'; key: string; value: string }> = []

afterEach(() => {
  while (restorePairs.length) {
    const item = restorePairs.pop()!
    extendLocale(item.locale, { [item.key]: item.value })
  }
})

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string, value: string) {
  const original = String(makeTranslator(locale)(key))
  restorePairs.push({ locale, key, value: original === key ? '' : original })
  extendLocale(locale, { [key]: value })
}

function fieldLabelOfNode(locale: 'zh-CN' | 'en-US', field: string) {
  const body = buildPanelBody('crud', { translate: makeTranslator(locale) })!
  return allPanelNodes(body).find((node) => node.__editorContractField === field)?.label
}

function propLabel(el: HTMLElement, name: string) {
  const candidates = el.querySelectorAll<HTMLElement>(
    '.vamis-editor-right-panel .vamis-form-item, .vamis-editor-right-panel [data-contract-readonly][data-field-name]',
  )
  const item = Array.from(candidates).find(
    (node) => node.getAttribute('data-name') === name || node.getAttribute('data-field-name') === name,
  )
  return (
    item?.querySelector('.vamis-form-item__label-text')?.textContent?.trim() ||
    item?.querySelector('.vamis-form-item__label')?.textContent?.trim() ||
    ''
  )
}

function hasGroupTitle(el: HTMLElement, text: string) {
  return Array.from(
    el.querySelectorAll<HTMLElement>(
      '.vamis-editor-right-panel .vamis-collapse__header, .vamis-editor-right-panel [class*="collapse"] [class*="title"]',
    ),
  ).some((node) => (node.textContent || '').trim().includes(text))
}

function columnEditorLabels(el: HTMLElement): string[] {
  return Array.from(el.querySelectorAll<HTMLElement>('.vamis-editor-right-panel .vamis-list-items-editor__field-label')).map(
    (node) => (node.textContent || '').trim(),
  )
}

describe('B-CRUD editor i18n host priority and same-instance locale switch', () => {
  it('host presets and later extendLocale overrides win over contract locale registration', () => {
    const lookup = ns.getComponentContract('crud')
    if (lookup.status !== 'found') throw new Error('crud contract missing')
    const prop = lookup.contract.properties!.find((item) => item.name === 'title')!
    const event = lookup.contract.events!.find((item) => item.eventName === 'selectedChange')!
    overrideLocale('zh-CN', prop.labelKey, 'HOST_PRESET_CRUD_TITLE')
    overrideLocale('zh-CN', event.eventLabel, 'HOST_EVENT_CRUD')
    expect(fieldLabelOfNode('zh-CN', 'title')).toBe('HOST_PRESET_CRUD_TITLE')
    expect(eventsForType('crud', makeTranslator('zh-CN')).find((item) => item.name === 'selectedChange')?.label).toBe(
      'HOST_EVENT_CRUD',
    )
    overrideLocale('zh-CN', prop.labelKey, 'LATE_HOST_CRUD_TITLE')
    overrideLocale('zh-CN', event.eventLabel, 'LATE_EVENT_CRUD')
    registerComponentContractLocales('crud')
    expect(fieldLabelOfNode('zh-CN', 'title')).toBe('LATE_HOST_CRUD_TITLE')
    expect(eventsForType('crud', makeTranslator('zh-CN')).find((item) => item.name === 'selectedChange')?.label).toBe(
      'LATE_EVENT_CRUD',
    )
    overrideLocale('zh-CN', 'CRUD.column.label', 'HOST_COLUMN_CRUD')
    const body = buildPanelBody('crud', { translate: makeTranslator('zh-CN') })!
    const columnsNode = allPanelNodes(body).find((node) => node.name === 'columns' && node.type === 'list-items-editor')
    const fields = (columnsNode?.fields as Array<{ key: string; label?: string; labelKey?: string }>) || []
    expect(fields[0]?.labelKey).toBe('CRUD.column.label')
    expect(fields[0]?.label).toBeTruthy()
  })

  it('switches one mounted VamisEditor zh->en->zh for crud without changing schema, events or undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const initial = {
      type: 'crud',
      id: 'i18n-crud',
      title: '业务CRUD标题',
      columns: [{ name: 'id', label: 'ID' }],
      source: '${items}',
      onEvent: { selectedChange: { actions: [{ actionType: 'toast', msg: '变了' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial as never, { vamisEnv })
    const m = manager()
    await switchRightTab(el, 'general')
    const lookup = ns.getComponentContract('crud')
    if (lookup.status !== 'found') throw new Error('crud contract missing')
    const localeLookup = ns.getComponentContractLocales('crud')
    if (localeLookup.status !== 'found') throw new Error('crud locale missing')
    const zh = localeLookup.locales['zh-CN']
    const en = localeLookup.locales['en-US']
    const schemaBefore = cleanNodeSourceValue(m.schema)
    const activeBefore = m.state.activeId
    const undoBefore = (m as unknown as { undoStack: unknown[] }).undoStack.length

    expect(propLabel(el, 'title')).toBe('标题')
    expect(hasGroupTitle(el, '常用设置')).toBe(true)
    expect(columnEditorLabels(el)).toEqual(['列名', '字段名'])
    await switchRightTab(el, 'api')
    expect(propLabel(el, 'api')).toBe('数据拉取接口')

    vamisEnv.locale = 'en-US'
    await flush(14)
    await switchRightTab(el, 'general')
    expect(propLabel(el, 'title')).toBe('Title')
    expect(hasGroupTitle(el, 'Common settings')).toBe(true)
    expect(columnEditorLabels(el)).toEqual(['Column label', 'Field name'])
    await switchRightTab(el, 'api')
    expect(propLabel(el, 'api')).toBe('Fetch API')
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((node) => node.name)).toEqual(lookup.contract.events!.map((item) => item.eventName))
    expect(menu.find((node) => node.name === 'selectedChange')?.label).toBe(en['CRUD.event.selectedChange'])
    expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
    expect(m.state.activeId).toBe(activeBefore)
    expect((m as unknown as { undoStack: unknown[] }).undoStack.length).toBe(undoBefore)

    vamisEnv.locale = 'zh-CN'
    await flush(14)
    await switchRightTab(el, 'general')
    expect(propLabel(el, 'title')).toBe(zh['CRUD.property.title'])
    expect(hasGroupTitle(el, '常用设置')).toBe(true)
    expect(columnEditorLabels(el)).toEqual(['列名', '字段名'])
    await switchRightTab(el, 'events')
    const menuZh = await openEventMenuNamesAndLabels(el)
    expect(menuZh.find((node) => node.name === 'quickSaveSucc')?.label).toBe('快速保存成功')
  }, 180000)
})
