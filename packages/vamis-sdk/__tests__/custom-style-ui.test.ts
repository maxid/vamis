import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import { registerTheme } from '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { data }, env ?? ({ notify: () => {} } as Parameters<typeof embed>[3]))
  mounts.push(scoped)
  return { host, scoped }
}

async function flush() {
  await nextTick()
  await nextTick()
}

function styleText(id: string): string | null {
  return document.getElementById(id)?.textContent ?? null
}

describe('themeCss / wrapperCustomStyle pipeline (Panel)', () => {
  const schema = {
    type: 'panel',
    id: 'u:panel1',
    title: '面板标题',
    body: '面板内容',
    footer: '面板脚注',
    actions: [{ type: 'button', label: '提交' }],
    themeCss: {
      baseControlClassName: {
        'font:default': { color: 'rgb(1, 2, 3)' },
        'background:default': 'rgb(10, 11, 12)',
      },
      headerControlClassName: { 'background:default': 'rgb(4, 5, 6)' },
      titleControlClassName: { 'font:default': { fontSize: '20px' } },
      bodyControlClassName: { 'padding-and-margin:default': { paddingTop: '12px' } },
      footerControlClassName: { 'background:default': 'rgb(7, 8, 9)' },
    },
    wrapperCustomStyle: {
      root: { border: '1px solid rgb(13, 14, 15)' },
    },
  }

  it('injects themeCss + wrapperCustomStyle and applies every Panel region class', async () => {
    const { host } = mount(schema)
    await flush()

    const root = host.querySelector<HTMLElement>('[data-vamis-panel]')
    expect(root?.classList.contains('baseControlClassName-panel1')).toBe(true)
    expect(root?.classList.contains('wrapperCustomStyle-panel1')).toBe(true)
    expect(
      host.querySelector('[data-vamis-panel-heading]')?.classList.contains('headerControlClassName-panel1'),
    ).toBe(true)
    expect(
      host.querySelector('[data-vamis-panel-title]')?.classList.contains('titleControlClassName-panel1'),
    ).toBe(true)
    expect(
      host.querySelector('[data-vamis-panel-body]')?.classList.contains('bodyControlClassName-panel1'),
    ).toBe(true)
    expect(
      host.querySelector('[data-vamis-panel-footer-wrap]')?.classList.contains(
        'footerControlClassName-panel1',
      ),
    ).toBe(true)

    const themeCss = styleText('amis-panel1')
    expect(themeCss).toContain(' .baseControlClassName-panel1 {')
    expect(themeCss).toContain('color: rgb(1, 2, 3);')
    expect(themeCss).toContain('background: rgb(10, 11, 12);')
    // header 带默认皮肤类权重（对齐 Amis `.cxd-Panel-heading` 后缀）
    expect(themeCss).toContain(' .headerControlClassName-panel1.vamis-panel-heading {')
    expect(themeCss).toContain(' .titleControlClassName-panel1 {')
    expect(themeCss).toContain('font-size: 20px;')
    expect(themeCss).toContain(' .bodyControlClassName-panel1 {')
    expect(themeCss).toContain('padding-top: 12px;')
    expect(themeCss).toContain(' .footerControlClassName-panel1 {')

    const wrapper = styleText('amis-wrapperCustomStyle-panel1')
    expect(wrapper).toContain('.wrapperCustomStyle-panel1 {')
    expect(wrapper).toContain('border: 1px solid rgb(13, 14, 15);')

    // 注入顺序对齐 Amis：themeCss 在 wrapperCustomStyle 之前，后者同权重覆盖前者。
    const styles = [...document.querySelectorAll('style')].filter((node) => node.id).map((node) => node.id)
    expect(styles.indexOf('amis-panel1')).toBeGreaterThanOrEqual(0)
    expect(styles.indexOf('amis-wrapperCustomStyle-panel1')).toBeGreaterThan(
      styles.indexOf('amis-panel1'),
    )
  })

  it('removes injected styles on unmount', async () => {
    const { scoped } = mount(schema)
    await flush()
    expect(document.getElementById('amis-panel1')).not.toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-panel1')).not.toBeNull()

    scoped.unmount()
    mounts.pop()
    await flush()
    expect(document.getElementById('amis-panel1')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-panel1')).toBeNull()
  })

  it('keeps shared styleId until the last consumer unmounts (styleIdCount)', async () => {
    const first = mount(schema)
    const second = mount(schema)
    await flush()
    expect(document.querySelectorAll('#amis-panel1')).toHaveLength(1)

    first.scoped.unmount()
    mounts.splice(mounts.indexOf(first.scoped), 1)
    await flush()
    expect(document.getElementById('amis-panel1')).not.toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-panel1')).not.toBeNull()

    second.scoped.unmount()
    mounts.splice(mounts.indexOf(second.scoped), 1)
    await flush()
    expect(document.getElementById('amis-panel1')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-panel1')).toBeNull()
  })

  it('omits class names when themeCss does not define the key or id is missing', async () => {
    const { host } = mount({
      type: 'panel',
      id: 'panel2',
      title: '标题',
      body: '内容',
      themeCss: { titleControlClassName: { 'font:default': { color: 'red' } } },
    })
    await flush()
    const root = host.querySelector<HTMLElement>('[data-vamis-panel]')
    expect(root?.classList.contains('baseControlClassName-panel2')).toBe(false)
    expect(
      host.querySelector('[data-vamis-panel-title]')?.classList.contains('titleControlClassName-panel2'),
    ).toBe(true)

    const noId = mount({
      type: 'panel',
      title: '无 id',
      body: '内容',
      themeCss: { baseControlClassName: { 'font:default': { color: 'red' } } },
    })
    await flush()
    expect(noId.host.querySelector('[class*="baseControlClassName-"]')).toBeNull()
  })

  it('applies customStyleClassPrefix from env to generated rules', async () => {
    const { host } = mount(
      {
        type: 'panel',
        id: 'darkPanel',
        title: '暗色',
        body: '内容',
        themeCss: { baseControlClassName: { 'font:default': { color: 'white' } } },
        wrapperCustomStyle: { root: { color: 'white' } },
      },
      undefined,
      { customStyleClassPrefix: '.dark' } as Parameters<typeof embed>[3],
    )
    await flush()
    expect(styleText('amis-darkPanel')).toContain('.dark  .baseControlClassName-darkPanel {')
    expect(styleText('amis-wrapperCustomStyle-darkPanel')).toContain(
      '.dark .wrapperCustomStyle-darkPanel {',
    )
    expect(host.querySelector('[data-vamis-panel]')?.classList.contains('baseControlClassName-darkPanel')).toBe(true)
  })
})

describe('themeCss pipeline: Tabs / Cards / layout shells', () => {
  it('wires Tabs root, title, toolbar, content and per-tab panel classes + styles', async () => {
    const { host } = mount({
      type: 'tabs',
      id: 'tabs1',
      toolbar: [{ type: 'tpl', tpl: '工具' }],
      themeCss: {
        titleControlClassName: {
          'font:default': { color: 'rgb(9, 8, 7)' },
          'font:hover': { color: 'rgb(2, 2, 2)' },
          'font:focused': { color: 'rgb(3, 3, 3)' },
          'font:disabled': { color: 'rgb(4, 4, 4)' },
        },
        toolbarControlClassName: { 'background:default': 'rgb(1, 1, 1)' },
        contentControlClassName: { 'padding-and-margin:default': { paddingLeft: '9px' } },
      },
      wrapperCustomStyle: { root: { 'border-radius': '3px' } },
      tabs: [
        {
          title: '甲',
          id: 'tab1',
          themeCss: { panelControlClassName: { 'background:default': 'rgb(1, 2, 3)' } },
          body: 'A',
        },
        {
          title: '乙',
          id: 'tab2',
          themeCss: { panelControlClassName: { 'font:default': { color: 'rgb(4, 5, 6)' } } },
          body: 'B',
        },
      ],
    })
    await flush()

    const root = host.querySelector<HTMLElement>('.vamis-tabs')
    expect(root?.classList.contains('wrapperCustomStyle-tabs1')).toBe(true)
    expect(
      host.querySelector('[data-vamis-tabs-toolbar]')?.classList.contains('toolbarControlClassName-tabs1'),
    ).toBe(true)
    expect(
      host.querySelector('[data-vamis-tabs-content]')?.classList.contains('contentControlClassName-tabs1'),
    ).toBe(true)
    const links = [...host.querySelectorAll<HTMLElement>('.vamis-tabs__links > .vamis-tabs__link')]
    expect(links.length).toBeGreaterThanOrEqual(2)
    expect(links[0]?.classList.contains('titleControlClassName-tabs1')).toBe(true)
    const panes = [...host.querySelectorAll<HTMLElement>('.vamis-tabs__pane')]
    expect(panes[0]?.classList.contains('panelControlClassName-tab1')).toBe(true)
    // Amis Tab 把 panelControlClassName 同时挂到链接与 pane（themeCss-ui 对齐）。
    expect(links[0]?.classList.contains('panelControlClassName-tab1')).toBe(true)
    expect(links[1]?.classList.contains('panelControlClassName-tab2')).toBe(true)
    links[1]?.click()
    await flush()
    const visitedPanes = [...host.querySelectorAll<HTMLElement>('.vamis-tabs__pane')]
    const pane2 = visitedPanes.find((pane) => pane.classList.contains('panelControlClassName-tab2'))
    expect(pane2).toBeTruthy()

    const themeCss = styleText('amis-tabs1')
    expect(themeCss).toContain(' .titleControlClassName-tabs1 > button{')
    expect(themeCss).toContain(' .titleControlClassName-tabs1.is-active > button{')
    expect(themeCss).toContain(' .titleControlClassName-tabs1:hover > button{')
    expect(themeCss).toContain(' .titleControlClassName-tabs1.is-disabled > button{')
    expect(themeCss).toContain(' .toolbarControlClassName-tabs1 {')
    expect(themeCss).toContain(' .contentControlClassName-tabs1 {')
    expect(themeCss).toContain('color: rgb(9, 8, 7) !important;')
    expect(styleText('amis-tab1')).toContain(' .panelControlClassName-tab1 {')
    expect(styleText('amis-tab2')).toContain(' .panelControlClassName-tab2 {')
    expect(styleText('amis-wrapperCustomStyle-tabs1')).toContain(
      '.wrapperCustomStyle-tabs1 {\n  border-radius: 3px;',
    )
  })

  it('applies Cards base + wrapper classes and styles', async () => {
    const { host } = mount({
      type: 'cards',
      id: 'cards1',
      data: { items: [{ title: '卡片一' }] },
      card: { title: '${title}', body: '内容' },
      themeCss: { baseControlClassName: { 'background:default': 'rgb(2, 3, 4)' } },
      wrapperCustomStyle: { root: { border: '1px solid rgb(5, 6, 7)' } },
    })
    await flush()
    const root = host.querySelector<HTMLElement>('.vamis-cards-wrap')
    expect(root?.classList.contains('baseControlClassName-cards1')).toBe(true)
    expect(root?.classList.contains('wrapperCustomStyle-cards1')).toBe(true)
    expect(styleText('amis-cards1')).toContain(' .baseControlClassName-cards1 {')
    expect(styleText('amis-wrapperCustomStyle-cards1')).toContain('.wrapperCustomStyle-cards1 {')
  })

  it('applies Grid root + column classes and injects column CustomStyle', async () => {
    const { host } = mount({
      type: 'grid',
      id: 'grid1',
      themeCss: { baseControlClassName: { 'padding-and-margin:default': { paddingTop: '5px' } } },
      wrapperCustomStyle: { root: { gap: '4px' } },
      columns: [
        {
          id: 'col1',
          md: 6,
          themeCss: { baseControlClassName: { 'background:default': 'rgb(10, 20, 30)' } },
          wrapperCustomStyle: { root: { color: 'rgb(40, 50, 60)' } },
          body: '甲',
        },
        { id: 'col2', md: 6, body: '乙' },
      ],
    })
    await flush()
    const root = host.querySelector<HTMLElement>('[data-vamis-grid]')
    expect(root?.classList.contains('baseControlClassName-grid1')).toBe(true)
    expect(root?.classList.contains('wrapperCustomStyle-grid1')).toBe(true)
    const cols = [...host.querySelectorAll<HTMLElement>('[data-col]')]
    expect(cols[0]?.classList.contains('baseControlClassName-col1')).toBe(true)
    // 对齐 Amis Grid.tsx 列：wrapperCustomStyle 类名用列 themeCss 判定
    expect(cols[0]?.classList.contains('wrapperCustomStyle-col1')).toBe(true)
    expect(cols[1]?.classList.contains('baseControlClassName-col2')).toBe(false)
    expect(cols[1]?.classList.contains('wrapperCustomStyle-col2')).toBe(false)
    expect(styleText('amis-col1')).toContain(' .baseControlClassName-col1 {')
    expect(styleText('amis-wrapperCustomStyle-col1')).toContain('.wrapperCustomStyle-col1 {')
    expect(styleText('amis-grid1')).toContain('padding-top: 5px;')
  })

  it('applies Container themeCss to the real body box and wrapperComponent root', async () => {
    const bodyOnly = mount({
      type: 'container',
      id: 'c1',
      body: '内容',
      themeCss: { baseControlClassName: { 'padding-and-margin:default': { paddingTop: '6px' } } },
      wrapperCustomStyle: { root: { color: 'red' } },
    })
    await flush()
    const outer = bodyOnly.host.querySelector<HTMLElement>('.vamis-node > div')
    const body = bodyOnly.host.querySelector<HTMLElement>('.vamis-container-body')
    expect(outer?.classList.contains('baseControlClassName-c1')).toBe(false)
    expect(body?.classList.contains('baseControlClassName-c1')).toBe(true)
    expect(body?.classList.contains('wrapperCustomStyle-c1')).toBe(true)
    expect(styleText('amis-c1')).toContain(' .baseControlClassName-c1 {')

    const section = mount({
      type: 'container',
      id: 'c2',
      wrapperComponent: 'section',
      body: '内容',
      themeCss: { baseControlClassName: { 'background:default': 'red' } },
    })
    await flush()
    const sectionRoot = section.host.querySelector<HTMLElement>('section')
    expect(sectionRoot?.classList.contains('baseControlClassName-c2')).toBe(true)
    expect(section.host.querySelector('.vamis-container-body')?.classList.contains('baseControlClassName-c2')).toBe(false)

    const noWrap = mount({
      type: 'container',
      id: 'c3',
      wrapperBody: false,
      body: '内容',
      themeCss: { baseControlClassName: { 'background:default': 'red' } },
    })
    await flush()
    const noWrapRoot = noWrap.host.querySelector<HTMLElement>('.vamis-node > div')
    expect(noWrapRoot?.classList.contains('baseControlClassName-c3')).toBe(true)
    expect(noWrapRoot?.getAttribute('style') || '').not.toContain('contents')
  })

  it('applies Flex / Each / Divider / SwitchContainer classes and injections', async () => {
    const flex = mount({
      type: 'flex',
      id: 'flex1',
      items: ['A', 'B'],
      themeCss: { baseControlClassName: { 'font:default': { color: 'red' } } },
      wrapperCustomStyle: { root: { gap: '2px' } },
    })
    await flush()
    const flexRoot = flex.host.querySelector<HTMLElement>('.baseControlClassName-flex1')
    expect(flexRoot?.classList.contains('wrapperCustomStyle-flex1')).toBe(true)
    expect(styleText('amis-flex1')).toContain(' .baseControlClassName-flex1 {')
    expect(styleText('amis-wrapperCustomStyle-flex1')).toContain('.wrapperCustomStyle-flex1 {')

    const each = mount({
      type: 'each',
      id: 'each1',
      value: [{ a: 'A' }, { a: 'B' }],
      items: { type: 'tpl', tpl: '${a}' },
      themeCss: { baseControlClassName: { 'background:default': 'red' } },
    })
    await flush()
    const eachRoot = each.host.querySelector<HTMLElement>('[data-vamis-each]')
    expect(eachRoot?.classList.contains('baseControlClassName-each1')).toBe(true)
    expect(styleText('amis-each1')).toContain(' .baseControlClassName-each1 {')

    const divider = mount({
      type: 'divider',
      id: 'div1',
      title: '分割',
      themeCss: {
        titleWrapperControlClassName: { 'background:default': 'red' },
        titleControlClassName: { 'font:default': { color: 'blue' } },
      },
    })
    await flush()
    const dividerRoot = divider.host.querySelector<HTMLElement>('[data-vamis-divider]')
    expect(dividerRoot?.classList.contains('titleWrapperControlClassName-div1')).toBe(true)
    expect(
      divider.host
        .querySelector('[data-vamis-divider-text]')
        ?.classList.contains('titleControlClassName-div1'),
    ).toBe(true)
    const dividerCss = styleText('amis-div1')
    expect(dividerCss).toContain(' .titleWrapperControlClassName-div1::before {')
    expect(dividerCss).toContain(' .titleWrapperControlClassName-div1::after {')
    expect(dividerCss).toContain(' .titleControlClassName-div1 {')

    const switcher = mount({
      type: 'switch-container',
      id: 'sc1',
      items: [{ title: '状态', body: '内容' }],
      themeCss: { baseControlClassName: { 'background:default': 'red' } },
      wrapperCustomStyle: { root: { color: 'blue' } },
    })
    await flush()
    const switchRoot = switcher.host.querySelector<HTMLElement>('[data-vamis-switch-container]')
    expect(switchRoot?.classList.contains('baseControlClassName-sc1')).toBe(true)
    expect(switchRoot?.classList.contains('wrapperCustomStyle-sc1')).toBe(true)
    expect(styleText('amis-sc1')).toContain(' .baseControlClassName-sc1 {')
    expect(styleText('amis-wrapperCustomStyle-sc1')).toContain('.wrapperCustomStyle-sc1 {')
  })

  it('resolves themeCss expressions and appends row index suffix for repeated schemas', async () => {
    const { host, scoped } = mount({
      type: 'each',
      value: [
        { color: 'rgb(1, 1, 1)', title: '一' },
        { color: 'rgb(2, 2, 2)', title: '二' },
      ],
      items: {
        type: 'panel',
        id: 'rowPanel',
        title: '${title}',
        body: '内容',
        themeCss: { baseControlClassName: { 'background:default': '${color}' } },
      },
    })
    await flush()

    expect(host.querySelector('.baseControlClassName-rowPanel-0')).not.toBeNull()
    expect(host.querySelector('.baseControlClassName-rowPanel-1')).not.toBeNull()
    expect(styleText('amis-rowPanel-0')).toContain('background: rgb(1, 1, 1);')
    expect(styleText('amis-rowPanel-1')).toContain('background: rgb(2, 2, 2);')
    expect(document.getElementById('amis-rowPanel')).toBeNull()

    scoped.unmount()
    mounts.pop()
    await flush()
    expect(document.getElementById('amis-rowPanel-0')).toBeNull()
    expect(document.getElementById('amis-rowPanel-1')).toBeNull()
  })
})

describe('themeCss with registered theme tokens and dark toggle', () => {
  it('resolves custom CSS variables via registerTheme and keeps rules across the dark class toggle', async () => {
    registerTheme('custom-style-test', { '--pipe-accent': 'rgb(7, 8, 9)' })
    const { host } = mount(
      {
        type: 'panel',
        id: 'tokenPanel',
        title: '主题令牌',
        body: '内容',
        themeCss: {
          baseControlClassName: { 'background:default': 'var(--pipe-accent)' },
        },
      },
      undefined,
      { theme: 'custom-style-test' } as Parameters<typeof embed>[3],
    )
    await flush()
    const root = host.querySelector<HTMLElement>('[data-vamis-panel]')
    expect(root?.classList.contains('baseControlClassName-tokenPanel')).toBe(true)
    expect(host.querySelector<HTMLElement>('.vamis-root')?.getAttribute('style')).toContain(
      '--pipe-accent: rgb(7, 8, 9)',
    )
    expect(styleText('amis-tokenPanel')).toContain('background: var(--pipe-accent);')

    host.classList.add('dark')
    await flush()
    expect(host.classList.contains('dark')).toBe(true)
    expect(root?.classList.contains('baseControlClassName-tokenPanel')).toBe(true)
    expect(styleText('amis-tokenPanel')).toContain('background: var(--pipe-accent);')
  })
})
