import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { resolveValue } from '../src/formula'
import { makeTranslator } from '../src/locale'
import {
  compileTabsOnSelect,
  tabFormValue,
  tabUnmountOnExit,
  tabsCollapseBtnLabel,
  tabsHiddenIndexesByBox,
  tabsIndexesEqual,
  tabsInitialActive,
  tabsKeyByValue,
  tabsMode,
  tabsNamedValue,
  tabsRemapAfterReorder,
  tabsResolveActiveKey,
  tabsUseAutoOverflow,
  tabsVisitedKeys,
  type TabItem,
} from '../src/utils/tabs'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')

describe('tabs', () => {
  it('supports addable/editable/draggable and doc chapters', () => {
    const vue = read('../../vamis/src/renderers/Tabs.vue')
    for (const t of [
      'addable',
      'tabClosable',
      'editable',
      'draggable',
      'animation: 250',
      'Sortable',
      'commitEdit',
      'changeActiveKey',
      'deleteTab',
      'showTip',
      'tabsCollapseOnExceed',
      'tabsRemapAfterReorder',
      'scheduleMeasure',
      'more-host--auto',
      'links-wrap',
      'onLinksScroll',
      'tabsNormalizeActive',
      'popstate',
      'placeInk',
      'vamis-tabs__ink',
    ]) {
      expect(vue).toContain(t)
    }
    const doc = read('../../../website/src/components/tabs.md')
    for (const h of [
      '## 拖拽排序',
      '## 可增加、删除',
      '## 可编辑标签名',
      '## 显示提示',
      '## 作为表单项的值',
      '## 展示模式',
      '## 配置超出折叠',
      '## 超出容器',
      '## 动作表',
      '## 属性表',
    ]) {
      expect(doc).toContain(h)
    }
    const overflowDoc = doc.slice(doc.indexOf('## 超出容器'), doc.indexOf('## mountOnEnter'))
    const overflowFence = overflowDoc.slice(overflowDoc.indexOf('```schema'), overflowDoc.lastIndexOf('```'))
    expect(overflowDoc).toContain('不用写溢出字段')
    expect(overflowFence).toContain('"tabsMode": "${dir}"')
    expect(overflowFence).toContain('"collapseBtnLabel": "展开"')
    expect(overflowFence).not.toContain('visibleOn')
    expect(overflowFence).not.toContain('"source"')
    expect(overflowFence).not.toContain('collapseOnExceed')
    expect(vue).toMatch(/active\.value === key[\s\S]*seedVisited\(nextKey\)/)
    const css = read('../../vamis-ui/src/styles.css')
    expect(css).toContain('.vamis-tabs--strong .vamis-tabs__link.is-active')
    expect(css).toMatch(/\.vamis-tabs--strong \.vamis-tabs__link\.is-active \{[\s\S]*?border-bottom-color: var\(--card\)/)
    expect(css).toContain('.vamis-tabs--line .vamis-tabs__links-wrap')
  })

  it('reads tabsMode or mode and form value', () => {
    expect(tabsMode({ tabsMode: 'radio' })).toBe('radio')
    expect(tabsMode({ mode: 'simple' })).toBe('simple')
    expect(tabsMode({})).toBe('line')
    expect(tabFormValue({ title: 'Tab 1' }, '0')).toBe('Tab 1')
    expect(tabFormValue({ title: 'Tab 1', value: 1 }, '0')).toBe(1)
  })

  it('selects a tab from the named data-chain value, including paths', () => {
    const tabs = [
      { title: 'Tab 1', value: 'a' },
      { title: 'Tab 2', value: 'b', hash: 'second' },
    ]
    expect(tabsNamedValue({ name: 'meta.current' }, { meta: { current: 'b' } })).toBe('b')
    expect(tabsNamedValue({ name: 'current', source: '${items}' }, { current: 'b' })).toBeUndefined()
    expect(tabsKeyByValue(tabs, 'b')).toBe('second')
    expect(tabsInitialActive({ name: 'meta.current' }, tabs, { meta: { current: 'b' } })).toBe('second')
    expect(tabsInitialActive({ name: 'current', activeKey: 0 }, tabs, { current: 'b' })).toBe('second')
  })

  it('toInt filter keeps number and parses string', () => {
    expect(resolveValue('${key|toInt}', { key: 2 })).toBe(2)
    expect(resolveValue('${key|toInt}', { key: '1' })).toBe(1)
  })

  it('resolves activeKey formula and falls to defaultKey when empty', () => {
    const tabs = [{ title: 'Tab 1' }, { title: 'Tab 2' }, { title: 'Tab 3' }]
    expect(tabsResolveActiveKey({ activeKey: '${key|toInt}' }, tabs, { key: 2 })).toBe('2')
    expect(tabsResolveActiveKey({ activeKey: '${activeKey|toInt}' }, tabs, { key: 2 })).toBeUndefined()
    expect(tabsInitialActive({ activeKey: '${activeKey|toInt}', defaultKey: '${defaultKey|toInt}' }, tabs, { defaultKey: 1, key: 2 })).toBe('1')
  })

  it('translates collapse more to 更多', () => {
    expect(tabsCollapseBtnLabel({})).toBe('更多')
    expect(tabsCollapseBtnLabel({ collapseBtnLabel: 'more' })).toBe('更多')
    expect(tabsCollapseBtnLabel({ collapseBtnLabel: '展开' })).toBe('展开')
    expect(tabsUseAutoOverflow({})).toBe(true)
    expect(tabsUseAutoOverflow({ collapseOnExceed: 3 })).toBe(false)
  })

  it('resolves tabsMode from data', () => {
    expect(tabsMode({ tabsMode: '${dir}' }, { dir: 'vertical' })).toBe('vertical')
    expect(tabsMode({ tabsMode: '${dir}' }, { dir: 'nope' })).toBe('line')
  })

  it('matches Amis per-tab unmountOnExit / reload precedence and visited keys', () => {
    expect(tabUnmountOnExit({ reload: true, unmountOnExit: false }, false)).toBe(true)
    expect(tabUnmountOnExit({ reload: false, unmountOnExit: true }, true)).toBe(false)
    expect(tabUnmountOnExit({ unmountOnExit: true }, false)).toBe(true)
    expect(tabUnmountOnExit({ unmountOnExit: false }, true)).toBe(false)
    expect(tabUnmountOnExit({}, true)).toBe(true)
    expect(tabUnmountOnExit({}, false)).toBe(false)

    const keyOf = (tab: TabItem, index: number) => (typeof tab.hash === 'string' ? tab.hash : String(index))
    const tabs = [{ hash: 'a' }, { hash: 'b', reload: true }, { hash: 'c' }]
    // mountOnEnter=true 初始只挂激活项（与 React Transition 初始 UNMOUNTED 一致）
    expect([...tabsVisitedKeys(tabs, 'a', keyOf, new Set(), { mountOnEnter: true, initial: true })]).toEqual(['a'])
    // mountOnEnter=false 初始预挂未启用卸载的项
    expect(
      [...tabsVisitedKeys(tabs, 'a', keyOf, new Set(), { mountOnEnter: false, initial: true })].sort(),
    ).toEqual(['a', 'c'])
    // 切到 c：b 已挂载但 reload=true → 卸载；c 激活；a 保留
    expect([...tabsVisitedKeys(tabs, 'c', keyOf, new Set(['a', 'b']), { mountOnEnter: true })]).toEqual(['a', 'c'])
    // 组件级 unmountOnExit=true：单项 reload=false 可覆盖保留
    const keep = [{ hash: 'a', reload: false }, { hash: 'b' }, { hash: 'c', unmountOnExit: false }]
    expect([...tabsVisitedKeys(keep, 'b', keyOf, new Set(['a', 'c']), { unmountOnExit: true })].sort()).toEqual(['a', 'b', 'c'])
    expect([...tabsVisitedKeys(keep, 'b', keyOf, new Set(['a', 'c']), { unmountOnExit: false })].sort()).toEqual(['a', 'b', 'c'])
    expect([...tabsVisitedKeys([{ hash: 'a' }, { hash: 'b' }], 'a', keyOf, new Set(['a', 'b']), { unmountOnExit: true })]).toEqual(['a'])
  })

  it('compiles onSelect string only when trusted and passes key / props', async () => {
    expect(compileTabsOnSelect('return key', false)).toBeNull()
    expect(compileTabsOnSelect('', true)).toBeNull()
    expect(compileTabsOnSelect(123, true)).toBeNull()
    const fn = compileTabsOnSelect('return [key, props.title]', true)
    await expect(fn?.('tab-2', { title: 'T2' })).resolves.toEqual(['tab-2', 'T2'])
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(compileTabsOnSelect('return (', true)).toBeNull()
    warn.mockRestore()
  })

  it('mirrors Amis chrome ear SVG markup and styles', () => {
    const vue = read('../../vamis/src/renderers/Tabs.vue')
    expect(vue).toContain('chrome-tab-background--right')
    expect(vue).toContain('chrome-tab-background--left')
    expect(vue).toContain('M0,0 C0,68.483309 55.516691,124 124,124 L0,124 L0,-1')
    expect(vue).toContain('M124,0 L124,125 L0,125 L0,125 C68.483309,125 124,69.483309 124,1')
    const css = read('../../vamis-ui/src/styles.css')
    expect(css).toContain('.vamis-tabs--chrome .chrome-tab-background {')
    expect(css).toContain('inset-inline-end: calc(var(--tabs-chrome-radius) * -1);')
    expect(css).toContain('inset-inline-start: calc(var(--tabs-chrome-radius) * -1);')
    expect(css).toContain('.vamis-tabs--chrome .vamis-tabs__link:hover .chrome-tab-background {')
    expect(css).toContain('.vamis-tabs--chrome .vamis-tabs__link.is-active .chrome-tab-background {')
    expect(css).toContain('.vamis-tabs--chrome .vamis-tabs__nav.is-auto-overflow .vamis-tabs__links {')
    // Amis `_tabs.scss`：chrome 内容区保留基础 Tabs-content 边框 / 底色，不能落进无边框模式组
    expect(css).not.toContain('.vamis-tabs--chrome .vamis-tabs__content')
    // Amis `_form.scss` 的 767px 断点去掉 Tabs-pane padding
    expect(css).toMatch(/\.vamis-tabs__pane \{\n  padding: var\(--tabs-pane-pad\);\n\}\n@media \(max-width: 767px\) \{\n[\s\S]*?\.vamis-tabs__pane \{\n    padding: 0;\n  \}/)
  })

  it('remaps active after drag reorder by object identity', () => {
    const a = { title: 'A' }
    const b = { title: 'B' }
    const c = { title: 'C' }
    const prev = [a, b, c]
    const next = [b, a, c]
    const keyOf = (_tab: { title: string }, index: number) => String(index)
    const remapped = tabsRemapAfterReorder(prev, next, '1', new Set(['1', '2']), keyOf)
    expect(remapped.active).toBe('0')
    expect([...remapped.visited].sort()).toEqual(['0', '2'])
  })

  it('lists clipped tab indexes against the viewport box', () => {
    const rect = (left: number, width: number) =>
      ({ left, right: left + width, top: 0, bottom: 32, width, height: 32 }) as DOMRect
    const items = [{ getBoundingClientRect: () => rect(0, 80) }, { getBoundingClientRect: () => rect(80, 80) }, { getBoundingClientRect: () => rect(160, 80) }]
    const hidden = tabsHiddenIndexesByBox(items, { getBoundingClientRect: () => rect(0, 150) }, false)
    expect(hidden).toEqual([1, 2])
    expect(tabsIndexesEqual([2], [2])).toBe(true)
    expect(tabsIndexesEqual([2], [1, 2])).toBe(false)
  })
  it('supports optional translate for default/more collapse label while keeping legacy pure default and custom label fidelity', () => {
    expect(tabsCollapseBtnLabel({}, makeTranslator('zh-CN'))).toBe('更多')
    expect(tabsCollapseBtnLabel({}, makeTranslator('en-US'))).toBe('More')
    expect(tabsCollapseBtnLabel({ collapseBtnLabel: 'more' }, makeTranslator('en-US'))).toBe('More')
    expect(tabsCollapseBtnLabel({ collapseBtnLabel: '展开' }, makeTranslator('en-US'))).toBe('展开')
    expect(tabsCollapseBtnLabel({ collapseBtnLabel: '自定义折叠' }, (key) => `HOST:${key}`)).toBe('HOST:自定义折叠')
    expect(tabsCollapseBtnLabel({})).toBe('更多')
  })

})
