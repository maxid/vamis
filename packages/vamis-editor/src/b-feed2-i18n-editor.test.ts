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

const restorePairs: Array<{ locale: 'zh-CN' | 'en-US'; key: string; value: string }> = []

afterEach(() => {
  while (restorePairs.length) {
    const item = restorePairs.pop()!
    extendLocale(item.locale, { [item.key]: item.value })
  }
})

function overrideLocale(locale: 'zh-CN' | 'en-US', key: string, value: string, type = key.split('.')[0].toLowerCase()) {
  const lookup = ns.getComponentContractLocales(type)
  const original =
    lookup.status === 'found' ? String(lookup.locales[locale]?.[key] ?? '') : ''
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

describe('B-Feed2 editor i18n host priority, alias and same-instance locale switch', () => {
  it('host preset and subsequent extendLocale overrides win over cover:false contract registration', () => {
    const cases = [
      { type: 'audio', field: 'src', event: 'click', prefix: 'Audio' },
      { type: 'tasks', field: 'items', event: 'click', prefix: 'Tasks' },
      { type: 'web-component', field: 'tag', event: 'change', prefix: 'WebComponent' },
      { type: 'vamis', field: 'value', event: 'click', prefix: 'VamisEmbed' },
      { type: 'amis', field: 'value', event: 'click', prefix: 'VamisEmbed' },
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
      const enProp = lookup.contract.properties!.find((p) => p.name === item.field)!
      const enLookup = ns.getComponentContractLocales(item.type)
      if (enLookup.status !== 'found') throw new Error(`${item.type} locales`)
      expect(fieldLabelOfNode(item.type, 'en-US', item.field), `${item.type} en`).toBe(
        String(enLookup.locales['en-US'][enProp.labelKey] ?? ''),
      )
    }
  })

  it('switches one mounted VamisEditor zh->en->zh across audio/tasks/web-component/vamis and the amis alias', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body: SchemaObject[] = [
      { type: 'audio', id: 'feed2-i18n-audio', src: '/a.mp3', autoPlay: false },
      {
        type: 'tasks',
        id: 'feed2-i18n-tasks',
        items: [{ label: '任务甲', key: 'a', status: 4 }],
        btnText: '启动',
      },
      { type: 'web-component', id: 'feed2-i18n-wc', tag: 'web-component-demo' },
      { type: 'vamis', id: 'feed2-i18n-vamis', value: { type: 'tpl', tpl: '内嵌' } },
      { type: 'amis', id: 'feed2-i18n-amis', value: { type: 'tpl', tpl: '别名内嵌' } },
    ]
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body }, { vamisEnv })
    const m = manager()
    const cases = [
      { type: 'audio', contractType: 'audio', index: 0, field: 'src', groupKey: 'Audio.group.source', event: 'click', events: ['click', 'mouseenter', 'mouseleave'] },
      { type: 'tasks', contractType: 'tasks', index: 1, field: 'items', groupKey: 'Tasks.group.data', event: 'click', events: ['click', 'mouseenter', 'mouseleave'] },
      { type: 'web-component', contractType: 'web-component', index: 2, field: 'tag', groupKey: 'WebComponent.group.basic', event: 'change', events: ['click', 'mouseenter', 'mouseleave', 'change'] },
      { type: 'vamis', contractType: 'vamis', index: 3, field: 'value', groupKey: 'VamisEmbed.group.content', event: 'click', events: ['click', 'mouseenter', 'mouseleave'] },
      { type: 'amis', contractType: 'vamis', index: 4, field: 'value', groupKey: 'VamisEmbed.group.content', event: 'click', events: ['click', 'mouseenter', 'mouseleave'] },
    ]
    for (const item of cases) {
      const schemaBody = m.schema.body as SchemaObject[]
      m.setActiveId(String(schemaBody[item.index].$$id || ''))
      await flush(8)
      await switchRightTab(el, 'properties')
      const lookup = ns.getComponentContract(item.contractType)
      if (lookup.status !== 'found') throw new Error(item.contractType)
      const localeLookup = ns.getComponentContractLocales(item.contractType)
      if (localeLookup.status !== 'found') throw new Error(item.contractType)
      const zh = localeLookup.locales['zh-CN']
      const en = localeLookup.locales['en-US']
      const prop = lookup.contract.properties!.find((p) => p.name === item.field)!
      const event = lookup.contract.events!.find((e) => e.eventName === item.event)!
      const schemaBefore = cleanNodeSourceValue(m.schema)
      const activeBefore = m.state.activeId
      const undoBefore = (m as unknown as { undoStack: SchemaObject[] }).undoStack.length
      expect(propLabel(el, item.field), `${item.type} zh label`).toBe(zh[prop.labelKey])
      expect(hasGroupTitle(el, zh[item.groupKey]), `${item.type} zh group`).toBe(true)
      vamisEnv.locale = 'en-US'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, item.field), `${item.type} en label`).toBe(en[prop.labelKey])
      expect(hasGroupTitle(el, en[item.groupKey]), `${item.type} en group`).toBe(true)
      await switchRightTab(el, 'events')
      const menu = await openEventMenuNamesAndLabels(el)
      expect(menu.map((node) => node.name), `${item.type} events`).toEqual(item.events)
      expect(menu.find((node) => node.name === item.event)?.label, `${item.type} event label`).toBe(
        en[event.eventLabel],
      )
      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, item.field), `${item.type} zh restore`).toBe(zh[prop.labelKey])
      expect(cleanNodeSourceValue(m.schema), `${item.type} schema`).toEqual(schemaBefore)
      expect(m.state.activeId, `${item.type} active`).toBe(activeBefore)
      expect((m as unknown as { undoStack: SchemaObject[] }).undoStack.length, `${item.type} undo`).toBe(undoBefore)
    }
  }, 180000)
})
