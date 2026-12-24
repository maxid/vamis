import { describe, expect, it } from 'vitest'
import { resolveRendererIconSvg } from './renderer-icons'

describe('renderer icon safety', () => {
  it('strips executable markup from custom toolbar SVG while preserving paths', () => {
    const safe = resolveRendererIconSvg('', '<svg viewBox="0 0 16 16"><script>alert(1)</script><path d="M2 2h12v12H2z" onclick="alert(1)"/><foreignObject><div>bad</div></foreignObject><a href="javascript:alert(1)">x</a></svg>')
    expect(safe).toContain('<path')
    expect(safe).not.toMatch(/script|foreignObject|onclick|javascript:/i)
  })
})
