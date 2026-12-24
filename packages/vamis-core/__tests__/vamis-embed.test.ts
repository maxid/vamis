import { describe, expect, it } from 'vitest'
import { resolveVamisEmbed, vamisEmbedInner } from '../src/utils/vamis-embed'

describe('vamis embed defaults', () => {
  it('reads schema field, then value, then name in data', () => {
    expect(
      vamisEmbedInner({
        schema: { type: 'tpl', tpl: 'vamis render' },
      }),
    ).toEqual({ type: 'tpl', tpl: 'vamis render' })
    expect(
      vamisEmbedInner({
        value: { type: 'tpl', tpl: 'from value' },
      }),
    ).toEqual({ type: 'tpl', tpl: 'from value' })
    expect(
      vamisEmbedInner({ name: 'vamis' }, { vamis: { type: 'tpl', tpl: 'from name' } }),
    ).toEqual({ type: 'tpl', tpl: 'from name' })
  })

  it('parses JSON string and overlays props as defaults that win', () => {
    expect(vamisEmbedInner({ value: '{"type":"tpl","tpl":"json"}' })).toEqual({
      type: 'tpl',
      tpl: 'json',
    })
    expect(vamisEmbedInner({ value: '{not json' })).toBeNull()
    expect(
      vamisEmbedInner({
        props: { tpl: 'vamis render' },
        value: { type: 'tpl' },
      }),
    ).toEqual({ type: 'tpl', tpl: 'vamis render' })
  })

  it('follows Amis getPropValue order: value > name > defaultValue > schema', () => {
    expect(
      vamisEmbedInner(
        { name: 'vamis', value: { type: 'tpl', tpl: 'value' }, schema: { type: 'tpl', tpl: 'schema' } },
        { vamis: { type: 'tpl', tpl: 'named' } },
      ),
    ).toEqual({ type: 'tpl', tpl: 'value' })
    expect(
      vamisEmbedInner(
        { name: 'a.b', schema: { type: 'tpl', tpl: 'fallback' } },
        { a: { b: { type: 'tpl', tpl: 'nested' } } },
      ),
    ).toEqual({ type: 'tpl', tpl: 'nested' })
    expect(
      vamisEmbedInner({ defaultValue: '{"type":"tpl","tpl":"default"}' }),
    ).toEqual({ type: 'tpl', tpl: 'default' })
  })

  it('reports parse diagnostics for invalid JSON and non-object values', () => {
    const invalid = resolveVamisEmbed({ name: 'conf', value: '{not json' })
    expect(invalid.inner).toBeNull()
    expect(invalid.invalid).toBe(true)
    expect(invalid.error).toBeTruthy()
    const primitive = resolveVamisEmbed({ value: '"hello"' })
    expect(primitive.inner).toBeNull()
    expect(primitive.invalid).toBe(true)
  })

  it('name wins over schema; missing name falls through', () => {
    expect(
      vamisEmbedInner(
        { name: 'vamis', schema: { type: 'tpl', tpl: 'schema' } },
        { vamis: { type: 'tpl', tpl: 'named' } },
      ),
    ).toEqual({ type: 'tpl', tpl: 'named' })
    expect(vamisEmbedInner({ name: 'vamis', schema: { type: 'tpl', tpl: 'schema' } })).toEqual({
      type: 'tpl',
      tpl: 'schema',
    })
  })
})
