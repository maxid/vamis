import { describe, expect, it } from 'vitest'
import { matchesPaletteKeyword, paletteGroups, paletteSearchText } from './palette'
import { resolveRendererIconSvg } from './renderer-icons'

describe('palette groups and icons', () => {
  it('uses Amis-style semantic groups and keeps text out of layout containers', () => {
    expect(paletteGroups.map((group) => group.title)).toEqual([
      '布局容器',
      '数据容器',
      '表单项',
      '功能',
      '展示',
    ])
    expect(paletteGroups.some((group) => group.title.includes('Amis'))).toBe(false)

    const groupOf = (type: string) =>
      paletteGroups.find((group) => group.items.some((item) => item.type === type))?.title
    expect(groupOf('tpl')).toBe('展示')
    expect(groupOf('form')).toBe('数据容器')
    expect(groupOf('crud')).toBe('数据容器')
    expect(groupOf('input-text')).toBe('表单项')
    expect(groupOf('select')).toBe('表单项')
    expect(groupOf('input-number')).toBe('表单项')
    expect(groupOf('dropdown-button')).toBe('表单项')
    expect(groupOf('button-toolbar')).toBe('表单项')
  })

  it('keeps all original core item types with Amis labels and resolvable SVG icons', () => {
    const items = paletteGroups.flatMap((group) => group.items)
    expect(items.length).toBeGreaterThanOrEqual(100)
    const types = new Set(items.map((item) => item.type))
    for (const type of [
      'container', 'panel', 'wrapper', 'flex', 'tabs', 'collapse-group', 'form', 'crud',
      'input-text', 'textarea', 'input-number', 'select', 'checkbox', 'switch', 'input-date',
      'input-date-range', 'combo', 'input-table', 'transfer', 'tree-select', 'nested-select',
      'input-tree', 'input-file', 'input-image', 'search-box', 'input-rating', 'button-group-select',
      'input-city', 'uuid', 'list-select', 'button-toolbar', 'dropdown-button', 'alert', 'wizard',
      'nav', 'button', 'button-group', 'each', 'property', 'tpl', 'divider', 'image', 'breadcrumb',
      'progress', 'status', 'mapping', 'steps', 'chart', 'remark',
    ]) {
      expect(types.has(type), type).toBe(true)
    }

    const labelByType = new Map<string, string>()
    for (const item of items) {
      if (!labelByType.has(item.type)) labelByType.set(item.type, item.label)
    }
    expect(labelByType.get('input-text')).toBe('文本框')
    expect(labelByType.get('textarea')).toBe('多行文本框')
    expect(labelByType.get('input-number')).toBe('数字框')
    expect(labelByType.get('select')).toBe('下拉框')
    expect(labelByType.get('checkbox')).toBe('勾选框')

    for (const item of items) {
      expect(item.icon, item.type).toBeTruthy()
      const svg = resolveRendererIconSvg(item.icon)
      expect(svg, `${item.type} -> ${item.icon}`).toContain('<svg')
      expect(svg).not.toContain('▣')
    }
  })

  it('associates keywords like email with input-text using Amis plugin keywords and synonyms', () => {
    const textItem = paletteGroups.flatMap((group) => group.items).find((item) => item.type === 'input-text')!
    const renderer = {
      name: textItem.label,
      description: `文本输入框（${textItem.type}）`,
      rendererName: textItem.type,
      type: textItem.type,
      scaffold: textItem.snippet,
      searchKeywords: paletteSearchText(textItem),
    }
    expect(matchesPaletteKeyword(renderer, 'email')).toBe(true)
    expect(matchesPaletteKeyword(renderer, '邮箱')).toBe(true)
    expect(matchesPaletteKeyword(renderer, 'input-email')).toBe(true)
    expect(matchesPaletteKeyword(renderer, '文本 email')).toBe(true)
    expect(matchesPaletteKeyword(renderer, '不存在的组件关键字')).toBe(false)
    expect(matchesPaletteKeyword(renderer, '')).toBe(true)

    const selectItem = paletteGroups.flatMap((group) => group.items).find((item) => item.type === 'select')!
    expect(matchesPaletteKeyword({ name: selectItem.label, searchKeywords: paletteSearchText(selectItem) }, '下拉')).toBe(true)
  })
})
