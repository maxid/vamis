import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// vamis-sdk vitest 配置 css:false 会将 .css 模块置空；真实磁盘样式源码契约在 core Node 环境测试守护。
const stylesCss = readFileSync(resolve(process.cwd(), '../vamis-ui/src/styles.css'), 'utf8')
const appStart = stylesCss.indexOf('/* App 可选外壳（仅 schema.collapsibleSidebar 为 true 时挂载）')
const appEnd = stylesCss.indexOf('.vamis-carousel {', appStart)

describe('App collapsibleSidebar 样式契约（全 token、桌面折叠与 1023px 移动抽屉）', () => {
  it('折叠 4rem 图标列与 1023px 抽屉 transform: translateX(0) 规则存在', () => {
    expect(stylesCss.length).toBeGreaterThan(1000)
    expect(appStart).toBeGreaterThan(-1)
    expect(appEnd).toBeGreaterThan(appStart)
    expect(stylesCss).toMatch(/\.vamis-app__layout\.is-folded\s*\{[^}]*grid-template-columns:\s*4rem minmax\(0,\s*1fr\)/)
    expect(stylesCss).toMatch(/@media\s*\(max-width:\s*1023px\)[\s\S]*\.vamis-app__aside\.is-open\s*\{[^}]*transform:\s*translateX\(0\)/)
  })

  it('focus-visible 键盘焦点环与抽屉/折叠样式全部使用主题 token（无硬编码 hex 色值）', () => {
    const block = stylesCss.slice(appStart, appEnd)
    expect(stylesCss).toMatch(/\.vamis-app__nav:focus-visible[^{]*\{[^}]*outline:\s*2px solid var\(--primary\)/)
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(block).toContain('var(--drawer-bg)')
    expect(block).toContain('var(--drawer-overlay-bg)')
    expect(block).toContain('minmax(0, 1fr)')
  })

  it('显式布局侧栏与内容区各自滚动，折叠按钮不挂在侧栏 overflow 内', () => {
    const block = stylesCss.slice(appStart, appEnd)
    expect(block).toMatch(/\.vamis-app--shell > \.vamis-app__layout > \.vamis-app__aside\s*\{[^}]*overflow-y:\s*auto/)
    expect(block).toMatch(/\.vamis-app--shell > \.vamis-app__layout > \.vamis-app__main\s*\{[^}]*overflow:\s*auto/)
    expect(block).toMatch(/\.vamis-app__layout > \.vamis-app__desktop-fold\s*\{[^}]*position:\s*absolute/)
  })

  it('品牌在侧栏时桌面侧栏铺满壳高度，布局容器不生成盒子', () => {
    const block = stylesCss.slice(appStart, appEnd)
    expect(block).toMatch(/\.vamis-app--shell\.is-aside-brand\s*\{[^}]*display:\s*grid/)
    expect(block).toMatch(/\.vamis-app--shell\.is-aside-brand > \.vamis-app__layout\s*\{[^}]*display:\s*contents/)
    expect(block).toMatch(/\.vamis-app--shell\.is-aside-brand > \.vamis-app__layout > \.vamis-app__aside\s*\{[^}]*grid-row:\s*1\s*\/\s*-1/)
    expect(block).toMatch(/\.vamis-app--shell\.is-aside-brand \.vamis-app__aside-brand\s*\{[^}]*min-height:\s*var\(--app-header-height\)/)
    expect(block).toMatch(/\.vamis-app__aside-brand[\s\S]*\.vamis-app__aside-header/)
  })

  it('页脚默认左右居中', () => {
    expect(stylesCss).toMatch(/\.vamis-app__footer\s*\{[^}]*text-align:\s*center/)
  })

  it('侧栏品牌区不画底边，工作区底边仍分开菜单', () => {
    const block = stylesCss.slice(appStart, appEnd)
    expect(block).toMatch(/\.vamis-app--shell \.vamis-app__aside-brand\s*\{[^}]*padding-block-end:\s*var\(--gap-sm\)/)
    expect(block).not.toMatch(/\.vamis-app--shell \.vamis-app__aside-brand\s*\{[^}]*border-bottom/)
    expect(block).toMatch(/\.vamis-app--shell \.vamis-app__aside-header\s*\{[^}]*border-bottom:\s*1px solid var\(--border\)/)
  })

  it('子菜单折叠浮层走 overlay token，嵌套菜单不依赖侧栏直接子选择器', () => {
    const block = stylesCss.slice(appStart, appEnd)
    expect(stylesCss).toMatch(/\.vamis-app__submenu-flyout\s*\{[^}]*background:\s*var\(--card\)/)
    expect(stylesCss).toMatch(/\.vamis-app__submenu-flyout\s*\{[^}]*box-shadow:\s*var\(--popup-shadow\)/)
    expect(block).toMatch(/\.vamis-app--shell \.vamis-app__aside \.vamis-app__nav\s*\{/)
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
  })

  it('顶栏折叠钮与侧栏深色走 token，不写死 hex', () => {
    const block = stylesCss.slice(appStart, appEnd)
    expect(stylesCss).toMatch(/--app-aside-dark-bg:\s*var\(--colors-neutral-fill-2\)/)
    expect(block).toMatch(/\.vamis-app__header > \.vamis-app__header-fold\s*\{[^}]*display:\s*inline-flex/)
    expect(block).toMatch(/\.vamis-app__aside\.is-dark\s*\{[^}]*--card:\s*var\(--app-aside-dark-bg\)/)
    expect(block).not.toMatch(/\.vamis-app__aside\.is-dark\s*\{[^}]*#[0-9a-fA-F]{3,8}/)
  })
})
