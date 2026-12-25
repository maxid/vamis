import { describe, expect, it } from 'vitest'
import {
  buildWrapperCustomStylePatch,
  cssEditorText,
  objectToCssString,
  parseCssDeclarations,
  wrapSelectorCss,
  wrapperSelectorText,
} from './css-code'

describe('css-code helpers (ED-NP1-12)', () => {
  it('converts legacy css JSON objects to readable CSS text and keeps strings unchanged', () => {
    const text = cssEditorText({ '.vamis-page__title': { color: '#1d4ed8', fontSize: '20px' } })
    expect(text).toContain('.vamis-page__title {')
    expect(text).toContain('color: #1d4ed8;')
    expect(cssEditorText('.a { color: red; }')).toBe('.a { color: red; }')
    expect(objectToCssString({ '@media (min-width: 600px)': {} })).toBe('')
  })

  it('parses safe CSS declarations and rejects XSS / import / expression or malformed syntax', () => {
    expect(parseCssDeclarations('color: rgb(1, 2, 3);\nbackground-image: url("a;b.png");')).toEqual({
      color: 'rgb(1, 2, 3)',
      'background-image': 'url("a;b.png")',
    })
    expect(parseCssDeclarations('color: red; </style><script>alert(1)</script>')).toBeUndefined()
    expect(parseCssDeclarations('@import url(https://evil.test/x.css);')).toBeUndefined()
    expect(parseCssDeclarations('width: expression(alert(1));')).toBeUndefined()
    expect(parseCssDeclarations('background: url(javascript:alert(1));')).toBeUndefined()
    expect(parseCssDeclarations('not a declaration')).toBeUndefined()
  })

  it('merges wrapperCustomStyle per selector and preserves sibling selector blocks', () => {
    const current = { root: { color: '#111' }, span: { fontSize: '12px' } }
    const next = buildWrapperCustomStylePatch(current, 'span', 'color: #ff0000;')!
    expect(next).toEqual({ root: { color: '#111' }, span: { color: '#ff0000' } })
    expect(wrapperSelectorText(next, 'span')).toContain('color: #ff0000;')
    const emptied = buildWrapperCustomStylePatch(next, 'span', '')!
    expect('span' in emptied).toBe(false)
    expect(emptied.root).toEqual({ color: '#111' })
  })

  it('wraps bare declarations with selector only when no braces exist', () => {
    expect(wrapSelectorCss('.x', 'color: red;')).toBe('.x {\ncolor: red;\n}')
    expect(wrapSelectorCss('.x', '.y { color: red; }')).toBe('.y { color: red; }')
    expect(wrapSelectorCss('', 'color: red;')).toBe('color: red;')
  })
})
