import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// 样式系统的标尺守卫。口径见 .cursor/rules/style.mdc「标尺」。
// 字号 / 字重 / 圆角 / 色号只有一处定义（:root 的标尺 token），选择器只 var()。
// 带「存量」字样的上限只许减：清掉一批就把数字调小，不许调大。
const here = dirname(fileURLToPath(import.meta.url))
const packagesDir = resolve(here, '../..')
const css = readFileSync(join(packagesDir, 'vamis-ui/src/styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function stripSupportsOklch(src: string): string {
  const needle = '@supports (color: oklch(0 0 0))'
  let out = src
  let start = out.indexOf(needle)
  while (start !== -1) {
    const brace = out.indexOf('{', start)
    if (brace < 0) break
    let depth = 0
    let end = brace
    for (; end < out.length; end++) {
      if (out[end] === '{') depth++
      else if (out[end] === '}') {
        depth--
        if (depth === 0) {
          end++
          break
        }
      }
    }
    out = out.slice(0, start) + out.slice(end)
    start = out.indexOf(needle)
  }
  return out
}

function vueFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...vueFiles(full))
    else if (name.endsWith('.vue')) out.push(full)
  }
  return out
}

const rendererDir = join(packagesDir, 'vamis/src')
const renderers = vueFiles(rendererDir).map(file => ({
  name: relative(rendererDir, file).split('\\').join('/'),
  text: readFileSync(file, 'utf8'),
}))

/** 普通声明（不是 `--token:`）里匹配到的行。 */
function plainDeclarations(pattern: RegExp): string[] {
  return [...css.matchAll(/^[ \t]*(?!--)[a-z-]+:[^;{}]*;/gm)].map(m => m[0].trim()).filter(line => pattern.test(line))
}

function count(pattern: RegExp): number {
  return renderers.reduce((sum, file) => sum + (file.text.match(pattern)?.length ?? 0), 0)
}

function filesWith(pattern: RegExp): string[] {
  return renderers.filter(file => pattern.test(file.text)).map(file => file.name)
}

describe('style ruler: styles.css', () => {
  it('selectors carry no hex color; hex lives only in tokens', () => {
    expect(plainDeclarations(/#[0-9a-fA-F]{3,8}\b/)).toEqual([])
  })

  it('page aside resizor uses physical edges because the handle is vertical-lr', () => {
    const block = css.match(/\.vamis-page__resizor\s*\{[^}]+\}/)?.[0] ?? ''
    expect(block).toMatch(/writing-mode:\s*vertical-lr/)
    expect(block).toMatch(/right:\s*calc\(var\(--page-resizor-offset\) \* -1\)/)
    expect(block).not.toMatch(/inset-inline-/)
    const rightAside = css.match(/\.vamis-page--right-aside > \.vamis-page__aside > \.vamis-page__resizor\s*\{[^}]+\}/)?.[0] ?? ''
    expect(rightAside).toMatch(/left:\s*calc\(var\(--page-resizor-offset\) \* -1\)/)
    expect(rightAside).not.toMatch(/inset-inline-/)
  })

  it('token fallbacks are not a second source of truth', () => {
    // `var(--x, #fff)` 会让同一个量有两处定义
    expect(css.match(/var\(--[\w-]+,\s*#[0-9a-fA-F]{3,8}\)/g) ?? []).toEqual([])
  })

  it('font-size in selectors comes from the ruler', () => {
    expect(plainDeclarations(/^font-size:\s*[\d.]+px/)).toEqual([])
  })

  it('font-weight in selectors comes from the ruler', () => {
    expect(plainDeclarations(/^font-weight:\s*\d/)).toEqual([])
  })

  it('ruler tokens exist once on :root', () => {
    for (const token of [
      '--fontSizeSm: 12px',
      '--fontSizeBase: 14px',
      '--fontSizeLg: 16px',
      '--fontSizeXl: 18px',
      '--fontWeightNormal: 400',
      '--fontWeightMd: 500',
      '--fontWeightBold: 700',
      '--borderRadiusSm: var(--borders-radius-2)',
      '--borderRadius: var(--radius)',
      '--borderRadiusLg: var(--borders-radius-5)',
      '--text-color: var(--colors-neutral-text-2)',
      '--text-secondary: var(--colors-neutral-text-4)',
      '--text-muted: var(--colors-neutral-text-6)',
      '--icon-color: var(--colors-neutral-text-5)',
    ]) {
      expect(css.split(token + ';').length - 1, token).toBe(1)
    }
  })

  it('shadcn names alias the theme scale instead of a second palette', () => {
    expect(css).toContain('--foreground: var(--text-color)')
    expect(css).toContain('--card: var(--colors-neutral-fill-11)')
    expect(css).toContain('--popover: var(--card)')
    expect(css).toContain('--muted-foreground: var(--text-secondary)')
  })

  it('InputGroup focus glow wraps the joined row, not inner controls', () => {
    expect(css).toContain('.vamis-input-group:focus-within,')
    expect(css).toContain('.vamis-input-group:has(.is-focused),')
    expect(css).toContain('.vamis-input-group:has(.is-opened)')
    expect(css).toMatch(
      /\.vamis-input-group:has\(\.is-opened\)\s*\{[^}]*box-shadow:\s*var\(--control-focus-glow\)/,
    )
    expect(css).toContain('.vamis-input-group .vamis-select__input.is-focused,')
    expect(css).toContain(".vamis-input-group [data-slot='button']:focus-visible")
    expect(css).toMatch(
      /\.vamis-input-group \[data-slot='button'\]:focus-visible\s*\{[^}]*box-shadow:\s*none !important/,
    )
  })

  it('InputGroup Select uses addon gray fill, not card white', () => {
    expect(css).toContain('--input-group-select-bg: var(--fill-10);')
    expect(css).toMatch(
      /\.vamis-input-group \.vamis-select__input\s*\{[^}]*background:\s*var\(--input-group-select-bg\)/,
    )
    expect(css).toMatch(
      /\.vamis-input-group \.vamis-caret--select\s*\{[^}]*color:\s*var\(--input-group-select-arrow\)/,
    )
  })

  it('nested FormItem is-error does not paint sibling controls', () => {
    expect(css).toMatch(
      /\.vamis-form-item\.is-error \.vamis-form-item:not\(\.is-error\) \.vamis-select__input/,
    )
  })

  it('Alert close button matches the 24px desc row, not a 14px flex icon', () => {
    const close = css.match(/\.vamis-alert__close\s*\{([^}]*)\}/)?.[1] ?? ''
    const closeSvg = css.match(/\.vamis-alert__close svg\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(close).toMatch(/display:\s*block/)
    expect(close).toMatch(/line-height:\s*var\(--gap-xl\)/)
    expect(close).not.toMatch(/inline-flex/)
    expect(closeSvg).toMatch(/display:\s*inline/)
    expect(closeSvg).toMatch(/width:\s*1em/)
    expect(closeSvg).toMatch(/top:\s*0\.125em/)
  })

  it('tree inline editing keeps the focus glow inside the 32px row', () => {
    const itemInput = css.match(/\.vamis-tree__item-input\s*\{([^}]*)\}/)?.[1] ?? ''
    const nativeInput = css.match(/\.vamis-tree__native\s*\{([^}]*)\}/)?.[1] ?? ''

    expect(itemInput).toMatch(/padding-block:\s*var\(--gap-xs\)/)
    expect(itemInput).toMatch(/box-sizing:\s*border-box/)
    expect(nativeInput).toMatch(
      /height:\s*calc\(var\(--tree-content-height\)\s*-\s*var\(--gap-xs\)\s*\*\s*2\)/,
    )
  })

  it('Transfer panes use the Amis fixed 300px height and 400px cap', () => {
    expect(css).toContain('--transfer-min-height: 300px')
    expect(css).toContain('--transfer-pane-max-height: 400px')
    expect(css).toMatch(/\.vamis-transfer\s*\{[^}]*min-height:\s*var\(--transfer-min-height\)/)
    expect(css).toMatch(
      /\.vamis-transfer__select,\s*\n\.vamis-transfer__result\s*\{[^}]*min-height:\s*var\(--transfer-min-height\)[^}]*max-height:\s*var\(--transfer-pane-max-height\)/,
    )
  })

  it('Transfer table and tree panes use the Amis Selection chrome', () => {
    expect(css).toMatch(
      /\.vamis-transfer__table-selection \.vamis-select__table \[data-slot="table-head"\][\s\S]*font-size:\s*var\(--fontSizeBase\)/,
    )
    expect(css).toMatch(
      /\.vamis-transfer__tree-selection[\s\S]*?\.vamis-tree__check\.vamis-checkbox__mark\s*\{[^}]*margin-inline-end:\s*var\(--gap-sm\)/,
    )
    expect(css).toMatch(
      /\.vamis-select__associated-right-label\s*\{[^}]*white-space:\s*nowrap[^}]*text-overflow:\s*ellipsis/,
    )
    expect(css).toMatch(
      /\.vamis-transfer__tree-selection\s*\{[^}]*display:\s*flex[^}]*min-height:\s*0/,
    )
    expect(css).toMatch(
      /\.vamis-transfer__tree-selection \.vamis-select__tree-pane\s*\{[^}]*flex:\s*1 1 auto[^}]*min-height:\s*0[^}]*overflow:\s*auto/,
    )
    expect(css).toMatch(
      /\.vamis-transfer__search\s*\{[^}]*width:\s*100%[^}]*border-radius:\s*var\(--radius\)[^}]*background:\s*var\(--card\)/,
    )
  })

  it('Transfer delegates visible scroll thumbs to the application scrollbar', () => {
    expect(css).toContain('--scrollbar-thumb:')
    expect(css).toMatch(
      /\.vamis-scrollbar-host,[\s\S]*?\{[^}]*scrollbar-width:\s*none/,
    )
    expect(css).toMatch(
      /\.vamis-scrollbar\.is-visible\s*\{[^}]*opacity:\s*1[^}]*visibility:\s*visible/,
    )
    expect(css).toMatch(
      /\.vamis-scrollbar__thumb\s*\{[^}]*width:\s*calc\(var\(--scrollbar-size\)\s*-\s*2px\)[^}]*background:\s*var\(--scrollbar-thumb\)/,
    )
  })

  it('CRUD footer pagination wraps inside the right toolbar item', () => {
    expect(css).toMatch(
      /\.vamis-crud-toolbar-item--right\s*\{[^}]*max-width:\s*100%[^}]*min-width:\s*0/s,
    )
    expect(css).toMatch(
      /\.vamis-crud-toolbar-item--right > \[data-vamis-pagination\]\s*\{[^}]*width:\s*100%/s,
    )
    expect(css).toMatch(
      /\[data-vamis-pagination\]\s*\{[^}]*white-space:\s*normal/s,
    )
  })

  it('hex tokens stay a short, named list', () => {
    // 色阶之外的 Amis 字面量（存量，只许减）。新增色先找 --colors-* 色阶。
    const hexTokens = css.match(/^[ \t]*--[\w-]+:\s*#[0-9a-fA-F]{3,8};/gm) ?? []
    expect(hexTokens.length).toBeLessThanOrEqual(HEX_TOKEN_CEILING)
  })

  it('oklch and color-mix(in oklch) only live inside @supports', () => {
    const stripped = stripSupportsOklch(css)
    expect(stripped.match(/oklch\(/g) ?? []).toEqual([])
    expect(stripped.match(/color-mix\(in oklch/g) ?? []).toEqual([])
  })
})

// 存量上限：只许减。
const HEX_TOKEN_CEILING = 31
const RENDERER_CEILING = {
  lucideTags: 0,
  textSize: 0,
  semanticColor: 1,
}

/** 模板里拿字符当图标。箭头 / 叉 / 勾都该是 @maxid-open/vamis-ui 的 Vamis* 图标。 */
const UNICODE_ICON = /[×✕✖✓✔▾▸▴◂▼▲◀▶‹›«»]/
/** lucide 是第二套字形，chrome 图标要换成 Amis 转写的 `VamisIcon`。 */
const LUCIDE_TAG = /<(?:XIcon|Check|Pencil|PlayIcon|PauseIcon|Volume2Icon|VolumeXIcon)[\s/>]/g
/** 画数据的 SVG（进度环 / 迷你图 / 二维码 / 形状 / Tabs chrome 耳朵）和 sprite `<use>`，不是 chrome 图标。 */
const DATA_SVG = [
  'renderers/IconMark.vue',
  'renderers/Progress.vue',
  'renderers/Tabs.vue',
  'renderers/display/QRCode.vue',
  'renderers/display/Sparkline.vue',
  'renderers/rest/Shape.vue',
]
/** Tailwind 字号工具类当默认皮肤。 */
const TEXT_SIZE = /(?<![\w-])text-(?:xs|sm|base|lg|xl)(?![\w-])/g
/** Tailwind 语义色工具类当默认皮肤。 */
const SEMANTIC_COLOR =
  /(?<![\w:-])(?:text|bg|border)-(?:muted-foreground|muted|foreground|primary-foreground|primary|accent-foreground|accent|destructive|secondary|card|popover|border|input|background)(?:\/\d+)?(?![\w-])/g
/** 色号字面量（排除 `#slot` 插槽名、`#/` 路由）。 */
const HEX_LITERAL = /['"`\s:(]#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?=['"`\s;),])/
/** 色号本身就是数据的地方：取色器预设、条码 / 二维码 / 签名的墨色（不跟主题翻转）、色块回退。 */
const DATA_COLOR = [
  'renderers/calendar/PickerFade.vue',
  'renderers/display/QRCode.vue',
  'renderers/form/InputSignature.vue',
]
/** JS 里的 style 对象把皮肤写成常量（`var(--token)` 可以，字面量不行）。 */
const STYLE_CONSTANT =
  /\b(?:fontSize|fontWeight|fontFamily|borderRadius|color|background|backgroundColor|borderColor)\s*:\s*(?:'(?!var\()[^'$]*'|"(?!var\()[^"$]*"|\d)/

describe('style ruler: table primitive', () => {
  const ui = (name: string) => readFileSync(join(packagesDir, 'vamis-ui/src/ui/table', name), 'utf8')

  it('th 14 / td 12 comes from the primitive, so every <Table> user agrees', () => {
    expect(css).toMatch(/\n\[data-slot="table-cell"\] \{[^}]*font-size:\s*var\(--table-font-size\)/)
    expect(css).toMatch(/\n\[data-slot="table-head"\] \{[^}]*font-size:\s*var\(--table-thead-font-size\)/)
    expect(css).toContain('--table-font-size: var(--fontSizeSm)')
    expect(css).toContain('--table-thead-font-size: var(--fontSizeBase)')
  })

  it('primitives carry no shadcn skin utilities', () => {
    for (const name of ['Table.vue', 'TableHeader.vue', 'TableRow.vue', 'TableHead.vue', 'TableCell.vue'])
      expect(ui(name), name).not.toMatch(/text-(?:xs|sm)|bg-muted|text-muted-foreground|font-medium/)
  })

  it('InputTable tree cell FormItem keeps min-content like other table cells', () => {
    expect(css).toMatch(
      /\.vamis-input-table__tree-cell > \.vamis-node:has\(> \.vamis-form-item--normal\) \{[^}]*display:\s*inline-block/,
    )
    expect(css).toMatch(
      /\.vamis-table-wrap \[data-slot="table-cell"\] > \.vamis-input-table__tree-cell > \.vamis-node > \.vamis-form-item--normal \{[^}]*minmax\(min-content,\s*1fr\)/,
    )
  })

  it('InputTable operation buttons shrink to Amis 12px link icons, not icon-sm 30', () => {
    expect(css).toMatch(
      /\.vamis-input-table-actions > \[data-slot="button"\] \{[^}]*min-width:\s*0/,
    )
    expect(css).toMatch(
      /\.vamis-input-table-actions > \[data-slot="button"\] svg \{[^}]*width:\s*var\(--fontSizeSm\)/,
    )
  })

  it('InputTable expandSpace is 22px with no extra margin, matching Amis expandBtn2 14+8', () => {
    expect(css).toMatch(
      /\.vamis-table__expand-space \{[^}]*width:\s*calc\(var\(--table-expand-btn-w\) \+ var\(--gap-sm\)\)/,
    )
    expect(css).not.toMatch(
      /\.vamis-input-table__tree-cell > \.vamis-table__expand-space,[^}]*margin-inline-end/,
    )
    expect(css).not.toMatch(
      /\.vamis-input-table tr\.is-pending \{\s*background:\s*var\(--table-hover-bg\)/,
    )
  })

  it('thead cells do not create a stacking context that covers overflow resizers', () => {
    // thead th `z-index:0` 会把下一列 th 盖在上一列 `right:-4px` 的 resizer 上，拖拽点不中。
    expect(css).not.toMatch(
      /\.vamis-table-wrap \[data-slot="table-cell"\],\s*\.vamis-table-wrap \[data-slot="table-head"\] \{[^}]*z-index:\s*0/,
    )
    expect(css).toMatch(/\.vamis-table-wrap tbody \[data-slot="table-cell"\][\s\S]{0,120}z-index:\s*0/)
    expect(css).toContain('--table-index-w: 50px')
    expect(css).toContain('--table-operation-w: 150px')
  })
})

describe('style ruler: renderers (legacy ceilings, shrink only)', () => {
  it('hex literals appear only where the color is data', () => {
    expect(filesWith(HEX_LITERAL).sort()).toEqual(DATA_COLOR)
  })

  it(':style carries author values and runtime geometry, never the default skin', () => {
    // 默认皮肤 = class + token。`:style` 只放 schema 给的值、量出来的几何、带 alpha 的字面色。
    expect(filesWith(/(?<![:\w-])style="/)).toEqual([])
    expect(filesWith(STYLE_CONSTANT)).toEqual([])
  })

  it('no unicode character stands in for an icon', () => {
    // IconPicker 的字符是可选的值，不是 chrome
    expect(filesWith(UNICODE_ICON).filter(name => name !== 'renderers/form/IconPicker.vue')).toEqual([])
  })

  it('chrome icons are VamisIcon; inline <svg> only draws data', () => {
    expect(filesWith(/<svg[\s>]/).sort()).toEqual(DATA_SVG)
  })

  it('every VamisIcon name is registered', () => {
    const registry = readFileSync(join(packagesDir, 'vamis-ui/src/ui/vamis-icons.ts'), 'utf8')
    const used = new Set<string>()
    for (const file of renderers) for (const m of file.text.matchAll(/<VamisIcon\s+name="([\w-]+)"/g)) used.add(m[1])
    expect(used.size).toBeGreaterThan(20)
    for (const name of used) expect(registry, name).toMatch(new RegExp(`^  ["']?${name}["']?: \\{`, 'm'))
  })

  it('lucide icons in renderers', () => {
    expect(count(LUCIDE_TAG)).toBeLessThanOrEqual(RENDERER_CEILING.lucideTags)
  })

  it('Tailwind font-size utilities as default skin', () => {
    expect(count(TEXT_SIZE)).toBeLessThanOrEqual(RENDERER_CEILING.textSize)
  })

  it('Tailwind semantic color utilities as default skin', () => {
    expect(count(SEMANTIC_COLOR)).toBeLessThanOrEqual(RENDERER_CEILING.semanticColor)
  })
})

describe('ButtonGroupSelect badge stacking and segmented track/thumb tokens', () => {
  it('keeps button-group badges above buttons in both rest and hover/focus-within (z-index: 2 badge vs z-index: 1 button, wrapper z-index: auto)', () => {
    expect(css).toContain('[data-vamis-button-group] :is(.vamis-badge__text, .vamis-badge__dot, .vamis-badge__ribbon-out, .vamis-badge__ribbon)')
    const bIdx = css.indexOf('[data-vamis-button-group] :is(.vamis-badge__text')
    expect(css.slice(bIdx, css.indexOf('}', bIdx) + 1)).toContain('z-index: 2')

    // 包装层 hover / focus-within / active 不得带 z-index（防层叠上下文困住角标），提层只在按钮上
    const hIdx = css.indexOf('[data-vamis-button-group] > .vamis-node:hover [data-slot=\'button\']')
    expect(hIdx).toBeGreaterThan(-1)
    const hRule = css.slice(hIdx, css.indexOf('}', hIdx) + 1)
    expect(hRule).toContain(':focus-within [data-slot=')
    expect(hRule).toContain('z-index: 1')
    const wrapperOnlyHover = css.match(/\[data-vamis-button-group\] > \.vamis-node:hover\s*\{[^}]*z-index/g)
    expect(wrapperOnlyHover).toBeNull()
  })

  it('defines segmented track/thumb tokens for light and dark and reuses tabs ink damping tokens', () => {
    expect(css).toContain('--bgs-segmented-track-bg: var(--muted);')
    expect(css).toContain('--bgs-segmented-thumb-bg: var(--card);')
    expect(css).toContain('--bgs-segmented-thumb-bg: var(--colors-neutral-fill-9);')
    expect(css).toContain('background-color: var(--bgs-segmented-track-bg)')
    expect(css).toContain('background-color: var(--bgs-segmented-thumb-bg)')
    expect(css).toContain('transform var(--tabs-ink-duration) var(--tabs-ink-ease)')
    // 分段选择器外高与日期/输入框一致（--control-h，内边距 2px，内部按钮 calc(var(--control-h) - 4px)）
    const segIdx = css.indexOf('.is-segmented {')
    const segRule = css.slice(segIdx, css.indexOf('}', segIdx) + 1)
    expect(segRule).not.toContain('height:')
    expect(segRule).toContain('padding: 2px')
    expect(css).toContain('height: calc(var(--control-h) - 4px)')
    expect(css).toContain('.vamis-button-group__thumb.is-ready')
  })
})

describe('FormItem 错误提示共享容器与错误态 focus 光晕', () => {
  function ruleOf(selector: string): string {
    const idx = css.indexOf(selector)
    expect(idx, selector).toBeGreaterThan(-1)
    return css.slice(idx, css.indexOf('}', idx) + 1)
  }

  it('错误提示与 description 共用容器盒模型度量（--form-description-* token），错误色仅改 color', () => {
    const box = ruleOf('.vamis-form-item .vamis-form-item__feedback {')
    expect(box).toContain('margin: var(--form-description-gap) 0 0')
    expect(box).toContain('font-size: var(--form-description-font-size)')
    expect(box).toContain('line-height: var(--lineHeightBase)')
    const err = ruleOf('.vamis-form-item__feedback.vamis-form__error {')
    expect(err).toContain('color: var(--destructive)')
  })

  it('单份文字预算不与底距叠成两行：非末项有反馈时从 margin-bottom 吸收文字行高，末项/末行在项内预留 1 行 min-height，紧凑壳空态不占位', () => {
    // 非末项有 description / error 时在 @layer components 内吸收 --form-item-gap 底距（24px→2px）
    const absorbSel = '.vamis-form-item--text-budget.vamis-form-item--has-feedback {'
    const absorbBody = ruleOf(absorbSel)
    expect(absorbBody).toContain('margin-bottom: max(0px, calc(var(--form-item-gap) - var(--form-description-gap) - (var(--form-description-font-size) * var(--lineHeightBase))))')
    const absorbIdx = css.indexOf(absorbSel)
    // 必须在 @layer components 内（在末项 0,4,0 规则之后、form-group--hor 0,2,0 规则之前）
    expect(css.lastIndexOf('@layer components {', absorbIdx)).toBeGreaterThan(-1)
    expect(css.lastIndexOf('.vamis-form .vamis-node:last-child > .vamis-form-item {', absorbIdx)).toBeGreaterThan(-1)
    expect(css.indexOf('.vamis-form-group--hor .vamis-form-item {', absorbIdx)).toBeGreaterThan(absorbIdx)

    // 末项 / 末行把空态变量切为 block 预留 1 行，非末项默认 none 不占空槽
    expect(ruleOf('.vamis-form-item--text-budget {')).toContain('--vamis-feedback-empty-display: none')
    expect(css).toContain('.vamis-form .vamis-node:last-child > .vamis-form-item--text-budget,')
    expect(css).toContain('.vamis-form-body--column-10 > .vamis-node:nth-last-child(-n + 10) > .vamis-form-item--text-budget {')
    const lastVarBody = ruleOf('.vamis-form-body--column-10 > .vamis-node:nth-last-child(-n + 10) > .vamis-form-item--text-budget {')
    expect(lastVarBody).toContain('--vamis-feedback-empty-display: block')

    const empty = ruleOf('.vamis-form-item .vamis-form-item__feedback.is-empty {')
    expect(empty).toContain('display: var(--vamis-feedback-empty-display, none)')
    expect(empty).toContain('min-height: calc(var(--form-description-font-size) * var(--lineHeightBase))')
    const whereIdx = css.indexOf(') .vamis-form-item__feedback.is-empty {')
    expect(whereIdx).toBeGreaterThan(-1)
    const whereStart = css.lastIndexOf(':where(', whereIdx)
    const whereSel = css.slice(whereStart, whereIdx)
    for (const compact of ["[data-slot='table-cell']", '.vamis-input-group', '.vamis-tabs__toolbar', '.vamis-editor-controls', '.vamis-table-search__body']) {
      expect(whereSel).toContain(compact)
    }
    expect(css.slice(whereIdx, css.indexOf('}', whereIdx) + 1)).toContain('display: none !important')
  })

  it('错误边框落在真实带边框外盒（date-range 外盒而非内部 input），错误态 focus 用红色光晕 token 且不泛蓝', () => {
    expect(css).toContain('--form-item-on-error-focus-glow: 0 0 0 3px color-mix(in srgb, var(--form-item-on-error-border-color) 18%, transparent)')

    const baseBorder = ruleOf('.vamis-form-item.is-error .vamis-text-control__input,')
    expect(baseBorder).toContain('border: 1px solid var(--form-item-on-error-border-color) !important')
    const baseSelEnd = css.indexOf('{', css.indexOf('.vamis-form-item.is-error .vamis-text-control__input,'))
    const baseSel = css.slice(css.indexOf('.vamis-form-item.is-error .vamis-text-control__input,'), baseSelEnd)
    expect(baseSel).toContain('.vamis-form-item.is-error .vamis-date-range,')
    expect(baseSel).not.toContain('.vamis-date-range__input')
    expect(baseSel).not.toContain('.vamis-search-box__input')
    expect(baseSel).toContain('.vamis-form-item.is-error .vamis-input-tag__control,')

    // InputText：红光晕在外层整组壳（不加 !important，兼容组内抑制/移动端去 glow），内层输入盒 focus 不再叠一层 ring
    const textOuter = ruleOf('.vamis-form-item.is-error .vamis-text-control.is-focused {')
    expect(textOuter).toContain('box-shadow: var(--form-item-on-error-focus-glow);')
    expect(textOuter).not.toContain('!important')
    const textInner = ruleOf('.vamis-form-item.is-error .vamis-text-control__input:focus-within,')
    expect(textInner).toContain('box-shadow: none')

    // Number：红光晕在外层 number-control，内层 number 不叠 ring
    const numOuter = ruleOf('.vamis-form-item.is-error .vamis-number-control:has(.vamis-number.is-focused),')
    expect(numOuter).toContain('box-shadow: var(--form-item-on-error-focus-glow) !important')

    // Select / Textarea / DateRange 等自带光晕控件 focus 红光晕 token
    expect(css).toContain('.vamis-form-item.is-error .vamis-date-range.is-focused,')
    const selfGlow = ruleOf('.vamis-form-item.is-error .vamis-textarea-control__native:focus,')
    expect(selfGlow).toContain('border-color: var(--form-item-on-error-border-color) !important')
    expect(selfGlow).toContain('box-shadow: var(--form-item-on-error-focus-glow)')

    // InputTable / Combo 外壳报错时，嵌套未出错 FormItem 的外层包装光晕同样不刷红
    expect(css).toContain('.vamis-form-item.is-error .vamis-form-item:not(.is-error) .vamis-text-control.is-focused {')
  })
})
