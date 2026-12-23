import { describe, expect, it } from 'vitest'
import { anchorNavActive, anchorNavHorizontal, anchorNavSections } from '../src/utils/anchor-nav'

const links = [
  { title: '基本信息', href: 'base', body: '基本信息内容' },
  { title: '工作信息', href: 'work', body: '工作信息内容', children: [{ title: '工作信息-1', href: 'work-1', body: '子内容' }] },
]

describe('anchorNavSections', () => {
  it('flattens links and children and marks child rows', () => {
    const sections = anchorNavSections({ links })
    expect(sections.map((row) => row.key)).toEqual(['base', 'work', 'work-1'])
    expect(sections.map((row) => row.child)).toEqual([false, false, true])
    expect(sections[2].title).toBe('工作信息-1')
  })

  it('derives child keys from the parent index cursor like Amis', () => {
    const sections = anchorNavSections({
      links: [
        { title: 'A', href: 'a', body: 'a' },
        {
          title: 'B',
          href: 'b',
          body: 'b',
          children: [{ title: 'B-1', body: 'b1', children: [{ title: 'B-1-1', body: 'b11' }] }],
        },
      ],
    })
    expect(sections.map((row) => row.key)).toEqual(['a', 'b', '1-0', '1-0-0'])
    expect(sections.map((row) => row.child)).toEqual([false, false, true, true])
  })

  it('uses the cursor as key when href is missing', () => {
    const sections = anchorNavSections({ links: [{ title: 'A', body: 'a' }, { title: 'B', body: 'b' }] })
    expect(sections.map((row) => row.key)).toEqual(['0', '1'])
  })
})

describe('anchorNavActive / direction', () => {
  it('resolves href and defaults to the first key', () => {
    const sections = anchorNavSections({ links })
    expect(anchorNavActive({ active: 'work' }, sections)).toBe('work')
    expect(anchorNavActive({}, sections)).toBe('base')
  })

  it('matches numeric index against index-based section keys only (Amis String compare)', () => {
    const noHref = anchorNavSections({
      links: [{ title: 'A', body: 'a' }, { title: 'B', body: 'b', children: [{ title: 'B-1', body: 'b1' }] }],
    })
    expect(anchorNavActive({ active: 1 }, noHref)).toBe('1')
    expect(anchorNavActive({ active: 2 }, noHref)).toBe('')
    const withHref = anchorNavSections({ links })
    expect(anchorNavActive({ active: 1 }, withHref)).toBe('')
  })

  it('keeps horizontal flag', () => {
    expect(anchorNavHorizontal({ direction: 'horizontal' })).toBe(true)
    expect(anchorNavHorizontal({})).toBe(false)
  })
})
