import { describe, expect, it } from 'vitest'
import {
  compileNavMatchFunc,
  navDefaultMatch,
  navFilterLinks,
  navIsCurrentUrl,
  navLinks,
  navMoveLink,
  navNormalizeLinks,
  navOverflowVisibleCount,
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

describe('nav URL active', () => {
  const location = { pathname: '/nav', search: '?tab=2&x=1' }

  it('matches pathname and query subset like Amis isCurrentUrl', () => {
    expect(navIsCurrentUrl('/nav', location)).toBe(true)
    expect(navIsCurrentUrl('/nav?tab=2', location)).toBe(true)
    expect(navIsCurrentUrl('?tab=2', location)).toBe(true)
    expect(navIsCurrentUrl('/nav?tab=3', location)).toBe(false)
    expect(navIsCurrentUrl('/nav?tab=2&x=1&y=9', location)).toBe(false)
    expect(navIsCurrentUrl('/other', location)).toBe(false)
    expect(navIsCurrentUrl('', location)).toBe(false)
  })

  it('marks URL matches active, honors explicit active:false and disabled', () => {
    const links = navNormalizeLinks(
      [
        { label: 'Home', to: '/home' },
        { label: 'API', to: '/nav?tab=2' },
        { label: 'Off', to: '/nav', active: false },
        { label: 'Disabled', to: '/nav', disabled: true },
      ],
      {},
      {},
      { location },
    )
    expect(links.map((link) => link.active)).toEqual([false, true, false, false])
  })

  it('evaluates activeOn against data, then location, and unfolds active ancestors', () => {
    const links = navNormalizeLinks(
      [
        {
          label: 'Parent',
          activeOn: 'fromPath || pathname === "/nav"',
          children: [{ label: 'Child', activeOn: 'pathname === "/nav"' }],
        },
      ],
      {},
      {},
      { location },
    )
    expect(links[0].active).toBe(true)
    expect(links[0].unfolded).toBe(true)
  })

  it('marks a level boundary item active when a hidden descendant matches the URL', () => {
    const links = navNormalizeLinks(
      [
        {
          label: 'Section',
          children: [
            {
              label: 'Group',
              children: [{ label: 'Deep', to: '/nav' }],
            },
          ],
        },
      ],
      { level: 2 },
      {},
      { location },
    )
    expect(links[0].children.map((link) => link.label)).toEqual(['Group'])
    expect(links[0].children[0].children).toEqual([])
    expect(links[0].children[0].active).toBe(true)
  })
})

describe('nav search helpers', () => {
  it('default match checks label/title/key and always accepts parents with children', () => {
    expect(navDefaultMatch({ label: 'Nav 2' }, '2')).toBe(true)
    expect(navDefaultMatch({ title: 'Alpha' }, 'alp')).toBe(true)
    expect(navDefaultMatch({ key: 'settings' }, 'set')).toBe(true)
    expect(navDefaultMatch({ label: 'Nav 3' }, 'zzz')).toBe(false)
    expect(navDefaultMatch({ label: 'Nav 3', children: [{ label: 'x' }] }, 'zzz')).toBe(true)
  })

  it('filters children and unfolds matched branches', () => {
    const raw = [
      { label: 'Nav 1', searchKey: '1' },
      {
        label: 'Nav 2',
        searchKey: '2',
        children: [
          { label: 'Nav 2-1', searchKey: '2-1', children: [{ label: 'Nav 2-1-1', searchKey: '2-1-1' }] },
        ],
      },
    ]
    const filtered = navFilterLinks(raw, '2-1', (link, keyword) => link.searchKey === keyword)
    expect(filtered).toEqual([
      {
        label: 'Nav 2',
        searchKey: '2',
        unfolded: true,
        children: [
          {
            label: 'Nav 2-1',
            searchKey: '2-1',
            unfolded: true,
            children: [{ label: 'Nav 2-1-1', searchKey: '2-1-1' }],
          },
        ],
      },
    ])
    expect(navFilterLinks(raw, '', () => true)).toEqual([])
  })

  it('compiles custom match funcs only in trusted mode and accepts real functions', () => {
    const trusted = compileNavMatchFunc('return link.searchKey === keyword;', true)
    expect(trusted?.({ searchKey: '2-1' }, '2-1')).toBe(true)
    expect(compileNavMatchFunc('return true;', false)).toBeNull()
    const fn = (link: Record<string, unknown>, keyword: string) => link.key === keyword
    expect(compileNavMatchFunc(fn, false)).toBe(fn)
  })
})

describe('navOverflowVisibleCount', () => {
  it('shows everything when it fits or maxVisibleCount is not smaller', () => {
    expect(navOverflowVisibleCount([50, 50, 50], 400, 60)).toBe(3)
    expect(navOverflowVisibleCount([50, 50, 50], 400, 60, 5)).toBe(3)
  })

  it('computes the largest fitting prefix including the indicator', () => {
    expect(navOverflowVisibleCount([100, 100, 100, 100], 360, 40)).toBe(3)
    expect(navOverflowVisibleCount([100, 100, 100, 100], 360, 40, 2)).toBe(2)
    expect(navOverflowVisibleCount([100, 100], 80, 40)).toBe(0)
  })
})

describe('navMoveLink', () => {
  const links = [
    { label: 'A', children: [{ label: 'A-1' }] },
    { label: 'B' },
    { label: 'C' },
  ]

  it('moves a node before/after siblings without mutating the source', () => {
    const moved = navMoveLink(links, [0], [2], 'bottom') as Array<Record<string, any>>
    expect(moved.map((item) => item.label)).toEqual(['B', 'C', 'A'])
    expect(links.map((item) => item.label)).toEqual(['A', 'B', 'C'])
  })

  it('moves a node up and computes the adjusted target index', () => {
    const moved = navMoveLink(links, [2], [0], 'top') as Array<Record<string, any>>
    expect(moved.map((item) => item.label)).toEqual(['C', 'A', 'B'])
  })

  it('drops a node into another node children when position is self', () => {
    const moved = navMoveLink(links, [2], [0], 'self') as Array<Record<string, any>>
    expect(moved.map((item) => item.label)).toEqual(['A', 'B'])
    expect(moved[0].children.map((item: any) => item.label)).toEqual(['A-1', 'C'])
  })

  it('ignores invalid moves into its own subtree and same target', () => {
    expect(navMoveLink(links, [0], [0], 'bottom')).toEqual(links)
    expect(navMoveLink(links, [0], [0, 0], 'self')).toEqual(links)
  })
})
