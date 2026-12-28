// @vitest-environment happy-dom
import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { registerComponentContractLocales } from './event-locale'
import { buildPanelBody, badgeHostPropertyPanelLayout, toastHostPropertyPanelLayout } from './panel-metadata'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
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
  const lookup = ns.getComponentContractLocales(key.split('.')[0].toLowerCase())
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

async function mountHostPanel(
  initial: SchemaObject,
  hostType: 'button' | 'avatar',
  contractType: 'toast' | 'badge',
  layout: SchemaObject[],
  vamisEnv: Record<string, unknown>,
) {
  const { el, manager } = await mountBl01Editor(initial, { vamisEnv })
  const m = manager()
  const plugin = m.plugins.find(
    (item) => item.rendererName === hostType && (item as unknown as { contractPanelLayout?: boolean }).contractPanelLayout === true,
  ) as unknown as { panelBody: SchemaObject[] } | undefined
  expect(plugin, `${hostType} palette plugin`).toBeTruthy()
  plugin!.panelBody = layout
  m.pluginProperties[hostType] = () => resolveEditorProperties({ type: contractType }).properties
  m.rebuild()
  await flush()
  const nodes = [...(m as unknown as { nodes: Map<string, { id: string; schema: SchemaObject }> }).nodes.values()]
  const node = nodes.find((item) => initial.id != null && item.schema?.id === initial.id) || nodes.find((item) => item.schema?.type === hostType)
  expect(node, `${hostType} node`).toBeTruthy()
  m.setActiveId(node!.id)
  await flush()
  return { el, m }
}

describe('B-Feed1 editor i18n host priority and same-instance locale switch', () => {
  it('host preset and subsequent extendLocale overrides win over cover:false contract registration', () => {
    const cases = [
      { type: 'alert', field: 'title', event: 'close', prefix: 'Alert' },
      { type: 'spinner', field: 'overlay', event: 'mouseenter', prefix: 'Spinner' },
      { type: 'avatar', field: 'shape', event: 'click', prefix: 'Avatar' },
    ]
    for (const item of cases) {
      const lookup = ns.getComponentContract(item.type)
      if (lookup.status !== 'found') throw new Error(item.type)
      const prop = lookup.contract.properties!.find((p) => p.name === item.field)!
      const event = lookup.contract.events!.find((e) => e.eventName === item.event)!
      overrideLocale('zh-CN', prop.labelKey, `HOST_PRESET_${item.prefix}`)
      overrideLocale('zh-CN', event.eventLabel, `HOST_EVENT_${item.prefix}`)
      expect(fieldLabelOfNode(item.type, 'zh-CN', item.field)).toBe(`HOST_PRESET_${item.prefix}`)
      expect(eventsForType(item.type, makeTranslator('zh-CN')).find((e) => e.name === item.event)?.label).toBe(
        `HOST_EVENT_${item.prefix}`,
      )
      overrideLocale('zh-CN', prop.labelKey, `LATE_HOST_${item.prefix}`)
      overrideLocale('zh-CN', event.eventLabel, `LATE_EVENT_${item.prefix}`)
      registerComponentContractLocales(item.type)
      expect(fieldLabelOfNode(item.type, 'zh-CN', item.field)).toBe(`LATE_HOST_${item.prefix}`)
      expect(eventsForType(item.type, makeTranslator('zh-CN')).find((e) => e.name === item.event)?.label).toBe(
        `LATE_EVENT_${item.prefix}`,
      )
    }
    for (const item of [
      { type: 'toast', field: 'position', prefix: 'Toast', layout: toastHostPropertyPanelLayout(), key: 'Toast.property.position' },
      { type: 'badge', field: 'mode', prefix: 'Badge', layout: badgeHostPropertyPanelLayout(), key: 'Badge.property.mode' },
    ]) {
      overrideLocale('zh-CN', item.key, `HOST_PRESET_${item.prefix}`)
      const resolve = (locale: 'zh-CN' | 'en-US') => {
        const resolved = resolveEditorProperties({ type: item.type })
        const composed = composePropertyContractPanel(item.layout, resolved.properties, {
          type: item.type,
          translate: makeTranslator(locale),
          strict: false,
        })
        return allPanelNodes(composed.body).find((node) => node.__editorContractField === item.field)?.label
      }
      expect(resolve('zh-CN')).toBe(`HOST_PRESET_${item.prefix}`)
      overrideLocale('zh-CN', item.key, `LATE_HOST_${item.prefix}`)
      registerComponentContractLocales(item.type)
      expect(resolve('zh-CN')).toBe(`LATE_HOST_${item.prefix}`)
      expect(resolve('en-US')).toBe(fieldLabelFor(item.type, item.field, 'en-US'))
    }
  })

  it('switches one mounted VamisEditor zh->en->zh across alert/spinner/avatar without changing Schema or undo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const body: SchemaObject[] = [
      { type: 'alert', id: 'feed1-i18n-alert', title: '提示标题', body: '提示内容', showIcon: true },
      { type: 'spinner', id: 'feed1-i18n-spinner', show: true, overlay: true, tip: '加载中', body: { type: 'tpl', tpl: '内容' } },
      { type: 'avatar', id: 'feed1-i18n-avatar', src: '/a.png', shape: 'circle', size: 40 },
    ]
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body }, { vamisEnv })
    const m = manager()
    const cases = [
      { type: 'alert', index: 0, field: 'title', groupKey: 'Alert.group.basic', event: 'close', events: ['click', 'mouseenter', 'mouseleave', 'close'] },
      { type: 'spinner', index: 1, field: 'overlay', groupKey: 'Spinner.group.basic', event: 'mouseenter', events: ['click', 'mouseenter', 'mouseleave'] },
      { type: 'avatar', index: 2, field: 'shape', groupKey: 'Avatar.group.appearance', event: 'click', events: ['click', 'mouseenter', 'mouseleave'] },
    ]
    for (const item of cases) {
      const schemaBody = m.schema.body as SchemaObject[]
      m.setActiveId(String(schemaBody[item.index].$$id || ''))
      await flush(8)
      await switchRightTab(el, 'properties')
      const lookup = ns.getComponentContractLocales(item.type)
      if (lookup.status !== 'found') throw new Error(item.type)
      const zh = lookup.locales['zh-CN']
      const en = lookup.locales['en-US']
      const contract = ns.getComponentContract(item.type)
      if (contract.status !== 'found') throw new Error(item.type)
      const prop = contract.contract.properties!.find((p) => p.name === item.field)!
      const event = contract.contract.events!.find((e) => e.eventName === item.event)!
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
      expect(menu.map((node) => node.name)).toEqual(item.events)
      expect(menu.find((node) => node.name === item.event)?.label).toBe(en[event.eventLabel])
      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, item.field)).toBe(zh[prop.labelKey])
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect(m.state.activeId).toBe(activeBefore)
      expect((m as unknown as { undoStack: SchemaObject[] }).undoStack.length).toBe(undoBefore)
    }
  }, 180000)

  it('switches host-injected toast/badge panels zh->en->zh without changing Schema or undo', async () => {
    for (const item of [
      {
        host: 'button' as const,
        contract: 'toast' as const,
        layout: toastHostPropertyPanelLayout(),
        initial: { type: 'button', id: 'feed1-i18n-toast', label: '提示', actionType: 'toast', toast: { position: 'top-center' } } as SchemaObject,
        field: 'toast.position',
        groupKey: 'Toast.group.display',
        zhKey: 'Toast.property.position',
        enGroup: 'Display & auto close',
        zhLabel: '弹出位置',
        enLabel: 'Position',
      },
      {
        host: 'avatar' as const,
        contract: 'badge' as const,
        layout: badgeHostPropertyPanelLayout(),
        initial: { type: 'avatar', id: 'feed1-i18n-badge', src: '/a.png', badge: { mode: 'dot' } } as SchemaObject,
        field: 'badge.mode',
        groupKey: 'Badge.group.appearance',
        zhKey: 'Badge.property.mode',
        enGroup: 'Position & appearance',
        zhLabel: '角标类型',
        enLabel: 'Badge mode',
      },
    ]) {
      const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
      const { el, m } = await mountHostPanel(item.initial, item.host, item.contract, item.layout, vamisEnv)
      await switchRightTab(el, 'properties')
      const schemaBefore = cleanNodeSourceValue(m.schema)
      const activeBefore = m.state.activeId
      const undoBefore = (m as unknown as { undoStack: SchemaObject[] }).undoStack.length
      expect(propLabel(el, item.field)).toBe(item.zhLabel)
      vamisEnv.locale = 'en-US'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, item.field)).toBe(item.enLabel)
      expect(hasGroupTitle(el, item.enGroup)).toBe(true)
      vamisEnv.locale = 'zh-CN'
      await flush(14)
      await switchRightTab(el, 'properties')
      expect(propLabel(el, item.field)).toBe(item.zhLabel)
      expect(cleanNodeSourceValue(m.schema)).toEqual(schemaBefore)
      expect(m.state.activeId).toBe(activeBefore)
      expect((m as unknown as { undoStack: SchemaObject[] }).undoStack.length).toBe(undoBefore)
      expect(item.groupKey.endsWith('.display') || item.groupKey.endsWith('.appearance')).toBe(true)
      expect(item.zhKey.length).toBeGreaterThan(0)
    }
  }, 120000)
})

function fieldLabelFor(type: string, field: string, locale: 'zh-CN' | 'en-US') {
  const resolved = resolveEditorProperties({ type })
  const composed = composePropertyContractPanel(
    type === 'toast' ? toastHostPropertyPanelLayout() : badgeHostPropertyPanelLayout(),
    resolved.properties,
    { type, translate: makeTranslator(locale), strict: false },
  )
  return allPanelNodes(composed.body).find((node) => node.__editorContractField === field)?.label
}
