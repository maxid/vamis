/** 按 Amis CssDocs 目录生成样式辅助类页。正文原创，不拷贝 Amis helper.md。 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const website = path.resolve(here, '..')
const repo = path.resolve(website, '..')
const outRoot = path.join(website, 'src', 'style')
const uiSrc = path.join(repo, 'packages', 'vamis-ui', 'src')

const TW_REASON =
  '布局 / 字号 / 语义色 helper 已进 SDK。调色盘（gray/red/yellow/green/blue/cyan/indigo/purple/pink 50–900）与 `hover:` / `focus:` / `active:` / `disabled:` / `group-hover:` / `m:` / `pc:` 已写入 `helpers-palette.css`。本页类名表仍只列默认态。'

const COLOR_REASON =
  '语义色走 token（主题色点 / 深浅色跟着变）；调色盘 hex 与 Amis 6.13.0 `$colors` 同档，SDK 也能用。表是完整色阶（含 Amis 的 `light` / `dark` 与每组 `-transparent` / `-current`），状态前缀与 `m:` / `pc:` 已进 CSS，见 [辅助类-状态样式](/style/state)。与 Amis 的差异见页尾差异表。'

/** Same hex ladder as Amis helper.md (Tailwind 2). Semantic colors stay on tokens. */
const PALETTE = {
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  },
  red: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444',
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
  },
  yellow: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b',
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
  },
  green: {
    50: '#ecfdf5',
    100: '#d1fae5',
    200: '#a7f3d0',
    300: '#6ee7b7',
    400: '#34d399',
    500: '#10b981',
    600: '#059669',
    700: '#047857',
    800: '#065f46',
    900: '#064e3b',
  },
  blue: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6',
    600: '#2563eb',
    700: '#1d4ed8',
    800: '#1e40af',
    900: '#1e3a8a',
  },
  cyan: {
    50: '#ecfeff',
    100: '#cffafe',
    200: '#a5f3fc',
    300: '#67e8f9',
    400: '#22d3ee',
    500: '#06b6d4',
    600: '#0891b2',
    700: '#0e7490',
    800: '#155e75',
    900: '#164e63',
  },
  indigo: {
    50: '#eef2ff',
    100: '#e0e7ff',
    200: '#c7d2fe',
    300: '#a5b4fc',
    400: '#818cf8',
    500: '#6366f1',
    600: '#4f46e5',
    700: '#4338ca',
    800: '#3730a3',
    900: '#312e81',
  },
  purple: {
    50: '#f5f3ff',
    100: '#ede9fe',
    200: '#ddd6fe',
    300: '#c4b5fd',
    400: '#a78bfa',
    500: '#8b5cf6',
    600: '#7c3aed',
    700: '#6d28d9',
    800: '#5b21b6',
    900: '#4c1d95',
  },
  pink: {
    50: '#fdf2f8',
    100: '#fce7f3',
    200: '#fbcfe8',
    300: '#f9a8d4',
    400: '#f472b6',
    500: '#ec4899',
    600: '#db2777',
    700: '#be185d',
    800: '#9d174d',
    900: '#831843',
  },
}

/** Named colors Amis helper emits besides the 50–900 ladder. */
const SEMANTIC = {
  transparent: 'transparent',
  current: 'currentColor',
  black: '#000',
  white: '#fff',
  light: '#f8f9fa',
  dark: '#343a40',
  primary: 'var(--primary)',
  secondary: 'var(--secondary)',
  success: 'var(--success)',
  info: 'var(--info)',
  warning: 'var(--warning)',
  danger: 'var(--destructive)',
}

function paletteEntries() {
  const items = []
  for (const [key, value] of Object.entries(SEMANTIC)) items.push([key, value])
  for (const [name, shades] of Object.entries(PALETTE)) {
    for (const [tone, hex] of Object.entries(shades)) items.push([`${name}-${tone}`, hex])
  }
  return items
}

function cssClass(name) {
  return `.${String(name).replace(/:/g, '\\:')}`
}

function emitPaletteBlock(lines, prefix, opts = {}) {
  const { group = false, suffixes = [''] } = opts
  const push = (raw, prop, val) => {
    const sel = group ? `.group:hover ${cssClass(raw)}` : cssClass(raw)
    if (suffixes.length === 1) {
      lines.push(`  ${sel}${suffixes[0]} { ${prop}: ${val}; }`)
    } else {
      lines.push(`  ${suffixes.map((s) => `${sel}${s}`).join(',\n  ')} { ${prop}: ${val}; }`)
    }
  }
  for (const [key, value] of paletteEntries()) {
    // Amis `_background-color.scss` 的 bg-colors-map 对 transparent / current 用
    // `background` 简写（连同 background-image 一起重置），其余档用 background-color。
    const bgProp = key === 'transparent' || key === 'current' ? 'background' : 'background-color'
    // text-secondary 是文字角色（Amis #6c757d ≈ neutral-text-4），不是浅色面填充
    // `--secondary`（fill-9 近白），否则浅色主题下文字看不见。
    push(`${prefix}text-${key}`, 'color', key === 'secondary' ? 'var(--text-secondary)' : value)
    push(`${prefix}bg-${key}`, bgProp, value)
    push(`${prefix}border-${key}`, 'border-color', value)
  }
  // Amis bg-colors-map 递归每一层调色盘都会再发 transparent / current（gray/red/...）。
  for (const name of Object.keys(PALETTE)) {
    push(`${prefix}bg-${name}-transparent`, 'background', 'transparent')
    push(`${prefix}bg-${name}-current`, 'background', 'currentColor')
  }
}

function emitBgNone(lines, prefix, opts = {}) {
  const { group = false, suffixes = [''] } = opts
  const raw = `${prefix}bg-none`
  const sel = group ? `.group:hover ${cssClass(raw)}` : cssClass(raw)
  const decl = 'background: none !important'
  if (suffixes.length === 1) {
    lines.push(`  ${sel}${suffixes[0]} { ${decl}; }`)
  } else {
    lines.push(`  ${suffixes.map((s) => `${sel}${s}`).join(',\n  ')} { ${decl}; }`)
  }
}

function emitPaletteStates(lines, devicePrefix = '') {
  const steps = [
    [devicePrefix, {}],
    [`${devicePrefix}hover:`, { suffixes: [':hover'] }],
    [`${devicePrefix}active:`, { suffixes: ['.is-active', ':active'] }],
    [`${devicePrefix}focus:`, { suffixes: [':focus'] }],
    [`${devicePrefix}disabled:`, { suffixes: ['.is-disabled', ':disabled'] }],
    [`${devicePrefix}group-hover:`, { group: true }],
  ]
  for (const [prefix, opts] of steps) {
    emitPaletteBlock(lines, prefix, opts)
    emitBgNone(lines, prefix, opts)
  }
}

function writePaletteCss() {
  const lines = [
    '/* Amis helper palettes transcribed to the same hex ladder. No .cxd- prefix. Generated by website/scripts/gen-style-helper-pages.mjs */',
    '@layer utilities {',
  ]
  emitPaletteStates(lines)
  lines.push('}')
  lines.push('@media (max-width: 767px) {')
  lines.push('  @layer utilities {')
  emitPaletteStates(lines, 'm:')
  lines.push('  }')
  lines.push('}')
  lines.push('@media (min-width: 768px) {')
  lines.push('  @layer utilities {')
  emitPaletteStates(lines, 'pc:')
  lines.push('  }')
  lines.push('}')
  fs.writeFileSync(path.join(uiSrc, 'helpers-palette.css'), `${lines.join('\n')}\n`)
}

/** Amis `$inset` = `$spacing` + auto / fractions / full. rem = px/16. */
const INSET_SCALE = [
  ['px', '0.0625rem', true],
  ['0', '0', true],
  ['none', '0', true],
  ['0.5', '0.125rem', true],
  ['1', '0.25rem', true],
  ['1.5', '0.375rem', true],
  ['2', '0.5rem', true],
  ['2.5', '0.625rem', true],
  ['3', '0.75rem', true],
  ['3.5', '0.875rem', true],
  ['4', '1rem', true],
  ['5', '1.25rem', true],
  ['6', '1.5rem', true],
  ['7', '1.75rem', true],
  ['8', '2rem', true],
  ['9', '2.25rem', true],
  ['10', '2.5rem', true],
  ['11', '2.75rem', true],
  ['12', '3rem', true],
  ['14', '3.5rem', true],
  ['16', '4rem', true],
  ['18', '4.5rem', true],
  ['20', '5rem', true],
  ['24', '6rem', true],
  ['28', '7rem', true],
  ['32', '8rem', true],
  ['36', '9rem', true],
  ['40', '10rem', true],
  ['44', '11rem', true],
  ['48', '12rem', true],
  ['52', '13rem', true],
  ['56', '14rem', true],
  ['60', '15rem', true],
  ['64', '16rem', true],
  ['72', '18rem', true],
  ['80', '20rem', true],
  ['96', '24rem', true],
  ['auto', 'auto', false],
  ['1/2', '50%', true],
  ['1/3', '33.333333%', true],
  ['2/3', '66.666667%', true],
  ['1/4', '25%', true],
  ['2/4', '50%', true],
  ['3/4', '75%', true],
  ['full', '100%', true],
]

function cssEscapeClass(name) {
  return `.${String(name).replace(/([.:/%])/g, '\\$1')}`
}

function negateInset(value) {
  if (value === '0' || value === 'auto') return value
  return value.startsWith('-') ? value.slice(1) : `-${value}`
}

function emitInsetBlock(lines, device = '') {
  for (const [name, value, numeric] of INSET_SCALE) {
    const sel = (kind) => cssEscapeClass(`${device}${kind}-${name}`)
    lines.push(`  ${sel('top')} { top: ${value}; }`)
    lines.push(`  ${sel('right')} { right: ${value}; }`)
    lines.push(`  ${sel('bottom')} { bottom: ${value}; }`)
    lines.push(`  ${sel('left')} { left: ${value}; }`)
    lines.push(
      `  ${sel('inset')} { top: ${value}; right: ${value}; bottom: ${value}; left: ${value}; }`,
    )
    lines.push(`  ${sel('inset-x')} { right: ${value}; left: ${value}; }`)
    lines.push(`  ${sel('inset-y')} { top: ${value}; bottom: ${value}; }`)
    if (!numeric) continue
    const neg = negateInset(value)
    lines.push(`  ${sel('-top')} { top: ${neg}; }`)
    lines.push(`  ${sel('-right')} { right: ${neg}; }`)
    lines.push(`  ${sel('-bottom')} { bottom: ${neg}; }`)
    lines.push(`  ${sel('-left')} { left: ${neg}; }`)
    lines.push(
      `  ${sel('-inset')} { top: ${neg}; right: ${neg}; bottom: ${neg}; left: ${neg}; }`,
    )
    lines.push(`  ${sel('-inset-x')} { right: ${neg}; left: ${neg}; }`)
    lines.push(`  ${sel('-inset-y')} { top: ${neg}; bottom: ${neg}; }`)
  }
}

function writeInsetCss() {
  const lines = [
    '/* Amis helper inset / top / right / bottom / left. Same rem ladder as $inset. No .cxd- prefix. Generated by website/scripts/gen-style-helper-pages.mjs */',
    '@layer utilities {',
  ]
  emitInsetBlock(lines)
  lines.push('}')
  lines.push('@media (max-width: 767px) {')
  emitInsetBlock(lines, 'm:')
  lines.push('}')
  lines.push('@media (min-width: 768px) {')
  emitInsetBlock(lines, 'pc:')
  lines.push('}')
  fs.writeFileSync(path.join(uiSrc, 'helpers-inset.css'), `${lines.join('\n')}\n`)
}

/** Amis `$spacing`. Same rem ladder as Gap / Inset, without auto / fractions / full. */
const SPACING_SCALE = INSET_SCALE.filter(
  ([name, , numeric]) => numeric && name !== 'full' && !name.includes('/'),
)

const PAD_KINDS = [
  ['p', (v) => `padding: ${v}`],
  ['px', (v) => `padding-left: ${v}; padding-right: ${v}`],
  ['py', (v) => `padding-top: ${v}; padding-bottom: ${v}`],
  ['pt', (v) => `padding-top: ${v}`],
  ['pr', (v) => `padding-right: ${v}`],
  ['pb', (v) => `padding-bottom: ${v}`],
  ['pl', (v) => `padding-left: ${v}`],
]

const MARGIN_KINDS = [
  ['m', (v) => `margin: ${v}`],
  ['mx', (v) => `margin-left: ${v}; margin-right: ${v}`],
  ['my', (v) => `margin-top: ${v}; margin-bottom: ${v}`],
  ['mt', (v) => `margin-top: ${v}`],
  ['mr', (v) => `margin-right: ${v}`],
  ['mb', (v) => `margin-bottom: ${v}`],
  ['ml', (v) => `margin-left: ${v}`],
]

function emitSpacingBlock(lines, device = '') {
  for (const [name, value] of SPACING_SCALE) {
    for (const [kind, decl] of PAD_KINDS) {
      lines.push(`  ${cssEscapeClass(`${device}${kind}-${name}`)} { ${decl(value)}; }`)
    }
  }
  for (const [name, value] of SPACING_SCALE) {
    for (const [kind, decl] of MARGIN_KINDS) {
      lines.push(`  ${cssEscapeClass(`${device}${kind}-${name}`)} { ${decl(value)}; }`)
    }
  }
  for (const [name, value] of SPACING_SCALE) {
    const neg = negateInset(value)
    for (const [kind, decl] of MARGIN_KINDS) {
      lines.push(`  ${cssEscapeClass(`${device}-${kind}-${name}`)} { ${decl(neg)}; }`)
    }
  }
  for (const [kind, decl] of MARGIN_KINDS) {
    lines.push(`  ${cssEscapeClass(`${device}${kind}-auto`)} { ${decl('auto')}; }`)
  }
  for (const [name, value] of SPACING_SCALE) {
    const x = cssEscapeClass(`${device}space-x-${name}`)
    const y = cssEscapeClass(`${device}space-y-${name}`)
    lines.push(
      `  ${x} > :not(:last-child) { margin-inline-start: 0; margin-inline-end: 0; }`,
    )
    lines.push(
      `  ${y} > :not(:last-child) { margin-block-start: 0; margin-block-end: 0; }`,
    )
    lines.push(
      `  ${x} > :not([hidden]) ~ :not([hidden]) { margin-left: ${value}; }`,
    )
    lines.push(
      `  ${x}.space-x-reverse > :not([hidden]) ~ :not([hidden]) { margin-left: 0; margin-right: ${value}; }`,
    )
    lines.push(
      `  ${y} > :not([hidden]) ~ :not([hidden]) { margin-top: ${value}; }`,
    )
    lines.push(
      `  ${y}.space-y-reverse > :not([hidden]) ~ :not([hidden]) { margin-top: 0; margin-bottom: ${value}; }`,
    )
  }
}

function writeSpacingCss() {
  const lines = [
    '/* Amis helper padding / margin / space-between. Tailwind rem ladder, not --gap-xs.',
    '   space-*: subsequent sibling margin-left / margin-top (not TW v4 margin-inline-end).',
    '   m: <768px, pc: >=768px. Amis extras: *-none / *-18. Generated by website/scripts/gen-style-helper-pages.mjs */',
    '@layer utilities {',
  ]
  emitSpacingBlock(lines)
  lines.push('}')
  lines.push('@media (max-width: 767px) {')
  emitSpacingBlock(lines, 'm:')
  lines.push('}')
  lines.push('@media (min-width: 768px) {')
  emitSpacingBlock(lines, 'pc:')
  lines.push('}')
  fs.writeFileSync(path.join(uiSrc, 'helpers-spacing.css'), `${lines.join('\n')}\n`)
}

/** Amis helper typography. Font sizes follow Amis --fontSize* with the documented line-height ladder. */
const FONT_SIZES = [
  ['xs', '0.75rem', '1rem'],
  ['sm', '0.75rem', '1.25rem'],
  ['base', '0.875rem', '1.5rem'],
  ['md', '0.875rem', '1.75rem'],
  ['lg', '1rem', '1.75rem'],
  ['xl', '1.125rem', '2rem'],
  ['2xl', '1.875rem', '2.25rem'],
  ['3xl', '2.25rem', '2.5rem'],
  ['4xl', '3rem', '1'],
  ['5xl', '3.75rem', '1'],
  ['6xl', '4.5rem', '1'],
  ['7xl', '6rem', '1'],
  ['8xl', '8rem', '1'],
]

const FONT_WEIGHTS = [
  ['thin', '100'],
  ['extralight', '200'],
  ['light', '300'],
  ['normal', '400'],
  ['medium', '500'],
  ['semibold', '600'],
  ['bold', '700'],
  ['extrabold', '800'],
  ['black', '900'],
]

const TRACKINGS = [
  ['tighter', '-0.05em'],
  ['tight', '-0.025em'],
  ['normal', '0em'],
  ['wide', 'normal'],
  ['wider', '0.05em'],
  ['widest', '0.1em'],
]

const LEADINGS = [
  ['3', '0.75rem'],
  ['4', '1rem'],
  ['5', '1.25rem'],
  ['6', '1.5rem'],
  ['7', '1.75rem'],
  ['8', '2rem'],
  ['9', '2.25rem'],
  ['10', '2.5rem'],
  ['none', '1'],
  ['tight', '1.25'],
  ['snug', '1.375'],
  ['normal', '1.5'],
  ['relaxed', '1.625'],
  ['loose', '2'],
]

const FONT_SANS =
  'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"'
const FONT_SERIF = 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif'
const FONT_MONO =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'

const TYPO_RULES = [
  ['font-sans', `font-family: ${FONT_SANS};`, { noDevice: true }],
  ['font-serif', `font-family: ${FONT_SERIF};`, { noDevice: true }],
  ['font-mono', `font-family: ${FONT_MONO};`, { noDevice: true }],
  ...FONT_SIZES.map(([name, size, lh]) => [
    `text-${name}`,
    `font-size: ${size}; line-height: ${lh};`,
  ]),
  ['italic', 'font-style: italic;'],
  ['not-italic', 'font-style: normal;'],
  ...FONT_WEIGHTS.map(([name, value]) => [`font-${name}`, `font-weight: ${value};`]),
  ...TRACKINGS.map(([name, value]) => [`tracking-${name}`, `letter-spacing: ${value};`]),
  ...LEADINGS.map(([name, value]) => [`leading-${name}`, `line-height: ${value};`]),
  ['list-none', 'list-style-type: none;'],
  ['list-disc', 'list-style-type: disc;'],
  ['list-decimal', 'list-style-type: decimal;'],
  ['list-inside', 'list-style-position: inside;'],
  ['list-outside', 'list-style-position: outside;'],
  ['text-left', 'text-align: left;'],
  ['text-center', 'text-align: center;'],
  ['text-right', 'text-align: right;'],
  ['text-justify', 'text-align: justify;'],
  ['underline', 'text-decoration: underline;'],
  ['line-through', 'text-decoration: line-through;'],
  ['no-underline', 'text-decoration: none;'],
  ['uppercase', 'text-transform: uppercase;'],
  ['lowercase', 'text-transform: lowercase;'],
  ['capitalize', 'text-transform: capitalize;'],
  ['normal-case', 'text-transform: none;'],
  ['align-baseline', 'vertical-align: baseline;'],
  ['align-top', 'vertical-align: top;'],
  ['align-middle', 'vertical-align: middle;'],
  ['align-bottom', 'vertical-align: bottom;'],
  ['align-text-top', 'vertical-align: text-top;'],
  ['align-text-bottom', 'vertical-align: text-bottom;'],
  ['white-space-normal', 'white-space: normal;'],
  ['white-space-nowrap', 'white-space: nowrap;'],
  ['white-space-pre', 'white-space: pre;'],
  ['white-space-pre-line', 'white-space: pre-line;'],
  ['white-space-pre-wrap', 'white-space: pre-wrap;'],
  ['whitespace-normal', 'white-space: normal;'],
  ['whitespace-nowrap', 'white-space: nowrap;'],
  ['whitespace-pre', 'white-space: pre;'],
  ['whitespace-pre-line', 'white-space: pre-line;'],
  ['whitespace-pre-wrap', 'white-space: pre-wrap;'],
  ['break-normal', 'overflow-wrap: normal; word-break: normal;'],
  ['break-words', 'overflow-wrap: break-word;'],
  ['break-all', 'word-break: break-all;'],
  ['truncate', 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;'],
  ['overflow-ellipsis', 'text-overflow: ellipsis;'],
  ['overflow-clip', 'text-overflow: clip;'],
  ['text-ellipsis', 'text-overflow: ellipsis;'],
  ['text-clip', 'text-overflow: clip;'],
]

function emitTypoBlock(lines, device = '') {
  for (const [name, decl, flags] of TYPO_RULES) {
    if (device && flags?.noDevice) continue
    lines.push(`  ${cssEscapeClass(`${device}${name}`)} { ${decl} }`)
  }
}

function writeTypographyCss() {
  const lines = [
    '/* Amis helper typography. Font-size follows --fontSize*; line-height uses the documented ladder.',
    '   font-sans/serif/mono are Amis hardcoded stacks, not --font-sans token.',
    '   white-space-* is the Amis class; whitespace-* kept as alias.',
    '   tracking-wide: Amis wrote 0.025 (invalid); computed is normal. Override TW 0.025em.',
    '   Generated by website/scripts/gen-style-helper-pages.mjs */',
    '@layer utilities {',
  ]
  emitTypoBlock(lines)
  lines.push('}')
  lines.push('@media (max-width: 767px) {')
  emitTypoBlock(lines, 'm:')
  lines.push('}')
  lines.push('@media (min-width: 768px) {')
  emitTypoBlock(lines, 'pc:')
  lines.push('}')
  fs.writeFileSync(path.join(uiSrc, 'helpers-typography.css'), `${lines.join('\n')}\n`)
}

/** Amis `$borderRadiuses`. `rounded` (no suffix) is 0.25rem = 4px; `rounded-md` is 0.375rem. */
const BORDER_RADIUSES = [
  ['none', '0px'],
  ['sm', '0.125rem'],
  ['', '0.25rem'],
  ['md', '0.375rem'],
  ['lg', '0.5rem'],
  ['xl', '0.75rem'],
  ['2xl', '1rem'],
  ['3xl', '1.5rem'],
  ['full', '9999px'],
]

const BORDER_WIDTHS = [
  ['', '1px'],
  ['0', '0px'],
  ['2', '2px'],
  ['4', '4px'],
  ['8', '8px'],
]

const BORDER_STYLES = ['solid', 'dashed', 'dotted', 'double', 'none']

function emitRadiusBlock(lines, device = '') {
  for (const [size, value] of BORDER_RADIUSES) {
    const s = size ? `-${size}` : ''
    lines.push(`  ${cssEscapeClass(`${device}rounded${s}`)} { border-radius: ${value}; }`)
    lines.push(
      `  ${cssEscapeClass(`${device}rounded-t${s}`)} { border-top-left-radius: ${value}; border-top-right-radius: ${value}; }`,
    )
    lines.push(
      `  ${cssEscapeClass(`${device}rounded-r${s}`)} { border-top-right-radius: ${value}; border-bottom-right-radius: ${value}; }`,
    )
    lines.push(
      `  ${cssEscapeClass(`${device}rounded-b${s}`)} { border-bottom-right-radius: ${value}; border-bottom-left-radius: ${value}; }`,
    )
    lines.push(
      `  ${cssEscapeClass(`${device}rounded-l${s}`)} { border-top-left-radius: ${value}; border-bottom-left-radius: ${value}; }`,
    )
    lines.push(`  ${cssEscapeClass(`${device}rounded-tl${s}`)} { border-top-left-radius: ${value}; }`)
    lines.push(`  ${cssEscapeClass(`${device}rounded-tr${s}`)} { border-top-right-radius: ${value}; }`)
    lines.push(`  ${cssEscapeClass(`${device}rounded-br${s}`)} { border-bottom-right-radius: ${value}; }`)
    lines.push(`  ${cssEscapeClass(`${device}rounded-bl${s}`)} { border-bottom-left-radius: ${value}; }`)
  }
}

function emitBorderWidthBlock(lines, device = '') {
  for (const [size, value] of BORDER_WIDTHS) {
    const s = size ? `-${size}` : ''
    lines.push(`  ${cssEscapeClass(`${device}border${s}`)} { border-width: ${value}; }`)
    lines.push(`  ${cssEscapeClass(`${device}border-t${s}`)} { border-top-width: ${value}; }`)
    lines.push(`  ${cssEscapeClass(`${device}border-r${s}`)} { border-right-width: ${value}; }`)
    lines.push(`  ${cssEscapeClass(`${device}border-b${s}`)} { border-bottom-width: ${value}; }`)
    lines.push(`  ${cssEscapeClass(`${device}border-l${s}`)} { border-left-width: ${value}; }`)
  }
}

function emitBorderStyleBlock(lines, device = '') {
  for (const name of BORDER_STYLES) {
    lines.push(`  ${cssEscapeClass(`${device}border-${name}`)} { border-style: ${name}; }`)
  }
}

function writeBorderCss() {
  const lines = [
    '/* Amis helper border radius / width / style. rounded-md is 0.375rem, not --radius.',
    '   Width classes do not set border-style. Generated by website/scripts/gen-style-helper-pages.mjs */',
    '@layer utilities {',
  ]
  emitRadiusBlock(lines)
  emitBorderWidthBlock(lines)
  emitBorderStyleBlock(lines)
  lines.push('}')
  lines.push('@media (max-width: 767px) {')
  emitRadiusBlock(lines, 'm:')
  emitBorderWidthBlock(lines, 'm:')
  emitBorderStyleBlock(lines, 'm:')
  lines.push('}')
  lines.push('@media (min-width: 768px) {')
  emitRadiusBlock(lines, 'pc:')
  emitBorderWidthBlock(lines, 'pc:')
  emitBorderStyleBlock(lines, 'pc:')
  lines.push('}')
  fs.writeFileSync(path.join(uiSrc, 'helpers-border.css'), `${lines.join('\n')}\n`)
}

/** Amis `$boxShadows`. TW v4 shadow-md/lg blur/spread differ; override. */
const BOX_SHADOWS = [
  ['sm', '0 1px 2px 0 rgba(0, 0, 0, 0.05)'],
  ['', '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)'],
  ['md', '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'],
  ['lg', '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'],
  ['xl', '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'],
  ['2xl', '0 25px 50px -12px rgba(0, 0, 0, 0.25)'],
  ['inner', 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)'],
  ['none', 'none'],
]

const OPACITIES = [
  ['0', '0'],
  ['5', '0.05'],
  ['10', '0.1'],
  ['20', '0.2'],
  ['25', '0.25'],
  ['30', '0.3'],
  ['40', '0.4'],
  ['50', '0.5'],
  ['60', '0.6'],
  ['70', '0.7'],
  ['75', '0.75'],
  ['80', '0.8'],
  ['90', '0.9'],
  ['95', '0.95'],
  ['100', '1'],
]

function shadowClass(name) {
  return name ? `shadow-${name}` : 'shadow'
}

function emitShadowBlock(lines, prefix, opts = {}) {
  const { group = false, suffixes = [''] } = opts
  for (const [name, value] of BOX_SHADOWS) {
    const raw = `${prefix}${shadowClass(name)}`
    const sel = group ? `.group:hover ${cssEscapeClass(raw)}` : cssEscapeClass(raw)
    if (suffixes.length === 1) {
      lines.push(`  ${sel}${suffixes[0]} { box-shadow: ${value}; }`)
    } else {
      lines.push(`  ${suffixes.map((s) => `${sel}${s}`).join(',\n  ')} { box-shadow: ${value}; }`)
    }
  }
}

function emitShadowStates(lines, devicePrefix = '') {
  emitShadowBlock(lines, devicePrefix)
  emitShadowBlock(lines, `${devicePrefix}hover:`, { suffixes: [':hover'] })
  emitShadowBlock(lines, `${devicePrefix}active:`, { suffixes: ['.is-active', ':active'] })
  emitShadowBlock(lines, `${devicePrefix}focus:`, { suffixes: [':focus'] })
  emitShadowBlock(lines, `${devicePrefix}disabled:`, { suffixes: ['.is-disabled', ':disabled'] })
  emitShadowBlock(lines, `${devicePrefix}group-hover:`, { group: true })
}

function emitOpacityBlock(lines, device = '') {
  for (const [name, value] of OPACITIES) {
    lines.push(`  ${cssEscapeClass(`${device}opacity-${name}`)} { opacity: ${value}; }`)
  }
}

function writeEffectCss() {
  const lines = [
    '/* Amis helper box-shadow ($boxShadows) + opacity. Shadow has hover matrix.',
    '   Generated by website/scripts/gen-style-helper-pages.mjs */',
    '@layer utilities {',
  ]
  emitShadowStates(lines)
  emitOpacityBlock(lines)
  lines.push('}')
  lines.push('@media (max-width: 767px) {')
  emitShadowStates(lines, 'm:')
  emitOpacityBlock(lines, 'm:')
  lines.push('}')
  lines.push('@media (min-width: 768px) {')
  emitShadowStates(lines, 'pc:')
  emitOpacityBlock(lines, 'pc:')
  lines.push('}')
  fs.writeFileSync(path.join(uiSrc, 'helpers-effect.css'), `${lines.join('\n')}\n`)
}

function insetDocRows() {
  const rows = []
  for (const size of ['0', '0.5']) {
    const v = size === '0' ? '0' : '0.125rem'
    const nv = size === '0' ? '0' : '-0.125rem'
    rows.push([`inset-${size}`, `top/right/bottom/left: ${v}`])
    rows.push([`-inset-${size}`, `top/right/bottom/left: ${nv}`])
    rows.push([`inset-y-${size}`, `top/bottom: ${v}`])
    rows.push([`inset-x-${size}`, `left/right: ${v}`])
    rows.push([`-inset-y-${size}`, `top/bottom: ${nv}`])
    rows.push([`-inset-x-${size}`, `left/right: ${nv}`])
    rows.push([`top-${size}`, `top: ${v}`])
    rows.push([`right-${size}`, `right: ${v}`])
    rows.push([`bottom-${size}`, `bottom: ${v}`])
    rows.push([`left-${size}`, `left: ${v}`])
    rows.push([`-top-${size}`, `top: ${nv}`])
    rows.push([`-right-${size}`, `right: ${nv}`])
    rows.push([`-bottom-${size}`, `bottom: ${nv}`])
    rows.push([`-left-${size}`, `left: ${nv}`])
  }
  return rows
}

function insetScaleTable() {
  const lines = [
    '其余档位按这张表套 `{top|right|bottom|left|inset|inset-x|inset-y}-*`，负值加 `-` 前缀（`auto` 没有负档）。',
    '',
    '| 尺寸 | 值 |',
    '| --- | --- |',
  ]
  for (const [name, value] of INSET_SCALE) lines.push(`| \`${name}\` | \`${value}\` |`)
  return lines.join('\n')
}

function paletteTextRows() {
  const chip = (cls) => `<span class="${cls} font-medium">AaBbCc</span>`
  // 顺序对齐 Amis `_text-color.scss` 文档表：基础 + light/dark + 9 组 50–900。
  const rows = [
    ['text-transparent', 'color: transparent', chip('text-transparent')],
    ['text-current', 'color: currentColor', chip('text-current')],
    ['text-black', 'color: #000', chip('text-black')],
    ['text-white', 'color: #fff', `<span class="rounded-sm bg-foreground px-1 text-white font-medium">AaBbCc</span>`],
    ['text-primary', 'color: var(--primary)', chip('text-primary')],
    ['text-secondary', 'color: var(--text-secondary)', chip('text-secondary')],
    ['text-success', 'color: var(--success)', chip('text-success')],
    ['text-info', 'color: var(--info)', chip('text-info')],
    ['text-warning', 'color: var(--warning)', chip('text-warning')],
    ['text-danger', 'color: var(--destructive)', chip('text-danger')],
    ['text-light', 'color: #f8f9fa', chip('text-light')],
    ['text-dark', 'color: #343a40', chip('text-dark')],
  ]
  for (const [name, shades] of Object.entries(PALETTE)) {
    for (const [tone, hex] of Object.entries(shades)) {
      rows.push([`text-${name}-${tone}`, `color: ${hex}`, chip(`text-${name}-${tone}`)])
    }
  }
  // Vamis 语义扩展（shadcn token 别名），不覆盖 Amis 同名类。
  rows.push(
    ['text-destructive', 'color: var(--destructive)', chip('text-destructive')],
    ['text-foreground', 'color: var(--foreground)', chip('text-foreground')],
    ['text-muted-foreground', 'color: var(--muted-foreground)', chip('text-muted-foreground')],
  )
  return rows
}

function paletteBgRows() {
  const box = (cls) => `<span class="inline-block h-6 w-24 rounded-sm ${cls}"></span>`
  const rows = [
    ['bg-none', 'background: none !important', '<span class="inline-block h-6 w-24 rounded-sm border border-dashed border-border bg-none"></span>'],
    ['bg-transparent', 'background: transparent', '<span class="inline-block h-6 w-24 rounded-sm border border-dashed border-border bg-transparent"></span>'],
    ['bg-current', 'background: currentColor', box('bg-current')],
    ['bg-black', 'background-color: #000', box('bg-black')],
    ['bg-white', 'background-color: #fff', box('border border-border bg-white')],
    ['bg-primary', 'background-color: var(--primary)', box('bg-primary')],
    ['bg-secondary', 'background-color: var(--secondary)', box('bg-secondary')],
    ['bg-success', 'background-color: var(--success)', box('bg-success')],
    ['bg-info', 'background-color: var(--info)', box('bg-info')],
    ['bg-warning', 'background-color: var(--warning)', box('bg-warning')],
    ['bg-danger', 'background-color: var(--destructive)', box('bg-danger')],
    ['bg-light', 'background-color: #f8f9fa', box('border border-border bg-light')],
    ['bg-dark', 'background-color: #343a40', box('bg-dark')],
  ]
  for (const [name, shades] of Object.entries(PALETTE)) {
    rows.push([
      `bg-${name}-transparent`,
      'background: transparent',
      `<span class="inline-block h-6 w-24 rounded-sm border border-dashed border-border bg-${name}-transparent"></span>`,
    ])
    rows.push([`bg-${name}-current`, 'background: currentColor', box(`bg-${name}-current`)])
    for (const [tone, hex] of Object.entries(shades)) {
      rows.push([`bg-${name}-${tone}`, `background-color: ${hex}`, box(`bg-${name}-${tone}`)])
    }
  }
  rows.push(
    ['bg-destructive', 'background-color: var(--destructive)', box('bg-destructive')],
    ['bg-muted', 'background-color: var(--muted)', box('border border-border bg-muted')],
    ['bg-card', 'background-color: var(--card)', box('border border-border bg-card')],
  )
  return rows
}

function paletteBorderRows() {
  const box = (cls) => `<span class="inline-block h-6 w-24 rounded-sm border-2 ${cls}"></span>`
  const rows = [
    ['border-black', 'border-color: #000', box('border-black')],
    ['border-white', 'border-color: #fff', box('border-white')],
    ['border-primary', 'border-color: var(--primary)', box('border-solid border-primary')],
    ['border-secondary', 'border-color: var(--secondary)', box('border-solid border-secondary')],
    ['border-success', 'border-color: var(--success)', box('border-success')],
    ['border-info', 'border-color: var(--info)', box('border-info')],
    ['border-warning', 'border-color: var(--warning)', box('border-warning')],
    ['border-danger', 'border-color: var(--destructive)', box('border-danger')],
    ['border-light', 'border-color: #f8f9fa', box('border-light')],
    ['border-dark', 'border-color: #343a40', box('border-dark')],
  ]
  for (const [name, shades] of Object.entries(PALETTE)) {
    for (const [tone, hex] of Object.entries(shades)) {
      rows.push([`border-${name}-${tone}`, `border-color: ${hex}`, box(`border-${name}-${tone}`)])
    }
  }
  rows.push(
    ['border-border', 'border-color: var(--border)', box('border-border')],
    ['border-input', 'border-color: var(--input)', box('border-input')],
    ['border-destructive', 'border-color: var(--destructive)', box('border-destructive')],
    ['border-transparent', 'border-color: transparent', box('border-transparent')],
    ['border-current', 'border-color: currentColor', box('border-current')],
  )
  return rows
}

writePaletteCss()
writeInsetCss()
writeSpacingCss()
writeTypographyCss()
writeBorderCss()
writeEffectCss()

function banner(pct, status, reason) {
  const callout =
    status === '已完成' ? 'tip' : status === '未开始' ? 'danger' : pct >= 50 ? 'info' : 'warning'
  return `::: ${callout} 实现进度 ${pct}% · ${status}\n${reason}\n:::`
}

function parseUtilityClasses(css, pred) {
  const rows = []
  const seen = new Set()
  const re = /\.((?:[a-zA-Z0-9_-]|\\[./:%])+)\s*\{([^}]+)\}/g
  let match
  while ((match = re.exec(css))) {
    const name = match[1].replace(/\\(.)/g, '$1')
    if (name.includes(':')) continue
    if (pred && !pred(name, match[2])) continue
    if (seen.has(name)) continue
    seen.add(name)
    rows.push([name, match[2].trim().replace(/\s+/g, ' ')])
  }
  return rows
}

function table(rows) {
  const hasDemo = rows.some((row) => row[2])
  const lines = hasDemo
    ? ['| Class | Properties | 示例效果 |', '| --- | --- | --- |']
    : ['| Class | Properties |', '| --- | --- |']
  for (const [name, props, demo] of rows) {
    const safe = String(props).replace(/\|/g, '\\|')
    if (hasDemo) lines.push(`| \`${name}\` | \`${safe}\` | ${demo || ''} |`)
    else lines.push(`| \`${name}\` | \`${safe}\` |`)
  }
  return lines.join('\n')
}

const HTML_VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i

function formatHtml(raw) {
  const src = String(raw).trim()
  if (!src) return src
  const tokens = []
  const re = /<!--[\s\S]*?-->|<\/?[A-Za-z][A-Za-z0-9:-]*\b[^>]*>|[^<]+/g
  let m
  while ((m = re.exec(src))) {
    const tok = m[0]
    if (/^[^<]/.test(tok)) {
      const text = tok.replace(/\s+/g, ' ').trim()
      if (text) tokens.push(text)
      continue
    }
    tokens.push(tok)
  }
  const lines = []
  let depth = 0
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]
    const close = /^<\/([A-Za-z][A-Za-z0-9:-]*)/.exec(tok)
    const open = /^<([A-Za-z][A-Za-z0-9:-]*)/.exec(tok)
    const comment = tok.startsWith('<!--')
    const self =
      comment ||
      tok.endsWith('/>') ||
      Boolean(open && HTML_VOID.test(open[1]))
    const next = tokens[i + 1]
    const nextClose = next && /^<\/([A-Za-z][A-Za-z0-9:-]*)/.exec(next)
    if (close) depth = Math.max(0, depth - 1)
    const pad = '  '.repeat(depth)
    if (open && !close && !self && nextClose && nextClose[1] === open[1]) {
      lines.push(`${pad}${tok}${next}`)
      i += 1
      continue
    }
    const text = next && !next.startsWith('<') ? next : ''
    const afterText = text ? tokens[i + 2] : ''
    const textClose = afterText && /^<\/([A-Za-z][A-Za-z0-9:-]*)/.exec(afterText)
    if (
      open &&
      !close &&
      !self &&
      text &&
      textClose &&
      textClose[1] === open[1] &&
      !text.includes('\n') &&
      text.length < 120
    ) {
      lines.push(`${pad}${tok}${text}${afterText}`)
      i += 2
      continue
    }
    lines.push(`${pad}${tok}`)
    if (open && !close && !self) depth += 1
  }
  return compactInlineLines(lines.join('\n'))
}

function isInlineLeafLine(line) {
  const t = line.trim()
  if (!t) return false
  if (!t.startsWith('<')) return true
  if (/^<(?:span|a|img|br|i|b|em|strong|code|small|u|label)\b/i.test(t)) return true
  return /<([A-Za-z][\w:-]*)\b[^>]*\bclass="[^"]*\binline(?:-block|-flex|-grid)?\b[^"]*"/.test(t)
}

function compactInlineLines(pretty) {
  const out = []
  for (const line of pretty.split('\n')) {
    const prev = out[out.length - 1]
    if (prev != null) {
      const indentPrev = /^[ \t]*/.exec(prev)[0]
      const indentLine = /^[ \t]*/.exec(line)[0]
      if (indentPrev === indentLine && isInlineLeafLine(prev) && isInlineLeafLine(line)) {
        out[out.length - 1] = prev.replace(/\s+$/, '') + line.trim()
        continue
      }
    }
    out.push(line)
  }
  return out.join('\n')
}

function parseYamlQuoted(raw) {
  const s = String(raw).trim()
  if (!s) return ''
  if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'")
  if (s.startsWith('"') && s.endsWith('"')) {
    try {
      return JSON.parse(s)
    } catch {
      return s.slice(1, -1)
    }
  }
  return s
}

function looksLikeHtml(text) {
  return /<[A-Za-z]/.test(text)
}

function htmlCodeFence(html) {
  const indented = html
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n')
  return ['```schema: scope="body"', 'type: code', 'language: html', 'value: |-', indented, '```'].join('\n')
}

function rewriteSchemaTpls(yaml) {
  const lines = yaml.replace(/\n$/, '').split('\n')
  const htmlParts = []
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const block = /^([ \t]*)tpl:[ \t]*\|[+-]?[ \t]*$/.exec(line)
    if (block) {
      const indent = block[1]
      const raw = []
      let j = i + 1
      for (; j < lines.length; j++) {
        const next = lines[j]
        if (next.trim() === '') {
          raw.push(next)
          continue
        }
        const nextIndent = /^[ \t]*/.exec(next)[0]
        if (nextIndent.length <= indent.length) break
        raw.push(next)
      }
      while (raw.length && raw[raw.length - 1].trim() === '') raw.pop()
      const indents = raw.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)[0].length)
      const strip = indents.length ? Math.min(...indents) : indent.length + 2
      const text = raw.map((l) => l.slice(Math.min(strip, l.length))).join('\n')
      if (looksLikeHtml(text)) {
        const pretty = formatHtml(text)
        htmlParts.push(pretty)
        const pad = `${indent}  `
        out.push(`${indent}tpl: |`)
        for (const pl of pretty.split('\n')) out.push(pad + pl)
      } else {
        out.push(line)
        out.push(...raw)
      }
      i = j - 1
      continue
    }
    const quoted = /^([ \t]*)tpl:[ \t]*(.+)$/.exec(line)
    if (quoted && !/\|[+-]?[ \t]*$/.test(line)) {
      const indent = quoted[1]
      const text = parseYamlQuoted(quoted[2])
      if (looksLikeHtml(text)) {
        const pretty = formatHtml(text)
        htmlParts.push(pretty)
        const pad = `${indent}  `
        out.push(`${indent}tpl: |`)
        for (const pl of pretty.split('\n')) out.push(pad + pl)
        continue
      }
    }
    out.push(line)
  }
  if (!htmlParts.length) return null
  return { yaml: out.join('\n'), html: htmlParts.join('\n') }
}

function firstSchemaType(yaml) {
  const m = /^\s*type:\s*(\S+)/m.exec(yaml)
  return m ? m[1] : ''
}

function attachHtmlSourceToMarkdown(md) {
  if (!md) return md
  const fenceRe = /```schema([^\n]*)\n([\s\S]*?)```/g
  const fences = []
  let m
  while ((m = fenceRe.exec(md))) {
    fences.push({
      start: m.index,
      end: m.index + m[0].length,
      meta: m[1],
      yaml: m[2],
      full: m[0],
    })
  }
  if (!fences.length) return md
  let out = ''
  let last = 0
  for (let i = 0; i < fences.length; i++) {
    const fence = fences[i]
    out += md.slice(last, fence.start)
    const yaml = fence.yaml.replace(/^\n+|\n+$/g, '')
    if (firstSchemaType(yaml) === 'code') {
      if (/^\s*language:\s*html\s*$/m.test(yaml)) {
        const fixed = yaml.replace(/^([ \t]*value:[ \t]*)\|[+-]?[ \t]*$/m, '$1|-')
        out += `\`\`\`schema${fence.meta}\n${fixed}\n\`\`\``
      } else {
        out += fence.full
      }
      last = fence.end
      continue
    }
    const rewritten = rewriteSchemaTpls(yaml)
    if (!rewritten) {
      out += fence.full
      last = fence.end
      continue
    }
    out += `\`\`\`schema${fence.meta}\n${rewritten.yaml}\n\`\`\``
    const next = fences[i + 1]
    const nextIsHtmlCode =
      next &&
      firstSchemaType(next.yaml) === 'code' &&
      /^\s*language:\s*html\s*$/m.test(next.yaml)
    if (!nextIsHtmlCode) {
      out += `\n\n${htmlCodeFence(rewritten.html)}`
    }
    last = fence.end
  }
  out += md.slice(last)
  return out
}

function writePage({
  slug,
  title,
  pct,
  status,
  reason,
  intro,
  example,
  rows,
  extra = '',
  tableFirst = false,
  usage = '',
  footer,
}) {
  const dir = path.join(outRoot, path.dirname(slug))
  fs.mkdirSync(dir, { recursive: true })
  const exampleFence = example
    ? attachHtmlSourceToMarkdown(`\`\`\`schema\n${example.trim()}\n\`\`\``).split('\n')
    : []
  const tableBlock = rows?.length ? ['## 类名', '', table(rows)] : []
  const usageBlock = usage ? ['## 用法', '', usage.trim()] : []
  extra = attachHtmlSourceToMarkdown(extra)
  const middle = tableFirst
    ? [...tableBlock, '', ...usageBlock, '', ...exampleFence]
    : [...exampleFence, '', ...tableBlock]
  const body = [
    '---',
    `title: ${title}`,
    '---',
    '',
    '<!-- generated by website/scripts/gen-style-helper-pages.mjs ; do not edit -->',
    '',
    `# ${title}`,
    '',
    banner(pct, status, reason),
    '',
    intro.trim(),
    '',
    ...middle,
    '',
    extra.trim(),
    '',
    footer ??
      '响应式：`m:` / `pc:` 已接到间距、宽高、display / flex、语义色。状态前缀见 [辅助类-状态样式](/style/state)。',
    '',
  ]
    .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
    .join('\n')
  fs.writeFileSync(path.join(outRoot, `${slug}.md`), `${body.trim()}\n`)
}

const widthCss = fs.readFileSync(path.join(uiSrc, 'helpers-width.css'), 'utf8')
const heightCss = fs.readFileSync(path.join(uiSrc, 'helpers-height.css'), 'utf8')
const gapCss = fs.readFileSync(path.join(uiSrc, 'helpers-gap.css'), 'utf8')
const spacingCss = fs.readFileSync(path.join(uiSrc, 'helpers-spacing.css'), 'utf8')
const typoCss = fs.readFileSync(path.join(uiSrc, 'helpers-typography.css'), 'utf8')
const borderCss = fs.readFileSync(path.join(uiSrc, 'helpers-border.css'), 'utf8')
const effectCss = fs.readFileSync(path.join(uiSrc, 'helpers-effect.css'), 'utf8')

const paddingRows = parseUtilityClasses(spacingCss, (name) =>
  /^(p|px|py|pt|pr|pb|pl)-/.test(name),
)
const marginRows = parseUtilityClasses(spacingCss, (name) =>
  /^-?(m|mx|my|mt|mr|mb|ml)-/.test(name),
)
const spaceRows = [
  ...SPACING_SCALE.map(([name, value]) => [`space-x-${name}`, `margin-left: ${value}`]),
  ['space-x-reverse', '后续兄弟改用 margin-right（须同时写 space-x-*）'],
  ...SPACING_SCALE.map(([name, value]) => [`space-y-${name}`, `margin-top: ${value}`]),
  ['space-y-reverse', '后续兄弟改用 margin-bottom（须同时写 space-y-*）'],
]
const widthRows = parseUtilityClasses(widthCss, (name) =>
  name.startsWith('w-') || name.startsWith('min-w-') || name.startsWith('max-w-'),
)
const heightRows = parseUtilityClasses(heightCss, (name) =>
  name.startsWith('h-') || name.startsWith('min-h-') || name.startsWith('max-h-'),
)
const gapRows = parseUtilityClasses(gapCss, (name) =>
  /^(gap|gap-x|gap-y)(-|$)/.test(name),
)
const fontFamilyRows = parseUtilityClasses(typoCss, (name) =>
  /^(font-sans|font-serif|font-mono)$/.test(name),
)
const fontSizeRows = parseUtilityClasses(typoCss, (name) =>
  /^text-(xs|sm|base|md|lg|xl|[2-8]xl)$/.test(name),
)
const fontStyleRows = parseUtilityClasses(typoCss, (name) => /^(italic|not-italic)$/.test(name))
const fontWeightRows = parseUtilityClasses(typoCss, (name) =>
  /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/.test(name),
)
const letterSpacingRows = parseUtilityClasses(typoCss, (name) => name.startsWith('tracking-'))
const lineHeightRows = parseUtilityClasses(typoCss, (name) => name.startsWith('leading-'))
const listStyleRows = parseUtilityClasses(typoCss, (name) => name.startsWith('list-'))
const textAlignRows = parseUtilityClasses(typoCss, (name) =>
  /^text-(left|center|right|justify)$/.test(name),
)
const textDecorationRows = parseUtilityClasses(typoCss, (name) =>
  /^(underline|line-through|no-underline)$/.test(name),
)
const textTransformRows = parseUtilityClasses(typoCss, (name) =>
  /^(uppercase|lowercase|capitalize|normal-case)$/.test(name),
)
const verticalAlignRows = parseUtilityClasses(typoCss, (name) => name.startsWith('align-'))
const whitespaceRows = parseUtilityClasses(typoCss, (name) => name.startsWith('white-space-'))
const wordBreakRows = parseUtilityClasses(typoCss, (name) => name.startsWith('break-'))
const textOverflowRows = parseUtilityClasses(typoCss, (name) =>
  /^(truncate|overflow-ellipsis|overflow-clip)$/.test(name),
)
const radiusRows = parseUtilityClasses(borderCss, (name) => name.startsWith('rounded'))
const borderWidthRows = parseUtilityClasses(borderCss, (name) =>
  /^(border(?:-[trbl])?(?:-(?:0|2|4|8))?)$/.test(name),
)
const borderStyleRows = parseUtilityClasses(borderCss, (name) =>
  /^border-(?:solid|dashed|dotted|double|none)$/.test(name),
)
const shadowRows = parseUtilityClasses(
  effectCss,
  (name) => name === 'shadow' || name.startsWith('shadow-'),
)
const opacityRows = parseUtilityClasses(effectCss, (name) => name.startsWith('opacity-'))

const tw = (title, slug, intro, example, rows) => ({
  title,
  slug,
  pct: 50,
  status: '进行中',
  reason: TW_REASON,
  intro,
  example,
  rows,
})

const FLOAT_LOREM =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nam venenatis et lorem sit amet vehicula. Etiam vel nibh nec nisi euismod mollis ultrices condimentum velit. Proin velit libero, interdum ac rhoncus sit amet, pellentesque ac turpis. Quisque ac luctus turpis, vel efficitur ante. Cras convallis risus vel vehicula dapibus. Donec eget neque fringilla, faucibus mi quis, porttitor magna. Cras pellentesque leo est, et luctus neque rutrum eu. Aliquam consequat velit sed sem posuere, vitae sollicitudin mi consequat. Mauris eget ipsum sed dui rutrum fringilla. Donec varius vehicula magna sit amet auctor. Ut congue vehicula lectus in blandit. Vivamus suscipit eleifend turpis, nec sodales sem vulputate a. Curabitur pulvinar libero viverra, efficitur odio eu, finibus justo. Etiam eu vehicula felis.'

const FLOAT_IMG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><rect width="180" height="180" fill="#94a3b8"/></svg>',
  )

function displaySchema(lines) {
  return [
    '```schema',
    'type: tpl',
    'inline: false',
    'tpl: |',
    ...lines.map((line) => `  ${line}`),
    '```',
  ].join('\n')
}

function displayChip(extraClass, label) {
  return `<div class="${extraClass} p-sm rounded-md">${label}</div>`
}

/** Play card is near-white; `--muted` is too close. Yellow = chip/bar, gray-200 = stage. */
const DEMO_FILL = 'bg-yellow-200'
const DEMO_STAGE = 'bg-gray-200'

function displayExtra() {
  return [
    '## block',
    '',
    '独占一行。后面的盒子顶边落到它下面。',
    '',
    displaySchema([
      displayChip('block w-24 bg-blue-200', 'block'),
      displayChip(`block w-24 ${DEMO_FILL}`, 'block'),
    ]),
    '',
    '## inline-block',
    '',
    '可以并排，宽高仍生效。两个节点之间不要换行，否则空白会挤出缝。',
    '',
    displaySchema([
      `${displayChip('inline-block w-24 bg-blue-200', 'inline-block')}${displayChip(`inline-block w-24 ${DEMO_FILL}`, 'inline-block')}`,
    ]),
    '',
    '## inline',
    '',
    '跟文字同一行。宽高不生效，只随内容伸缩。',
    '',
    displaySchema([
      `<p>前<span class="inline bg-blue-200 p-sm rounded-md">inline</span><span class="inline ${DEMO_FILL} p-sm rounded-md">inline</span>后</p>`,
    ]),
    '',
    '## flex',
    '',
    '子节点排成一行。缝是 `gap-2` = 8px。',
    '',
    displaySchema([
      '<div class="flex gap-2">',
      `  ${displayChip('bg-blue-200', 'A')}`,
      `  ${displayChip(DEMO_FILL, 'B')}`,
      `  ${displayChip('bg-green-200', 'C')}`,
      '</div>',
    ]),
    '',
    '## inline-flex',
    '',
    '还是 flex，但盒子本身跟文字并排。',
    '',
    displaySchema([
      `前<div class="inline-flex gap-2">${displayChip('bg-blue-200', 'A')}${displayChip(DEMO_FILL, 'B')}</div>后`,
    ]),
    '',
    '## grid',
    '',
    '`grid-cols-2` 两列。四个格子 2×2。',
    '',
    displaySchema([
      '<div class="grid grid-cols-2 gap-2 w-48">',
      `  ${displayChip('bg-blue-200', '1')}`,
      `  ${displayChip(DEMO_FILL, '2')}`,
      `  ${displayChip('bg-green-200', '3')}`,
      `  ${displayChip(DEMO_FILL, '4')}`,
      '</div>',
    ]),
    '',
    '## inline-grid',
    '',
    'grid 盒子跟文字并排。',
    '',
    displaySchema([
      `前<div class="inline-grid grid-cols-2 gap-2">${displayChip('bg-blue-200', '1')}${displayChip(DEMO_FILL, '2')}</div>后`,
    ]),
    '',
    '## contents',
    '',
    '自己从盒模型里消失，子节点升成父级的直接孩子。下面 B、C 和 A 一样都是 flex item。',
    '',
    displaySchema([
      '<div class="flex gap-2">',
      `  ${displayChip('bg-blue-200', 'A')}`,
      '  <div class="contents">',
      `    ${displayChip(DEMO_FILL, 'B')}`,
      `    ${displayChip('bg-green-200', 'C')}`,
      '  </div>',
      '</div>',
    ]),
    '',
    '## hidden',
    '',
    '`display: none`，不占布局。业务显隐仍优先 schema `visible` / `visibleOn`。',
    '',
    displaySchema([
      displayChip('block w-24 bg-blue-200', '可见'),
      displayChip(`hidden w-24 ${DEMO_FILL}`, '隐藏'),
      displayChip('block w-24 bg-green-200', '可见'),
    ]),
    '',
    '## flow-root',
    '',
    '开一个 BFC，把里面的 float 包进自己的高度。',
    '',
    displaySchema([
      `<div class="flow-root ${DEMO_STAGE} p-sm rounded-md">`,
      `  ${displayChip('float-left w-24 h-16 bg-blue-200', '浮')}`,
      '  <p>父级有高度，文字绕开左浮。</p>',
      '</div>',
    ]),
    '',
    '## table',
    '',
    '最简一行两格。子节点是 `table-row` / `table-cell`。',
    '',
    displaySchema([
      '<div class="table">',
      '  <div class="table-row">',
      `    ${displayChip('table-cell bg-blue-200', 'A')}`,
      `    ${displayChip(`table-cell ${DEMO_FILL}`, 'B')}`,
      '  </div>',
      '</div>',
    ]),
    '',
    '## 组合',
    '',
    '`table-column-group` / `table-column` 钉列宽（`w-24` 96px、`w-32` 128px），表头 / 表体 / 表脚用对应的 `*-group`。',
    '',
    displaySchema([
      '<div class="table">',
      '  <div class="table-column-group">',
      '    <div class="table-column w-24"></div>',
      '    <div class="table-column w-32"></div>',
      '  </div>',
      '  <div class="table-header-group">',
      '    <div class="table-row">',
      `      ${displayChip(`table-cell ${DEMO_FILL}`, '列1')}`,
      `      ${displayChip(`table-cell ${DEMO_FILL}`, '列2')}`,
      '    </div>',
      '  </div>',
      '  <div class="table-row-group">',
      '    <div class="table-row">',
      `      ${displayChip('table-cell bg-blue-200', 'A')}`,
      `      ${displayChip('table-cell bg-blue-200', 'B')}`,
      '    </div>',
      '  </div>',
      '  <div class="table-footer-group">',
      '    <div class="table-row">',
      `      ${displayChip('table-cell bg-green-200', '脚1')}`,
      `      ${displayChip('table-cell bg-green-200', '脚2')}`,
      '    </div>',
      '  </div>',
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。桌面（≥768px）`pc:block` 显示、`pc:hidden` 隐藏。',
    '',
    displaySchema([
      displayChip('hidden pc:block bg-blue-200', 'pc 可见'),
      displayChip(`block pc:hidden ${DEMO_FILL}`, '手机可见'),
    ]),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。',
  ].join('\n')
}

function overflowFrame(overflowClass, innerClass, label, wrapClass = '') {
  const frame = `<div class="${overflowClass} h-16 w-48 ${DEMO_STAGE} p-sm rounded-md"><div class="${innerClass} bg-blue-200 p-sm rounded-md">${label}</div></div>`
  return wrapClass ? `<div class="${wrapClass}">${frame}</div>` : frame
}

function overflowExtra() {
  const xy = 'w-64 h-24'
  const xOnly = 'w-64 h-8'
  const yOnly = 'w-24 h-32'
  return [
    '## overflow-auto',
    '',
    '超出才出滚动条。盒子钉死 `h-16 w-48`（64×192），里面是 `w-64 h-24`（256×96）。',
    '',
    displaySchema([overflowFrame('overflow-auto', xy, 'overflow-auto')]),
    '',
    '## overflow-hidden',
    '',
    '超出裁掉，没有滚动条。',
    '',
    displaySchema([overflowFrame('overflow-hidden', xy, 'overflow-hidden')]),
    '',
    '## overflow-visible',
    '',
    '默认。超出画在盒子外面。',
    '',
    displaySchema([overflowFrame('overflow-visible', xy, 'overflow-visible', 'h-32')]),
    '',
    '## overflow-scroll',
    '',
    '两条轴都预留滚动条（即使没超出也会占位）。',
    '',
    displaySchema([overflowFrame('overflow-scroll', xy, 'overflow-scroll')]),
    '',
    '## overflow-x-auto',
    '',
    '只处理横向。里面 `w-64 h-8`，高度装得下。',
    '',
    displaySchema([overflowFrame('overflow-x-auto', xOnly, 'overflow-x-auto')]),
    '',
    '## overflow-y-auto',
    '',
    '只处理纵向。里面 `w-24 h-32`，宽度装得下。',
    '',
    displaySchema([overflowFrame('overflow-y-auto', yOnly, 'overflow-y-auto')]),
    '',
    '## overflow-x-hidden',
    '',
    '横向裁掉。CSS 规定另一轴若仍是 `visible`，计算值会变成 `auto`。',
    '',
    displaySchema([overflowFrame('overflow-x-hidden', xOnly, 'overflow-x-hidden')]),
    '',
    '## overflow-y-hidden',
    '',
    '纵向裁掉。另一轴同理会算成 `auto`。',
    '',
    displaySchema([overflowFrame('overflow-y-hidden', yOnly, 'overflow-y-hidden')]),
    '',
    '## overflow-x-visible',
    '',
    '横向溢出画在外面。两轴都是 `visible` 时，计算值保持 `visible`。',
    '',
    displaySchema([overflowFrame('overflow-x-visible', xOnly, 'overflow-x-visible')]),
    '',
    '## overflow-y-visible',
    '',
    '纵向溢出画在外面。',
    '',
    displaySchema([overflowFrame('overflow-y-visible', yOnly, 'overflow-y-visible', 'h-40')]),
    '',
    '## overflow-x-scroll',
    '',
    '横向始终留滚动条。',
    '',
    displaySchema([overflowFrame('overflow-x-scroll', xOnly, 'overflow-x-scroll')]),
    '',
    '## overflow-y-scroll',
    '',
    '纵向始终留滚动条。',
    '',
    displaySchema([overflowFrame('overflow-y-scroll', yOnly, 'overflow-y-scroll')]),
    '',
    '## 组合',
    '',
    '`overflow-x-auto overflow-y-hidden`：横可滚、竖裁掉。反过来 `overflow-x-hidden overflow-y-auto`。两轴都写死，就不会触发「另一轴 visible 变成 auto」。',
    '',
    displaySchema([
      overflowFrame('overflow-x-auto overflow-y-hidden', xy, '横滚竖裁'),
    ]),
    '',
    displaySchema([
      overflowFrame('overflow-x-hidden overflow-y-auto', xy, '横裁竖滚'),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。桌面（≥768px）`pc:overflow-hidden` 裁掉；窄屏 `overflow-visible`。',
    '',
    displaySchema([
      overflowFrame('overflow-visible pc:overflow-hidden', xy, 'pc 裁掉'),
    ]),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。',
  ].join('\n')
}

function positionChip(extraClass, label) {
  const hasW = /\bw-\S+/.test(extraClass)
  const hasH = /\bh-\d+\b/.test(extraClass)
  const cls = [hasW ? null : 'w-24', hasH ? null : 'h-16', extraClass, 'p-sm rounded-md']
    .filter(Boolean)
    .join(' ')
  return `<div class="${cls}">${label}</div>`
}

function positionExtra() {
  return [
    '## static',
    '',
    '默认。写了 `top-0 right-0` 也不偏移，仍在文档流里。',
    '',
    displaySchema([
      `<div class="relative h-32 ${DEMO_STAGE} rounded-md">`,
      `  ${positionChip('static top-0 right-0 bg-blue-200', 'static')}`,
      '</div>',
    ]),
    '',
    '## relative',
    '',
    '相对自己原来的位置偏移，仍占文档流。`top-2 left-2` = 8px。',
    '',
    displaySchema([
      `<div class="relative h-32 ${DEMO_STAGE} rounded-md">`,
      `  ${positionChip('relative top-2 left-2 bg-blue-200', 'relative')}`,
      '</div>',
    ]),
    '',
    '## absolute',
    '',
    '脱离文档流，相对最近的 `relative` / `absolute` / `fixed` / `sticky` 祖先。`top-0 right-0` 钉在右上角。',
    '',
    displaySchema([
      `<div class="relative h-32 ${DEMO_STAGE} rounded-md">`,
      `  ${positionChip('absolute top-0 right-0 bg-blue-200', 'absolute')}`,
      '</div>',
    ]),
    '',
    '## sticky',
    '',
    '在滚动容器里滚到 `top-0` 就吸住。下面几块用来把容器撑出滚动。',
    '',
    displaySchema([
      `<div class="h-32 overflow-auto rounded-md ${DEMO_STAGE}">`,
      `  ${positionChip('sticky top-0 bg-blue-200', 'sticky')}`,
      `  ${positionChip('h-16 bg-green-200', '1')}`,
      `  ${positionChip('h-16 bg-green-200', '2')}`,
      `  ${positionChip('h-16 bg-green-200', '3')}`,
      '</div>',
    ]),
    '',
    '## fixed',
    '',
    '相对视口。祖先有 `transform` 时改为相对该祖先。预览里用 `translateZ(0)` 把钉子留在卡片内，避免盖住整页。',
    '',
    displaySchema([
      `<div class="relative h-32 ${DEMO_STAGE} rounded-md" style="transform: translateZ(0)">`,
      `  ${positionChip('fixed bottom-0 left-0 bg-blue-200', 'fixed')}`,
      '</div>',
    ]),
    '',
    '## 组合',
    '',
    '`relative` 当含块：`absolute top-0 left-0` 左上、`absolute bottom-0 right-0` 右下；中间一块仍在文档流。',
    '',
    displaySchema([
      `<div class="relative h-32 ${DEMO_STAGE} rounded-md">`,
      `  ${positionChip('absolute top-0 left-0 bg-blue-200', '左上')}`,
      `  ${positionChip('absolute bottom-0 right-0 bg-green-200', '右下')}`,
      `  ${positionChip('w-48 bg-yellow-200', '在流里')}`,
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。桌面（≥768px）`pc:absolute` 钉右上；窄屏仍是 `static`。',
    '',
    displaySchema([
      `<div class="relative h-32 ${DEMO_STAGE} rounded-md">`,
      `  ${positionChip('static pc:absolute top-0 right-0 bg-blue-200', 'pc:absolute')}`,
      '</div>',
    ]),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。偏移 helper 见 [Top / Right / Bottom / Left](/style/layout/top-right-bottom-left)。',
  ].join('\n')
}

function insetStage(inner, extraClass = '') {
  const cls = ['relative', 'h-32', 'w-32', DEMO_STAGE, 'rounded-md', extraClass]
    .filter(Boolean)
    .join(' ')
  return `<div class="${cls}">${inner}</div>`
}

function insetPin(extraClass, label) {
  return `<div class="${extraClass} ${DEMO_FILL} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function insetExtra() {
  return [
    insetScaleTable(),
    '',
    '## top-0',
    '',
    '`absolute` + `inset-x-0 top-0`：顶边和左右都是 0，横铺含块顶边。含块 128×128，条子高 64px。',
    '',
    displaySchema([insetStage(insetPin('absolute inset-x-0 top-0 h-16', 'top-0'))]),
    '',
    '## right-0',
    '',
    '`inset-y-0 right-0`：上下和右边都是 0，竖铺含块右边。条子宽 64px。',
    '',
    displaySchema([insetStage(insetPin('absolute inset-y-0 right-0 w-16', 'right-0'))]),
    '',
    '## bottom-0',
    '',
    '`inset-x-0 bottom-0`：横铺含块底边。',
    '',
    displaySchema([insetStage(insetPin('absolute inset-x-0 bottom-0 h-16', 'bottom-0'))]),
    '',
    '## left-0',
    '',
    '`inset-y-0 left-0`：竖铺含块左边。',
    '',
    displaySchema([insetStage(insetPin('absolute inset-y-0 left-0 w-16', 'left-0'))]),
    '',
    '## inset-0',
    '',
    '四边都是 0，铺满含块。',
    '',
    displaySchema([insetStage(insetPin('absolute inset-0', 'inset-0'))]),
    '',
    '## inset-x-0',
    '',
    '只写左右 0。再加 `top-0 h-16` 才能看见一条贴顶的横带。',
    '',
    displaySchema([insetStage(insetPin('absolute inset-x-0 top-0 h-16', 'inset-x-0'))]),
    '',
    '## inset-y-0',
    '',
    '只写上下 0。再加 `left-0 w-16` 是贴左的竖带。',
    '',
    displaySchema([insetStage(insetPin('absolute inset-y-0 left-0 w-16', 'inset-y-0'))]),
    '',
    '## top-2',
    '',
    '非零档。`top-2 left-2` = 0.5rem（8px），盒子离开含块左上角。',
    '',
    displaySchema([insetStage(insetPin('absolute top-2 left-2 h-16 w-16', 'top-2'))]),
    '',
    '## -top-2',
    '',
    '负值。`top: -0.5rem`，往含块外面探出 8px。外层 `p-sm` 给探出的部分留空，避免被 Play 卡片裁掉。',
    '',
    displaySchema([
      '<div class="p-sm">',
      `  ${insetStage(insetPin('absolute -top-2 left-0 h-16 w-16', '-top-2'))}`,
      '</div>',
    ]),
    '',
    '## top-1/2',
    '',
    '`top: 50%`。含块高 128px，顶边落到 64px。',
    '',
    displaySchema([insetStage(insetPin('absolute top-1/2 left-0 h-16 w-16', 'top-1/2'))]),
    '',
    '## 组合',
    '',
    '`relative` 含块 128×128：横铺顶/底、竖铺左/右、铺满、四角各钉一块。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4">',
      `  ${insetStage(insetPin('absolute inset-x-0 top-0 h-16', '顶'))}`,
      `  ${insetStage(insetPin('absolute inset-y-0 right-0 w-16', '右'))}`,
      `  ${insetStage(insetPin('absolute inset-x-0 bottom-0 h-16', '底'))}`,
      `  ${insetStage(insetPin('absolute inset-y-0 left-0 w-16', '左'))}`,
      `  ${insetStage(insetPin('absolute inset-0', '满'))}`,
      `  ${insetStage(insetPin('absolute left-0 top-0 h-16 w-16', '左上'))}`,
      `  ${insetStage(insetPin('absolute top-0 right-0 h-16 w-16', '右上'))}`,
      `  ${insetStage(insetPin('absolute bottom-0 right-0 h-16 w-16', '右下'))}`,
      `  ${insetStage(insetPin('absolute bottom-0 left-0 h-16 w-16', '左下'))}`,
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏钉左下；桌面（≥768px）钉右上。',
    '',
    displaySchema([
      insetStage(
        insetPin(
          'absolute m:top-auto m:right-auto m:bottom-0 m:left-0 pc:top-0 pc:right-0 pc:bottom-auto pc:left-auto h-16 w-16',
          'm / pc',
        ),
      ),
    ]),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。',
  ].join('\n')
}

function floatSchema(floatClass) {
  return [
    '```schema',
    'type: tpl',
    'inline: false',
    'tpl: |',
    `  <img class="w-32 m-4 ${floatClass}" src="${FLOAT_IMG}" alt="">`,
    `  <p>${FLOAT_LOREM}</p>`,
    '```',
  ].join('\n')
}

function floatChip(extraClass, label) {
  const hasHeight = /\bh-\d+\b/.test(extraClass)
  const cls = ['w-24', hasHeight ? null : 'h-16', extraClass, 'p-sm rounded-md']
    .filter(Boolean)
    .join(' ')
  return `<div class="${cls}">${label}</div>`
}

function clearBar(extraClass, label) {
  return `<div class="${extraClass} p-sm rounded-md">${label}</div>`
}

function clearSchema(inner) {
  return [
    '```schema',
    'type: tpl',
    'inline: false',
    'tpl: |',
    '  <div class="flow-root">',
    ...inner.map((line) => `    ${line}`),
    '  </div>',
    '```',
  ].join('\n')
}

function clearExtra() {
  return [
    '## clear-left',
    '',
    '前面有左浮时，当前盒子上边缘必须到左浮**下面**，不能并排。',
    '',
    clearSchema([
      floatChip('float-left bg-blue-200', 'float-left'),
      clearBar(`clear-left ${DEMO_FILL}`, 'clear-left'),
    ]),
    '',
    '## clear-right',
    '',
    '前面有右浮时，当前盒子到右浮下面。',
    '',
    clearSchema([
      floatChip('float-right bg-green-200', 'float-right'),
      clearBar(`clear-right ${DEMO_FILL}`, 'clear-right'),
    ]),
    '',
    '## clear-both',
    '',
    '左右浮都躲开，上边缘到两边浮动盒子下面。',
    '',
    clearSchema([
      floatChip('float-left bg-blue-200', 'float-left'),
      floatChip('float-right bg-green-200', 'float-right'),
      clearBar(`clear-both ${DEMO_FILL}`, 'clear-both'),
    ]),
    '',
    '## clear-none',
    '',
    '默认。两个左浮可以并排；后面那个写 `clear-none` 也不会被挤下去。',
    '',
    clearSchema([
      floatChip('float-left bg-blue-200', 'float-left'),
      floatChip(`float-left clear-none ${DEMO_FILL}`, 'clear-none'),
    ]),
    '',
    '## 组合',
    '',
    '左右都浮、高度不同：`clear-left` 只躲开左浮，条带顶边可以对着更高的右浮；`clear-right` 相反；`clear-both` 两边都让开。父级 `flow-root` 把浮动包进自己的高度。',
    '',
    clearSchema([
      floatChip('float-left h-16 bg-blue-200', '左短'),
      floatChip('float-right h-32 bg-green-200', '右高'),
      clearBar(`clear-left ${DEMO_FILL}`, 'clear-left 只躲左'),
    ]),
    '',
    clearSchema([
      floatChip('float-left h-32 bg-blue-200', '左高'),
      floatChip('float-right h-16 bg-green-200', '右短'),
      clearBar(`clear-right ${DEMO_FILL}`, 'clear-right 只躲右'),
    ]),
    '',
    clearSchema([
      floatChip('float-left h-32 bg-blue-200', '左高'),
      floatChip('float-right h-16 bg-green-200', '右短'),
      clearBar(`clear-both ${DEMO_FILL}`, 'clear-both 两边让开'),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。桌面（≥768px）`pc:clear-left` 清左浮；窄屏 `m:clear-none` 仍并排。',
    '',
    clearSchema([
      floatChip('float-left bg-blue-200', 'float-left'),
      clearBar(`m:clear-none pc:clear-left ${DEMO_FILL}`, 'm:clear-none pc:clear-left'),
    ]),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。',
  ].join('\n')
}

function visChip(extraClass, label) {
  const display = extraClass.split(/\s+/).includes('hidden') ? '' : 'inline-block'
  return displayChip([display, 'w-24', extraClass].filter(Boolean).join(' '), label)
}

function visRow(chips) {
  return `<div class="${DEMO_STAGE} p-sm rounded-md">${chips.join('')}</div>`
}

function visibilityExtra() {
  return [
    '## visible',
    '',
    '默认。`visibility: visible`，盒子照常画、照常占位。三个 `w-24`（96px）并排。',
    '',
    displaySchema([
      visRow([
        visChip('visible bg-blue-200', 'visible'),
        visChip(`visible ${DEMO_FILL}`, 'visible'),
        visChip('visible bg-green-200', 'visible'),
      ]),
    ]),
    '',
    '## invisible',
    '',
    '看不见，但**还占着位置**。中间盒子 `visibility: hidden`，左右仍隔开中间那 96px（三盒总宽 288px）。',
    '',
    displaySchema([
      visRow([
        visChip('bg-blue-200', '左'),
        visChip(`invisible ${DEMO_FILL}`, 'invisible'),
        visChip('bg-green-200', '右'),
      ]),
    ]),
    '',
    '## 组合',
    '',
    '`invisible` 占位；`hidden`（`display: none`，见 [Display](/style/layout/display)）从布局拿走。第二行中间没了，左右贴在一起。',
    '',
    displaySchema([
      visRow([
        visChip('bg-blue-200', '左'),
        visChip(`invisible ${DEMO_FILL}`, 'invisible'),
        visChip('bg-green-200', '右'),
      ]),
    ]),
    '',
    displaySchema([
      visRow([
        visChip('bg-blue-200', '左'),
        visChip(`hidden ${DEMO_FILL}`, 'hidden'),
        visChip('bg-green-200', '右'),
      ]),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。桌面（≥768px）`pc:visible` 看见；窄屏 `m:invisible` 看不见但仍占位。',
    '',
    displaySchema([
      visRow([
        visChip('bg-blue-200', '左'),
        visChip(`m:invisible pc:visible ${DEMO_FILL}`, 'm:invisible pc:visible'),
        visChip('bg-green-200', '右'),
      ]),
    ]),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。',
  ].join('\n')
}

function zCard(zClass, posClass, fill, label) {
  return `<div class="absolute ${posClass} ${zClass} w-24 h-16 ${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function zPair(leftClass, leftLabel, rightClass, rightLabel, rightFill = 'bg-blue-200') {
  return [
    `<div class="relative h-24 w-48 ${DEMO_STAGE} rounded-md">`,
    `  ${zCard(leftClass, 'left-0 top-2', DEMO_FILL, leftLabel)}`,
    `  ${zCard(rightClass, 'left-8 top-6', rightFill, rightLabel)}`,
    '</div>',
  ]
}

function zIndexExtra() {
  return [
    '## z-0',
    '',
    '`z-index: 0`。左边先画、右边后画并叠上来。后盒 `z-10` 仍盖住先画的 `z-0`。含块 192×96，盒子 96×64，后盒 `left-8 top-6`（32px / 24px）。',
    '',
    displaySchema(zPair('z-0', 'z-0', 'z-10', 'z-10')),
    '',
    '## z-10',
    '',
    '`z-index: 10`。先画的 `z-10` 盖住后画的 `z-0`，不是后画的赢。',
    '',
    displaySchema(zPair('z-10', 'z-10', 'z-0', 'z-0')),
    '',
    '## z-20',
    '',
    '`z-index: 20`。盖住后画的 `z-10`。',
    '',
    displaySchema(zPair('z-20', 'z-20', 'z-10', 'z-10')),
    '',
    '## z-30',
    '',
    '`z-index: 30`。盖住后画的 `z-20`。',
    '',
    displaySchema(zPair('z-30', 'z-30', 'z-20', 'z-20')),
    '',
    '## z-40',
    '',
    '`z-index: 40`。盖住后画的 `z-30`。',
    '',
    displaySchema(zPair('z-40', 'z-40', 'z-30', 'z-30')),
    '',
    '## z-50',
    '',
    '`z-index: 50`。本页最高档，盖住后画的 `z-40`。',
    '',
    displaySchema(zPair('z-50', 'z-50', 'z-40', 'z-40')),
    '',
    '## z-auto',
    '',
    '`z-index: auto`。正 z 高于 auto：后画的 `z-10` 盖住先画的 `z-auto`。',
    '',
    displaySchema(zPair('z-auto', 'z-auto', 'z-10', 'z-10')),
    '',
    '## 组合',
    '',
    '五张 `relative` 卡从 `z-40` 叠到 `z-0`。后卡用负 `left` 往回拉、`top` 往下错，数字越大越在上面。',
    '',
    displaySchema([
      `<div class="flex relative h-32">`,
      `  <div class="relative z-40 w-20 h-20 bg-blue-200 flex items-center justify-center text-sm rounded-md">z-40</div>`,
      `  <div class="relative z-30 w-20 h-20 -left-6 top-2 bg-green-200 flex items-center justify-center text-sm rounded-md">z-30</div>`,
      `  <div class="relative z-20 w-20 h-20 -left-12 top-4 ${DEMO_FILL} flex items-center justify-center text-sm rounded-md">z-20</div>`,
      `  <div class="relative z-10 w-20 h-20 -left-18 top-6 bg-blue-200 flex items-center justify-center text-sm rounded-md">z-10</div>`,
      `  <div class="relative z-0 w-20 h-20 -left-24 top-8 bg-green-200 flex items-center justify-center text-sm rounded-md">z-0</div>`,
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。桌面（≥768px）后盒 `pc:z-50` 盖住；窄屏 `m:z-0` 压在 `z-10` 下面。',
    '',
    displaySchema(zPair('z-10', 'z-10', 'm:z-0 pc:z-50', 'm:z-0 pc:z-50')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。',
  ].join('\n')
}

function flexDirChip(fill, label) {
  return `<div class="w-16 h-16 ${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function flexDirStage(dirClass, indent = '', displayClass = 'flex') {
  return [
    `<div class="${displayClass} ${dirClass} gap-2 ${DEMO_STAGE} p-sm rounded-md">`,
    `  ${flexDirChip('bg-blue-200', '1')}`,
    `  ${flexDirChip(DEMO_FILL, '2')}`,
    `  ${flexDirChip('bg-green-200', '3')}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function flexDirectionExtra() {
  return [
    '## flex-row',
    '',
    '主轴从左到右。DOM 顺序 1-2-3，1 在左。盒子 64×64，缝 `gap-2` = 8px。',
    '',
    displaySchema(flexDirStage('flex-row')),
    '',
    '## flex-row-reverse',
    '',
    '主轴仍水平，原点在右边。1 在右，3 在左。',
    '',
    displaySchema(flexDirStage('flex-row-reverse')),
    '',
    '## flex-col',
    '',
    '主轴从上到下。1 在上，3 在下。竖缝同样是 `gap-2` = 8px。',
    '',
    displaySchema(flexDirStage('flex-col')),
    '',
    '## flex-col-reverse',
    '',
    '主轴竖直，原点在下边。1 在下，3 在上。',
    '',
    displaySchema(flexDirStage('flex-col-reverse')),
    '',
    '## 组合',
    '',
    '同一组 1-2-3：横排、横排反向、竖排、竖排反向。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...flexDirStage('flex-row', '  ', 'inline-flex'),
      ...flexDirStage('flex-row-reverse', '  ', 'inline-flex'),
      ...flexDirStage('flex-col', '  ', 'inline-flex'),
      ...flexDirStage('flex-col-reverse', '  ', 'inline-flex'),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:flex-col` 竖排；桌面（≥768px）`pc:flex-row` 横排。',
    '',
    displaySchema(flexDirStage('m:flex-col pc:flex-row')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。换行见 [Flex Wrap](/style/flex/wrap)。',
  ].join('\n')
}

function flexWrapChip(fill, label) {
  return `<div class="w-16 h-16 shrink-0 ${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function flexWrapStage(wrapClass, indent = '') {
  return [
    `<div class="flex ${wrapClass} gap-2 w-56 overflow-hidden ${DEMO_STAGE} p-sm rounded-md">`,
    `  ${flexWrapChip('bg-blue-200', '1')}`,
    `  ${flexWrapChip(DEMO_FILL, '2')}`,
    `  ${flexWrapChip('bg-green-200', '3')}`,
    `  ${flexWrapChip('bg-blue-200', '4')}`,
    `  ${flexWrapChip(DEMO_FILL, '5')}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function flexWrapExtra() {
  return [
    '## flex-wrap',
    '',
    '放不下就折到下一行。舞台 `w-56` = 224px，内宽 208px（`p-sm` 左右各 8px），盒子 64×64 且 `shrink-0`，缝 `gap-2` = 8px，正好三枚一行；4、5 落到第二行。',
    '',
    displaySchema(flexWrapStage('flex-wrap')),
    '',
    '## flex-wrap-reverse',
    '',
    '同样换行，交叉轴反向：后折的 4、5 在上，1-2-3 在下。',
    '',
    displaySchema(flexWrapStage('flex-wrap-reverse')),
    '',
    '## flex-nowrap',
    '',
    '单行不折。五枚合计 352px，超出内宽的部分被 `overflow-hidden` 裁掉。CSS 默认就是 nowrap，本类把行为钉死。',
    '',
    displaySchema(flexWrapStage('flex-nowrap')),
    '',
    '## 组合',
    '',
    '同一组 1-5：换行、反向换行、不换行。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...flexWrapStage('flex-wrap', '  '),
      ...flexWrapStage('flex-wrap-reverse', '  '),
      ...flexWrapStage('flex-nowrap', '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:flex-nowrap` 单行裁切；桌面（≥768px）`pc:flex-wrap` 三枚一行。',
    '',
    displaySchema(flexWrapStage('m:flex-nowrap pc:flex-wrap')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。伸缩见 [Flex](/style/flex/flex)。',
  ].join('\n')
}

function flexFlexItem(flexClass, fill, label, extra = '') {
  const extraPart = extra ? ` ${extra}` : ''
  return `<div class="${flexClass}${extraPart} h-16 ${fill} flex items-center justify-center text-sm p-sm rounded-md">${label}</div>`
}

function flexFlexRow(leftClass, rightClass, leftLabel, rightLabel, leftExtra = '', rightExtra = '', indent = '') {
  return [
    `<div class="flex gap-2 w-80 overflow-hidden ${DEMO_STAGE} p-sm rounded-md">`,
    `  ${flexFlexItem(leftClass, 'bg-blue-200', leftLabel, leftExtra)}`,
    `  ${flexFlexItem(rightClass, DEMO_FILL, rightLabel, rightExtra)}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function flexFlexPair(itemClass, indent = '') {
  return flexFlexRow(itemClass, itemClass, '短', '长文案', '', '', indent)
}

function flexFlexExtra() {
  return [
    '## flex-1',
    '',
    '`flex: 1 1 0%`。basis 从 0 起，剩余均分。舞台 `w-80` = 320px，内宽 304px，缝 `gap-2` = 8px，两枚各 148px。左右文案长短不同，宽度仍相等。',
    '',
    displaySchema(flexFlexPair('flex-1')),
    '',
    '## flex-auto',
    '',
    '`flex: 1 1 auto`。basis 是内容宽，再均分剩余。长文案那枚更宽。',
    '',
    displaySchema(flexFlexPair('flex-auto')),
    '',
    '## flex-initial',
    '',
    '`flex: 0 1 auto`。不增长（CSS 默认）。两枚都停在内容宽，右边留出灰底。',
    '',
    displaySchema(flexFlexPair('flex-initial')),
    '',
    '## flex-none',
    '',
    '`flex: none`（`0 0 auto`）。左枚 `w-16` 钉死 64px，右枚 `flex-1` 吃掉剩余 232px。不增长也不收缩。',
    '',
    displaySchema(flexFlexRow('flex-none', 'flex-1', '钉', '吃剩余', 'w-16')),
    '',
    '## 组合',
    '',
    '同一组舞台：均分、按内容再分、不增长、钉死 + 吃剩余。',
    '',
    displaySchema([
      '<div class="flex flex-col gap-4">',
      ...flexFlexPair('flex-1', '  '),
      ...flexFlexPair('flex-auto', '  '),
      ...flexFlexPair('flex-initial', '  '),
      ...flexFlexRow('flex-none', 'flex-1', '钉', '吃剩余', 'w-16', '', '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:flex-none` 按内容宽；桌面（≥768px）`pc:flex-1` 均分。',
    '',
    displaySchema(flexFlexPair('m:flex-none pc:flex-1')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。只改增长 / 收缩见 [Flex Grow](/style/flex/grow)、[Flex Shrink](/style/flex/shrink)。',
  ].join('\n')
}

function flexGrowExtra() {
  return [
    '## flex-grow',
    '',
    '`flex-grow: 1`。shrink / basis 不动。舞台 `w-80` = 320px，内宽 304px，缝 `gap-2` = 8px。左枚 `flex-grow-0 w-16` 钉死 64px，右枚吃掉剩余 232px。',
    '',
    displaySchema(flexFlexRow('flex-grow-0', 'flex-grow', '钉', '吃剩余', 'w-16')),
    '',
    '## flex-grow-0',
    '',
    '`flex-grow: 0`。不增长（也是 CSS 默认）。两枚都停在内容宽，右边留出灰底。',
    '',
    displaySchema(flexFlexPair('flex-grow-0')),
    '',
    '## 组合',
    '',
    '同一组舞台：钉死 + 吃剩余、两边都增长、两边都不增长。',
    '',
    displaySchema([
      '<div class="flex flex-col gap-4">',
      ...flexFlexRow('flex-grow-0', 'flex-grow', '钉', '吃剩余', 'w-16', '', '  '),
      ...flexFlexPair('flex-grow', '  '),
      ...flexFlexPair('flex-grow-0', '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:flex-grow-0` 按内容宽；桌面（≥768px）`pc:flex-grow` 吃剩余。',
    '',
    displaySchema(flexFlexRow('flex-grow-0', 'm:flex-grow-0 pc:flex-grow', '钉', '吃剩余', 'w-16')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。简写见 [Flex](/style/flex/flex)，收缩见 [Flex Shrink](/style/flex/shrink)。',
  ].join('\n')
}

function flexShrinkItem(flexClass, fill, label) {
  return `<div class="${flexClass} w-32 h-16 ${fill} flex items-center justify-center text-sm p-sm rounded-md whitespace-nowrap">${label}</div>`
}

function flexShrinkRow(leftClass, rightClass, leftLabel, rightLabel, indent = '') {
  return [
    `<div class="flex gap-2 w-56 overflow-hidden ${DEMO_STAGE} p-sm rounded-md">`,
    `  ${flexShrinkItem(leftClass, 'bg-blue-200', leftLabel)}`,
    `  ${flexShrinkItem(rightClass, DEMO_FILL, rightLabel)}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function flexShrinkPair(itemClass, indent = '') {
  return flexShrinkRow(itemClass, itemClass, '短', '长文案', indent)
}

function flexShrinkExtra() {
  return [
    '## flex-shrink',
    '',
    '`flex-shrink: 1`。grow / basis 不动。舞台 `w-56` = 224px，内宽 208px，缝 `gap-2` = 8px，两枚都是 `w-32`（128px）放不下。左枚 `flex-shrink-0` 钉死 128px，右枚被挤到 72px。',
    '',
    displaySchema(flexShrinkRow('flex-shrink-0', 'flex-shrink', '不缩', '可缩')),
    '',
    '## flex-shrink-0',
    '',
    '`flex-shrink: 0`。不收缩。两枚都钉死 128px，合计超出内宽，`overflow-hidden` 裁掉右枚一部分。',
    '',
    displaySchema(flexShrinkPair('flex-shrink-0')),
    '',
    '## 组合',
    '',
    '同一组舞台：钉死 + 挤扁、两边都挤（各 100px）、两边都不挤（裁切）。',
    '',
    displaySchema([
      '<div class="flex flex-col gap-4">',
      ...flexShrinkRow('flex-shrink-0', 'flex-shrink', '不缩', '可缩', '  '),
      ...flexShrinkPair('flex-shrink', '  '),
      ...flexShrinkPair('flex-shrink-0', '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:flex-shrink-0` 不挤；桌面（≥768px）`pc:flex-shrink` 右枚挤到 72px。',
    '',
    displaySchema(flexShrinkRow('flex-shrink-0', 'm:flex-shrink-0 pc:flex-shrink', '不缩', '可缩')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。简写见 [Flex](/style/flex/flex)，增长见 [Flex Grow](/style/flex/grow)。',
  ].join('\n')
}

function flexOrderChip(orderClass, fill, label) {
  const cls = [orderClass, 'w-16 h-16', fill, 'flex items-center justify-center text-sm rounded-md']
    .filter(Boolean)
    .join(' ')
  return `<div class="${cls}">${label}</div>`
}

function flexOrderStage(orderClasses, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  return [
    `<div class="flex gap-2 ${DEMO_STAGE} p-sm rounded-md">`,
    ...orderClasses.map((cls, i) => `  ${flexOrderChip(cls, fills[i], String(i + 1))}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function flexOrderExtra() {
  return [
    '## order-1',
    '',
    '`order-1`…`order-12` 是正整数。盒子 64×64，缝 `gap-2` = 8px。数字 1-3 是 DOM 顺序：1 写 `order-3`、2 写 `order-1`、3 写 `order-2`，视觉从左到右变成 2、3、1。',
    '',
    displaySchema(flexOrderStage(['order-3', 'order-1', 'order-2'])),
    '',
    '## order-first',
    '',
    '`order: -9999`。第三枚拉到最前；没写 order 的两枚仍是 0，按 DOM 排在后面。视觉 3、1、2。',
    '',
    displaySchema(flexOrderStage(['', '', 'order-first'])),
    '',
    '## order-last',
    '',
    '`order: 9999`。第一枚推到最后。视觉 2、3、1。',
    '',
    displaySchema(flexOrderStage(['order-last', '', ''])),
    '',
    '## 组合',
    '',
    '同一组 1-2-3：数字档重排、最后一枚提前、第一枚置后。',
    '',
    displaySchema([
      '<div class="flex flex-col gap-4">',
      ...flexOrderStage(['order-3', 'order-1', 'order-2'], '  '),
      ...flexOrderStage(['', '', 'order-first'], '  '),
      ...flexOrderStage(['order-last', '', ''], '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏第二枚 `m:order-last` 在末尾；桌面（≥768px）`pc:order-first` 拉到最前。',
    '',
    displaySchema(flexOrderStage(['', 'm:order-last pc:order-first', ''])),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。方向见 [Flex Direction](/style/flex/direction)，换行见 [Flex Wrap](/style/flex/wrap)。',
  ].join('\n')
}

function gridColChip(fill, label) {
  return `<div class="h-16 ${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function gridColStage(colsClass, count, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  return [
    `<div class="grid ${colsClass} gap-2 w-80 ${DEMO_STAGE} p-sm rounded-md">`,
    ...Array.from({ length: count }, (_, i) => `  ${gridColChip(fills[i % 3], String(i + 1))}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function gridColumnsExtra() {
  return [
    '## grid-cols-1',
    '',
    '`repeat(1, minmax(0, 1fr))`。舞台 `w-80` = 320px，内宽 304px。两枚叠成两行，各 304px。',
    '',
    displaySchema(gridColStage('grid-cols-1', 2)),
    '',
    '## grid-cols-2',
    '',
    '两列均分。缝 `gap-2` = 8px，每列 (304 − 8) / 2 = 148px。四枚排成 2×2。',
    '',
    displaySchema(gridColStage('grid-cols-2', 4)),
    '',
    '## grid-cols-3',
    '',
    '三列。每列 (304 − 16) / 3 = 96px。',
    '',
    displaySchema(gridColStage('grid-cols-3', 3)),
    '',
    '## grid-cols-4',
    '',
    '四列。每列 (304 − 24) / 4 = 70px。`grid-cols-5`…`12` 同一公式；`grid-cols-7` 与 Amis 一样写成 6 列。',
    '',
    displaySchema(gridColStage('grid-cols-4', 4)),
    '',
    '## grid-cols-none',
    '',
    '`grid-template-columns: none`。没有显式轨道，默认一列 auto；定宽舞台里仍被 stretch 拉满，宽与 `grid-cols-1` 一样。',
    '',
    displaySchema(gridColStage('grid-cols-none', 3)),
    '',
    '## 组合',
    '',
    '同一组舞台：1 列、2 列、3 列、4 列。',
    '',
    displaySchema([
      '<div class="flex flex-col gap-4">',
      ...gridColStage('grid-cols-1', 2, '  '),
      ...gridColStage('grid-cols-2', 4, '  '),
      ...gridColStage('grid-cols-3', 3, '  '),
      ...gridColStage('grid-cols-4', 4, '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:grid-cols-2` 两列 148px；桌面（≥768px）`pc:grid-cols-4` 四列 70px。',
    '',
    displaySchema(gridColStage('m:grid-cols-2 pc:grid-cols-4', 4)),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。跨列见 [Grid Column Start / End](/style/grid/column-start-end)。',
  ].join('\n')
}

function gridSpanChip(extraClass, fill, label) {
  const cls = [extraClass, 'h-16', fill, 'flex items-center justify-center text-sm rounded-md']
    .filter(Boolean)
    .join(' ')
  return `<div class="${cls}">${label}</div>`
}

function gridSpanStage(items, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  return [
    `<div class="grid grid-cols-4 gap-2 w-80 ${DEMO_STAGE} p-sm rounded-md">`,
    ...items.map((it, i) => `  ${gridSpanChip(it.cls, fills[i % 3], it.label)}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function gridColumnStartEndExtra() {
  const span2 = [
    { cls: 'col-span-2', label: '跨2' },
    { cls: '', label: '3' },
    { cls: '', label: '4' },
  ]
  const span3 = [
    { cls: 'col-span-3', label: '跨3' },
    { cls: '', label: '4' },
  ]
  const spanFull = [
    { cls: 'col-span-full', label: '满' },
    { cls: '', label: '1' },
    { cls: '', label: '2' },
  ]
  const start2 = [
    { cls: 'col-start-2', label: '起2' },
    { cls: '', label: '后' },
  ]
  const end4 = [{ cls: 'col-end-4', label: '止4' }]
  const responsive = [
    { cls: 'm:col-span-4 pc:col-span-2', label: '跨' },
    { cls: '', label: '3' },
    { cls: '', label: '4' },
  ]
  return [
    '## col-span-2',
    '',
    '父级 `grid-cols-4`、舞台 `w-80`。内宽 304px，缝 8px，每列 70px。`col-span-2` 跨两列 = 70 + 8 + 70 = 148px。后面两枚各占 1 列。',
    '',
    displaySchema(gridSpanStage(span2)),
    '',
    '## col-span-3',
    '',
    '跨三列 = 70 × 3 + 8 × 2 = 226px。余下一列 70px。',
    '',
    displaySchema(gridSpanStage(span3)),
    '',
    '## col-span-full',
    '',
    '`grid-column: 1 / -1`，铺满整行 304px。后面两枚换到下一行，各 70px。',
    '',
    displaySchema(gridSpanStage(spanFull)),
    '',
    '## col-start-2',
    '',
    '`grid-column-start: 2`，默认跨 1 列。第一枚从第 2 列起（左缘 86px），宽 70px。第二枚自动流到第 3 列。',
    '',
    displaySchema(gridSpanStage(start2)),
    '',
    '## col-end-4',
    '',
    '`grid-column-end: 4`，默认跨 1 列，落在第 3 列（线 3–4）。左缘 164px，宽 70px。',
    '',
    displaySchema(gridSpanStage(end4)),
    '',
    '## 组合',
    '',
    '同一组舞台：跨 2、跨 3、铺满、从第 2 列起。',
    '',
    displaySchema([
      '<div class="flex flex-col gap-4">',
      ...gridSpanStage(span2, '  '),
      ...gridSpanStage(span3, '  '),
      ...gridSpanStage(spanFull, '  '),
      ...gridSpanStage(start2, '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏第一枚 `m:col-span-4` 铺满 304px；桌面（≥768px）`pc:col-span-2` 跨两列 148px。',
    '',
    displaySchema(gridSpanStage(responsive)),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。列模板见 [Grid Template Columns](/style/grid/columns)，跨行见 [Grid Row Start / End](/style/grid/row-start-end)。',
  ].join('\n')
}

function gridRowChip(fill, label) {
  return `<div class="${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function gridRowStage(rowsClass, count, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  return [
    `<div class="grid ${rowsClass} grid-cols-1 gap-2 w-32 h-80 shrink-0 ${DEMO_STAGE} p-sm rounded-md">`,
    ...Array.from({ length: count }, (_, i) => `  ${gridRowChip(fills[i % 3], String(i + 1))}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function gridRowsExtra() {
  return [
    '## grid-rows-1',
    '',
    '`repeat(1, minmax(0, 1fr))`。舞台 `h-80` = 320px，内高 304px。一枚吃满 304px。',
    '',
    displaySchema(gridRowStage('grid-rows-1', 1)),
    '',
    '## grid-rows-2',
    '',
    '两行均分。缝 `gap-2` = 8px，每行 (304 − 8) / 2 = 148px。',
    '',
    displaySchema(gridRowStage('grid-rows-2', 2)),
    '',
    '## grid-rows-3',
    '',
    '三行。每行 (304 − 16) / 3 = 96px。',
    '',
    displaySchema(gridRowStage('grid-rows-3', 3)),
    '',
    '## grid-rows-4',
    '',
    '四行。每行 (304 − 24) / 4 = 70px。`grid-rows-5`、`grid-rows-6` 同一公式。',
    '',
    displaySchema(gridRowStage('grid-rows-4', 4)),
    '',
    '## grid-rows-none',
    '',
    '`grid-template-rows: none`。没有显式轨道，默认 auto 行；定高舞台里仍被 stretch 拉满，高与 `grid-rows-1` 一样。',
    '',
    displaySchema(gridRowStage('grid-rows-none', 1)),
    '',
    '## 组合',
    '',
    '同一组舞台：1 行、2 行、3 行、4 行。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...gridRowStage('grid-rows-1', 1, '  '),
      ...gridRowStage('grid-rows-2', 2, '  '),
      ...gridRowStage('grid-rows-3', 3, '  '),
      ...gridRowStage('grid-rows-4', 4, '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:grid-rows-2` 两行 148px；桌面（≥768px）`pc:grid-rows-4` 四行 70px。',
    '',
    displaySchema(gridRowStage('m:grid-rows-2 pc:grid-rows-4', 4)),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。列模板见 [Grid Template Columns](/style/grid/columns)，跨行见 [Grid Row Start / End](/style/grid/row-start-end)。',
  ].join('\n')
}

function gridRowSpanChip(extraClass, fill, label) {
  const cls = [extraClass, fill, 'flex items-center justify-center text-sm rounded-md']
    .filter(Boolean)
    .join(' ')
  return `<div class="${cls}">${label}</div>`
}

function gridRowSpanStage(items, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  return [
    `<div class="grid grid-rows-4 grid-cols-2 gap-2 w-80 h-80 shrink-0 ${DEMO_STAGE} p-sm rounded-md">`,
    ...items.map((it, i) => `  ${gridRowSpanChip(it.cls, fills[i % 3], it.label)}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function gridRowStartEndExtra() {
  const span2 = [
    { cls: 'row-span-2', label: '跨2' },
    { cls: '', label: '3' },
    { cls: '', label: '4' },
  ]
  const span3 = [
    { cls: 'row-span-3', label: '跨3' },
    { cls: '', label: '4' },
  ]
  const spanFull = [
    { cls: 'row-span-full', label: '满' },
    { cls: '', label: '1' },
    { cls: '', label: '2' },
  ]
  const start2 = [
    { cls: 'row-start-2', label: '起2' },
    { cls: '', label: '后' },
  ]
  const end4 = [{ cls: 'row-end-4', label: '止4' }]
  const responsive = [
    { cls: 'm:row-span-4 pc:row-span-2', label: '跨' },
    { cls: '', label: '3' },
    { cls: '', label: '4' },
  ]
  return [
    '## row-span-2',
    '',
    '父级 `grid-rows-4 grid-cols-2`、舞台 `h-80`。内高 304px，缝 8px，每行 70px。`row-span-2` 跨两行 = 70 + 8 + 70 = 148px。后面两枚各占 1 行，排在右列。',
    '',
    displaySchema(gridRowSpanStage(span2)),
    '',
    '## row-span-3',
    '',
    '跨三行 = 70 × 3 + 8 × 2 = 226px。余下一行 70px。',
    '',
    displaySchema(gridRowSpanStage(span3)),
    '',
    '## row-span-full',
    '',
    '`grid-row: 1 / -1`，铺满整列 304px。后面两枚落到右列，各 70px。',
    '',
    displaySchema(gridRowSpanStage(spanFull)),
    '',
    '## row-start-2',
    '',
    '`grid-row-start: 2`，默认跨 1 行。第一枚从第 2 行起（上缘 86px），高 70px。',
    '',
    displaySchema(gridRowSpanStage(start2)),
    '',
    '## row-end-4',
    '',
    '`grid-row-end: 4`，默认跨 1 行，落在第 3 行（线 3–4）。上缘 164px，高 70px。',
    '',
    displaySchema(gridRowSpanStage(end4)),
    '',
    '## 组合',
    '',
    '同一组舞台：跨 2、跨 3、铺满、从第 2 行起。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...gridRowSpanStage(span2, '  '),
      ...gridRowSpanStage(span3, '  '),
      ...gridRowSpanStage(spanFull, '  '),
      ...gridRowSpanStage(start2, '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏第一枚 `m:row-span-4` 铺满 304px；桌面（≥768px）`pc:row-span-2` 跨两行 148px。',
    '',
    displaySchema(gridRowSpanStage(responsive)),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。行模板见 [Grid Template Rows](/style/grid/rows)，跨列见 [Grid Column Start / End](/style/grid/column-start-end)。',
  ].join('\n')
}

function gridFlowChip(extraClass, fill, label) {
  const pinH = extraClass && extraClass.includes('row-span') ? '' : 'h-16'
  const cls = [extraClass, pinH, fill, 'flex items-center justify-center text-sm rounded-md']
    .filter(Boolean)
    .join(' ')
  return `<div class="${cls}">${label}</div>`
}

function gridFlowStage(flowClass, items, extraGrid, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  return [
    `<div class="grid ${extraGrid} ${flowClass} gap-2 w-80 ${DEMO_STAGE} p-sm rounded-md">`,
    ...items.map((it, i) => `  ${gridFlowChip(it.cls, fills[i % 3], it.label)}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function gridAutoFlowExtra() {
  const five = [1, 2, 3, 4, 5].map((n) => ({ cls: '', label: String(n) }))
  const rowDense = [
    { cls: 'col-span-2', label: '跨2' },
    { cls: 'col-span-2', label: '跨2' },
    { cls: '', label: '填' },
  ]
  const colDense = [
    { cls: 'row-span-2', label: '跨2' },
    { cls: 'row-span-2', label: '跨2' },
    { cls: '', label: '填' },
  ]
  const rowColGrid = 'grid-cols-3 grid-rows-2'
  return [
    '## grid-flow-row',
    '',
    '按行填：先从左到右，再下一行。舞台 `grid-cols-3 grid-rows-2`、`w-80`，内宽 304px，每列 96px。五枚：第一行 1 2 3，第二行 4 5。',
    '',
    displaySchema(gridFlowStage('grid-flow-row', five, rowColGrid)),
    '',
    '## grid-flow-col',
    '',
    '按列填：先从上到下，再下一列。同一 3×2 格子：第一列 1 2，第二列 3 4，第三列 5。',
    '',
    displaySchema(gridFlowStage('grid-flow-col', five, rowColGrid)),
    '',
    '## grid-flow-row-dense',
    '',
    '行向 + 稠密。前两枚 `col-span-2` 会在第一行留下一列空洞；`dense` 把第三枚填进这个洞，而不是挤到下一行。',
    '',
    displaySchema(gridFlowStage('grid-flow-row-dense', rowDense, 'grid-cols-3')),
    '',
    '## grid-flow-col-dense',
    '',
    '列向 + 稠密。前两枚 `row-span-2` 会在第一列留下一行空洞；`dense` 把第三枚填进这个洞。舞台 `grid-rows-3 grid-cols-2 h-80`，内高 304px，每行 96px；跨 2 高 200px，填在第 3 行（上缘 216px）。',
    '',
    displaySchema(gridFlowStage('grid-flow-col-dense', colDense, 'grid-rows-3 grid-cols-2 h-80')),
    '',
    '## 组合',
    '',
    '同一组五枚：按行填、按列填。',
    '',
    displaySchema([
      '<div class="flex flex-col gap-4">',
      ...gridFlowStage('grid-flow-row', five, rowColGrid, '  '),
      ...gridFlowStage('grid-flow-col', five, rowColGrid, '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:grid-flow-row` 按行；桌面（≥768px）`pc:grid-flow-col` 按列，第二枚在第一枚正下方。',
    '',
    displaySchema(gridFlowStage('m:grid-flow-row pc:grid-flow-col', five, rowColGrid)),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。列模板见 [Grid Template Columns](/style/grid/columns)，行模板见 [Grid Template Rows](/style/grid/rows)。',
  ].join('\n')
}

function gridAutoColsChip(fill, label) {
  return `<div class="p-sm ${fill} text-sm rounded-md">${label}</div>`
}

function gridAutoColsStage(colsClass, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  const labels = ['短', '比较长的一项', 'supercalifragilistic']
  return [
    `<div class="grid grid-flow-col ${colsClass} gap-2 w-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    ...labels.map((label, i) => `  ${gridAutoColsChip(fills[i], label)}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function gridAutoColumnsExtra() {
  return [
    '## auto-cols-auto',
    '',
    '`grid-auto-columns: auto`。`grid-flow-col` 造三列隐式列，舞台 `w-80` 内宽 304px。本页内容 max-content 合计 258px，剩余 30px 三列各摊 10px：宽 40 / 110 / 138。',
    '',
    displaySchema(gridAutoColsStage('auto-cols-auto')),
    '',
    '## auto-cols-min',
    '',
    '`grid-auto-columns: min-content`。中文按字拆开，前两列宽 30px、高 136px；第三列英文单词拆不开，宽 128px。',
    '',
    displaySchema(gridAutoColsStage('auto-cols-min')),
    '',
    '## auto-cols-max',
    '',
    '`grid-auto-columns: max-content`。列宽跟一行内容走，不换行：30 / 100 / 128，合计 258px，右侧留白。',
    '',
    displaySchema(gridAutoColsStage('auto-cols-max')),
    '',
    '## auto-cols-fr',
    '',
    '`grid-auto-columns: minmax(0, 1fr)`。三列均分剩余空间：(304 − 16) / 3 = **96px**。内容可以被挤进这一列。',
    '',
    displaySchema(gridAutoColsStage('auto-cols-fr')),
    '',
    '## 组合',
    '',
    '同一组三枚：auto、min、max、fr。',
    '',
    displaySchema([
      '<div class="flex flex-col gap-4 items-start">',
      ...gridAutoColsStage('auto-cols-auto', '  '),
      ...gridAutoColsStage('auto-cols-min', '  '),
      ...gridAutoColsStage('auto-cols-max', '  '),
      ...gridAutoColsStage('auto-cols-fr', '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:auto-cols-min` 按内容下限；桌面（≥768px）`pc:auto-cols-fr` 三列均分 96px。',
    '',
    displaySchema(gridAutoColsStage('m:auto-cols-min pc:auto-cols-fr')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。隐式行高见 [Grid Auto Rows](/style/grid/auto-rows)，列模板见 [Grid Template Columns](/style/grid/columns)。',
  ].join('\n')
}

function gridAutoRowsChip(fill, label) {
  return `<div class="p-sm ${fill} text-sm rounded-md">${label}</div>`
}

function gridAutoRowsStage(rowsClass, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  const labels = ['短', '比较长的<br>一项', 'supercalifragilistic']
  return [
    `<div class="grid grid-cols-1 ${rowsClass} gap-2 w-80 h-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    ...labels.map((label, i) => `  ${gridAutoRowsChip(fills[i], label)}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function gridAutoRowsExtra() {
  return [
    '## auto-rows-auto',
    '',
    '`grid-auto-rows: auto`。默认按行填，`grid-cols-1` 造三行隐式行，舞台 `h-80` 内高 304px。本页内容 max-content 36 / 56 / 36 合计 128px，剩余 160px 三行各摊约 53px：高 89 / 109 / 89。',
    '',
    displaySchema(gridAutoRowsStage('auto-rows-auto')),
    '',
    '## auto-rows-min',
    '',
    '`grid-auto-rows: min-content`。行高跟内容下限走：36 / 56 / 36（中间一枚两行）。列宽钉死 304px 时与 max 相同，舞台底部留白。',
    '',
    displaySchema(gridAutoRowsStage('auto-rows-min')),
    '',
    '## auto-rows-max',
    '',
    '`grid-auto-rows: max-content`。行高跟内容上限走，不摊剩余高度：36 / 56 / 36，底部留白。',
    '',
    displaySchema(gridAutoRowsStage('auto-rows-max')),
    '',
    '## auto-rows-fr',
    '',
    '`grid-auto-rows: minmax(0, 1fr)`。三行均分剩余空间：(304 − 16) / 3 = **96px**。内容可以被挤进这一行。',
    '',
    displaySchema(gridAutoRowsStage('auto-rows-fr')),
    '',
    '## 组合',
    '',
    '同一组三枚：auto、min、max、fr。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...gridAutoRowsStage('auto-rows-auto', '  '),
      ...gridAutoRowsStage('auto-rows-min', '  '),
      ...gridAutoRowsStage('auto-rows-max', '  '),
      ...gridAutoRowsStage('auto-rows-fr', '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:auto-rows-max` 按内容上限；桌面（≥768px）`pc:auto-rows-fr` 三行均分 96px。',
    '',
    displaySchema(gridAutoRowsStage('m:auto-rows-max pc:auto-rows-fr')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。隐式列宽见 [Grid Auto Columns](/style/grid/auto-columns)，行模板见 [Grid Template Rows](/style/grid/rows)。',
  ].join('\n')
}

function gapChip(fill, label) {
  return `<div class="h-16 ${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function gapStage(gapClass, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200', 'bg-blue-200']
  return [
    `<div class="grid grid-cols-2 ${gapClass} w-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    ...[1, 2, 3, 4].map((n, i) => `  ${gapChip(fills[i], String(n))}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function gridGapExtra() {
  return [
    '## gap-0',
    '',
    '`gap: 0`。舞台 `grid-cols-2 w-80`，内宽 304px。两列各 152px，第二枚 left 160px；第二行 top 72px（贴着第一行）。',
    '',
    displaySchema(gapStage('gap-0')),
    '',
    '## gap-2',
    '',
    '`gap: 0.5rem` = **8px**。列宽 (304 − 8) / 2 = 148px。第二枚 left 164px；第二行 top 80px。',
    '',
    displaySchema(gapStage('gap-2')),
    '',
    '## gap-4',
    '',
    '`gap: 1rem` = **16px**。列宽 144px。第二枚 left 168px；第二行 top 88px。',
    '',
    displaySchema(gapStage('gap-4')),
    '',
    '## gap-6',
    '',
    '`gap: 1.5rem` = **24px**。列宽 140px。第二枚 left 172px；第二行 top 96px。',
    '',
    displaySchema(gapStage('gap-6')),
    '',
    '## gap-x-8',
    '',
    '`column-gap: 2rem` = **32px**，行缝仍是 0。列宽 136px。第二枚 left 176px；第二行 top 72px。',
    '',
    displaySchema(gapStage('gap-x-8')),
    '',
    '## gap-y-4',
    '',
    '`row-gap: 1rem` = **16px**，列缝仍是 0。列宽 152px。第二枚 left 160px；第二行 top 88px。',
    '',
    displaySchema(gapStage('gap-y-4')),
    '',
    '## 组合',
    '',
    '同一组四枚：`gap-0`、`gap-2`、`gap-x-8`、`gap-y-4`。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...gapStage('gap-0', '  '),
      ...gapStage('gap-2', '  '),
      ...gapStage('gap-x-8', '  '),
      ...gapStage('gap-y-4', '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:gap-2` 缝 8px；桌面（≥768px）`pc:gap-6` 缝 24px，第二行 top 96px。',
    '',
    displaySchema(gapStage('m:gap-2 pc:gap-6')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。兄弟 margin 缝见 [Space Between](/style/spacing/space-between)。组件密度阶 `p-sm` / `m-t-xs`（`--gap-xs…xl`）在 `helpers.css`，与本页 helper 档位不是一套。',
  ].join('\n')
}

function padStage(padClass, label = padClass) {
  return [
    `<div class="inline-flex ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  <div class="${padClass} ${DEMO_FILL} rounded-md">`,
    `    <div class="w-16 h-16 bg-blue-200 flex items-center justify-center text-sm rounded-md">${label}</div>`,
    '  </div>',
    '</div>',
  ]
}

function paddingExtra() {
  return [
    '## p-0',
    '',
    '`padding: 0`。黄盒子贴着蓝芯，四边 padding 都是 0。',
    '',
    displaySchema(padStage('p-0')),
    '',
    '## p-px',
    '',
    '`padding: 0.0625rem` = **1px**。',
    '',
    displaySchema(padStage('p-px')),
    '',
    '## p-none',
    '',
    'Amis 多出来的档，与 `p-0` 一样是 `padding: 0`。',
    '',
    displaySchema(padStage('p-none')),
    '',
    '## p-2',
    '',
    '`padding: 0.5rem` = **8px**。四边都是 8。',
    '',
    displaySchema(padStage('p-2')),
    '',
    '## p-4',
    '',
    '`padding: 1rem` = **16px**。四边都是 16。',
    '',
    displaySchema(padStage('p-4')),
    '',
    '## p-18',
    '',
    'Amis 多出来的档：`padding: 4.5rem` = **72px**。Tailwind 默认没有 `p-18`。',
    '',
    displaySchema(padStage('p-18')),
    '',
    '## px-4',
    '',
    '`padding-left` / `padding-right: 1rem`。左右 16px，上下仍是 0。',
    '',
    displaySchema(padStage('px-4')),
    '',
    '## py-4',
    '',
    '`padding-top` / `padding-bottom: 1rem`。上下 16px，左右仍是 0。',
    '',
    displaySchema(padStage('py-4')),
    '',
    '## pt-4',
    '',
    '只改 `padding-top: 16px`。',
    '',
    displaySchema(padStage('pt-4')),
    '',
    '## pr-4',
    '',
    '只改 `padding-right: 16px`。',
    '',
    displaySchema(padStage('pr-4')),
    '',
    '## pb-4',
    '',
    '只改 `padding-bottom: 16px`。',
    '',
    displaySchema(padStage('pb-4')),
    '',
    '## pl-4',
    '',
    '只改 `padding-left: 16px`。',
    '',
    displaySchema(padStage('pl-4')),
    '',
    '## 组合',
    '',
    '同一组蓝芯：`p-0`、`p-2`、`px-4`、`pt-4`、`p-4`。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...padStage('p-0', 'p-0').map((l) => `  ${l}`),
      ...padStage('p-2', 'p-2').map((l) => `  ${l}`),
      ...padStage('px-4', 'px-4').map((l) => `  ${l}`),
      ...padStage('pt-4', 'pt-4').map((l) => `  ${l}`),
      ...padStage('p-4', 'p-4').map((l) => `  ${l}`),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:p-2` 四边 8px；桌面（≥768px）`pc:p-8` 四边 **32px**。',
    '',
    displaySchema(padStage('m:p-2 pc:p-8', 'm / pc')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。外边距见 [Margin](/style/spacing/margin)；兄弟缝见 [Space Between](/style/spacing/space-between)。组件密度阶 `p-sm` / `p-md`（`--gap-xs…xl`）在 `helpers.css`，与本页不是一套。',
  ].join('\n')
}

function marginStage(mClass, label = mClass, box = 'w-16 h-16') {
  return [
    `<div class="inline-flex ${DEMO_STAGE} p-6 rounded-md shrink-0">`,
    `  <div class="${mClass} ${box} ${DEMO_FILL} flex items-center justify-center text-sm rounded-md">${label}</div>`,
    '</div>',
  ]
}

function marginAutoStage() {
  return [
    `<div class="w-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  <div class="w-16 h-16 mx-auto ${DEMO_FILL} flex items-center justify-center text-sm rounded-md">mx-auto</div>`,
    '</div>',
  ]
}

function marginExtra() {
  return [
    '## m-0',
    '',
    '`margin: 0`。舞台 `p-6` = 24px，黄盒子 left / top 都是 24。',
    '',
    displaySchema(marginStage('m-0')),
    '',
    '## m-4',
    '',
    '`margin: 1rem` = **16px**。黄盒子 left / top = 24 + 16 = **40px**。',
    '',
    displaySchema(marginStage('m-4')),
    '',
    '## m-none',
    '',
    'Amis 多出来的档，与 `m-0` 一样是 `margin: 0`。left / top 24。',
    '',
    displaySchema(marginStage('m-none')),
    '',
    '## m-18',
    '',
    'Amis 多出来的档：`margin: 4.5rem` = **72px**。left / top = 24 + 72 = **96px**。',
    '',
    displaySchema(marginStage('m-18')),
    '',
    '## -m-4',
    '',
    '负值。`margin: -1rem`，往舞台 padding 里缩 16px。left / top = 24 − 16 = **8px**。',
    '',
    displaySchema(marginStage('-m-4')),
    '',
    '## mx-4',
    '',
    '只改左右：`margin-left` / `margin-right: 16px`。left 40，top 仍是 24。',
    '',
    displaySchema(marginStage('mx-4')),
    '',
    '## my-4',
    '',
    '只改上下：`margin-top` / `margin-bottom: 16px`。top 40，left 仍是 24。',
    '',
    displaySchema(marginStage('my-4')),
    '',
    '## mt-4',
    '',
    '只改 `margin-top: 16px`。top 40，left 24。',
    '',
    displaySchema(marginStage('mt-4')),
    '',
    '## mr-4',
    '',
    '只改 `margin-right: 16px`。right 侧多 16px 缝，left / top 仍是 24。',
    '',
    displaySchema(marginStage('mr-4')),
    '',
    '## mb-4',
    '',
    '只改 `margin-bottom: 16px`。',
    '',
    displaySchema(marginStage('mb-4')),
    '',
    '## ml-4',
    '',
    '只改 `margin-left: 16px`。left 40，top 24。',
    '',
    displaySchema(marginStage('ml-4')),
    '',
    '## mx-auto',
    '',
    '`margin-left` / `margin-right: auto`。舞台钉死 `w-80`（320px）`p-sm` 内 304px，盒子 `w-16` = 64px，左右各摊 120px。left **128px**。',
    '',
    displaySchema(marginAutoStage()),
    '',
    '## 组合',
    '',
    '同一组：`m-0`、`m-4`、`-m-4`、`mx-4`、`ml-4`。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...marginStage('m-0', 'm-0').map((l) => `  ${l}`),
      ...marginStage('m-4', 'm-4').map((l) => `  ${l}`),
      ...marginStage('-m-4', '-m-4').map((l) => `  ${l}`),
      ...marginStage('mx-4', 'mx-4').map((l) => `  ${l}`),
      ...marginStage('ml-4', 'ml-4').map((l) => `  ${l}`),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:m-2` 四边 8px（left 32）；桌面（≥768px）`pc:m-8` 四边 **32px**（left 56）。',
    '',
    displaySchema(marginStage('m:m-2 pc:m-8', 'm / pc')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。内边距见 [Padding](/style/spacing/padding)；兄弟缝见 [Space Between](/style/spacing/space-between)。组件密度阶 `m-t-xs`（`--gap-xs…xl`）在 `helpers.css`，与本页不是一套。',
  ].join('\n')
}

function spaceChip(fill, label) {
  return `<div class="w-16 h-16 shrink-0 ${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function spaceStage(spaceClass, dir = 'flex') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  return [
    `<div class="${dir} ${spaceClass} w-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    ...[1, 2, 3].map((n, i) => `  ${spaceChip(fills[i], String(n))}`),
    '</div>',
  ]
}

function spaceBetweenExtra() {
  return [
    '## space-x-0',
    '',
    '后续兄弟 `margin-left: 0`。三枚 `w-16` 紧挨，第二枚 left **72px**（8 + 64）。第一枚没有这条 margin。',
    '',
    displaySchema(spaceStage('space-x-0')),
    '',
    '## space-x-2',
    '',
    '后续兄弟 `margin-left: 0.5rem` = **8px**。第二枚 left 80。',
    '',
    displaySchema(spaceStage('space-x-2')),
    '',
    '## space-x-6',
    '',
    '后续兄弟 `margin-left: 1.5rem` = **24px**。不是 Tailwind v4 的 `margin-inline-end` 打在第一枚上。第二枚 left **96px**。',
    '',
    displaySchema(spaceStage('space-x-6')),
    '',
    '## space-x-18',
    '',
    'Amis 多出来的档：后续兄弟 `margin-left: 4.5rem` = **72px**。第二枚 left **144px**。',
    '',
    displaySchema(spaceStage('space-x-18')),
    '',
    '## space-x-reverse',
    '',
    '与 `space-x-6` 同写：后续兄弟改成 `margin-right: 24px`，`margin-left` 清 0。第一、二枚紧挨（第二枚 left 72）；缝跑到每枚右边。',
    '',
    displaySchema(spaceStage('space-x-6 space-x-reverse')),
    '',
    '## space-y-2',
    '',
    '竖排。后续兄弟 `margin-top: 8px`。第二枚 top **80px**。',
    '',
    displaySchema(spaceStage('space-y-2', 'flex flex-col')),
    '',
    '## space-y-6',
    '',
    '后续兄弟 `margin-top: 24px`。第二枚 top **96px**。',
    '',
    displaySchema(spaceStage('space-y-6', 'flex flex-col')),
    '',
    '## space-y-reverse',
    '',
    '与 `space-y-6` 同写：后续兄弟改成 `margin-bottom: 24px`，`margin-top` 清 0。第一、二枚紧挨（第二枚 top 72）。',
    '',
    displaySchema(spaceStage('space-y-6 space-y-reverse', 'flex flex-col')),
    '',
    '## 组合',
    '',
    '同一组三枚：`space-x-0`、`space-x-6`、`space-x-reverse`、`space-y-6`。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...spaceStage('space-x-0').map((l) => `  ${l}`),
      ...spaceStage('space-x-6').map((l) => `  ${l}`),
      ...spaceStage('space-x-6 space-x-reverse').map((l) => `  ${l}`),
      ...spaceStage('space-y-6', 'flex flex-col').map((l) => `  ${l}`),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:space-x-2` 第二枚 margin-left 8px；桌面（≥768px）`pc:space-x-6` 第二枚 **margin-left 24px**（left 96）。',
    '',
    displaySchema(spaceStage('m:space-x-2 pc:space-x-6')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。格子缝见 [Gap](/style/grid/gap)；单盒子外边距见 [Margin](/style/spacing/margin)。',
  ].join('\n')
}

function widthBox(wClass, label = wClass, extra = 'h-16', textClass = 'text-sm') {
  const textPart = textClass ? ` ${textClass}` : ''
  return [
    `<div class="inline-flex ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  <div class="${wClass} ${extra} ${DEMO_FILL} flex items-center justify-center${textPart} rounded-md">${label}</div>`,
    '</div>',
  ]
}

function widthPct(wClass, label = wClass) {
  return [
    `<div class="w-80 ${DEMO_STAGE} rounded-md shrink-0">`,
    `  <div class="${wClass} h-16 ${DEMO_FILL} flex items-center justify-center text-sm rounded-md">${label}</div>`,
    '</div>',
  ]
}

function widthExtra() {
  return [
    '## w-0',
    '',
    '`width: 0`。黄盒子宽 **0**。',
    '',
    displaySchema(widthBox('w-0')),
    '',
    '## w-px',
    '',
    '`width: 0.0625rem` = **1px**。',
    '',
    displaySchema(widthBox('w-px')),
    '',
    '## w-none',
    '',
    'Amis 多出来的档，与 `w-0` 一样是 `width: 0`。',
    '',
    displaySchema(widthBox('w-none')),
    '',
    '## w-16',
    '',
    '`width: 4rem` = **64px**。后面样例里的 `w-16` 都是这一档。',
    '',
    displaySchema(widthBox('w-16')),
    '',
    '## w-18',
    '',
    'Amis 多出来的档：`width: 4.5rem` = **72px**。Tailwind 默认没有 `w-18`。',
    '',
    displaySchema(widthBox('w-18')),
    '',
    '## w-32',
    '',
    '`width: 8rem` = **128px**。',
    '',
    displaySchema(widthBox('w-32')),
    '',
    '## w-auto',
    '',
    '`width: auto`。跟着内容走，不是钉死 rem。',
    '',
    displaySchema(widthBox('w-auto', 'auto')),
    '',
    '## w-1x',
    '',
    'Amis 多出来的档：`width: 1em`。钉 `text-base`（1rem = 16px）时宽 **16px**；`w-2x` / `w-3x` 是 2em / 3em。',
    '',
    displaySchema(widthBox('w-1x', '1x', 'h-16 text-base', '')),
    '',
    '## w-1/2',
    '',
    '`width: 50%`。舞台钉死 `w-80` = 320px，黄盒子 **160px**。分数相对含块，不是 vis 视口。',
    '',
    displaySchema(widthPct('w-1/2')),
    '',
    '## w-full',
    '',
    '`width: 100%`。同一座 `w-80` 舞台里黄盒子 **320px**。page / form 默认已经吃满布局槽，不必先写 `w-full`。',
    '',
    displaySchema(widthPct('w-full')),
    '',
    '## min-w-xs',
    '',
    '`min-width: 20rem` = **320px**。内容再短也撑到 320。',
    '',
    displaySchema(widthBox('min-w-xs', 'min-w-xs')),
    '',
    '## max-w-xs',
    '',
    '`max-width: 20rem` = **320px**。叠 `w-96`（384px）时被卡住，用宽 **320px**。',
    '',
    displaySchema(widthBox('w-96 max-w-xs', 'max-w-xs')),
    '',
    '## 组合',
    '',
    '同一组：`w-16`、`w-32`、`w-1/2`、`w-full`。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...widthBox('w-16', 'w-16').map((l) => `  ${l}`),
      ...widthBox('w-32', 'w-32').map((l) => `  ${l}`),
      ...widthPct('w-1/2', '1/2').map((l) => `  ${l}`),
      ...widthPct('w-full', 'full').map((l) => `  ${l}`),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:w-16` 宽 64px；桌面（≥768px）`pc:w-32` 宽 **128px**。',
    '',
    displaySchema(widthBox('m:w-16 pc:w-32', 'm / pc')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。高度见 [Height](/style/sizing/height)。`w-screen` 是 `100vw`，不在活示例里铺满视口。',
  ].join('\n')
}

function heightBox(hClass, label = hClass, extra = 'w-32') {
  return [
    `<div class="inline-flex ${DEMO_STAGE} p-sm rounded-md shrink-0 items-end">`,
    `  <div class="${hClass} ${extra} ${DEMO_FILL} flex items-center justify-center text-sm rounded-md">${label}</div>`,
    '</div>',
  ]
}

function heightPct(hClass, label = hClass) {
  return [
    `<div class="h-32 w-32 ${DEMO_STAGE} rounded-md shrink-0">`,
    `  <div class="${hClass} ${DEMO_FILL} flex items-center justify-center text-sm rounded-md">${label}</div>`,
    '</div>',
  ]
}

function heightExtra() {
  return [
    '## h-0',
    '',
    '`height: 0`。黄盒子高 **0**。',
    '',
    displaySchema(heightBox('h-0')),
    '',
    '## h-px',
    '',
    '`height: 0.0625rem` = **1px**。',
    '',
    displaySchema(heightBox('h-px')),
    '',
    '## h-none',
    '',
    'Amis 多出来的档，与 `h-0` 一样是 `height: 0`。',
    '',
    displaySchema(heightBox('h-none')),
    '',
    '## h-16',
    '',
    '`height: 4rem` = **64px**。',
    '',
    displaySchema(heightBox('h-16')),
    '',
    '## h-18',
    '',
    'Amis 多出来的档：`height: 4.5rem` = **72px**。',
    '',
    displaySchema(heightBox('h-18')),
    '',
    '## h-32',
    '',
    '`height: 8rem` = **128px**。下面百分数样例的舞台也用这一档。',
    '',
    displaySchema(heightBox('h-32')),
    '',
    '## h-auto',
    '',
    '`height: auto`。跟着内容走。',
    '',
    displaySchema(heightBox('h-auto', 'auto')),
    '',
    '## h-1/2',
    '',
    '`height: 50%`。舞台钉死 `h-32` = 128px，黄盒子 **64px**。',
    '',
    displaySchema(heightPct('h-1/2')),
    '',
    '## h-full',
    '',
    '`height: 100%`。同一座 `h-32` 舞台里黄盒子 **128px**。作者把 `h-full` 写在 schema `className` 上时，`.vamis-node.h-full` 还会把内层根拉满（本页 HTML 岛打在内层，只核这一条 `height: 100%`）。',
    '',
    displaySchema(heightPct('h-full')),
    '',
    '## min-h-full',
    '',
    '`min-height: 100%`。舞台 128px，内容再矮也至少 **128px**。',
    '',
    displaySchema(heightPct('min-h-full')),
    '',
    '## max-h-16',
    '',
    '`max-height: 4rem` = **64px**。叠 `h-32`（128px）时被卡住，用高 **64px**。',
    '',
    displaySchema(heightBox('h-32 max-h-16', 'max-h-16')),
    '',
    '## max-h-none',
    '',
    'Amis 这一档不是 CSS `none`：`$spacing` 的 `none` 是 0，所以 `max-height: 0`。叠 `h-32` 时高被卡成 **0**。',
    '',
    displaySchema(heightBox('h-32 max-h-none', 'none')),
    '',
    '## 组合',
    '',
    '同一组：`h-16`、`h-32`、`h-1/2`、`h-full`、`max-h-16`。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-end">',
      ...heightBox('h-16', 'h-16').map((l) => `  ${l}`),
      ...heightBox('h-32', 'h-32').map((l) => `  ${l}`),
      ...heightPct('h-1/2', '1/2').map((l) => `  ${l}`),
      ...heightPct('h-full', 'full').map((l) => `  ${l}`),
      ...heightBox('h-32 max-h-16', 'max-h-16').map((l) => `  ${l}`),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:h-16` 高 64px；桌面（≥768px）`pc:h-32` 高 **128px**。',
    '',
    displaySchema(heightBox('m:h-16 pc:h-32', 'm / pc')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。宽度见 [Width](/style/sizing/width)。`h-screen` 是 `100vh`。',
  ].join('\n')
}

const TYPE_FOOTER =
  '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。'
const TYPE_NO_HOVER =
  '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。helper 源码写了 `// hover ?` 但没有做。'

function typeStage(inner) {
  return [`<div class="${DEMO_STAGE} p-sm rounded-md">`, ...inner.map((l) => `  ${l}`), '</div>']
}

function typeP(cls, text = cls) {
  return typeStage([`<p class="${cls}">${text}</p>`])
}

function typeExtra({ samples, combo, responsive, noDevice = false, stateNote }) {
  const parts = []
  for (const { heading, copy, html } of samples) {
    parts.push(`## ${heading}`, '', copy, '', displaySchema(html), '')
  }
  if (combo) {
    parts.push('## 组合', '', combo.copy, '', displaySchema(combo.html), '')
  }
  if (noDevice) {
    parts.push('## 响应式设计', '', '本页与 Amis 一样：没有 `m:` / `pc:` 设备前缀。', '')
  } else {
    parts.push(
      '## 响应式设计',
      '',
      `支持通过添加设备前缀 \`m:\` 或者 \`pc:\` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。${responsive.copy}`,
      '',
      displaySchema(responsive.html),
      '',
    )
  }
  parts.push('## 状态前缀', '', stateNote ?? TYPE_NO_HOVER)
  return parts.join('\n')
}

function fontFamilyExtra() {
  return typeExtra({
    noDevice: true,
    samples: [
      {
        heading: 'font-sans',
        copy: `Amis helper 硬编码栈：\`${FONT_SANS}\`。page / \`.vamis-root\` 默认走 \`--fonts-base-family\`（与 Amis 组件栈相同）；只有写了 \`font-sans\` 才换成这条。`,
        html: typeP('font-sans', 'The quick brown fox · 系统黑体 font-sans'),
      },
      {
        heading: 'font-serif',
        copy: `Amis 衬线栈：\`${FONT_SERIF}\`。中文落到后面的 serif。`,
        html: typeP('font-serif', 'The quick brown fox · font-serif'),
      },
      {
        heading: 'font-mono',
        copy: `Amis 等宽栈：\`${FONT_MONO}\`。不是 \`var(--font-mono)\`。`,
        html: typeP('font-mono', 'const x = 1; font-mono'),
      },
    ],
    combo: {
      copy: '同一组：`font-sans`、`font-serif`、`font-mono`。',
      html: [
        '<div class="space-y-2">',
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="font-sans">sans</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="font-serif">serif</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="font-mono">mono</p></div>`,
        '</div>',
      ],
    },
  })
}

function fontSizeExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'text-xs',
        copy: '`font-size: 0.75rem` = **12px**，`line-height: 1rem` = **16px**。',
        html: typeP('text-xs'),
      },
      {
        heading: 'text-sm',
        copy: 'Amis `--fontSizeSm` = **12px**，`line-height: 1.25rem` = **20px**。',
        html: typeP('text-sm'),
      },
      {
        heading: 'text-base',
        copy: 'Amis `--fontSizeBase` = **14px**，`line-height: 1.5rem` = **24px**。',
        html: typeP('text-base'),
      },
      {
        heading: 'text-md',
        copy: 'Amis `--fontSizeMd` = **14px**，`line-height: 1.75rem` = **28px**。',
        html: typeP('text-md'),
      },
      {
        heading: 'text-lg',
        copy: 'Amis `--fontSizeLg` = **16px**，`line-height: 1.75rem` = **28px**。',
        html: typeP('text-lg'),
      },
      {
        heading: 'text-xl',
        copy: 'Amis `--fontSizeXl` = **18px**，`line-height: 2rem` = **32px**。',
        html: typeP('text-xl'),
      },
      {
        heading: 'text-2xl',
        copy: 'Amis：`font-size: 1.875rem` = **30px**，`line-height: 2.25rem` = **36px**。',
        html: typeP('text-2xl'),
      },
      {
        heading: 'text-3xl',
        copy: 'Amis：`font-size: 2.25rem` = **36px**，`line-height: 2.5rem` = **40px**。`text-4xl`～`text-8xl` 见表，不在活示例里铺满。',
        html: typeP('text-3xl'),
      },
    ],
    combo: {
      copy: '同一组：`text-xs`、`text-md`、`text-xl`。',
      html: [
        '<div class="space-y-2">',
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="text-xs">xs 12px</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="text-md">md 14px</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="text-xl">xl 18px</p></div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:text-sm` **12px**；桌面（≥768px）`pc:text-xl` **18px**。',
      html: typeP('m:text-sm pc:text-xl', 'm:text-sm pc:text-xl'),
    },
  })
}

function fontStyleExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'italic',
        copy: '`font-style: italic`。',
        html: typeP('italic', 'italic 斜体'),
      },
      {
        heading: 'not-italic',
        copy: '`font-style: normal`。用来盖掉斜体。',
        html: typeP('italic not-italic', 'not-italic 把 italic 盖掉'),
      },
    ],
    combo: {
      copy: '同一组：`italic`、`not-italic`。',
      html: [
        '<div class="space-y-2">',
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="italic">italic</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="not-italic">not-italic</p></div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:not-italic`；桌面 `pc:italic`。',
      html: typeP('m:not-italic pc:italic', 'm:not-italic pc:italic'),
    },
  })
}

function fontWeightExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'font-thin',
        copy: '`font-weight: 100`。系统中文黑体常常没有这一档，计算值仍是 100。',
        html: typeP('font-thin'),
      },
      {
        heading: 'font-light',
        copy: '`font-weight: 300`。',
        html: typeP('font-light'),
      },
      {
        heading: 'font-normal',
        copy: '`font-weight: 400`。',
        html: typeP('font-normal'),
      },
      {
        heading: 'font-medium',
        copy: '`font-weight: 500`。',
        html: typeP('font-medium'),
      },
      {
        heading: 'font-semibold',
        copy: '`font-weight: 600`。标题常用。',
        html: typeP('font-semibold'),
      },
      {
        heading: 'font-bold',
        copy: '`font-weight: 700`。',
        html: typeP('font-bold'),
      },
      {
        heading: 'font-black',
        copy: '`font-weight: 900`。`font-extralight` = 200、`font-extrabold` = 800 见表。',
        html: typeP('font-black'),
      },
    ],
    combo: {
      copy: '同一组：`font-light`、`font-medium`、`font-bold`。',
      html: [
        '<div class="space-y-2">',
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="font-light">light 300</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="font-medium">medium 500</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="font-bold">bold 700</p></div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:font-normal`；桌面 `pc:font-bold` **700**。',
      html: typeP('m:font-normal pc:font-bold', 'm:font-normal pc:font-bold'),
    },
  })
}

function letterSpacingExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'tracking-tighter',
        copy: '`letter-spacing: -0.05em`。钉 `text-base`（16px）时 **−0.8px**。',
        html: typeP('tracking-tighter text-base', 'tracking-tighter'),
      },
      {
        heading: 'tracking-tight',
        copy: '`letter-spacing: -0.025em` = **−0.4px**（16px 字）。',
        html: typeP('tracking-tight text-base', 'tracking-tight'),
      },
      {
        heading: 'tracking-normal',
        copy: '`letter-spacing: 0em`。',
        html: typeP('tracking-normal text-base', 'tracking-normal'),
      },
      {
        heading: 'tracking-wide',
        copy: 'Amis 写成 `letter-spacing: 0.025`（漏了 em）。计算值是 **normal**；这里写成 `normal` 盖掉 Tailwind 的 `0.025em`（否则会变成 0.4px）。',
        html: typeP('tracking-wide text-base', 'tracking-wide'),
      },
      {
        heading: 'tracking-wider',
        copy: '`letter-spacing: 0.05em` = **0.8px**（16px 字）。',
        html: typeP('tracking-wider text-base', 'tracking-wider'),
      },
      {
        heading: 'tracking-widest',
        copy: '`letter-spacing: 0.1em` = **1.6px**（16px 字）。',
        html: typeP('tracking-widest text-base', 'tracking-widest'),
      },
    ],
    combo: {
      copy: '同一组：`tracking-tight`、`tracking-normal`、`tracking-widest`。',
      html: [
        '<div class="space-y-2">',
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="tracking-tight text-base">tight</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="tracking-normal text-base">normal</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="tracking-widest text-base">widest</p></div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:tracking-normal`；桌面 `pc:tracking-widest`。',
      html: typeP('m:tracking-normal pc:tracking-widest text-base', 'm / pc tracking'),
    },
  })
}

function lineHeightExtra() {
  const block = (cls, label) =>
    typeStage([`<p class="${cls} w-64">第一行 ${label}<br/>第二行 ${label}</p>`])
  return typeExtra({
    samples: [
      {
        heading: 'leading-none',
        copy: '`line-height: 1`。钉 `text-base`（14px）时行高 **14px**。',
        html: block('leading-none text-base', 'none'),
      },
      {
        heading: 'leading-tight',
        copy: '`line-height: 1.25` = **17.5px**（14px 字）。',
        html: block('leading-tight text-base', 'tight'),
      },
      {
        heading: 'leading-normal',
        copy: '`line-height: 1.5` = **24px**。',
        html: block('leading-normal text-base', 'normal'),
      },
      {
        heading: 'leading-loose',
        copy: '`line-height: 2` = **32px**。',
        html: block('leading-loose text-base', 'loose'),
      },
      {
        heading: 'leading-6',
        copy: '绝对档：`line-height: 1.5rem` = **24px**，不跟字号走。',
        html: block('leading-6 text-base', 'leading-6'),
      },
      {
        heading: 'leading-10',
        copy: '`line-height: 2.5rem` = **40px**。`leading-3`～`leading-9` 见表。',
        html: block('leading-10 text-base', 'leading-10'),
      },
    ],
    combo: {
      copy: '同一组：`leading-none`、`leading-normal`、`leading-loose`。',
      html: [
        '<div class="flex flex-wrap gap-4 items-start">',
        ...block('leading-none text-base', 'none').map((l) => `  ${l}`),
        ...block('leading-normal text-base', 'normal').map((l) => `  ${l}`),
        ...block('leading-loose text-base', 'loose').map((l) => `  ${l}`),
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:leading-none` 16px；桌面 `pc:leading-loose` **32px**。',
      html: block('m:leading-none pc:leading-loose text-base', 'm / pc'),
    },
  })
}

function listStyleExtra() {
  const list = (cls, tag, items) =>
    typeStage([
      `<${tag} class="${cls} pl-5">`,
      ...items.map((t) => `  <li>${t}</li>`),
      `</${tag}>`,
    ])
  return typeExtra({
    samples: [
      {
        heading: 'list-none',
        copy: '`list-style-type: none`。标记拿掉。',
        html: list('list-none', 'ul', ['没有圆点', '两项']),
      },
      {
        heading: 'list-disc',
        copy: '`list-style-type: disc`。外面圆点，要留 `pl-5` 才看得到。',
        html: list('list-disc', 'ul', ['圆点', '两项']),
      },
      {
        heading: 'list-decimal',
        copy: '`list-style-type: decimal`。',
        html: list('list-decimal', 'ol', ['数字', '两项']),
      },
      {
        heading: 'list-inside',
        copy: '`list-style-position: inside`。标记走进内容盒。',
        html: list('list-disc list-inside', 'ul', ['inside 标记在行内', '两项']),
      },
      {
        heading: 'list-outside',
        copy: '`list-style-position: outside`。默认档，标记在盒子外。',
        html: list('list-disc list-outside', 'ul', ['outside 标记在外面', '两项']),
      },
    ],
    combo: {
      copy: '同一组：`list-disc`、`list-decimal`、`list-inside`。',
      html: [
        '<div class="flex flex-wrap gap-4 items-start">',
        ...list('list-disc', 'ul', ['disc']).map((l) => `  ${l}`),
        ...list('list-decimal', 'ol', ['decimal']).map((l) => `  ${l}`),
        ...list('list-disc list-inside', 'ul', ['inside']).map((l) => `  ${l}`),
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:list-none`；桌面 `pc:list-disc`。',
      html: list('m:list-none pc:list-disc', 'ul', ['m:list-none pc:list-disc', '两项']),
    },
  })
}

function textAlignExtra() {
  const box = (cls, text) =>
    typeStage([`<p class="${cls} w-64">${text}</p>`])
  return typeExtra({
    samples: [
      {
        heading: 'text-left',
        copy: '`text-align: left`。',
        html: box('text-left', 'text-left 左对齐'),
      },
      {
        heading: 'text-center',
        copy: '`text-align: center`。',
        html: box('text-center', 'text-center 居中'),
      },
      {
        heading: 'text-right',
        copy: '`text-align: right`。',
        html: box('text-right', 'text-right 右对齐'),
      },
      {
        heading: 'text-justify',
        copy: '`text-align: justify`。两端对齐，最后一行仍靠左。',
        html: box(
          'text-justify',
          'text-justify 这一段足够长，用来看两端对齐：左右边缘齐，中间把空格拉开。',
        ),
      },
    ],
    combo: {
      copy: '同一组：`text-left`、`text-center`、`text-right`。',
      html: [
        '<div class="space-y-2">',
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="text-left w-64">left</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="text-center w-64">center</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="text-right w-64">right</p></div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:text-left`；桌面 `pc:text-right`。',
      html: box('m:text-left pc:text-right', 'm:text-left pc:text-right'),
    },
  })
}

function textColorExtra() {
  const chip = (cls, label) =>
    `<p class="${cls}">${label}</p>`
  return [
    '## text-primary',
    '',
    '语义主色：`color: var(--primary)`。顶栏换色点会跟着走。',
    '',
    displaySchema(typeStage([chip('text-primary', 'text-primary')])),
    '',
    '## text-success',
    '',
    '`color: var(--success)`。',
    '',
    displaySchema(typeStage([chip('text-success', 'text-success')])),
    '',
    '## text-danger',
    '',
    '`color: var(--destructive)`。Amis 叫 `text-danger`，token 落到 destructive。',
    '',
    displaySchema(typeStage([chip('text-danger', 'text-danger')])),
    '',
    '## text-green-700',
    '',
    '调色盘与 Amis helper 同档 hex：`#047857`。完整色阶见表。',
    '',
    displaySchema(typeStage([chip('text-green-700', 'text-green-700')])),
    '',
    '## text-light / text-dark',
    '',
    'Amis `$colors` 的两档中性色：`#f8f9fa` / `#343a40`。浅色舞台上 `text-light` 几乎看不见，只作语义色名使用。',
    '',
    displaySchema(typeStage([
      chip('text-light', 'light'),
      chip('text-dark', 'dark'),
    ])),
    '',
    '## 组合',
    '',
    '语义色 + 一档调色盘。',
    '',
    displaySchema([
      `<div class="${DEMO_STAGE} p-sm rounded-md flex flex-wrap gap-3">`,
      '  <p class="text-foreground">正文</p>',
      '  <p class="text-primary">主色</p>',
      '  <p class="text-success">成功</p>',
      '  <p class="text-danger">危险</p>',
      '  <p class="text-green-700">green-700</p>',
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '语义色和调色盘都接了 `m:` / `pc:`，见 [辅助类-响应式设计](/style/responsive-design)。桌面 `pc:text-primary`。',
    '',
    displaySchema(typeStage([chip('m:text-foreground pc:text-primary', 'm / pc')])),
    '',
    '## 状态前缀',
    '',
    '调色盘的 `hover:` / `focus:` / `active:` / `disabled:` / `group-hover:` 已进 SDK，见 [辅助类-状态样式](/style/state)。本页表只列默认态，逐档 hex 已与 Amis 6.13.0 `_text-color.scss` / `$colors` 核对。',
    '',
    '## 与 Amis 的差异',
    '',
    '| 类 | Amis 6.13.0（`_variables.scss` `$colors`） | Vamis | 依据 / 处置 |',
    '| --- | --- | --- | --- |',
    '| `text-primary` / `text-success` / `text-info` / `text-warning` / `text-danger` | 固定 hex：`#007bff` / `#28a745` / `#007bff` / `#fad733` / `#dc3545` | `var(--primary)` / `var(--success)` / `var(--info)` / `var(--warning)` / `var(--destructive)` | 语义色走 token（`.cursor/rules/style.mdc`）；换主题色点与深浅色跟着变 |',
    '| `text-secondary` | `#6c757d` | `var(--text-secondary)`（neutral-text-4） | 对齐 Amis 次要文字角色；`bg-secondary` / `border-secondary` 仍用 `--secondary` 面填充 |',
    '| `text-destructive` / `text-foreground` / `text-muted-foreground` | 无 | `var(--destructive)` / `var(--foreground)` / `var(--muted-foreground)` | Vamis 语义扩展（shadcn token 别名），不覆盖 Amis 同名类 |',
    '| `text-light` / `text-dark` | `#f8f9fa` / `#343a40` | 同值 | 表行补齐；CSS 原本已生成 |',
    '| 状态 / 响应式 | `hover:` / `active:` / `focus:` / `disabled:` / `group-hover:` / `m:` / `pc:` | 同名同值 | 已由生成器全量写入 `helpers-palette.css` |',
  ].join('\n')
}

function bgChip(cls, label = cls) {
  return `<div class="h-10 w-24 rounded-sm border border-dashed border-gray-400 ${cls} flex items-center justify-center text-xs">${label}</div>`
}

function backgroundColorExtra() {
  return [
    '## bg-none',
    '',
    'Amis 多出来的档：`background: none !important`。连 `background-image` 一起清掉。',
    '',
    displaySchema(typeStage([bgChip('bg-none', 'none')])),
    '',
    '## bg-transparent',
    '',
    '`background: transparent`（Amis 用简写，连 `background-image` 一起清掉）。舞台灰还能透出来。',
    '',
    displaySchema(typeStage([bgChip('bg-transparent', 'transparent')])),
    '',
    '## bg-black',
    '',
    '调色盘硬编码 `#000`。',
    '',
    displaySchema(typeStage([bgChip('bg-black text-white', 'black')])),
    '',
    '## bg-primary',
    '',
    '语义主色：`background-color: var(--primary)`。顶栏换色点会跟着走。Amis helper 表里写的是 `#007bff`，Vamis 语义色走 token。',
    '',
    displaySchema(typeStage([bgChip('bg-primary text-primary-foreground', 'primary')])),
    '',
    '## bg-gray-200',
    '',
    '调色盘与 Amis helper 同档 hex：`#e5e7eb`。完整色阶见表。',
    '',
    displaySchema(typeStage([bgChip('bg-gray-200', 'gray-200')])),
    '',
    '## bg-blue-500',
    '',
    '`#3b82f6`。',
    '',
    displaySchema(typeStage([bgChip('bg-blue-500 text-white', 'blue-500')])),
    '',
    '## bg-light / bg-dark',
    '',
    'Amis `$colors` 的两档中性色：`#f8f9fa` / `#343a40`。',
    '',
    displaySchema(typeStage([
      bgChip('bg-light border border-solid border-gray-300 text-dark', 'light'),
      bgChip('bg-dark text-white', 'dark'),
    ])),
    '',
    '## bg-gray-transparent / bg-gray-current',
    '',
    'Amis `bg-colors-map` 每层调色盘都会再发 `-transparent` / `-current` 两档：`background: transparent` 清掉背景图，`background: currentColor` 吃文字色。同样适用于 red…pink 与状态 / 响应式前缀。',
    '',
    displaySchema(typeStage([
      `<div class="${DEMO_STAGE} p-sm rounded-md bg-blue-100 flex flex-wrap gap-3">`,
      `  ${bgChip('bg-gray-transparent text-dark', 'transparent')}`,
      `  ${bgChip('bg-red-current text-blue-500', 'current')}`,
      '</div>',
    ])),
    '',
    '## 组合',
    '',
    '语义色 + 两档调色盘。',
    '',
    displaySchema([
      `<div class="${DEMO_STAGE} p-sm rounded-md flex flex-wrap gap-3">`,
      `  ${bgChip('bg-muted', 'muted')}`,
      `  ${bgChip('bg-primary text-primary-foreground', 'primary')}`,
      `  ${bgChip('bg-gray-200', 'gray-200')}`,
      `  ${bgChip('bg-blue-500 text-white', 'blue-500')}`,
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '语义色和调色盘都接了 `m:` / `pc:`，见 [辅助类-响应式设计](/style/responsive-design)。桌面 `pc:bg-blue-500`。',
    '',
    displaySchema(typeStage([bgChip('m:bg-gray-200 pc:bg-blue-500 text-white', 'm / pc')])),
    '',
    '## 状态前缀',
    '',
    '调色盘的 `hover:` / `focus:` / `active:` / `disabled:` / `group-hover:` 已进 SDK，见 [辅助类-状态样式](/style/state)。本页表只列默认态，逐档 hex 已与 Amis 6.13.0 `_background-color.scss` / `$colors` 核对。',
    '',
    '## 与 Amis 的差异',
    '',
    '| 类 | Amis 6.13.0（`_variables.scss` `$colors`） | Vamis | 依据 / 处置 |',
    '| --- | --- | --- | --- |',
    '| `bg-primary` / `bg-secondary` / `bg-success` / `bg-info` / `bg-warning` / `bg-danger` | 固定 hex：`#007bff` / `#6c757d` / `#28a745` / `#007bff` / `#fad733` / `#dc3545`（Amis 文档表把 `bg-warning` 写成 `#28a745`，源码 `$colors.warning` 是 `#fad733`） | `var(--primary)` / `var(--secondary)` / `var(--success)` / `var(--info)` / `var(--warning)` / `var(--destructive)` | 语义色走 token；换主题色点与深浅色跟着变 |',
    '| `bg-transparent` / `bg-current` / `bg-<color>-transparent` / `bg-<color>-current` | `background` 简写（同时重置 `background-image`） | 同（2026-12-23 由 `background-color` 修正为 `background`） | 对齐 Amis `_background-color.scss` `bg-colors-map` |',
    '| `bg-light` / `bg-dark` | `#f8f9fa` / `#343a40` | 同值 | 表行补齐；CSS 原本已生成 |',
    '| `bg-<color>-transparent` / `bg-<color>-current` | 每组 50–900 调色盘都有（共 18 档） | 同（本轮补齐 CSS + 表） | 对齐 Amis `bg-colors-map` 递归每一层都发 transparent/current |',
    '| `bg-destructive` / `bg-muted` / `bg-card` | 无 | shadcn token 别名 | Vamis 语义扩展，不覆盖 Amis 同名类 |',
    '| `bg-secondary` | `#6c757d` | `var(--secondary)` | 与 `text-secondary` / `border-secondary` 同一 token；不改全局 `--secondary`（Button / Badge 依赖） |',
  ].join('\n')
}

function radiusBox(cls, label = cls) {
  return typeStage([
    `<div class="w-16 h-16 ${DEMO_FILL} ${cls} flex items-center justify-center text-xs">${label}</div>`,
  ])
}

function borderRadiusExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'rounded-none',
        copy: '`border-radius: 0`。',
        html: radiusBox('rounded-none'),
      },
      {
        heading: 'rounded-sm',
        copy: '`border-radius: 0.125rem` = **2px**。',
        html: radiusBox('rounded-sm'),
      },
      {
        heading: 'rounded',
        copy: 'Amis 无后缀档：`border-radius: 0.25rem` = **4px**，和 `--radius` 水标同一档。',
        html: radiusBox('rounded'),
      },
      {
        heading: 'rounded-md',
        copy: 'Amis helper 是 `0.375rem` = **6px**，不是 `--radius`（4px）。组件默认圆角仍走 token；写了这类才换成 6px。',
        html: radiusBox('rounded-md'),
      },
      {
        heading: 'rounded-lg',
        copy: '`border-radius: 0.5rem` = **8px**。',
        html: radiusBox('rounded-lg'),
      },
      {
        heading: 'rounded-xl',
        copy: '`border-radius: 0.75rem` = **12px**。',
        html: radiusBox('rounded-xl'),
      },
      {
        heading: 'rounded-full',
        copy: '`border-radius: 9999px`。正方形会收成圆。',
        html: radiusBox('rounded-full'),
      },
      {
        heading: 'rounded-t-lg',
        copy: '只圆上沿：`border-top-left-radius` / `border-top-right-radius` 都是 **8px**。',
        html: radiusBox('rounded-t-lg'),
      },
      {
        heading: 'rounded-tl-full',
        copy: '只圆左上角 `9999px`。',
        html: radiusBox('rounded-tl-full'),
      },
    ],
    combo: {
      copy: '同一组：`rounded-none`、`rounded`、`rounded-md`、`rounded-xl`、`rounded-full`。',
      html: [
        `<div class="${DEMO_STAGE} p-sm rounded-md flex flex-wrap gap-3">`,
        `  <div class="w-16 h-16 ${DEMO_FILL} rounded-none flex items-center justify-center text-xs">none</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} rounded flex items-center justify-center text-xs">rounded</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} rounded-md flex items-center justify-center text-xs">md</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} rounded-xl flex items-center justify-center text-xs">xl</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} rounded-full flex items-center justify-center text-xs">full</div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:rounded-none`；桌面（≥768px）`pc:rounded-full`。',
      html: radiusBox('m:rounded-none pc:rounded-full', 'm / pc'),
    },
  })
}

function borderBox(cls, label = cls) {
  return typeStage([
    `<div class="w-16 h-16 ${DEMO_FILL} border-solid border-gray-700 ${cls} box-border flex items-center justify-center text-xs">${label}</div>`,
  ])
}

function borderWidthExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'border',
        copy: '`border-width: 1px`。Amis 这条只设宽度，要看见线还得叠 `border-solid`（`.vamis-html` 里 Preflight 的 solid 被关掉了）。',
        html: borderBox('border'),
      },
      {
        heading: 'border-0',
        copy: '`border-width: 0`。叠在 `border-4` 上会清掉线。',
        html: borderBox('border-4 border-0', 'border-0'),
      },
      {
        heading: 'border-2',
        copy: '`border-width: 2px`。',
        html: borderBox('border-2'),
      },
      {
        heading: 'border-4',
        copy: '`border-width: 4px`。',
        html: borderBox('border-4'),
      },
      {
        heading: 'border-8',
        copy: '`border-width: 8px`。',
        html: borderBox('border-8'),
      },
      {
        heading: 'border-t-4',
        copy: '只加粗上边：`border-top-width: 4px`。其它边还是 0，除非再写 `border`。',
        html: borderBox('border-t-4'),
      },
      {
        heading: 'border-l-8',
        copy: '`border-left-width: 8px`。',
        html: borderBox('border-l-8'),
      },
    ],
    combo: {
      copy: '同一组：`border`、`border-2`、`border-4`、`border-8`、`border-t-4`。',
      html: [
        `<div class="${DEMO_STAGE} p-sm rounded-md flex flex-wrap gap-3">`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-solid border-gray-700 border box-border flex items-center justify-center text-xs">1</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-solid border-gray-700 border-2 box-border flex items-center justify-center text-xs">2</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-solid border-gray-700 border-4 box-border flex items-center justify-center text-xs">4</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-solid border-gray-700 border-8 box-border flex items-center justify-center text-xs">8</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-solid border-gray-700 border-t-4 box-border flex items-center justify-center text-xs">t-4</div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:border-2`；桌面 `pc:border-8`。',
      html: borderBox('m:border-2 pc:border-8', 'm / pc'),
    },
  })
}

function borderColorExtra() {
  const chip = (cls, label) =>
    `<div class="h-10 w-24 rounded-sm border-4 border-solid ${cls} ${DEMO_FILL} flex items-center justify-center text-xs">${label}</div>`
  return [
    '## border-primary',
    '',
    '语义主色：`border-color: var(--primary)`。要看见线还得 `border` / `border-4` + `border-solid`。',
    '',
    displaySchema(typeStage([chip('border-primary', 'primary')])),
    '',
    '## border-danger',
    '',
    '`border-color: var(--destructive)`。Amis 叫 `border-danger`。',
    '',
    displaySchema(typeStage([chip('border-danger', 'danger')])),
    '',
    '## border-gray-700',
    '',
    '调色盘与 Amis helper 同档 hex：`#374151`。',
    '',
    displaySchema(typeStage([chip('border-gray-700', 'gray-700')])),
    '',
    '## border-blue-500',
    '',
    '`#3b82f6`。',
    '',
    displaySchema(typeStage([chip('border-blue-500', 'blue-500')])),
    '',
    '## border-black / border-white / border-light / border-dark',
    '',
    'Amis `$colors` 的四档中性色：`#000` / `#fff` / `#f8f9fa` / `#343a40`。`border-white` 在浅色舞台上看不见，需配深色底。',
    '',
    displaySchema(typeStage([
      chip('border-black', 'black'),
      `<div class="h-10 w-24 rounded-sm border-4 border-solid border-white bg-gray-700 flex items-center justify-center text-xs text-white">white</div>`,
      chip('border-light', 'light'),
      chip('border-dark', 'dark'),
    ])),
    '',
    '## border-info / border-warning',
    '',
    '状态色：`var(--info)` / `var(--warning)`。',
    '',
    displaySchema(typeStage([
      chip('border-info', 'info'),
      chip('border-warning', 'warning'),
    ])),
    '',
    '## 组合',
    '',
    '语义色 + 两档调色盘。',
    '',
    displaySchema([
      `<div class="${DEMO_STAGE} p-sm rounded-md flex flex-wrap gap-3">`,
      `  ${chip('border-primary', 'primary')}`,
      `  ${chip('border-danger', 'danger')}`,
      `  ${chip('border-gray-700', 'gray-700')}`,
      `  ${chip('border-blue-500', 'blue-500')}`,
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '语义色和调色盘都接了 `m:` / `pc:`，见 [辅助类-响应式设计](/style/responsive-design)。桌面 `pc:border-blue-500`。',
    '',
    displaySchema(typeStage([chip('m:border-gray-700 pc:border-blue-500', 'm / pc')])),
    '',
    '## 状态前缀',
    '',
    '调色盘的 `hover:` / `focus:` / `active:` / `disabled:` / `group-hover:` 已进 SDK，见 [辅助类-状态样式](/style/state)。本页表只列默认态，逐档 hex 已与 Amis 6.13.0 `_border-color.scss` / `$colors` 核对。',
    '',
    '## 与 Amis 的差异',
    '',
    '| 类 | Amis 6.13.0（`_variables.scss` `$colors`） | Vamis | 依据 / 处置 |',
    '| --- | --- | --- | --- |',
    '| `border-primary` / `border-secondary` / `border-success` / `border-info` / `border-warning` / `border-danger` | 固定 hex：`#007bff` / `#6c757d` / `#28a745` / `#007bff` / `#fad733` / `#dc3545` | `var(--primary)` / `var(--secondary)` / `var(--success)` / `var(--info)` / `var(--warning)` / `var(--destructive)` | 语义色走 token；换主题色点与深浅色跟着变 |',
    '| `border-black` / `border-white` / `border-light` / `border-dark` | `#000` / `#fff` / `#f8f9fa` / `#343a40` | 同值 | 表行补齐；CSS 原本已生成 |',
    '| `border-border` / `border-input` / `border-destructive` / `border-transparent` / `border-current` | 无 | `var(--border)` / `var(--input)` / `var(--destructive)` / `transparent` / `currentColor` | Vamis 语义扩展 + Tailwind 同名透明/当前色工具，不覆盖 Amis 同名类 |',
    '| `border-<color>` 的 `hover:` / `focus:` / `active:` / `disabled:` / `m:` / `pc:` | 支持 | 同名同值 | 已由生成器全量写入 `helpers-palette.css` |',
  ].join('\n')
}

function borderStyleExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'border-solid',
        copy: '`border-style: solid`。Amis 默认不给 `border-*` 宽度类带上 solid，所以这条是看见线的开关。',
        html: borderBox('border-4 border-solid', 'solid'),
      },
      {
        heading: 'border-dashed',
        copy: '`border-style: dashed`。',
        html: borderBox('border-4 border-dashed', 'dashed'),
      },
      {
        heading: 'border-dotted',
        copy: '`border-style: dotted`。',
        html: borderBox('border-4 border-dotted', 'dotted'),
      },
      {
        heading: 'border-double',
        copy: '`border-style: double`。线要够宽才看得出双线，所以用 `border-8`。',
        html: borderBox('border-8 border-double', 'double'),
      },
      {
        heading: 'border-none',
        copy: '`border-style: none`。宽度还在，但看不见线。',
        html: borderBox('border-4 border-none', 'none'),
      },
    ],
    combo: {
      copy: '同一组：`solid`、`dashed`、`dotted`、`double`。',
      html: [
        `<div class="${DEMO_STAGE} p-sm rounded-md flex flex-wrap gap-3">`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-gray-700 border-4 border-solid box-border flex items-center justify-center text-xs">solid</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-gray-700 border-4 border-dashed box-border flex items-center justify-center text-xs">dashed</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-gray-700 border-4 border-dotted box-border flex items-center justify-center text-xs">dotted</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} border-gray-700 border-8 border-double box-border flex items-center justify-center text-xs">double</div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:border-dashed`；桌面 `pc:border-solid`。',
      html: borderBox('border-4 m:border-dashed pc:border-solid', 'm / pc'),
    },
  })
}

function shadowBox(cls, label = cls) {
  return typeStage([
    `<div class="w-28 h-12 bg-white ${cls} flex items-center justify-center text-xs">${label}</div>`,
  ])
}

function boxShadowExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'shadow-sm',
        copy: 'Amis：`0 1px 2px 0 rgba(0, 0, 0, 0.05)`。',
        html: shadowBox('shadow-sm'),
      },
      {
        heading: 'shadow',
        copy: '无后缀档。第二层是 `0 1px 2px 0` / `0.06`，不是 Tailwind v4 的 `-1px` / `0.1`。',
        html: shadowBox('shadow'),
      },
      {
        heading: 'shadow-md',
        copy: '第二层 spread 是 `-1px`、alpha `0.06`。',
        html: shadowBox('shadow-md'),
      },
      {
        heading: 'shadow-lg',
        copy: '第二层是 `-2px` / `0.05`，不是 TW v4 的 `-4px` / `0.1`。',
        html: shadowBox('shadow-lg'),
      },
      {
        heading: 'shadow-xl',
        copy: '`0 20px 25px -5px` + `0 10px 10px -5px`。',
        html: shadowBox('shadow-xl'),
      },
      {
        heading: 'shadow-2xl',
        copy: '`0 25px 50px -12px rgba(0, 0, 0, 0.25)`。',
        html: shadowBox('shadow-2xl'),
      },
      {
        heading: 'shadow-inner',
        copy: '`inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)`。',
        html: shadowBox('shadow-inner'),
      },
      {
        heading: 'shadow-none',
        copy: '`box-shadow: none`。叠在 `shadow-lg` 上会清掉投影。',
        html: shadowBox('shadow-lg shadow-none', 'none'),
      },
    ],
    combo: {
      copy: '同一组：`shadow-sm`、`shadow`、`shadow-md`、`shadow-lg`。',
      html: [
        `<div class="${DEMO_STAGE} p-sm rounded-md flex flex-wrap gap-4">`,
        `  <div class="w-24 h-12 bg-white shadow-sm flex items-center justify-center text-xs">sm</div>`,
        `  <div class="w-24 h-12 bg-white shadow flex items-center justify-center text-xs">shadow</div>`,
        `  <div class="w-24 h-12 bg-white shadow-md flex items-center justify-center text-xs">md</div>`,
        `  <div class="w-24 h-12 bg-white shadow-lg flex items-center justify-center text-xs">lg</div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:shadow-none`；桌面 `pc:shadow-lg`。',
      html: shadowBox('m:shadow-none pc:shadow-lg', 'm / pc'),
    },
    stateNote:
      'Amis Box Shadow 做了 `hover:` / `focus:` / `active:` / `disabled:` / `group-hover:`，见 [辅助类-状态样式](/style/state)。本页活示例核默认态。',
  })
}

function opacityBox(cls, label = cls) {
  return typeStage([
    `<div class="w-16 h-16 ${DEMO_FILL} ${cls} flex items-center justify-center text-xs">${label}</div>`,
  ])
}

function opacityExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'opacity-0',
        copy: '`opacity: 0`。盒子还占位，只是全透明。',
        html: opacityBox('opacity-0'),
      },
      {
        heading: 'opacity-5',
        copy: 'Amis 多出来的档：`0.05`。',
        html: opacityBox('opacity-5'),
      },
      {
        heading: 'opacity-25',
        copy: '`opacity: 0.25`。',
        html: opacityBox('opacity-25'),
      },
      {
        heading: 'opacity-50',
        copy: '`opacity: 0.5`。禁用态优先 schema `disabled`，不要只靠这一条。',
        html: opacityBox('opacity-50'),
      },
      {
        heading: 'opacity-75',
        copy: '`opacity: 0.75`。',
        html: opacityBox('opacity-75'),
      },
      {
        heading: 'opacity-95',
        copy: 'Amis 多出来的档：`0.95`。',
        html: opacityBox('opacity-95'),
      },
      {
        heading: 'opacity-100',
        copy: '`opacity: 1`。',
        html: opacityBox('opacity-100'),
      },
    ],
    combo: {
      copy: '同一组：`opacity-25`、`opacity-50`、`opacity-75`、`opacity-100`。',
      html: [
        `<div class="${DEMO_STAGE} p-sm rounded-md flex flex-wrap gap-3">`,
        `  <div class="w-16 h-16 ${DEMO_FILL} opacity-25 flex items-center justify-center text-xs">25</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} opacity-50 flex items-center justify-center text-xs">50</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} opacity-75 flex items-center justify-center text-xs">75</div>`,
        `  <div class="w-16 h-16 ${DEMO_FILL} opacity-100 flex items-center justify-center text-xs">100</div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:opacity-50`；桌面 `pc:opacity-100`。',
      html: opacityBox('m:opacity-50 pc:opacity-100', 'm / pc'),
    },
  })
}

function textDecorationExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'underline',
        copy: 'Amis 用简写 `text-decoration: underline`（不是 `text-decoration-line`）。',
        html: typeP('underline'),
      },
      {
        heading: 'line-through',
        copy: '`text-decoration: line-through`。',
        html: typeP('line-through'),
      },
      {
        heading: 'no-underline',
        copy: '`text-decoration: none`。叠在 `underline` 上会盖掉线。',
        html: typeP('underline no-underline', 'underline + no-underline'),
      },
    ],
    combo: {
      copy: '同一组：`underline`、`line-through`、`no-underline`。Amis 没有 `overline`。',
      html: [
        '<div class="space-y-2">',
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="underline">underline</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="line-through">line-through</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="no-underline">no-underline</p></div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:no-underline`；桌面 `pc:underline`。',
      html: typeP('m:no-underline pc:underline', 'm:no-underline pc:underline'),
    },
  })
}

function textTransformExtra() {
  return typeExtra({
    samples: [
      {
        heading: 'uppercase',
        copy: '`text-transform: uppercase`。中文无效果。',
        html: typeP('uppercase', 'uppercase Demo'),
      },
      {
        heading: 'lowercase',
        copy: '`text-transform: lowercase`。',
        html: typeP('lowercase', 'LOWERCASE Demo'),
      },
      {
        heading: 'capitalize',
        copy: '`text-transform: capitalize`。每个词首字母大写。',
        html: typeP('capitalize', 'capitalize demo text'),
      },
      {
        heading: 'normal-case',
        copy: '`text-transform: none`。盖掉变换。',
        html: typeP('uppercase normal-case', 'uppercase + normal-case'),
      },
    ],
    combo: {
      copy: '同一组：`uppercase`、`lowercase`、`capitalize`。',
      html: [
        '<div class="space-y-2">',
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="uppercase">uppercase demo</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="lowercase">LOWERCASE DEMO</p></div>`,
        `  <div class="${DEMO_STAGE} p-sm rounded-md"><p class="capitalize">capitalize demo</p></div>`,
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:normal-case`；桌面 `pc:uppercase`。',
      html: typeP('m:normal-case pc:uppercase', 'm:normal-case pc:uppercase'),
    },
  })
}

function verticalAlignExtra() {
  const row = (cls, label) =>
    typeStage([
      `<span class="inline-block h-8 w-8 ${DEMO_FILL} rounded-md"></span>`,
      `<span class="${cls}">${label}</span>`,
    ])
  return typeExtra({
    samples: [
      {
        heading: 'align-baseline',
        copy: '`vertical-align: baseline`。跟旁边黄盒子的文字基线对齐。',
        html: row('align-baseline', 'baseline'),
      },
      {
        heading: 'align-top',
        copy: '`vertical-align: top`。',
        html: row('align-top', 'top'),
      },
      {
        heading: 'align-middle',
        copy: '`vertical-align: middle`。',
        html: row('align-middle', 'middle'),
      },
      {
        heading: 'align-bottom',
        copy: '`vertical-align: bottom`。',
        html: row('align-bottom', 'bottom'),
      },
      {
        heading: 'align-text-top',
        copy: '`vertical-align: text-top`。',
        html: row('align-text-top', 'text-top'),
      },
      {
        heading: 'align-text-bottom',
        copy: '`vertical-align: text-bottom`。',
        html: row('align-text-bottom', 'text-bottom'),
      },
    ],
    combo: {
      copy: '同一行：`align-top`、`align-middle`、`align-bottom`。',
      html: typeStage([
        `<span class="inline-block h-8 w-8 ${DEMO_FILL} rounded-md"></span>`,
        '<span class="align-top">top</span>',
        '<span class="align-middle">middle</span>',
        '<span class="align-bottom">bottom</span>',
      ]),
    },
    responsive: {
      copy: '窄屏 `m:align-top`；桌面 `pc:align-bottom`。',
      html: row('m:align-top pc:align-bottom', 'm / pc'),
    },
  })
}

function whitespaceExtra() {
  const nowrap = (cls) => [
    `<div class="${DEMO_STAGE} p-sm rounded-md w-24 overflow-hidden">`,
    `  <p class="${cls}">这一行不会折这一行不会折</p>`,
    '</div>',
  ]
  const pre = (cls) =>
    typeStage([
      `<p class="${cls}">一行&nbsp;&nbsp;两个空格&#10;换行还在</p>`,
    ])
  return typeExtra({
    samples: [
      {
        heading: 'white-space-normal',
        copy: 'Amis 类名是 `white-space-*`（中间有连字符），不是 Tailwind 的 `whitespace-*`。`white-space: normal`，空格折叠、自动折行。',
        html: nowrap('white-space-normal'),
      },
      {
        heading: 'white-space-nowrap',
        copy: '`white-space: nowrap`。不折行，舞台 `w-24` + `overflow-hidden` 会裁掉。',
        html: nowrap('white-space-nowrap'),
      },
      {
        heading: 'white-space-pre',
        copy: '`white-space: pre`。保留空格和换行，不自动折。',
        html: pre('white-space-pre'),
      },
      {
        heading: 'white-space-pre-line',
        copy: '`white-space: pre-line`。保留换行，空格仍折叠。',
        html: pre('white-space-pre-line'),
      },
      {
        heading: 'white-space-pre-wrap',
        copy: '`white-space: pre-wrap`。保留空格和换行，必要时折行。',
        html: pre('white-space-pre-wrap'),
      },
    ],
    combo: {
      copy: '同一组：`white-space-nowrap`、`white-space-pre`。',
      html: [
        '<div class="flex flex-wrap gap-4 items-start">',
        ...nowrap('white-space-nowrap').map((l) => `  ${l}`),
        ...pre('white-space-pre').map((l) => `  ${l}`),
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:white-space-normal` 会折行；桌面 `pc:white-space-nowrap` 不折。',
      html: nowrap('m:white-space-normal pc:white-space-nowrap'),
    },
  })
}

function wordBreakExtra() {
  const word = 'supercalifragilisticexpialidocious'
  const box = (cls) => [
    `<div class="${DEMO_STAGE} p-sm rounded-md w-24">`,
    `  <p class="${cls}">${word}</p>`,
    '</div>',
  ]
  return typeExtra({
    samples: [
      {
        heading: 'break-normal',
        copy: '`overflow-wrap: normal; word-break: normal`。长单词不拆，撑出盒子。',
        html: box('break-normal'),
      },
      {
        heading: 'break-words',
        copy: '`overflow-wrap: break-word`。实在放不下才拆。',
        html: box('break-words'),
      },
      {
        heading: 'break-all',
        copy: '`word-break: break-all`。任意字符都可拆。',
        html: box('break-all'),
      },
    ],
    combo: {
      copy: '同一组：`break-normal`、`break-words`、`break-all`。',
      html: [
        '<div class="flex flex-wrap gap-4 items-start">',
        ...box('break-normal').map((l) => `  ${l}`),
        ...box('break-words').map((l) => `  ${l}`),
        ...box('break-all').map((l) => `  ${l}`),
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:break-all`；桌面 `pc:break-normal`。',
      html: box('m:break-all pc:break-normal'),
    },
  })
}

function textOverflowExtra() {
  const long = '这段文字很长很长很长很长，超出就被截掉'
  const box = (cls) => [
    `<div class="${DEMO_STAGE} p-sm rounded-md w-40">`,
    `  <p class="${cls}">${long}</p>`,
    '</div>',
  ]
  return typeExtra({
    samples: [
      {
        heading: 'truncate',
        copy: '`overflow: hidden; text-overflow: ellipsis; white-space: nowrap`。一条类搞定单行省略。',
        html: box('truncate'),
      },
      {
        heading: 'overflow-ellipsis',
        copy: 'Amis 类名是 `overflow-ellipsis`，只设 `text-overflow: ellipsis`。还要自己配 `overflow-hidden` 和 `white-space-nowrap`。',
        html: box('overflow-hidden overflow-ellipsis white-space-nowrap'),
      },
      {
        heading: 'overflow-clip',
        copy: 'Amis 类名是 `overflow-clip`（不是 `text-clip`）：`text-overflow: clip`，超出直接裁，没有省略号。',
        html: box('overflow-hidden overflow-clip white-space-nowrap'),
      },
    ],
    combo: {
      copy: '同一组：`truncate`、`overflow-ellipsis`、`overflow-clip`。',
      html: [
        '<div class="space-y-2">',
        ...box('truncate').map((l) => `  ${l}`),
        ...box('overflow-hidden overflow-ellipsis white-space-nowrap').map((l) => `  ${l}`),
        ...box('overflow-hidden overflow-clip white-space-nowrap').map((l) => `  ${l}`),
        '</div>',
      ],
    },
    responsive: {
      copy: '窄屏 `m:overflow-clip`；桌面 `pc:truncate`。',
      html: box('overflow-hidden white-space-nowrap m:overflow-clip pc:truncate'),
    },
  })
}

function justifyContentChip(fill, label) {
  return `<div class="w-16 h-16 shrink-0 ${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function justifyContentStage(justifyClass, indent = '') {
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200']
  return [
    `<div class="flex ${justifyClass} w-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    ...[1, 2, 3].map((n, i) => `  ${justifyContentChip(fills[i], String(n))}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function justifyContentExtra() {
  return [
    '## justify-start',
    '',
    '`justify-content: flex-start`。舞台 `flex w-80`，内宽 304px。三枚 `w-16` 各 64px，合计 192px，剩余 112px 全在右边。left 8 / 72 / 136。',
    '',
    displaySchema(justifyContentStage('justify-start')),
    '',
    '## justify-end',
    '',
    '`justify-content: flex-end`。剩余挤到左边。left 120 / 184 / 248。',
    '',
    displaySchema(justifyContentStage('justify-end')),
    '',
    '## justify-center',
    '',
    '`justify-content: center`。两边各摊 56px。left 64 / 128 / 192。',
    '',
    displaySchema(justifyContentStage('justify-center')),
    '',
    '## justify-between',
    '',
    '`justify-content: space-between`。首尾贴边，中间两缝均分 112px = 各 56px。left 8 / 128 / 248。',
    '',
    displaySchema(justifyContentStage('justify-between')),
    '',
    '## justify-around',
    '',
    '`justify-content: space-around`。每枚左右等分剩余：两端各 112/6 ≈ 18.67px，中间缝 37.33px。left 约 27 / 128 / 229。',
    '',
    displaySchema(justifyContentStage('justify-around')),
    '',
    '## justify-evenly',
    '',
    '`justify-content: space-evenly`。四段空隙均分 112/4 = 28px。left 36 / 128 / 220。',
    '',
    displaySchema(justifyContentStage('justify-evenly')),
    '',
    '## 组合',
    '',
    '同一组三枚：start、end、center、between、around、evenly。',
    '',
    displaySchema([
      '<div class="flex flex-wrap gap-4 items-start">',
      ...justifyContentStage('justify-start', '  '),
      ...justifyContentStage('justify-end', '  '),
      ...justifyContentStage('justify-center', '  '),
      ...justifyContentStage('justify-between', '  '),
      ...justifyContentStage('justify-around', '  '),
      ...justifyContentStage('justify-evenly', '  '),
      '</div>',
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:justify-start` 靠左；桌面（≥768px）`pc:justify-end` 靠右，第一枚 left 120px。',
    '',
    displaySchema(justifyContentStage('m:justify-start pc:justify-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。交叉轴见 [Align Items](/style/box-alignment/align-items)；格子内水平对齐见 [Justify Items](/style/box-alignment/justify-items)。',
  ].join('\n')
}

function boxChip(fill, label, extra = 'w-16 h-16') {
  return `<div class="${extra} shrink-0 ${fill} flex items-center justify-center text-sm rounded-md">${label}</div>`
}

function comboWrap(stages) {
  return displaySchema(['<div class="flex flex-wrap gap-4 items-start">', ...stages, '</div>'])
}

function justifyItemsStage(cls, stretch = false, indent = '') {
  const size = stretch ? 'h-16' : 'w-16 h-16'
  return [
    `<div class="grid grid-cols-2 ${cls} w-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  ${boxChip('bg-blue-200', '1', size)}`,
    `  ${boxChip(DEMO_FILL, '2', size)}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function justifyItemsExtra() {
  return [
    '## justify-items-auto',
    '',
    '`justify-items: auto`。Grid 里等同默认 stretch（计算值 `normal`）：舞台 `grid-cols-2 w-80`，内宽 304px，每格 152px。两枚被拉满，宽 152，left 8 / 160。',
    '',
    displaySchema(justifyItemsStage('justify-items-auto', true)),
    '',
    '## justify-items-start',
    '',
    '`justify-items: start`。格子钉死 `w-16` = 64px，靠格左。left 8 / 160。',
    '',
    displaySchema(justifyItemsStage('justify-items-start')),
    '',
    '## justify-items-end',
    '',
    '`justify-items: end`。靠格右。left 96 / 248。',
    '',
    displaySchema(justifyItemsStage('justify-items-end')),
    '',
    '## justify-items-center',
    '',
    '`justify-items: center`。格内水平居中。left 52 / 204。',
    '',
    displaySchema(justifyItemsStage('justify-items-center')),
    '',
    '## justify-items-stretch',
    '',
    '`justify-items: stretch`。与 auto 一样拉满格宽 152px。left 8 / 160。',
    '',
    displaySchema(justifyItemsStage('justify-items-stretch', true)),
    '',
    '## 组合',
    '',
    '同一组两枚：auto、start、end、center、stretch。',
    '',
    comboWrap([
      ...justifyItemsStage('justify-items-auto', true, '  '),
      ...justifyItemsStage('justify-items-start', false, '  '),
      ...justifyItemsStage('justify-items-end', false, '  '),
      ...justifyItemsStage('justify-items-center', false, '  '),
      ...justifyItemsStage('justify-items-stretch', true, '  '),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:justify-items-start` 靠格左；桌面（≥768px）`pc:justify-items-end` 靠格右，第一枚 left 96px。',
    '',
    displaySchema(justifyItemsStage('m:justify-items-start pc:justify-items-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。单格覆盖见 [Justify Self](/style/box-alignment/justify-self)；主轴分布见 [Justify Content](/style/box-alignment/justify-content)。',
  ].join('\n')
}

function justifySelfStage(selfClass, stretch = false, indent = '') {
  const size = stretch ? 'h-16' : 'w-16 h-16'
  return [
    `<div class="grid grid-cols-2 w-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  ${boxChip('bg-blue-200', '1', `${selfClass} ${size}`)}`,
    `  ${boxChip(DEMO_FILL, '2', 'h-16')}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function justifySelfExtra() {
  return [
    '## justify-self-auto',
    '',
    '`justify-self: auto`。跟父级默认 stretch：第一枚宽 152px，left 8。第二枚未写 self，同样拉满。',
    '',
    displaySchema(justifySelfStage('justify-self-auto', true)),
    '',
    '## justify-self-start',
    '',
    '`justify-self: start`。只改第一枚，钉死 64px 靠格左，left 8。第二枚仍 stretch 152px。',
    '',
    displaySchema(justifySelfStage('justify-self-start')),
    '',
    '## justify-self-end',
    '',
    '`justify-self: end`。第一枚靠格右，left 96。',
    '',
    displaySchema(justifySelfStage('justify-self-end')),
    '',
    '## justify-self-center',
    '',
    '`justify-self: center`。第一枚格内居中，left 52。',
    '',
    displaySchema(justifySelfStage('justify-self-center')),
    '',
    '## justify-self-stretch',
    '',
    '`justify-self: stretch`。第一枚拉满格宽 152px，left 8。',
    '',
    displaySchema(justifySelfStage('justify-self-stretch', true)),
    '',
    '## 组合',
    '',
    '同一组：第一枚分别 auto / start / end / center / stretch，第二枚保持默认。',
    '',
    comboWrap([
      ...justifySelfStage('justify-self-auto', true, '  '),
      ...justifySelfStage('justify-self-start', false, '  '),
      ...justifySelfStage('justify-self-end', false, '  '),
      ...justifySelfStage('justify-self-center', false, '  '),
      ...justifySelfStage('justify-self-stretch', true, '  '),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏第一枚 `m:justify-self-start` 靠左；桌面（≥768px）`pc:justify-self-end` 靠右，left 96px。',
    '',
    displaySchema(justifySelfStage('m:justify-self-start pc:justify-self-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。整列格子见 [Justify Items](/style/box-alignment/justify-items)。',
  ].join('\n')
}

function alignContentStage(cls, indent = '') {
  return [
    `<div class="flex flex-wrap ${cls} w-80 h-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  ${boxChip('bg-blue-200', '1', 'w-full h-16')}`,
    `  ${boxChip(DEMO_FILL, '2', 'w-full h-16')}`,
    `  ${boxChip('bg-green-200', '3', 'w-full h-16')}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function alignContentExtra() {
  return [
    '## content-start',
    '',
    '`align-content: flex-start`。舞台 `flex flex-wrap h-80 w-80`，内高 304px。三枚 `h-16` 各 64px，合计 192px，剩余 112px 全在下边。top 8 / 72 / 136。',
    '',
    displaySchema(alignContentStage('content-start')),
    '',
    '## content-end',
    '',
    '`align-content: flex-end`。剩余挤到上边。top 120 / 184 / 248。',
    '',
    displaySchema(alignContentStage('content-end')),
    '',
    '## content-center',
    '',
    '`align-content: center`。上下各摊 56px。top 64 / 128 / 192。',
    '',
    displaySchema(alignContentStage('content-center')),
    '',
    '## content-between',
    '',
    '`align-content: space-between`。首尾贴边，中间两缝各 56px。top 8 / 128 / 248。',
    '',
    displaySchema(alignContentStage('content-between')),
    '',
    '## content-around',
    '',
    '`align-content: space-around`。两端各 112/6 ≈ 18.67px，中间缝 37.33px。top 约 27 / 128 / 229。',
    '',
    displaySchema(alignContentStage('content-around')),
    '',
    '## content-evenly',
    '',
    '`align-content: space-evenly`。四段空隙均分 28px。top 36 / 128 / 220。',
    '',
    displaySchema(alignContentStage('content-evenly')),
    '',
    '## 组合',
    '',
    '同一组三枚：start、end、center、between、around、evenly。',
    '',
    comboWrap([
      ...alignContentStage('content-start', '  '),
      ...alignContentStage('content-end', '  '),
      ...alignContentStage('content-center', '  '),
      ...alignContentStage('content-between', '  '),
      ...alignContentStage('content-around', '  '),
      ...alignContentStage('content-evenly', '  '),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:content-start` 靠上；桌面（≥768px）`pc:content-end` 靠下，第一枚 top 120px。',
    '',
    displaySchema(alignContentStage('m:content-start pc:content-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。Amis 没有 `content-stretch`。单行交叉轴见 [Align Items](/style/box-alignment/align-items)。',
  ].join('\n')
}

function alignItemsStage(cls, stretch = false, indent = '') {
  const size = stretch ? 'w-16' : 'w-16 h-16'
  return [
    `<div class="flex ${cls} w-80 h-32 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  ${boxChip('bg-blue-200', '1', size)}`,
    `  ${boxChip(DEMO_FILL, '2', size)}`,
    `  ${boxChip('bg-green-200', '3', size)}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function alignItemsBaselineStage(indent = '') {
  return [
    `<div class="flex items-baseline w-80 h-32 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  <div class="text-xs bg-blue-200 p-sm rounded-md">xs</div>`,
    `  <div class="text-2xl ${DEMO_FILL} p-sm rounded-md">2xl</div>`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function alignItemsExtra() {
  return [
    '## items-start',
    '',
    '`align-items: flex-start`。舞台 `flex h-32 w-80`，内高 112px。三枚 `h-16` = 64px 贴顶。top 8。',
    '',
    displaySchema(alignItemsStage('items-start')),
    '',
    '## items-end',
    '',
    '`align-items: flex-end`。贴底。top 56。',
    '',
    displaySchema(alignItemsStage('items-end')),
    '',
    '## items-center',
    '',
    '`align-items: center`。交叉轴居中。top 32。',
    '',
    displaySchema(alignItemsStage('items-center')),
    '',
    '## items-baseline',
    '',
    '`align-items: baseline`。不同字号的文字基线对齐：`text-xs` 与 `text-2xl` 坐在同一条线上。',
    '',
    displaySchema(alignItemsBaselineStage()),
    '',
    '## items-stretch',
    '',
    '`align-items: stretch`。不写高度时拉满交叉轴，高 112px，top 8。',
    '',
    displaySchema(alignItemsStage('items-stretch', true)),
    '',
    '## 组合',
    '',
    '同一组：start、end、center、baseline、stretch。',
    '',
    comboWrap([
      ...alignItemsStage('items-start', false, '  '),
      ...alignItemsStage('items-end', false, '  '),
      ...alignItemsStage('items-center', false, '  '),
      ...alignItemsBaselineStage('  '),
      ...alignItemsStage('items-stretch', true, '  '),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:items-start` 贴顶；桌面（≥768px）`pc:items-end` 贴底，top 56px。',
    '',
    displaySchema(alignItemsStage('m:items-start pc:items-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。单枚覆盖见 [Align Self](/style/box-alignment/align-self)；多行分布见 [Align Content](/style/box-alignment/align-content)。',
  ].join('\n')
}

function alignSelfStage(selfClass, stretch = false, indent = '') {
  const size = stretch ? 'w-16' : 'w-16 h-16'
  return [
    `<div class="flex items-stretch w-80 h-32 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  ${boxChip('bg-blue-200', '1', `${selfClass} ${size}`)}`,
    `  ${boxChip(DEMO_FILL, '2', 'w-16')}`,
    `  ${boxChip('bg-green-200', '3', 'w-16')}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function alignSelfExtra() {
  return [
    '## self-auto',
    '',
    '`align-self: auto`。跟父级 `items-stretch`：第一枚高 112px，top 8。后两枚未写 self，同样拉满。',
    '',
    displaySchema(alignSelfStage('self-auto', true)),
    '',
    '## self-start',
    '',
    '`align-self: flex-start`。只改第一枚，钉死 64px 贴顶，top 8。',
    '',
    displaySchema(alignSelfStage('self-start')),
    '',
    '## self-end',
    '',
    '`align-self: flex-end`。第一枚贴底，top 56。',
    '',
    displaySchema(alignSelfStage('self-end')),
    '',
    '## self-center',
    '',
    '`align-self: center`。第一枚交叉轴居中，top 32。',
    '',
    displaySchema(alignSelfStage('self-center')),
    '',
    '## self-stretch',
    '',
    '`align-self: stretch`。第一枚拉满 112px，top 8。',
    '',
    displaySchema(alignSelfStage('self-stretch', true)),
    '',
    '## 组合',
    '',
    '同一组：第一枚分别 auto / start / end / center / stretch。',
    '',
    comboWrap([
      ...alignSelfStage('self-auto', true, '  '),
      ...alignSelfStage('self-start', false, '  '),
      ...alignSelfStage('self-end', false, '  '),
      ...alignSelfStage('self-center', false, '  '),
      ...alignSelfStage('self-stretch', true, '  '),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏第一枚 `m:self-start` 贴顶；桌面（≥768px）`pc:self-end` 贴底，top 56px。',
    '',
    displaySchema(alignSelfStage('m:self-start pc:self-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。Amis 没有 `self-baseline`。整行交叉轴见 [Align Items](/style/box-alignment/align-items)。',
  ].join('\n')
}

function placeContentStage(cls, stretch = false, indent = '') {
  const size = stretch ? 'w-32' : 'w-32 h-32'
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200', 'bg-blue-200']
  return [
    `<div class="flex flex-wrap ${cls} w-80 h-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    ...[1, 2, 3, 4].map((n, i) => `  ${boxChip(fills[i], String(n), size)}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function placeContentExtra() {
  return [
    '## place-content-start',
    '',
    '`place-content: start`。同时设交叉轴和主轴。舞台 `flex flex-wrap w-80 h-80`，四枚 `w-32 h-32` = 128px，一行两枚（256px），每轴剩余 48px 全在右下。第一枚 left 8 top 8。',
    '',
    displaySchema(placeContentStage('place-content-start')),
    '',
    '## place-content-end',
    '',
    '`place-content: end`。团在右下。第一枚 left 56 top 56。',
    '',
    displaySchema(placeContentStage('place-content-end')),
    '',
    '## place-content-center',
    '',
    '`place-content: center`。两边各摊 24px。第一枚 left 32 top 32。',
    '',
    displaySchema(placeContentStage('place-content-center')),
    '',
    '## place-content-between',
    '',
    '`place-content: space-between`。首尾贴边。第一枚 left 8 top 8；对角 left 184 top 184。',
    '',
    displaySchema(placeContentStage('place-content-between')),
    '',
    '## place-content-around',
    '',
    '`place-content: space-around`。两端各 48/4 = 12px，中间缝 24px。第一枚 left 20 top 20。',
    '',
    displaySchema(placeContentStage('place-content-around')),
    '',
    '## place-content-evenly',
    '',
    '`place-content: space-evenly`。三段空隙均分 48/3 = 16px。第一枚 left 24 top 24。',
    '',
    displaySchema(placeContentStage('place-content-evenly')),
    '',
    '## place-content-stretch',
    '',
    '`place-content: stretch`。两行均分剩余高度：行高 128+24 = 152px。不钉高度的盒子被拉满 152px。',
    '',
    displaySchema(placeContentStage('place-content-stretch', true)),
    '',
    '## 组合',
    '',
    '同一组四枚：start、end、center、between、around、evenly、stretch。',
    '',
    comboWrap([
      ...placeContentStage('place-content-start', false, '  '),
      ...placeContentStage('place-content-end', false, '  '),
      ...placeContentStage('place-content-center', false, '  '),
      ...placeContentStage('place-content-between', false, '  '),
      ...placeContentStage('place-content-around', false, '  '),
      ...placeContentStage('place-content-evenly', false, '  '),
      ...placeContentStage('place-content-stretch', true, '  '),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:place-content-start` 靠左上；桌面（≥768px）`pc:place-content-end` 靠右下，第一枚 left 56px。',
    '',
    displaySchema(placeContentStage('m:place-content-start pc:place-content-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。拆开写见 [Align Content](/style/box-alignment/align-content) / [Justify Content](/style/box-alignment/justify-content)。',
  ].join('\n')
}

function placeItemsStage(cls, stretch = false, indent = '') {
  const size = stretch ? '' : 'w-16 h-16'
  const fills = ['bg-blue-200', DEMO_FILL, 'bg-green-200', 'bg-blue-200']
  return [
    `<div class="grid grid-cols-2 grid-rows-2 ${cls} w-80 h-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    ...[1, 2, 3, 4].map((n, i) => `  ${boxChip(fills[i], String(n), size || 'min-w-0')}`),
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function placeItemsExtra() {
  return [
    '## place-items-auto',
    '',
    '`place-items: auto`。Grid 里等同 stretch：舞台 `grid-cols-2 grid-rows-2 w-80 h-80`，每格 152×152。四枚被拉满，第一枚 left 8 top 8、宽高 152。',
    '',
    displaySchema(placeItemsStage('place-items-auto', true)),
    '',
    '## place-items-start',
    '',
    '`place-items: start`。格子钉死 64×64，靠格左上。第一枚 left 8 top 8。',
    '',
    displaySchema(placeItemsStage('place-items-start')),
    '',
    '## place-items-end',
    '',
    '`place-items: end`。靠格右下。第一枚 left 96 top 96。',
    '',
    displaySchema(placeItemsStage('place-items-end')),
    '',
    '## place-items-center',
    '',
    '`place-items: center`。格内居中。第一枚 left 52 top 52。',
    '',
    displaySchema(placeItemsStage('place-items-center')),
    '',
    '## place-items-stretch',
    '',
    '`place-items: stretch`。与 auto 一样拉满 152×152。第一枚 left 8 top 8。',
    '',
    displaySchema(placeItemsStage('place-items-stretch', true)),
    '',
    '## 组合',
    '',
    '同一组四枚：auto、start、end、center、stretch。',
    '',
    comboWrap([
      ...placeItemsStage('place-items-auto', true, '  '),
      ...placeItemsStage('place-items-start', false, '  '),
      ...placeItemsStage('place-items-end', false, '  '),
      ...placeItemsStage('place-items-center', false, '  '),
      ...placeItemsStage('place-items-stretch', true, '  '),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏 `m:place-items-start` 靠左上；桌面（≥768px）`pc:place-items-end` 靠右下，第一枚 left 96px。',
    '',
    displaySchema(placeItemsStage('m:place-items-start pc:place-items-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。单格覆盖见 [Place Self](/style/box-alignment/place-self)。',
  ].join('\n')
}

function placeSelfStage(selfClass, stretch = false, indent = '') {
  const size = stretch ? 'min-w-0' : 'w-16 h-16'
  return [
    `<div class="grid grid-cols-2 grid-rows-2 w-80 h-80 ${DEMO_STAGE} p-sm rounded-md shrink-0">`,
    `  ${boxChip('bg-blue-200', '1', `${selfClass} ${size}`)}`,
    `  ${boxChip(DEMO_FILL, '2', 'min-w-0')}`,
    `  ${boxChip('bg-green-200', '3', 'min-w-0')}`,
    `  ${boxChip('bg-blue-200', '4', 'min-w-0')}`,
    '</div>',
  ].map((line) => `${indent}${line}`)
}

function placeSelfExtra() {
  return [
    '## place-self-auto',
    '',
    '`place-self: auto`。跟父级默认 stretch：第一枚 152×152，left 8 top 8。其余三枚未写 self，同样拉满。',
    '',
    displaySchema(placeSelfStage('place-self-auto', true)),
    '',
    '## place-self-start',
    '',
    '`place-self: start`。只改第一枚，钉死 64×64 靠格左上，left 8 top 8。',
    '',
    displaySchema(placeSelfStage('place-self-start')),
    '',
    '## place-self-end',
    '',
    '`place-self: end`。第一枚靠格右下，left 96 top 96。',
    '',
    displaySchema(placeSelfStage('place-self-end')),
    '',
    '## place-self-center',
    '',
    '`place-self: center`。第一枚格内居中，left 52 top 52。',
    '',
    displaySchema(placeSelfStage('place-self-center')),
    '',
    '## place-self-stretch',
    '',
    '`place-self: stretch`。第一枚拉满 152×152，left 8 top 8。',
    '',
    displaySchema(placeSelfStage('place-self-stretch', true)),
    '',
    '## 组合',
    '',
    '同一组：第一枚分别 auto / start / end / center / stretch。',
    '',
    comboWrap([
      ...placeSelfStage('place-self-auto', true, '  '),
      ...placeSelfStage('place-self-start', false, '  '),
      ...placeSelfStage('place-self-end', false, '  '),
      ...placeSelfStage('place-self-center', false, '  '),
      ...placeSelfStage('place-self-stretch', true, '  '),
    ]),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。窄屏第一枚 `m:place-self-start` 靠左上；桌面（≥768px）`pc:place-self-end` 靠右下，left 96px。',
    '',
    displaySchema(placeSelfStage('m:place-self-start pc:place-self-end')),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。整表格子见 [Place Items](/style/box-alignment/place-items)。',
  ].join('\n')
}

function floatExtra() {
  return [
    '## 左浮',
    '',
    floatSchema('pc:float-left'),
    '',
    '## 右浮',
    '',
    floatSchema('pc:float-right'),
    '',
    '## 不浮动',
    '',
    floatSchema('pc:float-none'),
    '',
    '## 响应式设计',
    '',
    '支持通过添加设备前缀 `m:` 或者 `pc:` 来分别针对「手机端」或者「pc端」设置样式，更多说明请前往[「辅助类-响应式设计」](/style/responsive-design)。',
    '',
    floatSchema('pc:float-right'),
    '',
    '## 状态前缀',
    '',
    '本页与 Amis 一样：不支持[「状态前缀」](/style/state)。',
  ].join('\n')
}

const pages = [
  {
    title: 'Padding',
    slug: 'spacing/padding',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Padding：`p-*` / `px` / `py` / `pt` / `pr` / `pb` / `pl` 落在同一元素的 `padding-*`（Tailwind rem 档，不是 `--gap-xs`）。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。`p-none` / `p-18` 已补齐。',
    tableFirst: true,
    intro:
      '盒子内边距。档位是 Tailwind spacing（`p-4` = 1rem = 16px），不是 cxd `--gap-xs…xl`。`p-none` / `p-18` 是 Amis 多出来的档。`p` 四边、`px` / `py` 轴、`pt` / `pr` / `pb` / `pl` 单边。黄盒子套蓝芯，用计算 `padding-*` 对。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 padding 类打在内层黄盒子上。',
    rows: paddingRows,
    extra: paddingExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Margin',
    slug: 'spacing/margin',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Margin：`m-*` / `mx` / `my` / `mt` / `mr` / `mb` / `ml` 与负值 / `auto` 落在同一元素的 `margin-*`（Tailwind rem 档，不是 `--gap-xs`）。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。`m-none` / `m-18` 已补齐。',
    tableFirst: true,
    intro:
      '盒子外边距。档位是 Tailwind spacing（`m-4` = 1rem = 16px），不是 cxd `--gap-xs…xl`。负值加 `-` 前缀（`-m-4`）；`m-auto` / `mx-auto` 吃剩余空间。舞台 `p-6` = 24px，用黄盒子 left / top 和计算 `margin-*` 对。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 margin 类打在内层黄盒子上。',
    rows: marginRows,
    extra: marginExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Width',
    slug: 'sizing/width',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Width：`w-*` / `min-w-*` / `max-w-*` 落在同一元素的 `width` / `min-width` / `max-width`。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。`w-none` / `w-18` / `w-1x` 已对齐；`w-16` = 64px，`w-1/2` 在 `w-80` 舞台里 160px。',
    tableFirst: true,
    intro:
      '盒子有多宽。档位是 Tailwind spacing（`w-16` = 4rem = 64px）加上分数 / `full` / `screen` / `min` / `max`。`w-none` / `w-18` / `w-1x`（1em）是 Amis 多出来的。分数相对含块：舞台钉死 `w-80`（320px）时 `w-1/2` = 160px。**默认自适应**：page / form 已经吃满布局槽，不必先写 `w-full`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 width 类打在内层黄盒子上。',
    rows: widthRows,
    extra: widthExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Height',
    slug: 'sizing/height',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Height：`h-*` / `min-h-*` / `max-h-*` 落在同一元素的 `height` / `min-height` / `max-height`。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。`h-none` / `h-18` 已对齐；`max-h-none` 与 Amis 一样是 `max-height: 0`。',
    tableFirst: true,
    intro:
      '盒子有多高。档位与 Width 同一套 rem，加上分数 / `full` / `screen`。没有 `h-1x`。百分数相对含块：舞台钉死 `h-32`（128px）时 `h-1/2` = 64px、`h-full` = 128px。Amis `max-h-none` 是 `max-height: 0`（`$spacing` 的 none 是 0），不是 CSS `none`。作者 `className: h-full` 打在 schema 上时 `.vamis-node.h-full` 还会把内层根拉满。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 height 类打在内层黄盒子上。',
    rows: heightRows,
    extra: heightExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Space Between',
    slug: 'spacing/space-between',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Space Between：`space-x-*` / `space-y-*` 落在**后续兄弟**的 `margin-left` / `margin-top`（不是 Tailwind v4 的 `margin-inline-end`）。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。`space-x-6` 第二枚 margin-left 24px。',
    tableFirst: true,
    intro:
      '子项之间的缝，写在父级上。Amis 用后续兄弟选择器 `~` 给**第二个及以后**加 `margin-left`（横）或 `margin-top`（竖），第一枚是 0。不是 Tailwind v4 那种打在 `:not(:last-child)` 上的 `margin-inline-end`。档位与 Padding 同一套 rem，`space-x-none` / `space-x-18` 是 Amis 多出来的。`space-x-reverse` 把缝翻到另一侧。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 space 类打在内层 flex 上。',
    rows: spaceRows,
    extra: spaceBetweenExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Box Sizing',
    slug: 'layout/box-sizing',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis：左侧 `box-border` 128px，右侧 `box-content` 128 + padding 32 = 160px。`border-4` 未配 `border-solid` 时不画边、不占尺寸（Amis helper 同款）。本页不支持响应式 / 状态前缀。',
    tableFirst: true,
    intro:
      'Box Sizing 相关样式，主要区别在于设置宽高的时候，是否包含了 padding 和 border 的大小。',
    usage:
      '比如这个例子：左侧是 box-border 类型，整体高宽 128px。而右侧只是内容区域是 128px + 边框(2 * 4px) + padding （2 * 16px） 一共160px。',
    example: `type: tpl
inline: false
tpl: |
  <div class="flex space-x-6">
    <div class="box-border h-32 w-32 p-4 border-4 border-blue-400 bg-blue-200 rounded-md">
      <div class="h-full w-full bg-red-400"></div>
    </div>
    <div class="box-content h-32 w-32 p-4 border-4 border-blue-400 bg-blue-200 rounded-md">
      <div class="h-full w-full bg-red-400"></div>
    </div>
  </div>`,
    rows: [
      ['box-border', 'box-sizing: border-box'],
      ['box-content', 'box-sizing: content-box'],
    ],
    footer:
      '本页与 Amis 一样：不支持 `m:` / `pc:` 和状态前缀。其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Display',
    slug: 'layout/display',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Display：各 `display` 落在同一元素、同一计算值。独立样例覆盖 block / inline / flex / grid / contents / hidden / flow-root / table；table-* 组合钉列宽；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '改当前节点的 `display`。Vamis schema `className` 打在外层 `div.vamis-node`；要让子节点成为 flex/grid item，写容器的 `bodyClassName`，或像本页一样用 HTML 岛把 class 打在内层节点上。',
    rows: [
      ['block', 'display: block'],
      ['inline-block', 'display: inline-block'],
      ['inline', 'display: inline'],
      ['flex', 'display: flex'],
      ['inline-flex', 'display: inline-flex'],
      ['table', 'display: table'],
      ['table-cell', 'display: table-cell'],
      ['table-column', 'display: table-column'],
      ['table-column-group', 'display: table-column-group'],
      ['table-footer-group', 'display: table-footer-group'],
      ['table-header-group', 'display: table-header-group'],
      ['table-row-group', 'display: table-row-group'],
      ['table-row', 'display: table-row'],
      ['flow-root', 'display: flow-root'],
      ['grid', 'display: grid'],
      ['inline-grid', 'display: inline-grid'],
      ['contents', 'display: contents'],
      ['hidden', 'display: none'],
    ],
    extra: displayExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Floats',
    slug: 'layout/float',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Floats：`w-32 m-4` + `pc:float-left|right|none`，盒模型为 128px 宽、margin 1rem、≥768px 才 float。支持 `m:` / `pc:`，不支持状态前缀。',
    tableFirst: true,
    intro: '浮动相关样式。',
    rows: [
      ['float-right', 'float: right'],
      ['float-left', 'float: left'],
      ['float-none', 'float: none'],
    ],
    extra: floatExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Clear',
    slug: 'layout/clear',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Clear：`clear-left|right|both|none` 落在同一元素的 `clear`。四条独立样例 + 左右浮不同高组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro: '清掉前面的 float。当前盒子的上边缘不能挨着指定方向的浮动盒子，必须换到它下面。',
    rows: [
      ['clear-right', 'clear: right'],
      ['clear-left', 'clear: left'],
      ['clear-none', 'clear: none'],
      ['clear-both', 'clear: both'],
    ],
    extra: clearExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Overflow',
    slug: 'layout/overflow',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Overflow：12 条 `overflow` / `overflow-x|y` 落在同一元素、同一计算值。独立样例 + 横滚竖裁组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '内容超出时裁掉还是滚动。盒子钉 `h-16 w-48`（64×192），里面更大的色块用来看溢出。单轴只写 `overflow-x` / `overflow-y` 时，另一轴若仍是 `visible`，计算值会变成 `auto`（CSS 规定，Amis 同样）。',
    rows: [
      ['overflow-auto', 'overflow: auto'],
      ['overflow-hidden', 'overflow: hidden'],
      ['overflow-visible', 'overflow: visible'],
      ['overflow-scroll', 'overflow: scroll'],
      ['overflow-x-auto', 'overflow-x: auto'],
      ['overflow-y-auto', 'overflow-y: auto'],
      ['overflow-x-hidden', 'overflow-x: hidden'],
      ['overflow-y-hidden', 'overflow-y: hidden'],
      ['overflow-x-visible', 'overflow-x: visible'],
      ['overflow-y-visible', 'overflow-y: visible'],
      ['overflow-x-scroll', 'overflow-x: scroll'],
      ['overflow-y-scroll', 'overflow-y: scroll'],
    ],
    extra: overflowExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Position',
    slug: 'layout/position',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Position：`static` / `fixed` / `absolute` / `relative` / `sticky` 落在同一元素的 `position`。独立样例 + 相对含块四角组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '改当前节点的 `position`。偏移用 [Top / Right / Bottom / Left](/style/layout/top-right-bottom-left) 的 `top-0` / `right-2` 等。`absolute` 相对最近定位祖先；`fixed` 相对视口（祖先有 transform 时除外）；`sticky` 在滚动容器里吸顶。',
    rows: [
      ['static', 'position: static'],
      ['fixed', 'position: fixed'],
      ['absolute', 'position: absolute'],
      ['relative', 'position: relative'],
      ['sticky', 'position: sticky'],
    ],
    extra: positionExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Top / Right / Bottom / Left',
    slug: 'layout/top-right-bottom-left',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Top / Right / Bottom / Left：`top|right|bottom|left|inset|inset-x|inset-y` 落在同一元素、同一计算值。独立样例 + 含块边/角组合；档位与 Amis `$inset` 同表；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '写当前盒子的 `top` / `right` / `bottom` / `left`。要先有定位：`relative` / `absolute` / `fixed` / `sticky`（见 [Position](/style/layout/position)）。`inset` 四边一起；`inset-x` 左右，`inset-y` 上下。',
    rows: insetDocRows(),
    extra: insetExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Visibility',
    slug: 'layout/visibility',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Visibility：`visible` / `invisible` 落在同一元素的 `visibility`。独立样例 + 与 `hidden` 占位对比；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '显示与隐藏。`invisible` 仍占位；`hidden`（见 [Display](/style/layout/display)）才从布局拿走。组件显隐优先写 schema `visible` / `hidden`，不必先靠 class。',
    rows: [
      ['visible', 'visibility: visible'],
      ['invisible', 'visibility: hidden'],
    ],
    extra: visibilityExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Z-Index',
    slug: 'layout/z-index',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Z-Index：`z-0`…`z-50` / `z-auto` 落在同一元素的 `z-index`。独立样例 + 五卡叠层组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '叠层顺序。只对定位盒子生效（`relative` / `absolute` / `fixed` / `sticky`，见 [Position](/style/layout/position)）。数字越大越在上面；`auto` 低于任何正 z。浮层（dialog / drawer）有自己的默认 z，不必在页面节点上堆。',
    rows: [
      ['z-0', 'z-index: 0'],
      ['z-10', 'z-index: 10'],
      ['z-20', 'z-index: 20'],
      ['z-30', 'z-index: 30'],
      ['z-40', 'z-index: 40'],
      ['z-50', 'z-index: 50'],
      ['z-auto', 'z-index: auto'],
    ],
    extra: zIndexExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Flex Direction',
    slug: 'flex/direction',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Flex Direction：`flex-row` / `flex-row-reverse` / `flex-col` / `flex-col-reverse` 落在同一元素的 `flex-direction`。独立样例 + 四向组合；`m:` / `pc:`（含 reverse）已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '改主轴方向。要先有 `display: flex`（见 [Display](/style/layout/display)）。`flex-row` 从左到右；`flex-row-reverse` 从右到左；`flex-col` 从上到下；`flex-col-reverse` 从下到上。数字 1-2-3 是 DOM 顺序。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把方向类打在内层 flex 容器上。',
    rows: [
      ['flex-row', 'flex-direction: row'],
      ['flex-row-reverse', 'flex-direction: row-reverse'],
      ['flex-col', 'flex-direction: column'],
      ['flex-col-reverse', 'flex-direction: column-reverse'],
    ],
    extra: flexDirectionExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Flex Wrap',
    slug: 'flex/wrap',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Flex Wrap：`flex-wrap` / `flex-wrap-reverse` / `flex-nowrap` 落在同一元素的 `flex-wrap`。独立样例 + 三向组合；`m:` / `pc:`（含 reverse / nowrap）已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '控制主轴上子项是否换行。要先有 `display: flex`（见 [Display](/style/layout/display)）。`flex-nowrap` 单行（也是 CSS 默认）；`flex-wrap` 放不下就折到下一行；`flex-wrap-reverse` 折到上一行（交叉轴反向）。数字 1-5 是 DOM 顺序。舞台钉死 `w-56`（224px）。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把换行类打在内层 flex 容器上。',
    rows: [
      ['flex-wrap', 'flex-wrap: wrap'],
      ['flex-wrap-reverse', 'flex-wrap: wrap-reverse'],
      ['flex-nowrap', 'flex-wrap: nowrap'],
    ],
    extra: flexWrapExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Flex',
    slug: 'flex/flex',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Flex：`flex-1` / `flex-auto` / `flex-initial` / `flex-none` 落在同一元素的 `flex`。独立样例 + 四行组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '子项怎么吃剩余空间。要先有父级 `display: flex`（见 [Display](/style/layout/display)）。`flex-1` 从 0 起均分；`flex-auto` 从内容宽起再均分剩余；`flex-initial` 按内容、可缩不长（也是 CSS 默认）；`flex-none` 按内容、不缩不长。舞台钉死 `w-80`（320px）。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 flex 类打在子项上。',
    rows: [
      ['flex-1', 'flex: 1 1 0%'],
      ['flex-auto', 'flex: 1 1 auto'],
      ['flex-initial', 'flex: 0 1 auto'],
      ['flex-none', 'flex: none'],
    ],
    extra: flexFlexExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Flex Grow',
    slug: 'flex/grow',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Flex Grow：`flex-grow` / `flex-grow-0` 落在同一元素的 `flex-grow`。独立样例 + 三行组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '只改子项的 `flex-grow`，不改 shrink / basis。要先有父级 `display: flex`（见 [Display](/style/layout/display)）。`flex-grow` 为 1，从内容宽起吃剩余；`flex-grow-0` 为 0，不增长（也是 CSS 默认）。Amis 类名带 `flex-` 前缀，不是 Tailwind 的 `grow`。舞台钉死 `w-80`（320px）。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 grow 类打在子项上。',
    rows: [
      ['flex-grow', 'flex-grow: 1'],
      ['flex-grow-0', 'flex-grow: 0'],
    ],
    extra: flexGrowExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Flex Shrink',
    slug: 'flex/shrink',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Flex Shrink：`flex-shrink` / `flex-shrink-0` 落在同一元素的 `flex-shrink`。独立样例 + 三行组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '只改子项的 `flex-shrink`，不改 grow / basis。要先有父级 `display: flex`（见 [Display](/style/layout/display)）。`flex-shrink` 为 1，窄了就挤（也是 CSS 默认）；`flex-shrink-0` 为 0，不挤。Amis 类名带 `flex-` 前缀，不是 Tailwind 的 `shrink`。舞台钉死 `w-56`（224px），盒子 `w-32`（128px）故意放不下。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 shrink 类打在子项上。',
    rows: [
      ['flex-shrink', 'flex-shrink: 1'],
      ['flex-shrink-0', 'flex-shrink: 0'],
    ],
    extra: flexShrinkExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Flex Order',
    slug: 'flex/order',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Flex Order：`order-1`…`order-12` / `order-first` / `order-last` 落在同一元素的 `order`。独立样例 + 三行组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '只改子项的 `order`，不改 schema / DOM 顺序。要先有父级 `display: flex`（见 [Display](/style/layout/display)）。没写时是 CSS 默认 0；`order-1`…`order-12` 越大越靠后；`order-first` 为 -9999 拉到最前；`order-last` 为 9999 推到最后。同值仍按 DOM。Amis 没有 `order-none`（那是 Tailwind 的 0，helper 留作别名）。数字 1-3 是 DOM 顺序。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 order 类打在子项上。',
    rows: [
      ...Array.from({ length: 12 }, (_, i) => [`order-${i + 1}`, `order: ${i + 1}`]),
      ['order-first', 'order: -9999'],
      ['order-last', 'order: 9999'],
    ],
    extra: flexOrderExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Grid Template Columns',
    slug: 'grid/columns',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Grid Template Columns：`grid-cols-1`…`12` / `grid-cols-none` 落在同一元素的 `grid-template-columns`。独立样例 + 四行组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '父级先写 `display: grid`（见 [Display](/style/layout/display)），再用 `grid-cols-*` 定列数。公式是 `repeat(N, minmax(0, 1fr))`，列均分、能收到 0。`grid-cols-none` 清掉显式轨道。舞台钉死 `w-80`（320px）。`grid-cols-7` 与 Amis helper 一样写成 6 列。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把列类打在内层 grid 上。',
    rows: [
      ...[1, 2, 3, 4, 5, 6].map((n) => [
        `grid-cols-${n}`,
        `grid-template-columns: repeat(${n}, minmax(0, 1fr))`,
      ]),
      ['grid-cols-7', 'grid-template-columns: repeat(6, minmax(0, 1fr))'],
      ...[8, 9, 10, 11, 12].map((n) => [
        `grid-cols-${n}`,
        `grid-template-columns: repeat(${n}, minmax(0, 1fr))`,
      ]),
      ['grid-cols-none', 'grid-template-columns: none'],
    ],
    extra: gridColumnsExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Grid Column Start / End',
    slug: 'grid/column-start-end',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Grid Column Start / End：`col-span-*` / `col-start-*` / `col-end-*` 落在同一元素的 `grid-column` / `grid-column-start` / `grid-column-end`。独立样例 + 组合；`col-span-11` 与 Amis 一样是 `span 11 / span 1`；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '子项怎么占列、从哪条线起止。父级先写 `display: grid` 和列模板（见 [Grid Template Columns](/style/grid/columns)）。`col-span-*` 跨 N 列；`col-span-full` 从 1 到 -1 铺满；`col-start-*` / `col-end-*` 钉在网格线上（4 列网格的线是 1–5）。舞台钉死 `w-80` + `grid-cols-4`，每列 70px。`col-span-11` 与 Amis helper 一样写成 `span 11 / span 1`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把跨列类打在子项上。',
    rows: [
      ['col-auto', 'grid-column: auto'],
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [
        `col-span-${n}`,
        `grid-column: span ${n} / span ${n}`,
      ]),
      ['col-span-11', 'grid-column: span 11 / span 1'],
      ['col-span-12', 'grid-column: span 12 / span 12'],
      ['col-span-full', 'grid-column: 1 / -1'],
      ...Array.from({ length: 13 }, (_, i) => [
        `col-start-${i + 1}`,
        `grid-column-start: ${i + 1}`,
      ]),
      ['col-start-auto', 'grid-column-start: auto'],
      ...Array.from({ length: 13 }, (_, i) => [
        `col-end-${i + 1}`,
        `grid-column-end: ${i + 1}`,
      ]),
      ['col-end-auto', 'grid-column-end: auto'],
    ],
    extra: gridColumnStartEndExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Grid Template Rows',
    slug: 'grid/rows',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Grid Template Rows：`grid-rows-1`…`6` / `grid-rows-none` 落在同一元素的 `grid-template-rows`。独立样例 + 四列组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '父级先写 `display: grid`（见 [Display](/style/layout/display)），再用 `grid-rows-*` 定行数。公式是 `repeat(N, minmax(0, 1fr))`，行均分、能收到 0。`grid-rows-none` 清掉显式轨道。舞台钉死 `h-80`（320px）。Amis 只到 `grid-rows-6`，没有 7–12。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把行类打在内层 grid 上。',
    rows: [
      ...[1, 2, 3, 4, 5, 6].map((n) => [
        `grid-rows-${n}`,
        `grid-template-rows: repeat(${n}, minmax(0, 1fr))`,
      ]),
      ['grid-rows-none', 'grid-template-rows: none'],
    ],
    extra: gridRowsExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Grid Row Start / End',
    slug: 'grid/row-start-end',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Grid Row Start / End：`row-span-*` / `row-start-*` / `row-end-*` 落在同一元素的 `grid-row` / `grid-row-start` / `grid-row-end`。独立样例 + 组合；`row-span-11` 与 Amis 一样是 `span 11 / span 1`；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '子项怎么占行、从哪条线起止。父级先写 `display: grid` 和行模板（见 [Grid Template Rows](/style/grid/rows)）。`row-span-*` 跨 N 行；`row-span-full` 从 1 到 -1 铺满；`row-start-*` / `row-end-*` 钉在网格线上（4 行网格的线是 1–5）。舞台钉死 `h-80` + `grid-rows-4`，每行 70px。`row-span-11` 与 Amis helper 一样写成 `span 11 / span 1`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把跨行类打在子项上。',
    rows: [
      ['row-auto', 'grid-row: auto'],
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [
        `row-span-${n}`,
        `grid-row: span ${n} / span ${n}`,
      ]),
      ['row-span-11', 'grid-row: span 11 / span 1'],
      ['row-span-12', 'grid-row: span 12 / span 12'],
      ['row-span-full', 'grid-row: 1 / -1'],
      ...Array.from({ length: 13 }, (_, i) => [
        `row-start-${i + 1}`,
        `grid-row-start: ${i + 1}`,
      ]),
      ['row-start-auto', 'grid-row-start: auto'],
      ...Array.from({ length: 13 }, (_, i) => [
        `row-end-${i + 1}`,
        `grid-row-end: ${i + 1}`,
      ]),
      ['row-end-auto', 'grid-row-end: auto'],
    ],
    extra: gridRowStartEndExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Grid Auto Flow',
    slug: 'grid/auto-flow',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Grid Auto Flow：`grid-flow-row` / `col` / `row-dense` / `col-dense` 落在同一元素的 `grid-auto-flow`。独立样例 + 行列组合；`m:` / `pc:` 已进 helper，不支持状态前缀。Amis 没有 `grid-flow-dense`。',
    tableFirst: true,
    intro:
      '自动摆放怎么走。父级先写 `display: grid` 和列/行模板。`grid-flow-row` 先填行（默认）；`grid-flow-col` 先填列。带 `dense` 的会回头填空洞。舞台钉死 `w-80`（320px），三列时每列 96px。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 flow 类打在内层 grid 上。',
    rows: [
      ['grid-flow-row', 'grid-auto-flow: row'],
      ['grid-flow-col', 'grid-auto-flow: column'],
      ['grid-flow-row-dense', 'grid-auto-flow: row dense'],
      ['grid-flow-col-dense', 'grid-auto-flow: column dense'],
    ],
    extra: gridAutoFlowExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Grid Auto Columns',
    slug: 'grid/auto-columns',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Grid Auto Columns：`auto-cols-auto` / `min` / `max` / `fr` 落在同一元素的 `grid-auto-columns`。独立样例 + 四档组合；`m:` / `pc:` 已进 helper，不支持状态前缀。`auto-cols-fr` 三列均分 96px。',
    tableFirst: true,
    intro:
      '隐式列有多宽。父级先写 `display: grid` 和 `grid-flow-col`，不写列模板时多出来的列走 `grid-auto-columns`。`auto` 跟内容，有剩余会摊开；`min` / `max` 是内容下限 / 上限；`fr` 是 `minmax(0, 1fr)` 均分。舞台钉死 `w-80`（320px），`fr` 时每列 96px。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 auto-cols 类打在内层 grid 上。',
    rows: [
      ['auto-cols-auto', 'grid-auto-columns: auto'],
      ['auto-cols-min', 'grid-auto-columns: min-content'],
      ['auto-cols-max', 'grid-auto-columns: max-content'],
      ['auto-cols-fr', 'grid-auto-columns: minmax(0, 1fr)'],
    ],
    extra: gridAutoColumnsExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Grid Auto Rows',
    slug: 'grid/auto-rows',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Grid Auto Rows：`auto-rows-auto` / `min` / `max` / `fr` 落在同一元素的 `grid-auto-rows`。独立样例 + 四档组合；`m:` / `pc:` 已进 helper，不支持状态前缀。`auto-rows-fr` 三行均分 96px。',
    tableFirst: true,
    intro:
      '隐式行有多高。父级先写 `display: grid`，不写行模板时多出来的行走 `grid-auto-rows`。`auto` 跟内容，有剩余会摊开；`min` / `max` 是内容下限 / 上限；`fr` 是 `minmax(0, 1fr)` 均分。舞台钉死 `h-80`（320px），`fr` 时每行 96px。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 auto-rows 类打在内层 grid 上。',
    rows: [
      ['auto-rows-auto', 'grid-auto-rows: auto'],
      ['auto-rows-min', 'grid-auto-rows: min-content'],
      ['auto-rows-max', 'grid-auto-rows: max-content'],
      ['auto-rows-fr', 'grid-auto-rows: minmax(0, 1fr)'],
    ],
    extra: gridAutoRowsExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Gap',
    slug: 'grid/gap',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Gap：`gap-*` / `gap-x-*` / `gap-y-*` 落在同一元素的 `gap` / `column-gap` / `row-gap`（Tailwind spacing，不是 `--gap-xs`）。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。`gap-2` 缝 8px，`gap-6` 缝 24px。',
    tableFirst: true,
    intro:
      '格子之间的缝。写在 `display: grid` 或 `flex` 的容器上，不是子项 margin。`gap` 行列一起；`gap-x` 只列缝、`gap-y` 只行缝。档位是 Tailwind spacing（`gap-2` = 8px），不是 cxd `--gap-xs…xl`。舞台钉死 `w-80`（320px），两列时用相邻盒子的 left / top 对缝。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 gap 类打在内层 grid 上。',
    rows: gapRows,
    extra: gridGapExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Justify Content',
    slug: 'box-alignment/justify-content',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Justify Content：`justify-start` / `end` / `center` / `between` / `around` / `evenly` 落在同一元素的 `justify-content`（`flex-start` / `flex-end`，不是 Tailwind `start` / `end`）。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '主轴对齐。写在 `display: flex` 或 `grid` 的容器上，管这一排（或一列）怎么把剩余空间摊开。Amis 只有六档：`start` / `end` / `center` / `between` / `around` / `evenly`，值是 `flex-start` / `flex-end`，不是逻辑值 `start` / `end`。舞台钉死 `w-80`（320px），三枚 `w-16`（64px），用各枚 left 对剩余空间。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 justify 类打在内层 flex 上。',
    rows: [
      ['justify-start', 'justify-content: flex-start'],
      ['justify-end', 'justify-content: flex-end'],
      ['justify-center', 'justify-content: center'],
      ['justify-between', 'justify-content: space-between'],
      ['justify-around', 'justify-content: space-around'],
      ['justify-evenly', 'justify-content: space-evenly'],
    ],
    extra: justifyContentExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Justify Items',
    slug: 'box-alignment/justify-items',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Justify Items：`justify-items-auto` / `start` / `end` / `center` / `stretch` 落在同一元素的 `justify-items`。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。auto 与 stretch 格宽 152px。',
    tableFirst: true,
    intro:
      'Grid 单元格内水平对齐。写在 `display: grid` 的容器上，管每一格里的东西靠左还是拉满。Amis 五档：`auto` / `start` / `end` / `center` / `stretch`，值是逻辑 `start` / `end`。舞台钉死 `w-80`（320px）两列，每格 152px，用盒子 left / 宽对格。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 grid 上。',
    rows: [
      ['justify-items-auto', 'justify-items: auto'],
      ['justify-items-start', 'justify-items: start'],
      ['justify-items-end', 'justify-items: end'],
      ['justify-items-center', 'justify-items: center'],
      ['justify-items-stretch', 'justify-items: stretch'],
    ],
    extra: justifyItemsExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Justify Self',
    slug: 'box-alignment/justify-self',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Justify Self：`justify-self-auto` / `start` / `end` / `center` / `stretch` 落在同一子项的 `justify-self`。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。只改第一枚，第二枚保持 stretch。',
    tableFirst: true,
    intro:
      '单个 Grid 子项覆盖 `justify-items`。类打在子项上，不是容器。Amis 五档与 Justify Items 同值。舞台两列 `w-80`，只动第一枚的 left / 宽。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 self 类打在第一枚上。',
    rows: [
      ['justify-self-auto', 'justify-self: auto'],
      ['justify-self-start', 'justify-self: start'],
      ['justify-self-end', 'justify-self: end'],
      ['justify-self-center', 'justify-self: center'],
      ['justify-self-stretch', 'justify-self: stretch'],
    ],
    extra: justifySelfExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Align Content',
    slug: 'box-alignment/align-content',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Align Content：`content-start` / `end` / `center` / `between` / `around` / `evenly` 落在同一元素的 `align-content`（`flex-start` / `flex-end`）。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。Amis 没有 `content-stretch`。',
    tableFirst: true,
    intro:
      '多行 flex / grid 的交叉轴怎么摊剩余高度。写在容器上。Amis 六档，值是 `flex-start` / `flex-end`，没有 `content-stretch`。舞台钉死 `h-80`（320px），三枚 `h-16` 合计 192px，剩余 112px 用各枚 top 对。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 content 类打在内层 flex 上。',
    rows: [
      ['content-start', 'align-content: flex-start'],
      ['content-end', 'align-content: flex-end'],
      ['content-center', 'align-content: center'],
      ['content-between', 'align-content: space-between'],
      ['content-around', 'align-content: space-around'],
      ['content-evenly', 'align-content: space-evenly'],
    ],
    extra: alignContentExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Align Items',
    slug: 'box-alignment/align-items',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Align Items：`items-start` / `end` / `center` / `baseline` / `stretch` 落在同一元素的 `align-items`（`flex-start` / `flex-end`）。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。stretch 高 112px。',
    tableFirst: true,
    intro:
      '单行（或单列）交叉轴对齐。写在 `display: flex` 或 `grid` 的容器上。Amis 五档，值是 `flex-start` / `flex-end`。舞台钉死 `h-32`（128px），内高 112px，用各枚 top / 高对。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 items 类打在内层 flex 上。',
    rows: [
      ['items-start', 'align-items: flex-start'],
      ['items-end', 'align-items: flex-end'],
      ['items-center', 'align-items: center'],
      ['items-baseline', 'align-items: baseline'],
      ['items-stretch', 'align-items: stretch'],
    ],
    extra: alignItemsExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Align Self',
    slug: 'box-alignment/align-self',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Align Self：`self-auto` / `start` / `end` / `center` / `stretch` 落在同一子项的 `align-self`（`flex-start` / `flex-end`）。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。Amis 没有 `self-baseline`。',
    tableFirst: true,
    intro:
      '单个子项覆盖 `align-items`。类打在子项上。Amis 五档，没有 `self-baseline`。舞台 `flex items-stretch h-32`，只动第一枚的 top / 高。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 self 类打在第一枚上。',
    rows: [
      ['self-auto', 'align-self: auto'],
      ['self-start', 'align-self: flex-start'],
      ['self-end', 'align-self: flex-end'],
      ['self-center', 'align-self: center'],
      ['self-stretch', 'align-self: stretch'],
    ],
    extra: alignSelfExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Place Content',
    slug: 'box-alignment/place-content',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Place Content：`place-content-start` / `end` / `center` / `between` / `around` / `evenly` / `stretch` 落在同一元素的 `place-content`。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。around / evenly 已补齐。',
    tableFirst: true,
    intro:
      '同时设 `align-content` 与 `justify-content`。Amis 七档，值是逻辑 `start` / `end`（不是 flex-*）。舞台钉死 `w-80 h-80`（内 304×304），四枚 `w-32 h-32`（128×128）flex 换行成 2×2，每轴剩余 48px，用第一枚 left / top 对。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 place-content 类打在内层 flex 上。',
    rows: [
      ['place-content-center', 'place-content: center'],
      ['place-content-start', 'place-content: start'],
      ['place-content-end', 'place-content: end'],
      ['place-content-between', 'place-content: space-between'],
      ['place-content-around', 'place-content: space-around'],
      ['place-content-evenly', 'place-content: space-evenly'],
      ['place-content-stretch', 'place-content: stretch'],
    ],
    extra: placeContentExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Place Items',
    slug: 'box-alignment/place-items',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Place Items：`place-items-auto` / `start` / `end` / `center` / `stretch` 落在同一元素的 `place-items`。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。auto 已补齐，stretch 格 152×152。',
    tableFirst: true,
    intro:
      '同时设 `align-items` 与 `justify-items`。写在 grid 容器上，管每一格里的东西。Amis 五档含 `auto`。舞台钉死 `w-80 h-80` 四格各 152×152，用第一枚 left / top / 宽高对。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 place-items 类打在内层 grid 上。',
    rows: [
      ['place-items-auto', 'place-items: auto'],
      ['place-items-start', 'place-items: start'],
      ['place-items-end', 'place-items: end'],
      ['place-items-center', 'place-items: center'],
      ['place-items-stretch', 'place-items: stretch'],
    ],
    extra: placeItemsExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Place Self',
    slug: 'box-alignment/place-self',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Place Self：`place-self-auto` / `start` / `end` / `center` / `stretch` 落在同一子项的 `place-self`。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。只改第一枚。',
    tableFirst: true,
    intro:
      '单个子项同时改交叉轴和主轴，覆盖 `place-items`。类打在子项上。Amis 五档。舞台四格 `w-80 h-80`，只动第一枚的 left / top / 宽高。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把 place-self 类打在第一枚上。',
    rows: [
      ['place-self-auto', 'place-self: auto'],
      ['place-self-start', 'place-self: start'],
      ['place-self-end', 'place-self: end'],
      ['place-self-center', 'place-self: center'],
      ['place-self-stretch', 'place-self: stretch'],
    ],
    extra: placeSelfExtra(),
    footer:
      '其它 helper 见 [辅助类-响应式设计](/style/responsive-design)、[辅助类-状态样式](/style/state)。',
  },
  {
    title: 'Font Family',
    slug: 'typography/font-family',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Font Family：`font-sans` / `serif` / `mono` 落在同一元素的 `font-family`，字栈与 Amis helper 硬编码一致。独立样例 + 组合。本页与 Amis 一样没有 `m:` / `pc:`，不支持状态前缀。',
    tableFirst: true,
    intro:
      '用哪套字。三条类都是 Amis helper 硬编码栈，不是 `--font-sans` token。page / `.vamis-root` 默认走 `--fonts-base-family`（与 Amis 组件栈相同）；写了 `font-sans` 才换成 `ui-sans-serif, system-ui, …`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: fontFamilyRows,
    extra: fontFamilyExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Font Size',
    slug: 'typography/font-size',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Font Size：`text-*` 同时改 `font-size` 和 `line-height`。独立样例 + 组合；`m:` / `pc:` 已进 helper。字号按 Amis `--fontSize*`。',
    tableFirst: true,
    intro:
      '字号。Amis 的 `text-xs` / `text-sm` 都是 **12px**，`text-base` / `text-md` 是 **14px**，`text-lg` 是 **16px**，`text-xl` 是 **18px**；行高仍按 16 / 20 / 24 / 28 / 28 / 32px 档位。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: fontSizeRows,
    extra: fontSizeExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Font style',
    slug: 'typography/font-style',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Font Style：`italic` / `not-italic` 落在同一元素的 `font-style`。独立样例 + 组合；`m:` / `pc:` 已进 helper，不支持状态前缀。',
    tableFirst: true,
    intro:
      '斜体。两档。`not-italic` 用来盖掉 `italic`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: fontStyleRows,
    extra: fontStyleExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Font Weight',
    slug: 'typography/font-weight',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Font Weight：`font-thin`～`font-black` 落在同一元素的 `font-weight`。独立样例 + 组合；补 `extralight` / `extrabold` / `black` 与 `m:` / `pc:`。',
    tableFirst: true,
    intro:
      '字重。Amis 九档 100～900。系统中文黑体常常没有 thin / black 对应字形，计算 `font-weight` 仍是那个数字。标题常用 `font-semibold`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: fontWeightRows,
    extra: fontWeightExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Letter Spacing',
    slug: 'typography/letter-spacing',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Letter Spacing：`tracking-*` 落在同一元素的 `letter-spacing`。独立样例 + 组合；`m:` / `pc:` 已进 helper。`tracking-wide` 计算值是 `normal`（Amis 写成无效的 `0.025`）。',
    tableFirst: true,
    intro:
      '字距。em 相对字号：钉 `text-base`（16px）时 `tracking-tight` = **−0.4px**、`tracking-widest` = **1.6px**。Amis `tracking-wide` 写成 `0.025` 漏了单位，计算值是 **normal**；Vamis 写成 `normal` 盖掉 Tailwind 的 `0.025em`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: letterSpacingRows,
    extra: letterSpacingExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Line Height',
    slug: 'typography/line-height',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Line Height：`leading-*` 落在同一元素的 `line-height`。独立样例 + 组合；补 `leading-3`～`leading-10` 与 `m:` / `pc:`。',
    tableFirst: true,
    intro:
      '行高。相对档（`leading-none` = 1）跟字号走；绝对档（`leading-6` = 1.5rem = 24px）不跟字号走。钉 `text-base` 时 `leading-loose` = **32px**。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: lineHeightRows,
    extra: lineHeightExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'List Style Type',
    slug: 'typography/list-style-type',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis List Style：`list-none` / `disc` / `decimal` 改 `list-style-type`，`list-inside` / `outside` 改 `list-style-position`。独立样例 + 组合；`m:` / `pc:` 已进 helper。',
    tableFirst: true,
    intro:
      '列表标记。类打在 `<ul>` / `<ol>` 上，不是 `li`。外面圆点要留 `pl-5` 才看得到。`type: tpl` 里写 HTML 列表才会生效。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在列表上。',
    rows: listStyleRows,
    extra: listStyleExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Text Alignment',
    slug: 'typography/text-align',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Text Align：`text-left` / `center` / `right` / `justify` 落在同一元素的 `text-align`。独立样例 + 组合；`m:` / `pc:` 已进 helper。',
    tableFirst: true,
    intro:
      '文本对齐。四档。`text-justify` 两端对齐，最后一行仍靠左。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: textAlignRows,
    extra: textAlignExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Text Color',
    slug: 'typography/text-color',
    pct: 90,
    status: '已完成',
    reason: COLOR_REASON,
    tableFirst: true,
    intro:
      '优先用主题语义色（`text-primary` / `text-success` / `text-danger`）。调色盘与 Amis helper 同档 hex（`text-green-700` = `#047857`），SDK 也能用。`text-danger` 同时保留类名，并映射到 `text-destructive`。完整色阶（含 `text-light` / `text-dark`）逐档与 Amis 6.13.0 核对，差异见表尾「与 Amis 的差异」。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: paletteTextRows(),
    extra: textColorExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Text Decoration',
    slug: 'typography/text-decoration',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Text Decoration：`underline` / `line-through` / `no-underline` 用简写 `text-decoration`。独立样例 + 组合；`m:` / `pc:` 已进 helper。Amis 没有 `overline`。',
    tableFirst: true,
    intro:
      '下划线 / 删除线。Amis 用 `text-decoration` 简写，不是 Tailwind 的 `text-decoration-line`。没有 `overline`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: textDecorationRows,
    extra: textDecorationExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Text Transform',
    slug: 'typography/text-transform',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Text Transform：`uppercase` / `lowercase` / `capitalize` / `normal-case` 落在同一元素的 `text-transform`。独立样例 + 组合；`m:` / `pc:` 已进 helper。',
    tableFirst: true,
    intro:
      '大小写变换。中文无效果。`normal-case` 用来盖掉变换。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: textTransformRows,
    extra: textTransformExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Vertical Alignment',
    slug: 'typography/vertical-align',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Vertical Align：`align-*` 落在同一元素的 `vertical-align`。独立样例 + 组合；补 `align-text-top` / `align-text-bottom` 与 `m:` / `pc:`。',
    tableFirst: true,
    intro:
      '行内垂直对齐。旁边钉一枚 `h-8` 黄盒子当参照。只对 `inline` / `inline-block` / 表格单元格有效。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<span>` 上。',
    rows: verticalAlignRows,
    extra: verticalAlignExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Whitespace',
    slug: 'typography/whitespace',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Whitespace：类名是 `white-space-*`（中间有连字符）。独立样例 + 组合；`m:` / `pc:` 已进 helper。Tailwind `whitespace-*` 只当别名。',
    tableFirst: true,
    intro:
      '空白怎么折叠。Amis 类名是 `white-space-nowrap`，不是 Tailwind 的 `whitespace-nowrap`。`pre` 保留空格和换行；`pre-line` 只保留换行。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: whitespaceRows,
    extra: whitespaceExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Word Break',
    slug: 'typography/word-break',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Word Break：`break-normal` / `words` / `all` 落在同一元素的 `overflow-wrap` / `word-break`。独立样例 + 组合；`m:` / `pc:` 已进 helper。',
    tableFirst: true,
    intro:
      '长单词怎么断行。舞台钉死 `w-24`。`break-normal` 不拆、撑出盒子；`break-all` 任意字符都可拆。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: wordBreakRows,
    extra: wordBreakExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Background Color',
    slug: 'background/background-color',
    pct: 90,
    status: '已完成',
    reason: COLOR_REASON,
    tableFirst: true,
    intro:
      '背景色。优先用语义色 `bg-muted` / `bg-primary`（走 token）。调色盘如 `bg-blue-500` 与 Amis helper 同档 hex；每组调色盘另有 `-transparent` / `-current`（Amis `bg-colors-map` 的 `background` 简写）。`bg-none` 是 `background: none !important`。完整色阶与 Amis 6.13.0 核对，差异见表尾「与 Amis 的差异」。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层盒子上。',
    rows: paletteBgRows(),
    extra: backgroundColorExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Border Radius',
    slug: 'border/border-radius',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Border Radius：`rounded` = 4px、`rounded-md` = 6px，落在同一元素的 `border-radius`。独立样例 + 组合；`m:` / `pc:` 已进 helper。不支持状态前缀。',
    tableFirst: true,
    intro:
      '圆角档位是 Amis helper rem。`rounded`（无后缀）是 **4px**，和 `--radius` 水标同一档；`rounded-md` 是 **6px**，不是 token。组件默认圆角仍走 `--radius`；写了 helper 类才换成这一档。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层盒子上。',
    rows: radiusRows,
    extra: borderRadiusExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Border Width',
    slug: 'border/border-width',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Border Width：`border` = 1px、`border-4` = 4px，只设 width。独立样例 + 组合；补 `border-8` / `border-t-4` 与 `m:` / `pc:`。',
    tableFirst: true,
    intro:
      '边框宽度。Amis 这些类**不设** `border-style`。要看见线还得叠 `border-solid`（`.vamis-html` 里 Preflight 的 solid 被关掉了）。单边类只改那一条边。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层盒子上。',
    rows: borderWidthRows,
    extra: borderWidthExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Border Color',
    slug: 'border/border-color',
    pct: 90,
    status: '已完成',
    reason: COLOR_REASON,
    tableFirst: true,
    intro:
      '边框色。要看见线还得 `border` / `border-4` + `border-solid`。语义色走 token；调色盘与 Amis helper 同档 hex（含 `border-black` / `border-white` / `border-info` / `border-warning` / `border-light` / `border-dark`）。完整色阶与 Amis 6.13.0 核对，差异见表尾「与 Amis 的差异」。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层盒子上。',
    rows: paletteBorderRows(),
    extra: borderColorExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Border Style',
    slug: 'border/border-style',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Border Style：`border-solid` / `dashed` / `dotted` / `double` / `none` 落在同一元素的 `border-style`。独立样例 + 组合；补 `border-double` 与 `m:` / `pc:`。',
    tableFirst: true,
    intro:
      '线型。实线不是默认——要先写 `border-solid` 才画得出来。`double` 需要够宽（本页用 `border-8`）才看得出双线。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层盒子上。',
    rows: borderStyleRows,
    extra: borderStyleExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Box Shadow',
    slug: 'effect/box-shadow',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Box Shadow：`shadow` / `md` / `lg` 的层数和 alpha 与 helper 一致（不是 TW v4）。独立样例 + 组合；补 `shadow-xl` / `2xl` / `inner` 与 `m:` / `pc:`。Amis 做了 hover 矩阵。',
    tableFirst: true,
    intro:
      '投影。卡片不要默认加很重的阴影。Amis `shadow-lg` 第二层是 `-2px` / `0.05`，不是 Tailwind v4 的 `-4px` / `0.1`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层盒子上。',
    rows: shadowRows,
    extra: boxShadowExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Text Overflow',
    slug: 'typography/text-overflow',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Text Overflow：`truncate` / `overflow-ellipsis` / `overflow-clip` 落在同一元素的 `text-overflow`。独立样例 + 组合；`m:` / `pc:` 已进 helper。Amis 没有 `text-clip`。',
    tableFirst: true,
    intro:
      '单行超出怎么切。`truncate` 一条类搞定 hidden + nowrap + ellipsis。只要省略号时用 Amis 的 `overflow-ellipsis`（不是 `text-ellipsis`），并自己配 `overflow-hidden` 和 `white-space-nowrap`。裁切用 `overflow-clip`。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 `<p>` 上。',
    rows: textOverflowRows,
    extra: textOverflowExtra(),
    footer: TYPE_FOOTER,
  },
  {
    title: 'Opacity',
    slug: 'effect/opacity',
    pct: 90,
    status: '已完成',
    reason:
      '活示例对标 Amis Opacity：`opacity-0`…`100` 落在同一元素的 `opacity`。独立样例 + 组合；补 `opacity-5` / `10` / `20` / `30` / `40` / `60` / `70` / `80` / `90` / `95` 与 `m:` / `pc:`。不支持状态前缀。',
    tableFirst: true,
    intro:
      '透明度。禁用态优先 schema `disabled`，不要只靠 `opacity-50`。Amis 档位是 0/5/10/20/25… 不是每 5 一档全开。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层盒子上。',
    rows: opacityRows,
    extra: opacityExtra(),
    footer: TYPE_FOOTER,
  },
]

for (const page of pages) writePage(page)

function walkMd(dir, acc = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    const st = fs.statSync(full)
    if (st.isDirectory()) walkMd(full, acc)
    else if (name.endsWith('.md')) acc.push(full)
  }
  return acc
}

let handwritten = 0
for (const file of walkMd(outRoot)) {
  const raw = fs.readFileSync(file, 'utf8')
  if (raw.includes('generated by website/scripts/gen-style-helper-pages.mjs')) continue
  const next = attachHtmlSourceToMarkdown(raw)
  if (next !== raw) {
    fs.writeFileSync(file, next.endsWith('\n') ? next : `${next}\n`)
    handwritten += 1
  }
}

console.log(
  `wrote ${pages.length} style helper pages under website/src/style` +
    (handwritten ? ` (+ ${handwritten} handwritten tpl source)` : ''),
)
