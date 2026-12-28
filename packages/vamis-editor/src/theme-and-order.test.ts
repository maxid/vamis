import { beforeAll, describe, expect, it } from 'vitest'
import { formatStyle, registerRenderer, setByPathCopy, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody } from './panel-metadata'
import { EditorManager } from './manager'
import { paletteGroups } from './palette'
import { orderLikePaletteGroups } from './drawer-order'
import './builtins'

function walkNamed(root: unknown, visit: (node: SchemaObject) => void) {
  if (Array.isArray(root)) {
    for (const item of root) walkNamed(item, visit)
    return
  }
  if (!root || typeof root !== 'object') return
  const node = root as SchemaObject
  if (typeof node.name === 'string' && node.name) visit(node)
  walkNamed(node.body, visit)
  walkNamed(node.tabs, visit)
}

function namesOf(root: unknown): string[] {
  const names: string[] = []
  walkNamed(root, (node) => names.push(String(node.name)))
  return names
}

function outerTabs(body: SchemaObject[]): SchemaObject[] {
  return body[0].tabs as SchemaObject[]
}

function tabByTitle(body: SchemaObject[], title: string): SchemaObject {
  return outerTabs(body).find((tab) => tab.title === title)!
}

function themeBaseFieldBaseNames(group: SchemaObject): string[] {
  const configs = ((group.body as SchemaObject[])[0]?.fieldConfigs || []) as Array<{ baseName: string }>
  return configs.map((item) => item.baseName)
}

describe('themeCss panel fields and runtime compilation (ED-P2-01 / ED-NP1-18)', () => {
  it('builds Panel region groups through shared theme builder with independent class names', () => {
    const body = buildPanelBody('panel')!
    const appearance = tabByTitle(body, '外观')
    const names = namesOf(appearance)
    expect(new Set(names).size).toBe(names.length)

    const groups = appearance.body as SchemaObject[]
    for (const [title, ctrl] of [
      ['基本样式', 'baseControlClassName'],
      ['标题区样式', 'headerControlClassName'],
      ['内容区样式', 'bodyControlClassName'],
      ['底部区样式', 'footerControlClassName'],
    ] as const) {
      const group = groups.find((item) => item.title === title)!
      expect(themeBaseFieldBaseNames(group)).toContain(`themeCss.${ctrl}.background`)
      expect(namesOf(group)).not.toContain('style.background')
    }
    expect(names).toContain('headerClassName')
    expect(names).toContain('bodyClassName')
    expect(names).toContain('footerClassName')

    const allPanelNames = namesOf(body)
    expect(new Set(allPanelNames).size).toBe(allPanelNames.length)
  })

  it('compiles stateful themeCss values via formatStyle and round-trips className via SchemaControls', async () => {
    const css = formatStyle(
      {
        bodyControlClassName: {
          'background:default': '#ff0000',
          'background:hover': 'var(--colors-brand-5)',
          'boxShadow:default': '0px 8px 16px 0px rgba(0, 0, 0, 0.15)',
        },
      },
      [{ key: 'bodyControlClassName', weights: { default: { important: true }, hover: { important: true } } }],
      'u:abc',
    )
    expect(css.value).toContain('background: #ff0000 !important;')
    expect(css.value).toContain('background: var(--colors-brand-5) !important;')
    expect(css.value).toContain('box-shadow: 0px 8px 16px 0px rgba(0, 0, 0, 0.15) !important;')
    expect(css.value).toContain('bodyControlClassName-abc:hover')

    const { buildPanelData, collectPanelFields, convertPanelWriteValue } = await import('./SchemaControls.vue')
    const appearance = tabByTitle(buildPanelBody('panel')!, '外观')
    const fields = collectPanelFields(appearance.body)
    expect(fields.has('className')).toBe(true)
    const field = fields.get('className')!
    const converted = convertPanelWriteValue(field, 'custom-panel', {})
    expect(converted).toEqual({ ok: true, value: 'custom-panel' })
    const schema = setByPathCopy({}, 'className', converted.value)
    expect(buildPanelData(fields, schema).className).toBe('custom-panel')
  })

  it('only adds themeCss keys consumed by Container and color controls on Tabs', () => {
    const containerAppearance = tabByTitle(buildPanelBody('container')!, '外观')
    expect(themeBaseFieldBaseNames((containerAppearance.body as SchemaObject[])[0])).toContain(
      'themeCss.baseControlClassName.background',
    )

    const tabsAppearance = tabByTitle(buildPanelBody('tabs')!, '外观')
    const tabsGroups = tabsAppearance.body as SchemaObject[]
    for (const [title, ctrl] of [
      ['标题区样式', 'titleControlClassName'],
      ['工具栏样式', 'toolbarControlClassName'],
      ['内容区样式', 'contentControlClassName'],
    ] as const) {
      const group = tabsGroups.find((item) => item.title === title)!
      expect(themeBaseFieldBaseNames(group)).toContain(`themeCss.${ctrl}.background`)
    }
  })

  it('builds Page appearance region groups from the six contract style regions and selectors', () => {
    const body = buildPanelBody('page', { schema: { type: 'page', title: 't', body: [] } })!
    const propertyTab = tabByTitle(body, '属性')
    const appearanceTab = tabByTitle(body, '外观')

    const propNames = namesOf(propertyTab)
    expect(new Set(propNames).size).toBe(propNames.length)
    expect((propertyTab.body as SchemaObject[]).some((group) => group.title === '状态')).toBe(true)

    const groups = appearanceTab.body as SchemaObject[]
    const titles = groups.map((group) => String(group.title))
    expect(titles).toEqual([
      '基本样式',
      '自定义样式',
      '内容区样式',
      '标题栏样式',
      '标题文字样式',
      '工具栏样式',
      '边栏样式',
    ])

    const styleGroups = [groups[0], ...groups.slice(2)]
    expect(styleGroups).toHaveLength(6)
    for (const group of styleGroups) {
      expect(group.type).toBe('collapse')
      expect(group.collapsed).toBe(false)
      expect(namesOf(group)).toEqual([])
    }
    expect(styleGroups.map((group) => group.__editorStyleRegion)).toEqual([
      'baseControlClassName',
      'bodyControlClassName',
      'headerControlClassName',
      'titleControlClassName',
      'toolbarControlClassName',
      'asideControlClassName',
    ])

    const appearanceNames = namesOf(appearanceTab)
    expect(appearanceNames).not.toContain('titleClassName')
    expect(appearanceNames).not.toContain('className')
    expect(appearanceNames).not.toContain('style.width')
    expect(appearanceNames).not.toContain('style.background')
    expect(appearanceNames).not.toContain('css')
    expect(appearanceNames).toContain('wrapperCustomStyle[root]')
    expect(appearanceNames).toContain('wrapperCustomStyle[.vamis-page__body]')
    expect(appearanceNames).toContain('wrapperCustomStyle[.vamis-page__title]')
    expect(appearanceNames).not.toContain('animations.enter')
    expect(groups[1].title).toBe('自定义样式')
    expect(groups[1].collapsed).toBe(false)
    const cssFields = groups[1].body as SchemaObject[]
    expect(cssFields).toHaveLength(6)
    expect(cssFields[0].type).toBe('css-code-editor')
    expect(cssFields[0].label).toBe('页面基本样式')
    expect(cssFields.map((field) => field.label)).toEqual([
      '页面基本样式',
      '页面内容区样式',
      '页面标题栏样式',
      '页面标题文字样式',
      '页面工具栏样式',
      '页面边栏样式',
    ])
  })
})

describe('Form regions preferTag', () => {
  beforeAll(() => {
    for (const type of ['page', 'form', 'input-text']) {
      registerRenderer({ type, component: { render: () => null } })
    }
  })

  it('prefers 表单项 in body region and 按钮 in actions region', () => {
    const manager = new EditorManager(
      {},
      { type: 'page', body: [{ type: 'form', body: [{ type: 'input-text', name: 'a' }] }] },
    )
    const formNode = manager.getNodeByPath('body.0')!
    const regions = formNode.info?.regions || []
    const bodyRegion = regions.find((region) => region.key === 'body')!
    const actionsRegion = regions.find((region) => region.key === 'actions')!
    expect(bodyRegion.preferTag).toBe('表单项')
    expect(actionsRegion.preferTag).toBe('按钮')
    expect(bodyRegion.label).toBe('表单集合')
    expect(actionsRegion.label).toBe('操作区')

    const bodyItems = manager.getRenderersForRegion(formNode.id, 'body')
    expect(bodyItems.length).toBeGreaterThan(0)
    const firstBodyTags = Array.isArray(bodyItems[0].tags)
      ? bodyItems[0].tags
      : [bodyItems[0].tags]
    expect(firstBodyTags).toContain('表单项')

    const actionItems = manager.getRenderersForRegion(formNode.id, 'actions')
    expect(actionItems.length).toBeGreaterThan(0)
    const firstActionTags = Array.isArray(actionItems[0].tags)
      ? actionItems[0].tags
      : [actionItems[0].tags]
    expect(actionItems[0].name === '按钮' || firstActionTags.includes('按钮')).toBe(true)
  })
})

describe('orderLikePaletteGroups (ED-P2-03)', () => {
  type Item = { name?: string; tags?: string | string[]; id?: string }

  function buildBaseItems(): Item[] {
    return paletteGroups.flatMap((group) =>
      group.items.map((item) => ({ id: `${group.title}:${item.label}`, name: item.label, tags: [group.title] })),
    )
  }

  function groupByFirstTag(items: Item[]) {
    const map = new Map<string, string[]>()
    for (const item of items) {
      const tags = Array.isArray(item.tags) ? item.tags : item.tags ? [item.tags] : []
      const title = tags[0] || '自定义'
      if (!map.has(title)) map.set(title, [])
      map.get(title)!.push(String(item.name))
    }
    return Array.from(map, ([title, names]) => ({ title, items: names }))
  }

  const expectedBaseGroups = paletteGroups.map((group) => ({
    title: group.title,
    items: group.items.map((item) => item.label),
  }))

  it('orders shuffled base items to match left palette group titles and item labels exactly', () => {
    const shuffled = buildBaseItems().reverse()
    const ordered = orderLikePaletteGroups(shuffled, paletteGroups, 'base')
    expect(groupByFirstTag(ordered)).toEqual(expectedBaseGroups)
  })

  it('keeps relative palette order when region accept filters out items', () => {
    const all = buildBaseItems()
    const filteredOut = new Set([all[0].name, all[3].name])
    const remaining = all.filter((item) => !filteredOut.has(item.name))
    const shuffled = [...remaining].sort((a, b) => String(b.id).localeCompare(String(a.id)))
    const ordered = orderLikePaletteGroups(shuffled, paletteGroups, 'base')

    const expectedRemaining = expectedBaseGroups
      .map((group) => ({ title: group.title, items: group.items.filter((label) => !filteredOut.has(label)) }))
      .filter((group) => group.items.length > 0)
    expect(groupByFirstTag(ordered)).toEqual(expectedRemaining)
  })

  it('places unmatched items at the end with stable original order and keeps custom scope order', () => {
    const unmatchedA = { name: '额外甲', tags: ['其他'] }
    const unmatchedB = { name: '额外乙', tags: ['其他'] }
    const target = paletteGroups[1].items[0]
    const known = { name: target.label, tags: [paletteGroups[1].title] }
    const ordered = orderLikePaletteGroups([unmatchedB, known, unmatchedA], paletteGroups, 'base')
    expect(ordered).toEqual([known, unmatchedB, unmatchedA])

    const customItems = [{ name: '自定义B', tags: ['自定义'] }, { name: '自定义A', tags: ['自定义'] }]
    const customOrdered = orderLikePaletteGroups(customItems, paletteGroups, 'custom')
    expect(customOrdered).toEqual(customItems)
    expect(customOrdered).not.toBe(customItems)
  })
})
