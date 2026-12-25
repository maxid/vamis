import { describe, expect, it, vi } from 'vitest'
import { formatStyle, type CustomStyleClassName } from '@maxid-open/vamis-core'
import {
  buildThemeFieldPatch,
  normalizeThemeControlObject,
  readThemeFieldValue,
  themeStateOptions,
  writeThemeFieldValue,
} from './theme-css-keys'

describe('theme-css-keys state suffix and true nested delete', () => {
  const data = {
    themeCss: {
      bodyControlClassName: {
        'background:default': '#111111',
        'background:hover': '#22c55e',
        'boxShadow:default': '0px 8px 16px 0px rgba(0, 0, 0, 0.15)',
        legacyOnly: 'keep-me',
      },
    },
  }

  it('maps theme state options and defaults to 常规/悬浮/点击', () => {
    expect(themeStateOptions().slice(0, 3).map((o) => [o.label, o.value])).toEqual([
      ['常规', 'default'],
      ['悬浮', 'hover'],
      ['点击', 'active'],
    ])
    expect(themeStateOptions(['default', 'hover', 'active', 'focused', 'disabled']).map((o) => o.value)).toEqual([
      'default',
      'hover',
      'active',
      'focused',
      'disabled',
    ])
  })

  it('reads default with legacy fallback and non-default strictly by state key', () => {
    const legacy = { themeCss: { bodyControlClassName: { background: '#abcdef' } } }
    expect(readThemeFieldValue(legacy, 'themeCss.bodyControlClassName.background:default')).toBe('#abcdef')
    expect(readThemeFieldValue(legacy, 'themeCss.bodyControlClassName.background:hover')).toBeUndefined()
    expect(readThemeFieldValue(data, 'themeCss.bodyControlClassName.background:hover')).toBe('#22c55e')
  })

  it('deletes nested key via parent object patch without touching sibling keys', () => {
    const patch = buildThemeFieldPatch(data, 'themeCss.bodyControlClassName.boxShadow:default', undefined)
    expect(patch.path).toBe('themeCss.bodyControlClassName')
    const ctrl = patch.value as Record<string, unknown>
    expect('boxShadow:default' in ctrl).toBe(false)
    expect(ctrl['background:default']).toBe('#111111')
    expect(ctrl['background:hover']).toBe('#22c55e')
    expect(ctrl.legacyOnly).toBe('keep-me')
  })

  it('migrates legacy unsuffixed default on write so formatStyle never sees duplicate keys', () => {
    const legacy = {
      themeCss: {
        bodyControlClassName: { background: '#abcdef', 'color:default': '#333333' },
      },
    }
    const patch = buildThemeFieldPatch(legacy, 'themeCss.bodyControlClassName.background:default', '#ff0000')
    expect(patch.value).toEqual({ 'background:default': '#ff0000', 'color:default': '#333333' })
  })

  it('writes through host and compiles independent hover/default rules without __editorState', () => {
    let current: Record<string, unknown> = data
    const host = {
      setValue: vi.fn((path: string, value: unknown) => {
        expect(path).toBe('themeCss.bodyControlClassName')
        current = {
          ...current,
          themeCss: { bodyControlClassName: value as Record<string, unknown> },
        }
      }),
    }
    writeThemeFieldValue(host, current, 'themeCss.bodyControlClassName.background:hover', '#22c55e')
    writeThemeFieldValue(host, current, 'themeCss.bodyControlClassName.background:default', '#111111')
    const themeCss = current.themeCss as Record<string, Record<string, unknown>>
    const classes: CustomStyleClassName[] = [
      {
        key: 'bodyControlClassName',
        weights: {
          default: { suf: '.vamis-page__body' },
          hover: { suf: '.vamis-page__body', important: true },
          disabled: { suf: '.vamis-page__body.is-disabled', important: true },
        },
      },
    ]
    const css = formatStyle(themeCss, classes, 'u:test1').value
    expect(css).toContain('.bodyControlClassName-test1.vamis-page__body {')
    expect(css).toContain('.bodyControlClassName-test1.vamis-page__body:hover {')
    expect(JSON.stringify(current)).not.toContain('__editorState')
  })

  it('merges rapid writes against the same un-flushed data snapshot and resets on external snapshot change', () => {
    const snapshot = {
      themeCss: {
        bodyControlClassName: { 'color:default': '#111111', 'background:default': '#ffffff' },
      },
    }
    const calls: Array<[string, unknown]> = []
    const host = {
      setValue: (path: string, value: unknown) => {
        calls.push([path, value])
      },
    }
    writeThemeFieldValue(host, snapshot, 'themeCss.bodyControlClassName.border:default', { 'top-border-width': '2px' })
    writeThemeFieldValue(host, snapshot, 'themeCss.bodyControlClassName.boxShadow:default', '0px 1px 2px #000')
    writeThemeFieldValue(host, snapshot, 'themeCss.bodyControlClassName.background:default', undefined)
    expect(calls).toHaveLength(3)
    const last = calls[2][1] as Record<string, unknown>
    expect(last['color:default']).toBe('#111111')
    expect(last['border:default']).toEqual({ 'top-border-width': '2px' })
    expect(last['boxShadow:default']).toBe('0px 1px 2px #000')
    expect('background:default' in last).toBe(false)

    const external = {
      themeCss: { bodyControlClassName: { 'color:default': '#333333' } },
    }
    writeThemeFieldValue(host, external, 'themeCss.bodyControlClassName.radius:default', { 'top-left-border-radius': '4px' })
    expect(calls[3][1]).toEqual({
      'color:default': '#333333',
      'radius:default': { 'top-left-border-radius': '4px' },
    })

    writeThemeFieldValue(host, external, 'css', 'a { color: red; }')
    expect(calls[4]).toEqual(['css', 'a { color: red; }'])
  })

  it('normalizeThemeControlObject migrates plain style keys to :default and keeps :state keys', () => {
    expect(
      normalizeThemeControlObject({ background: '#111', 'background:hover': '#222', $$id: 'x' }),
    ).toEqual({ 'background:default': '#111', 'background:hover': '#222', $$id: 'x' })
  })
})
