import { afterEach, describe, expect, it, vi } from 'vitest'
import { applySchemaEnv, schemaEnvIsMobile } from '../src/utils/schema-locale'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('applySchemaEnv（对齐 Amis envOverwrite）', () => {
  it('waives the whole tree when neither locale nor mobile is active', () => {
    const schema = { type: 'tpl', tpl: 'hi', mobile: { tpl: 'mobile' } }
    expect(applySchemaEnv(schema)).toBe(schema)
    expect(applySchemaEnv(schema, undefined, false)).toBe(schema)
  })

  it('merges mobile overrides deep in arrays and nested children', () => {
    const schema = {
      type: 'form',
      body: [
        {
          type: 'input-text',
          name: 'email',
          label: '邮箱',
          mobile: { name: 'phone', type: 'input-text', label: '电话' },
        },
        {
          type: 'flex',
          items: [
            { type: 'tpl', tpl: 'A', mobile: { tpl: 'A-mobile' } },
            { type: 'tpl', tpl: 'B' },
          ],
        },
      ],
    }
    const out = applySchemaEnv(schema, undefined, true)
    expect(out).not.toBe(schema)
    expect(schema.body[0]).toHaveProperty('mobile')
    const phone = out.body[0] as { type?: string; name?: string; label?: string }
    const flex = out.body[1] as { items?: unknown[] }
    expect(phone).toMatchObject({ type: 'input-text', name: 'phone', label: '电话' })
    expect(phone).not.toHaveProperty('mobile')
    expect(flex.items?.[0]).toEqual({ type: 'tpl', tpl: 'A-mobile' })
    expect(flex.items?.[1]).toEqual({ type: 'tpl', tpl: 'B' })
  })

  it('lets locale override win over mobile on the same node', () => {
    const schema = {
      type: 'tpl',
      tpl: 'zh',
      'en-US': { tpl: 'en' },
      mobile: { tpl: 'mobile' },
    }
    const out = applySchemaEnv(schema, 'en-US', true)
    expect(out.tpl).toBe('en')
    expect(out).not.toHaveProperty('en-US')
    expect(out).toHaveProperty('mobile')
    expect(applySchemaEnv(schema, 'en-US', false)).toMatchObject({ tpl: 'en' })
  })

  it('overrides children when mobile replaces a parent subtree', () => {
    const schema = {
      type: 'wrapper',
      body: [{ type: 'tpl', tpl: 'desktop child' }],
      mobile: { body: [{ type: 'tpl', tpl: 'mobile child' }] },
    }
    const out = applySchemaEnv(schema, undefined, true)
    expect(out.body).toEqual([{ type: 'tpl', tpl: 'mobile child' }])
    expect(out).not.toHaveProperty('mobile')
  })

  it('ignores malformed override values and keeps primitives', () => {
    const schema = { type: 'tpl', tpl: 'x', mobile: 'not-an-object', 'en-US': ['nope'] }
    expect(applySchemaEnv(schema, 'en-US', true)).toEqual({ type: 'tpl', tpl: 'x', mobile: 'not-an-object', 'en-US': ['nope'] })
  })
})

describe('schemaEnvIsMobile', () => {
  it('is false when matchMedia is unavailable', () => {
    vi.stubGlobal('window', {})
    expect(schemaEnvIsMobile()).toBe(false)
  })

  it('uses Amis max-width 768px matching', () => {
    vi.stubGlobal('window', { matchMedia: vi.fn(() => ({ matches: true })) })
    expect(schemaEnvIsMobile()).toBe(true)
    expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 768px)')
    vi.stubGlobal('window', { matchMedia: vi.fn(() => ({ matches: false })) })
    expect(schemaEnvIsMobile()).toBe(false)
  })
})
