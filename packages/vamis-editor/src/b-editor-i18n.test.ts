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
  fieldItems,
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
  const original = String(makeTranslator(locale)(key))
  restorePairs.push({ locale, key, value: original === key ? '' : original })
  extendLocale(locale, { [key]: value })
}

function fieldLabelOfNode(locale: 'zh-CN' | 'en-US', type: string, field: string) {
  const body = buildPanelBody(type, { translate: makeTranslator(locale) })!
  return allPanelNodes(body).find((node) => node.__editorContractField === field)?.label
}

function optionLabelsOfNode(locale: 'zh-CN' | 'en-US', type: string, field: string): string[] {
  const body = buildPanelBody(type, { translate: makeTranslator(locale) })!
  const node = allPanelNodes(body).find((item) => item.__editorContractField === field)
  return (Array.isArray(node?.options) ? node!.options : []).map((option) =>
    String((option as { label?: unknown }).label ?? ''),
  )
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

async function selectOptionLabels(el: HTMLElement, field: string): Promise<string[]> {
  const trigger = fieldItems(el, field)[0]?.querySelector<HTMLElement>('.vamis-select__input')
  if (!trigger) throw new Error(`Select trigger not found: ${field}`)
  trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flush()
  const labels = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
    .map((node) => (node.textContent || '').trim())
    .filter(Boolean)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await flush()
  return labels
}

describe('B-Editor editor i18n host priority and same-instance locale switch', () => {
  it('honors host presets and later extendLocale overrides for all three contracts', () => {
    for (const [type, prefix, ownField, eventName] of [
      ['editor', 'Editor', 'language', 'change'],
      ['diff-editor', 'DiffEditor', 'diffValue', 'change'],
      ['input-rich-text', 'InputRichText', 'value', 'click'],
    ] as const) {
      const lookup = ns.getComponentContract(type)
      if (lookup.status !== 'found') throw new Error(`${type} contract missing`)
      const prop = lookup.contract.properties!.find((item) => item.name === ownField)!
      const event = lookup.contract.events!.find((item) => item.eventName === eventName)!
      overrideLocale('zh-CN', prop.labelKey, `HOST_PRESET_${prefix}_PROP`)
      overrideLocale('zh-CN', event.eventLabel, `HOST_EVENT_${prefix}`)
      expect(fieldLabelOfNode('zh-CN', type, ownField), `${type} preset prop`).toBe(`HOST_PRESET_${prefix}_PROP`)
      expect(
        eventsForType(type, makeTranslator('zh-CN')).find((item) => item.name === eventName)?.label,
        `${type} preset event`,
      ).toBe(`HOST_EVENT_${prefix}`)

      overrideLocale('zh-CN', prop.labelKey, `LATE_HOST_${prefix}_PROP`)
      overrideLocale('zh-CN', event.eventLabel, `LATE_EVENT_${prefix}`)
      registerComponentContractLocales(type)
      expect(fieldLabelOfNode('zh-CN', type, ownField), `${type} late prop`).toBe(`LATE_HOST_${prefix}_PROP`)
      expect(
        eventsForType(type, makeTranslator('zh-CN')).find((item) => item.name === eventName)?.label,
        `${type} late event`,
      ).toBe(`LATE_EVENT_${prefix}`)
    }
  })

  it('switches one mounted VamisEditor zh->en->zh for all three components without changing schema/events/undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const initial = {
      type: 'form',
      actions: [],
      onEvent: {},
      body: [
        {
          type: 'editor',
          id: 'i18n-editor',
          name: 'code',
          label: '代码',
          language: 'schema-zh-note',
          size: 'md',
          value: 'const a = 1',
          onEvent: { change: { actions: [{ actionType: 'toast', msg: '编辑器变了' }] } },
        },
        {
          type: 'diff-editor',
          id: 'i18n-diff',
          name: 'diff',
          label: '对比',
          diffValue: 'old',
          value: 'new',
          size: 'md',
          onEvent: { change: { actions: [{ actionType: 'toast', msg: '对比变了' }] } },
        },
        {
          type: 'input-rich-text',
          id: 'i18n-rich',
          name: 'rich',
          label: '富文本',
          value: '<p>正文</p>',
          onEvent: { mouseenter: { actions: [{ actionType: 'toast', msg: '进入富文本' }] } },
        },
      ],
    }
    const { el, manager } = await mountBl01Editor(initial as never, { vamisEnv })
    const m = manager()
    const cases = [
      {
        index: 0,
        type: 'editor',
        prefix: 'Editor',
        field: 'language',
        zhLabel: '高亮语言',
        enLabel: 'Language',
        zhGroup: '语言与内容',
        enGroup: 'Language & content',
        sizeField: 'size',
        zhSizeOption: '占满父容器',
        enSizeOption: 'Fill parent',
        eventZh: '值变化',
        eventEn: 'Value change',
        eventName: 'change',
      },
      {
        index: 1,
        type: 'diff-editor',
        prefix: 'DiffEditor',
        field: 'diffValue',
        zhLabel: '左侧原值',
        enLabel: 'Original value',
        zhGroup: '内容与显示',
        enGroup: 'Content & display',
        sizeField: 'size',
        zhSizeOption: '占满父容器',
        enSizeOption: 'Fill parent',
        eventZh: '值变化',
        eventEn: 'Value change',
        eventName: 'change',
      },
      {
        index: 2,
        type: 'input-rich-text',
        prefix: 'InputRichText',
        field: 'value',
        zhLabel: '富文本内容',
        enLabel: 'Rich text content',
        zhGroup: '内容',
        enGroup: 'Content',
        sizeField: '',
        zhSizeOption: '',
        enSizeOption: '',
        eventZh: '鼠标移入',
        eventEn: 'Mouse enter',
        eventName: 'mouseenter',
      },
    ] as const
    const initialClean = cleanNodeSourceValue(m.schema)
    const undoBefore = (m as unknown as { undoStack: unknown[] }).undoStack.length

    for (const item of cases) {
      const node = () => (m.schema.body as Array<Record<string, any>>)[item.index]
      m.setActiveId(String(node().$$id || ''))
      await flush(8)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, item.field), `${item.type} zh label`).toBe(item.zhLabel)
      expect(hasGroupTitle(el, item.zhGroup), `${item.type} zh group`).toBe(true)
      if (item.sizeField) {
        expect(optionLabelsOfNode('zh-CN', item.type, item.sizeField), `${item.type} zh options`).toContain(
          item.zhSizeOption,
        )
        const liveZhOptions = await selectOptionLabels(el, item.sizeField)
        expect(liveZhOptions, `${item.type} live zh options`).toContain(item.zhSizeOption)
      }
      await switchRightTab(el, 'events')
      const menuZh = await openEventMenuNamesAndLabels(el)
      const eventLookup = ns.getComponentContract(item.type)
      const expectedEventNames =
        eventLookup.status === 'found' ? (eventLookup.contract.events || []).map((event) => event.eventName) : []
      expect(menuZh.map((node) => node.name), `${item.type} zh events`).toEqual(expectedEventNames)
      expect(menuZh.find((node) => node.name === item.eventName)?.label, `${item.type} zh event label`).toBe(
        item.eventZh,
      )

      const schemaBefore = JSON.stringify(cleanNodeSourceValue(m.schema))
      const activeBefore = m.state.activeId
      const undoSnapshot = (m as unknown as { undoStack: unknown[] }).undoStack.length
      vamisEnv.locale = 'en-US'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, item.field), `${item.type} en label`).toBe(item.enLabel)
      expect(hasGroupTitle(el, item.enGroup), `${item.type} en group`).toBe(true)
      if (item.sizeField) {
        expect(optionLabelsOfNode('en-US', item.type, item.sizeField), `${item.type} en options`).toContain(
          item.enSizeOption,
        )
        const liveEnOptions = await selectOptionLabels(el, item.sizeField)
        expect(liveEnOptions, `${item.type} live en options`).toContain(item.enSizeOption)
        expect(liveEnOptions, `${item.type} live en options zh gone`).not.toContain(item.zhSizeOption)
      }
      await switchRightTab(el, 'events')
      const menuEn = await openEventMenuNamesAndLabels(el)
      expect(menuEn.find((node) => node.name === item.eventName)?.label, `${item.type} en event label`).toBe(
        item.eventEn,
      )
      expect(menuEn.map((node) => node.name), `${item.type} en event names`).toEqual(menuZh.map((node) => node.name))
      expect(JSON.stringify(cleanNodeSourceValue(m.schema)), `${item.type} schema stable on en`).toBe(schemaBefore)
      expect(m.state.activeId, `${item.type} active stable on en`).toBe(activeBefore)
      expect((m as unknown as { undoStack: unknown[] }).undoStack.length, `${item.type} undo stable on en`).toBe(
        undoSnapshot,
      )

      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, item.field), `${item.type} zh back label`).toBe(item.zhLabel)
      expect(hasGroupTitle(el, item.zhGroup), `${item.type} zh back group`).toBe(true)
      await switchRightTab(el, 'events')
      const menuZhAgain = await openEventMenuNamesAndLabels(el)
      expect(menuZhAgain.find((node) => node.name === item.eventName)?.label, `${item.type} zh back event`).toBe(
        item.eventZh,
      )
      expect(JSON.stringify(cleanNodeSourceValue(m.schema)), `${item.type} schema stable on zh back`).toBe(schemaBefore)
      expect(m.state.activeId, `${item.type} active stable on zh back`).toBe(activeBefore)
      expect((m as unknown as { undoStack: unknown[] }).undoStack.length).toBe(undoSnapshot)
    }
    expect(JSON.stringify(cleanNodeSourceValue(m.schema))).toBe(JSON.stringify(initialClean))
    expect((m as unknown as { undoStack: unknown[] }).undoStack.length).toBe(undoBefore)
  }, 180000)
})
