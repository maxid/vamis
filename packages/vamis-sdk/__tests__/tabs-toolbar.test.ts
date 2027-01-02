import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dayjs, getRenderers, parseSchemaText, validateSchema, type SchemaObject } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import { embed } from '../src/embed'
import '@maxid-open/vamis'
import { applySchemaScope } from '../../../playground/src/docs/schema-scope'
import tabsDocMd from '../../../website/src/components/tabs.md?raw'
import bgsDocMd from '../../../website/src/components/form/button-group-select.md?raw'
import genSourceForBgs from '../../../website/scripts/gen-component-pages.mjs?raw'

const mounts: Array<ReturnType<typeof embed>> = []
const docMounted: Array<{ app: App; host: HTMLElement }> = []

afterEach(() => {
  while (docMounted.length) {
    const item = docMounted.pop()!
    item.app.unmount()
    item.host.remove()
  }
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, data?: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, { notify: () => {}, ...(env || {}) } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await nextTick()
}

function click(el: Element | null | undefined) {
  if (!el) throw new Error('missing element to click')
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

function activePaneText(host: HTMLElement) {
  return host.querySelector<HTMLElement>('.vamis-tabs__pane.is-active')?.textContent?.trim()
}

function toolbarButtons(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLButtonElement>('[data-vamis-tabs-toolbar] [data-slot="button"]')]
}

function toolbarQuickActive(host: HTMLElement) {
  return toolbarButtons(host).map((b) => b.classList.contains('ButtonGroup-button--active'))
}

function rangeInputs(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLInputElement>('[data-vamis-tabs-toolbar] input')]
}

describe('Tabs toolbar：标签栏右侧复合工具栏与跨面板数据联动', () => {
  it('toolbar 支持数组与单对象 SchemaNode，保留 toolbarClassName', async () => {
    const { host } = mount({
      type: 'tabs',
      toolbarClassName: 'custom-toolbar-cls',
      toolbar: [
        { type: 'button', label: '导出' },
        { type: 'button', label: '刷新' },
      ],
      tabs: [{ title: 'Tab A', body: 'A' }],
    })
    await flush()
    const nav = host.querySelector('[data-vamis-tabs-nav]')!
    expect(nav.classList.contains('is-toolbar')).toBe(true)
    const bar = host.querySelector<HTMLElement>('[data-vamis-tabs-toolbar]')!
    expect(bar.classList.contains('custom-toolbar-cls')).toBe(true)
    expect(bar.querySelectorAll(':scope > .vamis-node')).toHaveLength(2)
    expect(toolbarButtons(host).map((b) => b.textContent?.trim())).toEqual(['导出', '刷新'])

    const single = mount({
      type: 'tabs',
      toolbar: { type: 'button', label: '单工具' },
      tabs: [{ title: 'Tab A', body: 'A' }],
    })
    await flush()
    expect(single.host.querySelector('[data-vamis-tabs-toolbar]')?.textContent?.trim()).toBe('单工具')
  })

  it('支持「今日/本周/本月/本年」快捷区间 + 日期范围选择，联动两个选项卡内的数据展示', async () => {
    const schema = {
      type: 'page',
      data: {
        preset: 'week',
        range: ['2027-01-04', '2027-01-10'],
      },
      body: [
        {
          type: 'tabs',
          id: 'sales-tabs',
          tabsMode: 'line',
          toolbar: [
            {
              type: 'button-group-select',
              name: 'preset',
              label: false,
              appearance: 'text',
              options: [
                { label: '今日', value: 'today' },
                { label: '本周', value: 'week' },
                { label: '本月', value: 'month' },
                { label: '本年', value: 'year' },
              ],
              onEvent: {
                change: {
                  actions: [
                    { actionType: 'setValue', expression: "value === 'today'", args: { range: ["${STARTOF(TODAY(), 'day', 'YYYY-MM-DD')}", "${STARTOF(TODAY(), 'day', 'YYYY-MM-DD')}"] } },
                    { actionType: 'setValue', expression: "value === 'week'", args: { range: ["${STARTOF(TODAY(), 'week', 'YYYY-MM-DD')}", "${ENDOF(TODAY(), 'week', 'YYYY-MM-DD')}"] } },
                    { actionType: 'setValue', expression: "value === 'month'", args: { range: ["${STARTOF(TODAY(), 'month', 'YYYY-MM-DD')}", "${ENDOF(TODAY(), 'month', 'YYYY-MM-DD')}"] } },
                    { actionType: 'setValue', expression: "value === 'year'", args: { range: ["${STARTOF(TODAY(), 'year', 'YYYY-MM-DD')}", "${ENDOF(TODAY(), 'year', 'YYYY-MM-DD')}"] } },
                  ],
                },
              },
            },
            {
              type: 'input-date-range',
              id: 'sales-range',
              name: 'range',
              label: false,
              format: 'YYYY-MM-DD',
              joinValues: false,
              animation: false,
              onEvent: {
                change: {
                  actions: [{ actionType: 'setValue', args: { preset: '' } }],
                },
              },
            },
          ],
          tabs: [
            {
              title: '销售额',
              body: [{ type: 'tpl', tpl: '销售额数据 ${preset} [${range[0]} ~ ${range[1]}]' }],
            },
            {
              title: '访问量',
              body: [{ type: 'tpl', tpl: '访问量数据 ${preset} [${range[0]} ~ ${range[1]}]' }],
            },
          ],
        },
      ],
    }

    const res = validateSchema(schema, {
      availableTypes: ['page', 'tabs', 'button-group-select', 'input-date-range', 'tpl'],
    })
    expect(res.diagnostics.filter((d) => d.severity === 'error')).toEqual([])

    const { host } = mount(schema)
    await flush()

    const bar = host.querySelector('[data-vamis-tabs-toolbar]')!
    expect(bar.querySelectorAll('.vamis-tabs__toolbar > .vamis-node').length).toBe(2)
    expect(bar.querySelector('[data-vamis-button-group]')?.classList.contains('is-text-options')).toBe(true)
    expect(toolbarButtons(host).map((b) => b.textContent?.trim())).toEqual(['今日', '本周', '本月', '本年'])

    // 初始：本周激活，日期框与两个面板共享 range
    expect(toolbarQuickActive(host)).toEqual([false, true, false, false])
    expect(rangeInputs(host).slice(0, 2).map((i) => i.value)).toEqual(['2027-01-04', '2027-01-10'])
    expect(activePaneText(host)).toContain('销售额数据 week [2027-01-04 ~ 2027-01-10]')

    // 点击「本月」→ 公式求值出本月起止日期，同时刷新按钮高亮、日期框与面板内容
    click(toolbarButtons(host).find((b) => b.textContent?.trim() === '本月'))
    const monthStart = dayjs().startOf('month').format('YYYY-MM-DD')
    const monthEnd = dayjs().endOf('month').format('YYYY-MM-DD')
    await vi.waitFor(() => {
      expect(toolbarQuickActive(host)).toEqual([false, false, true, false])
      expect(rangeInputs(host).slice(0, 2).map((i) => i.value)).toEqual([monthStart, monthEnd])
      expect(activePaneText(host)).toContain(`销售额数据 month [${monthStart} ~ ${monthEnd}]`)
    })

    click(toolbarButtons(host).find((b) => b.textContent?.trim() === '今日'))
    await vi.waitFor(() => {
      expect(toolbarQuickActive(host)).toEqual([true, false, false, false])
    })

    // 切到「访问量」→ toolbar 状态保留，新面板同样读到最新范围
    click(host.querySelectorAll('.vamis-tabs__links > .vamis-tabs__link')[1])
    await vi.waitFor(() => {
      expect(activePaneText(host)).toContain('访问量数据')
    })
    expect(host.querySelector('[data-vamis-tabs-toolbar]')).toBe(bar)
    const todayText = dayjs().format('YYYY-MM-DD')
    expect(activePaneText(host)).toContain(`访问量数据 today [${todayText} ~ ${todayText}]`)

    // 手动在弹层日历选 5 号与 15 号并确认 → range 更新，且 onEvent.change 清掉快捷预设高亮
    click(host.querySelector('[data-vamis-tabs-toolbar] input'))
    await nextTick()
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    const pickDay = (label: string) => {
      const cells = [...document.querySelectorAll<HTMLElement>('.vamis-date-range__popover td:not(.is-other):not(.is-disabled)')].filter(
        (td) => (td.textContent || '').trim() === label,
      )
      expect(cells.length).toBeGreaterThan(0)
      click(cells[0])
    }
    pickDay('5')
    await nextTick()
    pickDay('15')
    await nextTick()
    click(document.querySelector('.vamis-date-range__confirm'))

    await vi.waitFor(() => {
      expect(activePaneText(host)).toMatch(/访问量数据  \[\d{4}-\d{2}-05 ~ \d{4}-\d{2}-15\]/)
    })
    expect(toolbarQuickActive(host).every((active) => !active)).toBe(true)
    expect(rangeInputs(host).slice(0, 2).map((i) => i.value).join('')).toMatch(/^\d{4}-\d{2}-05\d{4}-\d{2}-15$/)
  })
})

describe('tabs.md 文档站同步守卫', () => {
  function extractFences(md: string) {
    const out: Array<{ scope?: string; raw: string }> = []
    for (const m of md.matchAll(/^```schema([^\n]*)\n([\s\S]*?)^```/gm)) {
      const info = m[1] || ''
      const scope = /scope\s*=\s*"?([^"\s]+)"?/.exec(info)?.[1]
      out.push({ ...(scope ? { scope } : {}), raw: (m[2] || '').trim() })
    }
    return out
  }

  function mountWithRoot(schema: SchemaObject) {
    const state = reactive({ schema, env: { trusted: false, parseLocation: false } })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render: () => h(VamisRoot as never, { schema: state.schema, env: state.env }),
    }).use(createPinia())
    app.mount(host)
    docMounted.push({ app, host })
    return { host, state }
  }

  it('章节顺序与表格格式合规，全部 schema 围栏 validateSchema 0 error 且 VamisRoot 挂载无渲染错误块', async () => {
    const h2s = [...tabsDocMd.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())
    expect(h2s.slice(-4)).toEqual(['属性表', '事件表', '动作表', '和 Amis 文档的差异'])
    expect(tabsDocMd).not.toMatch(/\|\s*版本\s*\|/)

    const types = getRenderers().flatMap((r) => [r.type, ...(r.alias || [])])
    const fences = extractFences(tabsDocMd)
    expect(fences.length).toBeGreaterThan(10)
    for (const [index, fence] of fences.entries()) {
      const schema = applySchemaScope(parseSchemaText(fence.raw), fence.scope) as SchemaObject
      const res = validateSchema(schema, { availableTypes: types, customActionTypes: ['changeActiveKey', 'deleteTab'] })
      expect(
        res.diagnostics.filter((d) => d.severity === 'error'),
        `tabs.md 第 ${index + 1} 个围栏校验失败: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`,
      ).toEqual([])
      const { host } = mountWithRoot(schema)
      for (let round = 0; round < 6; round++) await nextTick()
      expect(host.querySelector('.vamis-renderer-error'), `tabs.md 第 ${index + 1} 个围栏挂载报错`).toBeNull()
      expect(host.querySelector('[data-vamis-tabs]')).toBeTruthy()
    }
  }, 30000)

  it('文档「数据看板工具栏」活示例点击快捷区间与选项卡实时联动统计区间文本', async () => {
    const fence = extractFences(tabsDocMd).find((f) => f.raw.includes('monthSales') && f.raw.includes('门店访问量排名'))!
    expect(fence).toBeTruthy()
    const schema = applySchemaScope(parseSchemaText(fence.raw), fence.scope) as SchemaObject
    const { host } = mountWithRoot(schema)
    for (let round = 0; round < 10; round++) await nextTick()

    expect(host.querySelector('.vamis-renderer-error')).toBeNull()
    const bar = host.querySelector<HTMLElement>('[data-vamis-tabs-toolbar]')!
    expect(bar).toBeTruthy()
    const buttons = [...bar.querySelectorAll<HTMLButtonElement>('[data-slot="button"]')]
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['今日', '本周', '本月', '本年'])
    expect(bar.querySelector('[data-vamis-button-group]')?.classList.contains('is-text-options')).toBe(true)
    expect(host.querySelector('.vamis-tabs__pane.is-active')?.textContent).toContain('2027-01-04 至 2027-01-10')
    expect(host.textContent).toContain('门店销售额排名')
    expect(host.textContent).toContain('城东旗舰店')
    expect(bar.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('本周')
    // text 外观下所有选项 variant 恒定（边框/尺寸不变），选中态仅靠 ButtonGroup-button--active 区分
    expect(buttons.map((b) => b.getAttribute('data-variant'))).toEqual(['link', 'link', 'link', 'link'])
    expect(bar.querySelector('[data-vamis-button-group]')?.classList.contains('is-text-options')).toBe(true)

    click(buttons.find((b) => b.textContent?.trim() === '本年'))
    await vi.waitFor(() => {
      expect(host.querySelector('.vamis-tabs__pane.is-active')?.textContent).toContain('year')
      expect(bar.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('本年')
    })
    const yearStart = dayjs().startOf('year').format('YYYY-MM-DD')
    expect(host.querySelector('.vamis-tabs__pane.is-active')?.textContent).toContain(`${yearStart} 至 `)

    // 切到「访问量」后右侧工具栏仍是同一个节点，且新面板同样显示本年区间
    click(host.querySelectorAll('.vamis-tabs__links > .vamis-tabs__link')[1])
    for (let round = 0; round < 4; round++) await nextTick()
    expect(host.querySelector('[data-vamis-tabs-toolbar]')).toBe(bar)
    expect(host.querySelector('.vamis-tabs__pane.is-active')?.textContent).toContain(`${yearStart} 至 `)
    expect(host.querySelector('.vamis-tabs__pane.is-active')?.textContent).toContain('门店访问量排名')
  }, 20000)
})

describe('button-group-select.md 扩展文档同步守卫', () => {
  function extractBgsFences(md: string) {
    const out: Array<{ scope?: string; raw: string }> = []
    for (const m of md.matchAll(/^```schema([^\n]*)\n([\s\S]*?)^```/gm)) {
      const info = m[1] || ''
      const scope = /scope\s*=\s*"?([^"\s]+)"?/.exec(info)?.[1]
      out.push({ ...(scope ? { scope } : {}), raw: (m[2] || '').trim() })
    }
    return out
  }

  it('已登记 HANDWRITTEN 防覆盖，含 separated/ghost 小节与表格行，全部围栏校验与挂载通过', async () => {
    const md = bgsDocMd
    expect(genSourceForBgs).toContain("'/components/form/button-group-select'")
    const hwStart = genSourceForBgs.indexOf('const HANDWRITTEN = new Set([')
    const hwEnd = genSourceForBgs.indexOf('])', hwStart)
    expect(genSourceForBgs.slice(hwStart, hwEnd)).toContain("'/components/form/button-group-select'")
    expect(md).toContain('## 分开排布与文字点选按钮组')
    expect(md).toContain('| appearance |')
    expect(md).toContain('`appearance` 枚举属性')
    expect(md).toContain('## 分段选择器（滑动选中框）')
    expect(md).toContain('appearance: segmented')

    const h2s = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())
    expect(h2s.slice(-4)).toEqual(['属性表', '事件表', '动作表', '和 Amis 文档的差异'])

    const types = getRenderers().flatMap((r) => [r.type, ...(r.alias || [])])
    const fences = extractBgsFences(md)
    expect(fences.length).toBeGreaterThan(5)
    for (const [index, fence] of fences.entries()) {
      const schema = applySchemaScope(parseSchemaText(fence.raw), fence.scope) as SchemaObject
      const res = validateSchema(schema, { availableTypes: types })
      expect(res.diagnostics.filter((d) => d.severity === 'error'), `BGS 第 ${index + 1} 个围栏校验失败`).toEqual([])
      const state = reactive({ schema, env: { trusted: false, parseLocation: false } })
      const host = document.createElement('div')
      document.body.appendChild(host)
      const app = createApp({
        render: () => h(VamisRoot as never, { schema: state.schema, env: state.env }),
      }).use(createPinia())
      app.mount(host)
      docMounted.push({ app, host })
      for (let round = 0; round < 6; round++) await nextTick()
      expect(host.querySelector('.vamis-renderer-error'), `BGS 第 ${index + 1} 个围栏挂载报错`).toBeNull()
    }
  }, 30000)
})

describe('分段选择器文档活示例', () => {
  const extractBgsFences = (md: string) => {
    const out: Array<{ scope?: string; raw: string }> = []
    for (const m of md.matchAll(/^```schema([^\n]*)\n([\s\S]*?)^```/gm)) {
      const scope = /scope\s*=\s*"?([^"\s]+)"?/.exec(m[1] || '')?.[1]
      out.push({ ...(scope ? { scope } : {}), raw: (m[2] || '').trim() })
    }
    return out
  }
  it('分段选择器文档示例点击选项切换选中态并同步表单文本', async () => {
    const fence = extractBgsFences(bgsDocMd).find((f) => f.raw.includes('appearance: segmented'))!
    expect(fence).toBeTruthy()
    const schema = applySchemaScope(parseSchemaText(fence.raw), fence.scope) as SchemaObject
    const host = document.createElement('div')
    document.body.appendChild(host)
    const state = reactive({ schema, env: { trusted: false, parseLocation: false } })
    const app = createApp({
      render: () => h(VamisRoot as never, { schema: state.schema, env: state.env }),
    }).use(createPinia())
    app.mount(host)
    docMounted.push({ app, host })
    for (let round = 0; round < 10; round++) await nextTick()

    const group = host.querySelector<HTMLElement>('[data-vamis-button-group].is-segmented')!
    expect(group).toBeTruthy()
    expect(group.querySelector('.vamis-button-group__thumb')).toBeTruthy()
    expect(group.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('全部渠道')
    expect(host.textContent).toContain('当前选中渠道值：all')

    click([...group.querySelectorAll<HTMLButtonElement>('[data-slot="button"]')].find((b) => b.textContent?.trim() === '门店'))
    await vi.waitFor(() => {
      expect(group.querySelector('.ButtonGroup-button--active')?.textContent?.trim()).toBe('门店')
      expect(host.textContent).toContain('当前选中渠道值：store')
    })
  }, 20000)
})
