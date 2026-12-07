import { describe, expect, it } from 'vitest'
import {
  navLinks,
  navNormalizeLinks,
  navPayloadLinks,
  navRawLinks,
  navStacked,
} from '../src/utils/nav'

describe('navStacked', () => {
  it('defaults to stacked and honors stacked:false / mode:horizontal', () => {
    expect(navStacked({})).toBe(true)
    expect(navStacked({ stacked: false })).toBe(false)
    expect(navStacked({ mode: 'horizontal' })).toBe(false)
  })
})

describe('navRawLinks / navPayloadLinks', () => {
  const links = [{ label: 'A', to: '/a' }]

  it('reads links, body and data-bound source variables', () => {
    expect(navRawLinks({ links }, {})).toEqual(links)
    expect(navRawLinks({ body: links }, {})).toEqual(links)
    expect(navRawLinks({ source: '${nav}' }, { nav: links })).toEqual(links)
    expect(navRawLinks({ source: '/api/nav' }, {})).toEqual([])
  })

  it('extracts links from payload containers', () => {
    expect(navPayloadLinks(links)).toEqual(links)
    expect(navPayloadLinks({ links })).toEqual(links)
    expect(navPayloadLinks({ options: links })).toEqual(links)
    expect(navPayloadLinks({ items: links })).toEqual(links)
    expect(navPayloadLinks({ rows: links })).toEqual(links)
    expect(navPayloadLinks({ values: links })).toEqual([])
  })
})

describe('navNormalizeLinks', () => {
  it('numbers depth from 1 and keeps group children at the group depth', () => {
    const links = navNormalizeLinks(
      [
        {
          label: '分组',
          mode: 'group',
          children: [{ label: 'A', children: [{ label: 'A-1' }] }],
        },
        { label: 'B' },
      ],
      {},
      {},
    )

    expect(links[0].depth).toBe(1)
    expect(links[0].mode).toBe('group')
    expect(links[0].children[0].depth).toBe(1)
    expect(links[0].children[0].children[0].depth).toBe(2)
    expect(links[1].depth).toBe(1)
  })

  it('opens branches up to defaultOpenLevel but not deeper', () => {
    const links = navNormalizeLinks(
      [
        {
          label: 'L1',
          children: [
            {
              label: 'L2',
              children: [{ label: 'L3', children: [{ label: 'L4' }] }],
            },
          ],
        },
      ],
      { defaultOpenLevel: 2 },
      {},
    )

    expect(links[0].unfolded).toBe(true)
    expect(links[0].children[0].unfolded).toBe(true)
    expect(links[0].children[0].children[0].unfolded).toBe(false)
  })

  it('lets explicit unfolded win over defaultOpenLevel and deep active state', () => {
    const folded = navNormalizeLinks(
      [{ label: 'P', unfolded: false, children: [{ label: 'C' }] }],
      { defaultOpenLevel: 2 },
      {},
    )
    expect(folded[0].unfolded).toBe(false)

    const explicit = navNormalizeLinks(
      [
        {
          label: 'P',
          children: [{ label: 'C', unfolded: true, children: [{ label: 'D' }] }],
        },
      ],
      {},
      {},
    )
    expect(explicit[0].unfolded).toBe(false)
    expect(explicit[0].children[0].unfolded).toBe(true)
  })

  it('resolves active from active, activeOn and selectedId', () => {
    const links = navNormalizeLinks(
      [
        { label: 'A', active: true },
        { label: 'B', activeOn: '${flag}' },
        { label: 'C' },
      ],
      {},
      { flag: true },
      { selectedId: 'C' },
    )

    expect(links.map((link) => link.active)).toEqual([true, true, true])
  })

  it('unfolds ancestors of a deep active item', () => {
    const links = navNormalizeLinks(
      [{ label: 'P', children: [{ label: 'C', active: true }] }],
      {},
      {},
    )

    expect(links[0].unfolded).toBe(true)
  })

  it('drops items deeper than level', () => {
    const links = navNormalizeLinks(
      [{ label: 'L1', children: [{ label: 'L2', children: [{ label: 'L3' }] }] }],
      { level: 2 },
      {},
    )

    expect(links[0].label).toBe('L1')
    expect(links[0].children.map((link) => link.label)).toEqual(['L2'])
    expect(links[0].children[0].children).toEqual([])
  })

  it('keeps divider mode, dedupes duplicate ids and filters hidden items', () => {
    const links = navNormalizeLinks(
      [
        { mode: 'divider' },
        { label: '同名' },
        { label: '同名' },
        { label: '隐藏', visible: false },
      ],
      {},
      {},
    )

    expect(links.map((link) => link.label)).toEqual(['', '同名', '同名'])
    expect(links[0].mode).toBe('divider')
    expect(links.map((link) => link.id)).toEqual(['0', '同名', '同名@2'])
  })

  it('resolves label templates against data', () => {
    const links = navNormalizeLinks([{ label: '${title}', key: 'a' }], {}, { title: '标题' })
    expect(links[0].label).toBe('标题')
  })
})

describe('navLinks', () => {
  it('wraps source variables and resolves labels from data', () => {
    const links = navLinks(
      { source: '${nav}' },
      {
        name: 'Ada',
        nav: [
          { label: '动态 ${name}' },
          { label: '隐藏', visible: false },
          { label: '父级', children: [{ label: '子级' }] },
        ],
      },
    )

    expect(links).toHaveLength(2)
    expect(links[0].label).toBe('动态 Ada')
    expect(links[1].children[0].label).toBe('子级')
  })
})
