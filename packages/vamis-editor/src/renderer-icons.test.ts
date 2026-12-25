import { describe, expect, it } from 'vitest'
import { resolveRendererIconSvg } from './renderer-icons'

describe('renderer icon safety', () => {
  it('strips executable markup from custom toolbar SVG while preserving paths', () => {
    const safe = resolveRendererIconSvg('', '<svg viewBox="0 0 16 16"><script>alert(1)</script><path d="M2 2h12v12H2z" onclick="alert(1)"/><foreignObject><div>bad</div></foreignObject><a href="javascript:alert(1)">x</a></svg>')
    expect(safe).toContain('<path')
    expect(safe).not.toMatch(/script|foreignObject|onclick|javascript:/i)
  })
})

describe('static toolbar icons mapping', () => {
  it('resolves global-var, editor-code and editor-help from static imports without glob cache', () => {
    const globalVar = resolveRendererIconSvg('global-var')
    expect(globalVar).toContain('<svg')
    expect(globalVar).toContain('viewBox="0 0 1024 1024"')
    expect(globalVar.match(/<path\s+d="([^"]+)"/)?.[1]?.length || 0).toBeGreaterThan(100)

    const code = resolveRendererIconSvg('editor-code')
    expect(code).toContain('<svg')
    expect(code).toContain('viewBox="0 0 6 6"')

    const help = resolveRendererIconSvg('editor-help')
    expect(help).toContain('<svg')
    expect(help).toContain('viewBox="0 0 16 16"')

    expect(resolveRendererIconSvg('editor-renderer')).toContain('viewBox="0 0 6 6"')
    expect(resolveRendererIconSvg('editor-outline')).toContain('viewBox="0 0 6 6"')
  })
})
