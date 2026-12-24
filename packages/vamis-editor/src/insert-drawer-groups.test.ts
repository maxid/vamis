import { describe, expect, it } from 'vitest'
import { paletteGroups } from './palette'
import { buildDrawerGroups } from './drawer-order'

type Item = { id: string; name: string; tags: string | string[] }

function buildBaseItems(): Item[] {
  return paletteGroups.flatMap((group) =>
    group.items.map((item, index) => ({
      id: `${group.title}:${item.label}:${index}`,
      name: item.label,
      tags: [group.title],
    })),
  )
}

function labelsOf(groups: Array<{ items: Array<{ name?: string }> }>) {
  return groups.map((group) => group.items.map((item) => item.name))
}

function cardKeys(groups: Array<{ title: string; items: Array<{ id?: string }> }>) {
  return groups.flatMap((group) => group.items.map((item) => `${group.title}:${item.id}`))
}

describe('buildDrawerGroups', () => {
  it('base scope without preferTag matches left palette group titles and item labels exactly', () => {
    const shuffled = [...buildBaseItems()].reverse()
    const groups = buildDrawerGroups(shuffled, paletteGroups, 'base')
    const expected = paletteGroups
      .map((group) => ({ title: group.title, items: group.items.map((item) => item.label) }))
      .filter((group) => group.items.length > 0)

    expect(groups.map((group) => ({ title: group.title, items: group.items.map((item) => item.name) }))).toEqual(expected)
    expect(groups.every((group) => group.prefer === undefined)).toBe(true)
  })

  it('preferTag matching an existing group title moves it first without duplicating or reordering items', () => {
    const groups = buildDrawerGroups(buildBaseItems(), paletteGroups, 'base', { preferTag: '表单项' })
    const formMeta = paletteGroups.find((group) => group.title === '表单项')!
    const titles = groups.map((group) => group.title)

    expect(groups[0].title).toBe('表单项')
    expect(groups[0].prefer).toBe(true)
    expect(new Set(titles).size).toBe(titles.length)
    expect(titles.filter((title) => title === '表单项')).toHaveLength(1)
    expect(groups[0].items.map((item) => item.name)).toEqual(formMeta.items.map((item) => item.label))
    expect(titles.slice(1)).toEqual(paletteGroups.filter((group) => group.title !== '表单项').map((group) => group.title))
  })

  it('preferTag without a matching group title inserts a prefer group first and keeps normal groups ordered', () => {
    const baseItems = buildBaseItems().map((item) =>
      item.name === '按钮' ? { ...item, tags: ['功能', '按钮'] } : item,
    )
    const groups = buildDrawerGroups(baseItems, paletteGroups, 'base', { preferTag: '按钮' })

    expect(groups[0].title).toBe('按钮')
    expect(groups[0].prefer).toBe(true)
    expect(groups[0].items.some((item) => item.name === '按钮')).toBe(true)
    expect(groups[0].items.every((item) => item.name === '按钮' || item.tags.includes('按钮'))).toBe(true)
    expect(groups.slice(1).map((group) => group.title)).toEqual(paletteGroups.map((group) => group.title))

    const labelsByGroup = groups.slice(1).map((group) => ({ title: group.title, items: group.items.map((i) => i.name) }))
    expect(labelsByGroup).toEqual(
      paletteGroups.map((group) => ({ title: group.title, items: group.items.map((item) => item.label) })),
    )

    const keys = cardKeys(groups)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('falls back to item.name === preferTag and never inserts an empty prefer group', () => {
    const groups = buildDrawerGroups(buildBaseItems(), paletteGroups, 'base', { preferTag: '按钮' })
    expect(groups[0].title).toBe('按钮')
    expect(groups[0].items.map((item) => item.name)).toContain('按钮')

    const noMatch = buildDrawerGroups(buildBaseItems(), paletteGroups, 'base', { preferTag: '不存在的标签' })
    expect(noMatch.map((group) => group.title)).toEqual(paletteGroups.map((group) => group.title))
    expect(noMatch.every((group) => group.items.length > 0)).toBe(true)
  })

  it('custom scope puts multi-tag items into every tag bucket with unique group titles and card keys', () => {
    const items: Item[] = [
      { id: 'c1', name: '自定义输入', tags: ['自定义', '表单项', '自定义'] },
      { id: 'c2', name: '无标签组件', tags: [] },
      { id: 'c3', name: '纯表单', tags: '表单项' },
    ]
    const groups = buildDrawerGroups(items, paletteGroups, 'custom')

    expect(groups.map((group) => group.title)).toEqual(['自定义', '表单项'])
    expect(groups[0].items.map((item) => item.id)).toEqual(['c1', 'c2'])
    expect(groups[1].items.map((item) => item.id)).toEqual(['c1', 'c3'])

    const keys = cardKeys(groups)
    expect(keys).toHaveLength(4)
    expect(new Set(keys).size).toBe(4)
    expect(labelsOf(groups)).toEqual([
      ['自定义输入', '无标签组件'],
      ['自定义输入', '纯表单'],
    ])
  })

  it('keeps accept-filtered candidates out of both normal and prefer groups', () => {
    const rejectedNames = new Set(['文本框', '容器', '按钮组'])
    const accepted = buildBaseItems().filter((item) => !rejectedNames.has(item.name))

    for (const preferTag of ['', '表单项', '按钮']) {
      const groups = buildDrawerGroups(accepted, paletteGroups, 'base', { preferTag })
      const names = groups.flatMap((group) => group.items.map((item) => item.name))
      for (const rejected of rejectedNames) {
        expect(names).not.toContain(rejected)
      }
      expect(groups.every((group) => group.items.length > 0)).toBe(true)
    }
  })
})
