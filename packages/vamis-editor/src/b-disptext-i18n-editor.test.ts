// @vitest-environment happy-dom
import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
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

const HOST = ['click', 'mouseenter', 'mouseleave']

interface Sample {
  type: string
  canonical: string
  pascal: string
  sampleField: string
  groupKey: string
  sampleEvent: string
  events: readonly string[]
}

const SAMPLES: readonly Sample[] = [
  { type: 'code', canonical: 'code', pascal: 'Code', sampleField: 'language', groupKey: 'Code.group.basic', sampleEvent: 'click', events: HOST },
  { type: 'date', canonical: 'date', pascal: 'Date', sampleField: 'format', groupKey: 'Date.group.format', sampleEvent: 'click', events: HOST },
  { type: 'datetime', canonical: 'datetime', pascal: 'Datetime', sampleField: 'format', groupKey: 'Datetime.group.format', sampleEvent: 'click', events: HOST },
  { type: 'time', canonical: 'time', pascal: 'Time', sampleField: 'format', groupKey: 'Time.group.format', sampleEvent: 'click', events: HOST },
  { type: 'month', canonical: 'month', pascal: 'Month', sampleField: 'format', groupKey: 'Month.group.format', sampleEvent: 'click', events: HOST },
  { type: 'tpl', canonical: 'tpl', pascal: 'Tpl', sampleField: 'maxLine', groupKey: 'Tpl.group.content', sampleEvent: 'click', events: HOST },
  { type: 'json', canonical: 'json', pascal: 'Json', sampleField: 'levelExpand', groupKey: 'Json.group.display', sampleEvent: 'click', events: HOST },
  { type: 'link', canonical: 'link', pascal: 'Link', sampleField: 'href', groupKey: 'Link.group.content', sampleEvent: 'click', events: HOST },
  { type: 'mapping', canonical: 'mapping', pascal: 'Mapping', sampleField: 'valueField', groupKey: 'Mapping.group.mapping', sampleEvent: 'click', events: HOST },
  { type: 'markdown', canonical: 'markdown', pascal: 'Markdown', sampleField: 'name', groupKey: 'Markdown.group.content', sampleEvent: 'click', events: HOST },
  { type: 'remark', canonical: 'remark', pascal: 'Remark', sampleField: 'label', groupKey: 'Remark.group.content', sampleEvent: 'click', events: HOST },
  { type: 'search-box', canonical: 'search-box', pascal: 'SearchBox', sampleField: 'placeholder', groupKey: 'SearchBox.group.basic', sampleEvent: 'search', events: ['search', 'change', 'focus', 'blur', ...HOST] },
  { type: 'html', canonical: 'tpl', pascal: 'Tpl', sampleField: 'maxLine', groupKey: 'Tpl.group.content', sampleEvent: 'click', events: HOST },
]

const CANONICAL_SAMPLES = SAMPLES.filter((sample) => sample.type !== 'html')

afterEach(() => {
  for (const sample of CANONICAL_SAMPLES) {
    const lookup = ns.getComponentContractLocales(sample.type)
    if (lookup.status !== 'found') continue
    extendLocale('zh-CN', lookup.locales['zh-CN'])
    extendLocale('en-US', lookup.locales['en-US'])
  }
})

const findLabel = (body: SchemaObject[], fieldName: string) =>
  allPanelNodes(body).find(
    (node) =>
      node.__editorContractField === fieldName ||
      (node.name === fieldName && node.type !== 'collapse'),
  )?.label

describe('B-DispText editor i18n host priority and same-instance locale switch', () => {
  it('host preset and subsequent extendLocale overrides win over cover:false contract registration', () => {
    for (const sample of CANONICAL_SAMPLES) {
      const lookup = ns.getComponentContract(sample.canonical)
      if (lookup.status !== 'found') throw new Error(`missing ${sample.type}`)
      const prop = lookup.contract.properties!.find((item) => item.name === sample.sampleField)!
      const event = lookup.contract.events!.find((item) => item.eventName === sample.sampleEvent)!
      const zhKey = prop.labelKey
      const eventKey = event.eventLabel
      extendLocale('zh-CN', { [zhKey]: `HOST_PRESET_${sample.pascal}`, [eventKey]: `HOST_EVENT_${sample.pascal}` })
      expect(findLabel(buildPanelBody(sample.type, { translate: makeTranslator('zh-CN') })!, sample.sampleField)).toBe(
        `HOST_PRESET_${sample.pascal}`,
      )
      expect(
        eventsForType(sample.type, makeTranslator('zh-CN')).find((item) => item.name === sample.sampleEvent)?.label,
      ).toBe(`HOST_EVENT_${sample.pascal}`)
      extendLocale('zh-CN', { [zhKey]: `LATE_HOST_${sample.pascal}`, [eventKey]: `LATE_EVENT_${sample.pascal}` })
      registerComponentContractLocales(sample.type)
      expect(findLabel(buildPanelBody(sample.type, { translate: makeTranslator('zh-CN') })!, sample.sampleField)).toBe(
        `LATE_HOST_${sample.pascal}`,
      )
      expect(
        eventsForType(sample.type, makeTranslator('zh-CN')).find((item) => item.name === sample.sampleEvent)?.label,
      ).toBe(`LATE_EVENT_${sample.pascal}`)
    }
  })

  it('translates option labels through the same translator for enum fields', () => {
    const zh = allPanelNodes(buildPanelBody('code', { translate: makeTranslator('zh-CN') })!)
    const en = allPanelNodes(buildPanelBody('code', { translate: makeTranslator('en-US') })!)
    const options = (nodes: SchemaObject[]) =>
      nodes.find((node) => node.__editorContractField === 'editorTheme')?.options?.map((option: any) => option.label)
    expect(options(zh)).toEqual(['浅色', '深色', '高对比度'])
    expect(options(en)).toEqual(['Light', 'Dark', 'High contrast'])
  })

  it('switches one mounted VamisEditor zh->en->zh across all 12 canonicals + html alias without changing Schema or undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body = SAMPLES.map((sample, index) => ({
      type: sample.type,
      name: `display_${index}`,
      ...(sample.type === 'tpl' || sample.type === 'html'
        ? { tpl: 'Hi ${name}' }
        : sample.type === 'code'
          ? { value: 'const x = 1' }
          : sample.type === 'markdown'
            ? { value: '# title' }
            : sample.type === 'search-box'
              ? { placeholder: '业务占位' }
              : {}),
      onEvent: {
        [sample.sampleEvent]: { actions: [{ actionType: 'toast', msg: `KEEP_DISPLAY_${index}` }] },
      },
    }))
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body }, { vamisEnv })
    const m = manager()

    for (let i = 0; i < SAMPLES.length; i += 1) {
      const sample = SAMPLES[i]
      m.setActiveId(String((m.schema.body as SchemaObject[])[i].$$id || ''))
      await flush(6)
      await switchRightTab(el, 'properties')

      const propLabelOf = (name: string) => {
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
      const groupTitle = (title: string) =>
        Array.from(
          el.querySelectorAll<HTMLElement>(
            '.vamis-editor-right-panel .vamis-collapse__header, .vamis-editor-right-panel [class*="collapse"] [class*="title"]',
          ),
        )
          .map((node) => node.textContent?.trim() || '')
          .find((text) => text.includes(title)) || ''

      const localeOf = (locale: 'zh-CN' | 'en-US') => {
        const loc = ns.getComponentContractLocales(sample.type)
        if (loc.status !== 'found') throw new Error(`missing locales ${sample.type}`)
        return loc.locales[locale]
      }
      const lookup = ns.getComponentContract(sample.type)
      if (lookup.status !== 'found') throw new Error(`missing contract ${sample.type}`)
      const sampleProp = lookup.contract.properties!.find((prop) => prop.name === sample.sampleField)!
      const sampleEvent = lookup.contract.events!.find((event) => event.eventName === sample.sampleEvent)!
      const zhLoc = localeOf('zh-CN')
      const enLoc = localeOf('en-US')

      const zhLabel = propLabelOf(sample.sampleField)
      expect(zhLabel, `${sample.type} zh field label`).toBe(zhLoc[sampleProp.labelKey])
      expect(groupTitle(zhLoc[sample.groupKey]), `${sample.type} zh group`).toContain(zhLoc[sample.groupKey])
      const schemaBefore = cleanNodeSourceValue(m.schema)
      const undoBefore = (m as unknown as { undoStack: SchemaObject[] }).undoStack.length
      const activeBefore = m.state.activeId

      vamisEnv.locale = 'en-US'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabelOf(sample.sampleField), `${sample.type} en field label`).toBe(enLoc[sampleProp.labelKey])
      expect(propLabelOf(sample.sampleField)).not.toBe(zhLabel)
      expect(groupTitle(enLoc[sample.groupKey]), `${sample.type} en group`).toContain(enLoc[sample.groupKey])

      await switchRightTab(el, 'events')
      const menu = await openEventMenuNamesAndLabels(el)
      expect(menu.map((item) => item.name), `${sample.type} en event names`).toEqual([...sample.events])
      expect(menu.find((item) => item.name === sample.sampleEvent)?.label).toBe(enLoc[sampleEvent.eventLabel])

      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabelOf(sample.sampleField)).toBe(zhLabel)
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect((m as unknown as { undoStack: SchemaObject[] }).undoStack.length).toBe(undoBefore)
      expect(m.state.activeId).toBe(activeBefore)
      expect(
        Object.keys(
          (((m.schema.body as SchemaObject[])[i].onEvent as Record<string, unknown>) || {}),
        ).filter((key) => !key.startsWith('$$')),
      ).toEqual([sample.sampleEvent])
    }
  }, 300000)
})
