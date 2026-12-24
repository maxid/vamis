import { describe, expect, it } from 'vitest'
import { paletteGroups } from './palette'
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

  it('keeps existing item types once with Amis labels and resolvable SVG icons', () => {
    const items = paletteGroups.flatMap((group) => group.items)
    expect(items).toHaveLength(49)
    expect(new Set(items.map((item) => item.type)).size).toBe(items.length)

    const labelByType = new Map(items.map((item) => [item.type, item.label]))
    expect(labelByType.get('input-text')).toBe('单行文本框')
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
})
