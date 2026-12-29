// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  cityCaps.length = 0
})

const cityCaps: Array<{ value: unknown; keys: string[] }> = []
registerAction('nestedSelectMobileProbe', (_action: unknown, ctx: unknown) => {
  const ev = (ctx as { event?: VamisEvent }).event
  const data = (ev?.data || {}) as Record<string, unknown>
  cityCaps.push({ value: data.value, keys: Object.keys(data) })
})

function mount(
  schema: unknown,
  env: Record<string, unknown> = {},
  data?: Record<string, unknown>,
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema,
    { data },
    { notify: () => {}, ...env } as Parameters<typeof embed>[3],
  )
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 4) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formVal(scoped: ReturnType<typeof embed>, name = 'cf') {
  return (scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined)
    ?.getData?.()
}

const treeOptions = [
  {
    label: '水果',
    value: 'Fruits',
    children: [
      { label: '苹果', value: 'Apple' },
      { label: '香蕉', value: 'Banana' },
      { label: '黑莓', value: 'Blackberry' },
    ],
  },
  {
    label: '蔬菜',
    value: 'Vegetables',
    children: [
      { label: '西兰花', value: 'Broccoli' },
      { label: '菠菜', value: 'Spinach' },
    ],
  },
  {
    label: '谷物',
    value: 'Grain',
    children: [
      { label: '小麦', value: 'Wheat' },
      { label: '水稻', value: 'Rice' },
    ],
  },
]

const simpleOptions = [
  { label: 'A', value: 'a' },
  {
    label: 'B',
    value: 'b',
    children: [
      { label: 'B-1', value: 'b-1' },
      { label: 'B-2', value: 'b-2' },
      { label: 'B-3', value: 'b-3' },
    ],
  },
  { label: 'C', value: 'c' },
]

function optionRow(label: string): HTMLElement {
  const row = [...document.querySelectorAll<HTMLElement>('.vamis-nested-select-cascader__option')]
    .find((item) =>
      item.querySelector('.vamis-nested-select-cascader__option-text')?.textContent?.trim() === label,
    )
  expect(row, `option ${label}`).toBeTruthy()
  return row!
}

function clickCheckbox(label: string) {
  const box = optionRow(label).querySelector<HTMLElement>(
    '.vamis-nested-select-cascader__check .vamis-checkbox',
  )
  expect(box, `checkbox ${label}`).toBeTruthy()
  box!.click()
}

async function openMobile(host: HTMLElement) {
  ;(host.querySelector('.vamis-nested-select') as HTMLElement).click()
  await vi.waitFor(() => expect(document.querySelector('.vamis-nested-select-cascader')).toBeTruthy())
  await flush(2)
}

async function confirmMobile() {
  ;(document.querySelector('.vamis-nested-select-cascader__confirm') as HTMLButtonElement).click()
  await flush(6)
}

function mobileForm(schema: Record<string, unknown>) {
  return {
    type: 'form',
    name: 'cf',
    body: [
      { type: 'nested-select', name: 'ns', label: '级联', ...schema },
      { type: 'tpl', tpl: 'NS=${ns|json}' },
    ],
  }
}

describe('NestedSelect maxTagCount desktop parity', () => {
  it('folds tags beyond maxTagCount, shows overflowTagPopover title/tags and removes tags from both places', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'cf',
      body: [
        {
          type: 'nested-select',
          name: 'ns',
          label: '级联',
          multiple: true,
          maxTagCount: 2,
          overflowTagPopover: { title: '已选项', tooltipClassName: 'ns-overflow-test' },
          value: 'Apple,Banana,Blackberry,Vegetables,Wheat,Rice',
          options: treeOptions,
        },
        { type: 'tpl', tpl: 'NS=${ns}' },
      ],
    }, { mobileUI: false })
    await flush()
    const trigger = host.querySelector('.vamis-nested-select') as HTMLElement
    expect(trigger.classList.contains('is-folded-tags')).toBe(true)
    const visibleLabels = () => [...host.querySelectorAll<HTMLElement>(
      '.vamis-nested-select__value-wrap > .vamis-nested-select__tag:not(.vamis-nested-select__overflow) .vamis-nested-select__tag-label',
    )].map((el) => el.textContent?.trim())
    expect(visibleLabels()).toEqual(['水果 / 苹果', '水果 / 香蕉'])
    expect(host.querySelector('.vamis-nested-select__overflow')?.textContent?.trim()).toBe('+ 4 ...')

    host.querySelector('.vamis-nested-select__overflow')!.dispatchEvent(
      new MouseEvent('mouseenter', { bubbles: true }),
    )
    await vi.waitFor(() =>
      expect(document.querySelector('.vamis-nested-select-overflow .vamis-tooltip__title')?.textContent?.trim()).toBe('已选项'),
    )
    expect(document.querySelector('.ns-overflow-test')).toBeTruthy()
    const overflowLabels = [...document.querySelectorAll<HTMLElement>(
      '.vamis-nested-select-overflow__grid .vamis-nested-select__tag-label',
    )].map((el) => el.textContent?.trim())
    expect(overflowLabels).toEqual(['水果 / 黑莓', '蔬菜', '谷物 / 小麦', '谷物 / 水稻'])

    // 从溢出浮层移除黑莓：保留其余 5 项
    const restBlackberry = [...document.querySelectorAll<HTMLElement>(
      '.vamis-nested-select-overflow__grid .vamis-nested-select__tag',
    )].find((tag) => tag.textContent?.includes('水果 / 黑莓'))
    ;(restBlackberry?.querySelector('.vamis-nested-select__tag-close') as HTMLButtonElement).click()
    await flush(4)
    expect((formVal(scoped) as Record<string, unknown>).ns).toBe('Apple,Banana,Vegetables,Wheat,Rice')
    expect(host.querySelector('.vamis-nested-select__overflow')?.textContent?.trim()).toBe('+ 3 ...')

    // 从触发器移除第一项苹果
    ;(host.querySelector('.vamis-nested-select__value-wrap .vamis-nested-select__tag-close') as HTMLButtonElement).click()
    await flush(4)
    expect((formVal(scoped) as Record<string, unknown>).ns).toBe('Banana,Vegetables,Wheat,Rice')
    expect(visibleLabels()).toEqual(['水果 / 香蕉', '蔬菜'])
    expect(host.querySelector('.vamis-nested-select__overflow')?.textContent?.trim()).toBe('+ 2 ...')
    expect(host.querySelector('.vamis-html')?.textContent).toContain('NS=Banana,Vegetables,Wheat,Rice')
  })

  it('keeps all tags when maxTagCount is absent and ignores maxTagCount in single mode', async () => {
    const { host } = mount({
      type: 'form',
      name: 'cf',
      body: [
        {
          type: 'nested-select',
          name: 'ns',
          multiple: true,
          value: 'Apple,Banana,Blackberry',
          options: treeOptions,
        },
      ],
    }, { mobileUI: false })
    await flush()
    expect(host.querySelectorAll('.vamis-nested-select__value-wrap .vamis-nested-select__tag')).toHaveLength(3)
    expect(host.querySelector('.vamis-nested-select__overflow')).toBeNull()
    mounts.pop()?.unmount()
    document.body.innerHTML = ''

    const single = mount({
      type: 'form',
      name: 'cf',
      body: [
        {
          type: 'nested-select',
          name: 'ns',
          maxTagCount: 1,
          value: 'b-2',
          options: simpleOptions,
        },
      ],
    }, { mobileUI: false })
    await flush()
    expect(single.host.querySelector('.vamis-nested-select__single')?.textContent?.trim()).toBe('B / B-2')
    expect(single.host.querySelector('.vamis-nested-select__overflow')).toBeNull()
  })
})

describe('NestedSelect mobile Cascader parity', () => {
  it('opens PopUp Cascader, expands B, commits B-2 on confirm, emits change and discards edits on cancel', async () => {
    cityCaps.length = 0
    const { host, scoped } = mount(
      {
        type: 'form',
        name: 'cf',
        body: [
          {
            type: 'nested-select',
            name: 'ns',
            label: '级联',
            options: simpleOptions,
            onEvent: { change: { actions: [{ actionType: 'nestedSelectMobileProbe' }] } },
          },
          { type: 'tpl', tpl: 'NS=${ns}' },
        ],
      },
      { mobileUI: true },
    )
    await flush()
    const trigger = host.querySelector('.vamis-nested-select') as HTMLElement
    expect(trigger.classList.contains('is-mobile')).toBe(true)
    expect(trigger.tagName).toBe('DIV')
    expect(host.querySelector('.vamis-nested-select__suffix svg')).toBeTruthy()
    expect(host.querySelector('.vamis-nested-select__placeholder')?.textContent?.trim()).toBe('请选择')
    await openMobile(host)
    const popup = document.querySelector('.vamis-popup.vamis-nested-select-popup') as HTMLElement
    expect(popup).toBeTruthy()
    expect(popup.style.height).toBe('340px')
    expect(popup.querySelector('.vamis-popup__bar')).toBeNull()
    expect([...popup.querySelectorAll('.vamis-nested-select-cascader__cancel, .vamis-nested-select-cascader__confirm')].map((el) => el.textContent?.trim()))
      .toEqual(['取消', '确认'])
    // depth=2: 根列 + 1 个空占位列
    expect(popup.querySelectorAll('.vamis-nested-select-cascader__tab')).toHaveLength(2)
    expect([...popup.querySelectorAll('.vamis-nested-select-cascader__option-text')].map((el) => el.textContent?.trim()))
      .toEqual(['A', 'B', 'C'])

    optionRow('B').click()
    await flush()
    expect(document.querySelectorAll('.vamis-nested-select-cascader__tab')).toHaveLength(2)
    expect(optionRow('B').classList.contains('is-selected')).toBe(true)
    expect(optionRow('B').classList.contains('is-active')).toBe(true)
    expect([...document.querySelectorAll('.vamis-nested-select-cascader__option-text')].map((el) => el.textContent?.trim()))
      .toEqual(['A', 'B', 'C', 'B-1', 'B-2', 'B-3'])

    optionRow('B-2').click()
    await flush()
    expect([...document.querySelectorAll('.vamis-nested-select-cascader__option.is-selected .vamis-nested-select-cascader__option-text')].map((el) => el.textContent?.trim()))
      .toEqual(['B-2'])
    await confirmMobile()
    expect((formVal(scoped) as Record<string, unknown>).ns).toBe('b-2')
    expect(host.querySelector('.vamis-nested-select__single')?.textContent?.trim()).toBe('B / B-2')
    expect(host.querySelector('.vamis-html')?.textContent).toContain('NS=b-2')
    expect(cityCaps).toHaveLength(1)
    expect(cityCaps[0].value).toBe('b-2')
    expect(cityCaps[0].keys).toContain('ns')

    // 关闭动画后重开：草稿回到已确认值
    await new Promise((resolve) => setTimeout(resolve, 550))
    await openMobile(host)
    expect([...document.querySelectorAll('.vamis-nested-select-cascader__option.is-selected .vamis-nested-select-cascader__option-text')].map((el) => el.textContent?.trim()))
      .toEqual(['B-2'])
    optionRow('A').click()
    await flush()
    ;(document.querySelector('.vamis-nested-select-cascader__cancel') as HTMLButtonElement).click()
    await flush(6)
    expect((formVal(scoped) as Record<string, unknown>).ns).toBe('b-2')
    expect(host.querySelector('.vamis-nested-select__single')?.textContent?.trim()).toBe('B / B-2')
    expect(cityCaps).toHaveLength(1)
  })

  it('onlyLeaf single expands parents without selecting and writes the leaf', async () => {
    const { host, scoped } = mount(
      mobileForm({ options: simpleOptions, onlyLeaf: true }),
      { mobileUI: true },
    )
    await flush()
    await openMobile(host)
    optionRow('B').click()
    await flush()
    expect([...document.querySelectorAll('.vamis-nested-select-cascader__option.is-selected')]).toHaveLength(0)
    optionRow('B-1').click()
    await flush()
    expect([...document.querySelectorAll('.vamis-nested-select-cascader__option.is-selected .vamis-nested-select-cascader__option-text')].map((el) => el.textContent?.trim()))
      .toEqual(['B-1'])
    await confirmMobile()
    expect((formVal(scoped) as Record<string, unknown>).ns).toBe('b-1')
  })

  it('multiple selection follows cascade / withChildren / onlyChildren / default parent aggregation on confirm', async () => {
    const cases: Array<{ flags: Record<string, unknown>; flow: Array<[string, 'check'?]>; expected: string }> = [
      { flags: { cascade: true }, flow: [['B']], expected: 'b' },
      { flags: { withChildren: true }, flow: [['B']], expected: 'b,b-1,b-2,b-3' },
      { flags: { onlyChildren: true }, flow: [['B']], expected: 'b-1,b-2,b-3' },
      {
        flags: {},
        flow: [['B-1'], ['B-2'], ['B-3']],
        expected: 'b',
      },
    ]
    for (const item of cases) {
      const { host, scoped } = mount(
        mobileForm({ options: simpleOptions, multiple: true, ...item.flags }),
        { mobileUI: true },
      )
      await flush()
      await openMobile(host)
      if (item.flow.some(([label]) => label.includes('-'))) {
        optionRow('B').click()
        await flush()
      }
      for (const [label] of item.flow) {
        clickCheckbox(label)
        await flush(2)
      }
      await confirmMobile()
      expect((formVal(scoped) as Record<string, unknown>).ns, JSON.stringify(item.flags)).toBe(item.expected)
      scoped.unmount()
      document.body.innerHTML = ''
    }
  })

  it('hides search input on mobile, folds mobile tags and closes PopUp on mask without committing', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        name: 'cf',
        body: [
          {
            type: 'nested-select',
            name: 'ns',
            label: '级联',
            multiple: true,
            searchable: true,
            maxTagCount: 1,
            value: 'a,b',
            options: simpleOptions,
          },
          { type: 'tpl', tpl: 'NS=${ns}' },
        ],
      },
      { mobileUI: true },
    )
    await flush()
    expect(host.querySelector('.vamis-nested-select__search-input')).toBeNull()
    expect(host.querySelectorAll('.vamis-nested-select__value-wrap > .vamis-nested-select__tag:not(.vamis-nested-select__overflow)')).toHaveLength(1)
    expect(host.querySelector('.vamis-nested-select__overflow')?.textContent?.trim()).toBe('+ 1 ...')
    await openMobile(host)
    optionRow('C').click()
    await flush()
    clickCheckbox('C')
    await flush()
    ;(document.querySelector('.vamis-popup__mask') as HTMLElement).click()
    await flush(6)
    expect((formVal(scoped) as Record<string, unknown>).ns).toBe('a,b')
    expect(host.querySelector('.vamis-html')?.textContent).toContain('NS=a,b')
  })
})
