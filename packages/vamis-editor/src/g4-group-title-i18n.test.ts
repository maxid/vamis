import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import { buildPanelBody } from './panel-metadata'
import { localizePropertyContractPanel } from './property-contract'

function titlesByKey(nodes: unknown, out: Record<string, string> = {}): Record<string, string> {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    const node = item as Record<string, any>
    if (typeof node.__editorTitleKey === 'string' && node.__editorTitleKey) {
      out[node.__editorTitleKey] = String(node.title || '')
    }
    titlesByKey(node.body, out)
    if (Array.isArray(node.tabs)) for (const tab of node.tabs as Array<Record<string, unknown>>) titlesByKey(tab?.body, out)
  }
  return out
}

describe('G4 shared contract group title i18n', () => {
  it('emits __editorTitleKey on G4 shared group titles and localizes them via contract locale packs on buildPanelBody and locale switch without touching business field names or option values', () => {
    const zh = makeTranslator('zh-CN')
    const en = makeTranslator('en-US')

    const itZh = buildPanelBody('input-text', { translate: zh, schema: { type: 'input-text' } })!
    const itEn = buildPanelBody('input-text', { translate: en, schema: { type: 'input-text' } })!
    const itZhTitles = titlesByKey(itZh)
    const itEnTitles = titlesByKey(itEn)

    expect(itZhTitles['FormItem.group.shell']).toBe('表单项')
    expect(itEnTitles['FormItem.group.shell']).toBe('Form item')
    expect(itZhTitles['FormItem.group.labelStyle']).toBe('标题样式')
    expect(itEnTitles['FormItem.group.labelStyle']).toBe('Label style')
    expect(itZhTitles['FormItem.group.descriptionStyle']).toBe('描述样式')
    expect(itEnTitles['FormItem.group.descriptionStyle']).toBe('Description style')

    const switchedItEn = localizePropertyContractPanel(itZh, en)
    expect(titlesByKey(switchedItEn)).toEqual(itEnTitles)

    const controlZh = titlesByKey(buildPanelBody('control', { translate: zh, schema: { type: 'control' } })!)
    const controlEn = titlesByKey(buildPanelBody('control', { translate: en, schema: { type: 'control' } })!)
    expect(controlZh['Control.group.body']).toBe('包裹内容')
    expect(controlEn['Control.group.body']).toBe('Wrapped content')

    const optZh = titlesByKey(buildPanelBody('options', { translate: zh, schema: { type: 'options' } })!)
    const optEn = titlesByKey(buildPanelBody('options', { translate: en, schema: { type: 'options' } })!)
    expect(optZh).toEqual({
      'Options.group.source': '选项数据',
      'Options.group.value': '值序列化',
      'Options.group.search': '搜索与选择',
    })
    expect(optEn).toEqual({
      'Options.group.source': 'Option data',
      'Options.group.value': 'Value serialization',
      'Options.group.search': 'Search & selection',
    })

    const serialized = JSON.stringify(itZh)
    expect(serialized).not.toContain('[object Object]')
    const findSizeSelect = (nodes: unknown): Record<string, any> | undefined => {
      if (!Array.isArray(nodes)) return undefined
      for (const item of nodes) {
        if (!item || typeof item !== 'object') continue
        const node = item as Record<string, any>
        if (node.name === 'size' && node.type === 'select') return node
        const found = findSizeSelect(node.body) || (Array.isArray(node.tabs) ? node.tabs.map((t) => findSizeSelect(t?.body)).find(Boolean) : undefined)
        if (found) return found
      }
      return undefined
    }
    expect(findSizeSelect(itEn)?.options.map((o: { value: string }) => o.value)).toEqual(['xs', 'sm', 'md', 'lg', 'full'])
    expect(findSizeSelect(itEn)?.placeholder).toBe('Auto')
    expect(findSizeSelect(switchedItEn)?.placeholder).toBe('Auto')
    const findLabelAlign = (nodes: unknown): Record<string, any> | undefined => {
      if (!Array.isArray(nodes)) return undefined
      for (const item of nodes) {
        if (!item || typeof item !== 'object') continue
        const node = item as Record<string, any>
        if (node.name === 'labelAlign' && node.type === 'select') return node
        const found = findLabelAlign(node.body) || (Array.isArray(node.tabs) ? node.tabs.map((t) => findLabelAlign(t?.body)).find(Boolean) : undefined)
        if (found) return found
      }
      return undefined
    }
    expect(findLabelAlign(itEn)?.placeholder).toBe('Inherit')
    expect(findLabelAlign(switchedItEn)?.placeholder).toBe('Inherit')
    expect(findSizeSelect(switchedItEn)?.options.map((o: { value: string }) => o.value)).toEqual(['xs', 'sm', 'md', 'lg', 'full'])
  })
})
