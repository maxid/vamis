import { describe, expect, it } from 'vitest'
import { pruneUnreachableMinWidth } from '../../../scripts/preview-css-prune.mjs'

describe('preview CSS unreachable min-width pruning', () => {
  it('removes desktop-only media blocks (px / rem) and keeps the rest byte-for-byte', () => {
    const css = [
      '.base{color:red}',
      '@media(min-width:768px){.pc\\:p-4{padding:1rem}}',
      '@media (min-width: 40rem){.sm\\:hidden{display:none}}',
      '@media(max-width:767px){.m\\:p-4{padding:1rem}}',
      '@media(min-width:375px){.at-frame{display:block}}',
      '.tail{color:blue}',
    ].join('')
    const result = pruneUnreachableMinWidth(css, 375)
    expect(result.css).toBe(
      [
        '.base{color:red}',
        '@media(max-width:767px){.m\\:p-4{padding:1rem}}',
        '@media(min-width:375px){.at-frame{display:block}}',
        '.tail{color:blue}',
      ].join(''),
    )
    expect(result.removedBlocks).toBe(2)
    expect(result.removedBytes).toBeGreaterThan(0)
  })

  it('prunes nested min-width blocks inside a kept media block', () => {
    const css = '@media(max-width:767px){.a{color:red}@media(min-width:768px){.b{color:blue}}.c{color:green}}'
    const result = pruneUnreachableMinWidth(css, 375)
    expect(result.css).toBe('@media(max-width:767px){.a{color:red}.c{color:green}}')
    expect(result.removedBlocks).toBe(1)
  })

  it('keeps media lists, negations and min-width 375 or lower', () => {
    const css = [
      '@media(min-width:768px),print{.print{display:block}}',
      '@media not screen and (min-width:768px){.not{display:block}}',
      '@media(min-width:375px) and (max-width:767px){.frame{display:block}}',
    ].join('')
    const result = pruneUnreachableMinWidth(css, 375)
    expect(result.css).toBe(css)
    expect(result.removedBlocks).toBe(0)
  })
})
