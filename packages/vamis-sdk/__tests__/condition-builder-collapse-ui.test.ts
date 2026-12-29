import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

const FIELDS = [
  { label: '文本', type: 'text', name: 'text' },
  { label: '数字', type: 'number', name: 'number' },
]

const rule = (field = 'text') => ({ left: { type: 'field', field }, op: 'equal', right: '' })

async function mountBuilder(value: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  mounts.push(
    embed(host, {
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'conditions',
          label: '条件组件',
          value,
          fields: FIELDS,
        },
      ],
    }),
  )
  await nextTick()
  await nextTick()
  return host
}

const groups = (host: Element) => Array.from(host.querySelectorAll('.vamis-cb-group'))
const groupAtDepth = (host: Element, depth: number) =>
  host.querySelector(`.vamis-cb-group[data-depth="${depth}"]`) as HTMLElement
const directBody = (group: Element) =>
  group.querySelector(':scope > .vamis-cb-group__body-wrapper > .vamis-cb-group__body') as HTMLElement
const directRows = (group: Element) =>
  directBody(group).querySelectorAll(':scope > .vamis-cb-group-row, :scope > .vamis-cb-item')
const ownExpand = (group: Element) =>
  directBody(group).querySelector(':scope > .vamis-cb-group__expand > span') as HTMLElement | null
const arrow = (group: Element) =>
  group.querySelector(':scope > .vamis-cb-group__toolbar > .vamis-cb-group__collapse') as HTMLElement
const ownActions = (group: Element) =>
  group.querySelector(':scope > .vamis-cb-group__body-wrapper > .vamis-cb-group__actions') as HTMLElement | null
const isCollapsed = (group: Element) => arrow(group)?.classList.contains('is-collapse')

function nestedValue() {
  return {
    conjunction: 'and',
    children: [
      {
        conjunction: 'and',
        children: [
          { conjunction: 'and', children: [rule('text'), rule('number')] },
          rule('number'),
        ],
      },
      { conjunction: 'and', children: [rule('text'), rule('text')] },
      rule('text'),
    ],
  }
}

describe('condition-builder 折叠与展开全部（对齐 Amis Group.tsx / GroupOrItem.tsx）', () => {
  it('外层折叠沿 children[0] 链路逐层渲染各自的展开全部，每层可独立展开', async () => {
    const host = await mountBuilder(nestedValue())
    expect(groups(host).length).toBe(4)

    arrow(groupAtDepth(host, 0)).click()
    await nextTick()

    expect(groups(host).length).toBe(3)
    const root = groupAtDepth(host, 0)
    const g1 = groupAtDepth(host, 1)
    const g2 = groupAtDepth(host, 2)
    for (const group of [root, g1, g2]) {
      expect(isCollapsed(group)).toBe(true)
      expect(directRows(group).length).toBe(1)
      expect(ownExpand(group)).toBeTruthy()
      expect(ownActions(group)).toBeNull()
    }
    expect(host.querySelectorAll('.vamis-cb-group__expand').length).toBe(3)

    // 最内层独立展开：外层仍保持折叠
    ownExpand(g2)!.click()
    await nextTick()
    expect(ownExpand(g2)).toBeNull()
    expect(directRows(g2).length).toBe(2)
    expect(ownActions(g2)).toBeTruthy()
    expect(isCollapsed(root)).toBe(true)
    expect(isCollapsed(g1)).toBe(true)
    expect(host.querySelectorAll('.vamis-cb-group__expand').length).toBe(2)

    // 中间层独立展开：最外层仍保持折叠
    ownExpand(g1)!.click()
    await nextTick()
    expect(ownExpand(g1)).toBeNull()
    expect(directRows(g1).length).toBe(2)
    expect(isCollapsed(root)).toBe(true)
    expect(host.querySelectorAll('.vamis-cb-group__expand').length).toBe(1)

    // 展开最外层：全部展开，无展开栏
    ownExpand(root)!.click()
    await nextTick()
    expect(host.querySelectorAll('.vamis-cb-group__expand').length).toBe(0)
    expect(directRows(root).length).toBe(3)
    expect(isCollapsed(root)).toBe(false)
  })

  it('外层折叠状态变化时同步子组折叠态（对齐 Amis componentDidUpdate）', async () => {
    const host = await mountBuilder(nestedValue())
    const root = groupAtDepth(host, 0)
    const g1 = groupAtDepth(host, 1)

    // 先单独折叠内层 G1（级联折叠 G_sub），根层保持展开
    arrow(g1).click()
    await nextTick()
    expect(isCollapsed(g1)).toBe(true)
    expect(isCollapsed(groupAtDepth(host, 2))).toBe(true)
    expect(isCollapsed(root)).toBe(false)
    expect(ownActions(root)).toBeTruthy()
    expect(host.querySelectorAll('.vamis-cb-group__expand').length).toBe(2)

    // 折叠再展开根层，子层被外层状态同步回展开
    arrow(root).click()
    await nextTick()
    arrow(root).click()
    await nextTick()
    expect(host.querySelectorAll('.vamis-cb-group__expand').length).toBe(0)
    expect(isCollapsed(g1)).toBe(false)
  })

  it('子组只有 1 个子条件时父组折叠仍渲染子组展开栏（对齐 Amis CBGroup-body-collapse）', async () => {
    const host = await mountBuilder({
      conjunction: 'and',
      children: [{ conjunction: 'and', children: [rule('text')] }, rule('number')],
    })
    const root = groupAtDepth(host, 0)
    arrow(root).click()
    await nextTick()

    expect(groups(host).length).toBe(2)
    const g1 = groupAtDepth(host, 1)
    expect(directRows(g1).length).toBe(1)
    expect(arrow(g1)).toBeNull() // 子组仅 1 个子节点，不显示折叠箭头
    expect(ownExpand(g1)).toBeTruthy()
    expect(ownExpand(root)).toBeTruthy()
  })

  it('组行悬停高亮只落在最内层组行，mouseout 冒泡后清除', async () => {
    const host = await mountBuilder(nestedValue())
    const rows = Array.from(host.querySelectorAll('.vamis-cb-group-row')) as HTMLElement[]
    // 最深一层组行（包裹 depth=2 的行）
    const innerRow = groups(host)
      .map((g) => g.querySelector(':scope > .vamis-cb-group__body-wrapper > .vamis-cb-group__body > .vamis-cb-group-row'))
      .filter(Boolean)
      .pop() as HTMLElement
    const innerItem = innerRow.querySelector('.vamis-cb-item') as HTMLElement
    innerItem.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    await nextTick()

    const hovered = rows.filter((row) => row.classList.contains('is-hover'))
    expect(hovered.length).toBe(1)
    expect(hovered[0]).toBe(innerRow)

    innerItem.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
    await nextTick()
    expect(rows.some((row) => row.classList.contains('is-hover'))).toBe(false)
  })
})
