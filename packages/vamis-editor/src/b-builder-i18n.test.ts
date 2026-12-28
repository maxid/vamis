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

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('./b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const restorePairs: Array<{ locale: 'zh-CN' | 'en-US'; key: string; value: string }> = []

afterEach(() => {
  while (restorePairs.length) {
    const item = restorePairs.pop()!
    extendLocale(item.locale, { [item.key]: item.value })
  }
})

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string, value: string) {
  const original = makeTranslator(locale)(key)
  restorePairs.push({ locale, key, value: original === key ? '' : original })
  extendLocale(locale, { [key]: value })
}

function fieldLabelOfNode(locale: 'zh-CN' | 'en-US', type: string, field: string) {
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

const UNITS = [
  {
    type: 'condition-builder',
    prefix: 'ConditionBuilder',
    field: 'showNot',
    event: 'mouseenter',
    propZh: '显示「非」按钮',
    propEn: 'Show NOT toggle',
    groupZh: '条件字段',
    groupEn: 'Condition fields',
    eventZh: '鼠标移入',
    eventEn: 'Mouse enter',
  },
  {
    type: 'json-schema',
    prefix: 'JsonSchema',
    field: 'value',
    event: 'click',
    propZh: '默认值（对象）',
    propEn: 'Default value (object)',
    groupZh: 'Schema 与值',
    groupEn: 'Schema & value',
    eventZh: '点击',
    eventEn: 'Click',
  },
  {
    type: 'json-schema-editor',
    prefix: 'JsonSchemaEditor',
    field: 'definitions',
    event: 'mouseleave',
    propZh: '类型定义模板',
    propEn: 'Type definitions',
    groupZh: '类型选项',
    groupEn: 'Type options',
    eventZh: '鼠标移出',
    eventEn: 'Mouse leave',
  },
] as const

describe('B-Builder editor i18n host priority and same-instance locale switch', () => {
  it('host presets and later extendLocale overrides win over contract locale registration', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') throw new Error(`${unit.type} contract missing`)
      const prop = lookup.contract.properties!.find((item) => item.name === unit.field)!
      const event = lookup.contract.events!.find((item) => item.eventName === unit.event)!
      overrideLocale('zh-CN', prop.labelKey, `HOST_PRESET_${unit.prefix}_PROP`)
      overrideLocale('zh-CN', event.eventLabel, `HOST_PRESET_${unit.prefix}_EVENT`)
      expect(fieldLabelOfNode('zh-CN', unit.type, unit.field)).toBe(`HOST_PRESET_${unit.prefix}_PROP`)
      expect(
        eventsForType(unit.type, makeTranslator('zh-CN')).find((item) => item.name === unit.event)?.label,
      ).toBe(`HOST_PRESET_${unit.prefix}_EVENT`)
      overrideLocale('zh-CN', prop.labelKey, `LATE_HOST_${unit.prefix}_PROP`)
      overrideLocale('zh-CN', event.eventLabel, `LATE_HOST_${unit.prefix}_EVENT`)
      registerComponentContractLocales(unit.type)
      expect(fieldLabelOfNode('zh-CN', unit.type, unit.field)).toBe(`LATE_HOST_${unit.prefix}_PROP`)
      expect(
        eventsForType(unit.type, makeTranslator('zh-CN')).find((item) => item.name === unit.event)?.label,
      ).toBe(`LATE_HOST_${unit.prefix}_EVENT`)
    }
  })

  it('switches one mounted VamisEditor zh->en->zh without changing schema, events or undo', async () => {
    for (const unit of UNITS) {
      const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
      const initial = {
        type: unit.type,
        id: `i18n-${unit.type}`,
        name: 'bizField',
        label: '业务标签不翻译',
        onEvent: { [`custom_${unit.prefix}`]: { actions: [{ actionType: 'toast', msg: 'KEEP' }] } },
      }
      const { el, manager } = await mountBl01Editor(initial as never, { vamisEnv })
      const m = manager()
      await switchRightTab(el, 'properties')
      expect(propLabel(el, unit.field), `${unit.type} zh prop`).toBe(unit.propZh)
      expect(hasGroupTitle(el, unit.groupZh), `${unit.type} zh group`).toBe(true)
      const schemaBefore = cleanNodeSourceValue(m.schema)
      const activeBefore = m.state.activeId
      const undoBefore = (m as unknown as { undoStack: unknown[] }).undoStack.length

      vamisEnv.locale = 'en-US'
      await flush(14)
      expect(propLabel(el, unit.field), `${unit.type} en prop`).toBe(unit.propEn)
      expect(hasGroupTitle(el, unit.groupEn), `${unit.type} en group`).toBe(true)
      await switchRightTab(el, 'events')
      const menuEn = await openEventMenuNamesAndLabels(el)
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') throw new Error(`${unit.type} contract missing`)
      expect(menuEn.map((node) => node.name)).toEqual(lookup.contract.events!.map((event) => event.eventName))
      expect(menuEn.find((node) => node.name === unit.event)?.label).toBe(unit.eventEn)
      const enEvent = eventsForType(unit.type, makeTranslator('en-US')).find((item) => item.name === unit.event)
      expect(enEvent?.description).toBeTruthy()
      expect(enEvent?.description).not.toBe(
        eventsForType(unit.type, makeTranslator('zh-CN')).find((item) => item.name === unit.event)?.description,
      )
      const contractEvent = lookup.contract.events!.find((event) => event.eventName === unit.event)!
      const rawSchema = contractEvent.dataSchema as Array<{
        properties: { context: { properties: { nativeEvent: { title: string } } } }
      }>
      const rawTitle = rawSchema[0].properties.context.properties.nativeEvent.title
      expect(
        (enEvent?.dataSchema as Array<{
          properties: { context: { properties: { nativeEvent: { title: string } } } }
        }>)[0].properties.context.properties.nativeEvent.title,
      ).toBe(makeTranslator('en-US')(rawTitle))
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect(m.state.activeId).toBe(activeBefore)
      expect((m as unknown as { undoStack: unknown[] }).undoStack.length).toBe(undoBefore)

      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, unit.field), `${unit.type} zh prop again`).toBe(unit.propZh)
      expect(hasGroupTitle(el, unit.groupZh), `${unit.type} zh group again`).toBe(true)
      await switchRightTab(el, 'events')
      const menuZh = await openEventMenuNamesAndLabels(el)
      expect(menuZh.find((node) => node.name === unit.event)?.label).toBe(unit.eventZh)
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect(m.state.activeId).toBe(activeBefore)
    }
  }, 180000)
})
