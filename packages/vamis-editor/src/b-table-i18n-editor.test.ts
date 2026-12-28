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

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string, value: string, type: string) {
  const lookup = ns.getComponentContractLocales(type)
  const original = lookup.status === 'found' ? String(lookup.locales[locale]?.[key] ?? '') : ''
  expect(original, key).not.toBe('')
  restorePairs.push({ locale, key, value: original })
  extendLocale(locale, { [key]: value })
}

function fieldLabelOfNode(type: string, locale: 'zh-CN' | 'en-US', field: string) {
  const body = buildPanelBody(type, { translate: makeTranslator(locale) })!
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

describe('B-TABLE editor i18n host priority and same-instance locale switch', () => {
  it('host presets and later extendLocale overrides win over contract locale registration', () => {
    const cases = [
      { type: 'table', field: 'title', event: 'quickEditSubmit', prefix: 'Table' },
      { type: 'table2', field: 'placeholder', event: 'quickSaveSubmitted', prefix: 'Table2' },
      { type: 'table-view', field: 'caption', event: 'mouseleave', prefix: 'TableView' },
    ]
    for (const item of cases) {
      const lookup = ns.getComponentContract(item.type)
      if (lookup.status !== 'found') throw new Error(item.type)
      const prop = lookup.contract.properties!.find((p) => p.name === item.field)!
      const event = lookup.contract.events!.find((e) => e.eventName === item.event)!
      overrideLocale('zh-CN', prop.labelKey, `HOST_PRESET_${item.prefix}`, item.type)
      overrideLocale('zh-CN', event.eventLabel, `HOST_EVENT_${item.prefix}`, item.type)
      expect(fieldLabelOfNode(item.type, 'zh-CN', item.field), item.type).toBe(`HOST_PRESET_${item.prefix}`)
      expect(eventsForType(item.type, makeTranslator('zh-CN')).find((e) => e.name === item.event)?.label).toBe(
        `HOST_EVENT_${item.prefix}`,
      )
      overrideLocale('zh-CN', prop.labelKey, `LATE_HOST_${item.prefix}`, item.type)
      overrideLocale('zh-CN', event.eventLabel, `LATE_EVENT_${item.prefix}`, item.type)
      registerComponentContractLocales(lookup.canonicalType)
      expect(fieldLabelOfNode(item.type, 'zh-CN', item.field), item.type).toBe(`LATE_HOST_${item.prefix}`)
      expect(eventsForType(item.type, makeTranslator('zh-CN')).find((e) => e.name === item.event)?.label).toBe(
        `LATE_EVENT_${item.prefix}`,
      )
      if (item.type !== 'table-view') {
        overrideLocale('zh-CN', `${item.prefix}.column.label`, `HOST_COLUMN_${item.prefix}`, item.type)
        const body = buildPanelBody(item.type, { translate: makeTranslator('zh-CN') })!
        const columnsNode = allPanelNodes(body).find((node) => node.name === 'columns' && node.type === 'list-items-editor')
        const fields = (columnsNode?.fields as Array<{ key: string; labelKey?: string }>) || []
        expect(fields[0]?.labelKey).toBe(`${item.prefix}.column.label`)
        expect((fields[0] as unknown as { label?: string }).label).toBeTruthy()
      }
    }
  })

  it('switches one mounted VamisEditor zh->en->zh for table, table2 and table-view without changing schema, events or undo', async () => {
    const units = [
      {
        type: 'table',
        field: 'title',
        event: 'quickEditSubmit',
        groupKey: 'Table.group.basic',
        columnLabels: ['Column label', 'Field name'],
        initial: {
          type: 'table',
          id: 'i18n-table',
          title: '业务表格标题',
          columns: [{ name: 'id', label: 'ID' }],
          source: '${items}',
        },
      },
      {
        type: 'table2',
        field: 'placeholder',
        event: 'quickSaveSubmitted',
        groupKey: 'Table2.group.layout',
        columnLabels: ['Column label', 'Field name'],
        initial: {
          type: 'table2',
          id: 'i18n-table2',
          title: '业务表格2标题',
          columns: [{ name: 'id', label: 'ID' }],
          source: '${items}',
          placeholder: '业务空态',
        },
      },
      {
        type: 'table-view',
        field: 'caption',
        event: 'mouseleave',
        groupKey: 'TableView.group.caption',
        columnLabels: [],
        initial: {
          type: 'table-view',
          id: 'i18n-table-view',
          caption: '业务表视图标题',
          trs: [{ tds: [{ body: { type: 'tpl', tpl: '单元格' } }] }],
        },
      },
    ]
    for (const unit of units) {
      const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
      const { el, manager } = await mountBl01Editor(unit.initial as never, { vamisEnv })
      const m = manager()
      await switchRightTab(el, 'properties')
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') throw new Error(unit.type)
      const localeLookup = ns.getComponentContractLocales(unit.type)
      if (localeLookup.status !== 'found') throw new Error(unit.type)
      const zh = localeLookup.locales['zh-CN']
      const en = localeLookup.locales['en-US']
      const prop = lookup.contract.properties!.find((p) => p.name === unit.field)!
      const event = lookup.contract.events!.find((e) => e.eventName === unit.event)!
      const schemaBefore = cleanNodeSourceValue(m.schema)
      const activeBefore = m.state.activeId
      const undoBefore = (m as unknown as { undoStack: unknown[] }).undoStack.length
      expect(propLabel(el, unit.field), `${unit.type} zh label`).toBe(zh[prop.labelKey])
      expect(hasGroupTitle(el, zh[unit.groupKey]), `${unit.type} zh group`).toBe(true)
      if (unit.columnLabels.length) {
        expect(columnEditorLabels(el), `${unit.type} zh column labels`).toEqual(['列名', '字段名'])
      }
      vamisEnv.locale = 'en-US'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, unit.field), `${unit.type} en label`).toBe(en[prop.labelKey])
      expect(hasGroupTitle(el, en[unit.groupKey]), `${unit.type} en group`).toBe(true)
      if (unit.columnLabels.length) {
        expect(columnEditorLabels(el), `${unit.type} en column labels`).toEqual(unit.columnLabels)
      }
      await switchRightTab(el, 'events')
      const menu = await openEventMenuNamesAndLabels(el)
      expect(menu.map((node) => node.name), `${unit.type} events`).toEqual(
        lookup.contract.events!.map((item) => item.eventName),
      )
      expect(menu.find((node) => node.name === unit.event)?.label, `${unit.type} event label`).toBe(
        en[event.eventLabel],
      )
      expect(cleanNodeSourceValue(m.schema), `${unit.type} schema`).toEqual(schemaBefore)
      expect(m.state.activeId, `${unit.type} active`).toBe(activeBefore)
      expect((m as unknown as { undoStack: unknown[] }).undoStack.length, `${unit.type} undo`).toBe(undoBefore)

      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, unit.field), `${unit.type} zh restore`).toBe(zh[prop.labelKey])
      expect(hasGroupTitle(el, zh[unit.groupKey]), `${unit.type} zh group restore`).toBe(true)
      if (unit.columnLabels.length) {
        expect(columnEditorLabels(el), `${unit.type} zh column labels restore`).toEqual(['列名', '字段名'])
      }
    }
  }, 180000)
})
