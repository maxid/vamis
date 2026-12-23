import { describe, expect, it } from 'vitest'
import { amisEmbedInner, resolveAmisEmbed } from '../src/utils/amis-embed'

describe('amis embed defaults', () => {
  it('reads schema field, then value, then name in data', () => {
    expect(
      amisEmbedInner({
        schema: { type: 'tpl', tpl: 'amis render' },
      }),
    ).toEqual({ type: 'tpl', tpl: 'amis render' })
    expect(
      amisEmbedInner({
        value: { type: 'tpl', tpl: 'from value' },
      }),
    ).toEqual({ type: 'tpl', tpl: 'from value' })
    expect(
      amisEmbedInner({ name: 'amis' }, { amis: { type: 'tpl', tpl: 'from name' } }),
    ).toEqual({ type: 'tpl', tpl: 'from name' })
  })

  it('parses JSON string and overlays props as defaults that win', () => {
    expect(amisEmbedInner({ value: '{"type":"tpl","tpl":"json"}' })).toEqual({
      type: 'tpl',
      tpl: 'json',
    })
    expect(amisEmbedInner({ value: '{not json' })).toBeNull()
    expect(
      amisEmbedInner({
        props: { tpl: 'amis render' },
        value: { type: 'tpl' },
      }),
    ).toEqual({ type: 'tpl', tpl: 'amis render' })
  })

  it('follows Amis getPropValue order: value > name > defaultValue > schema', () => {
    expect(
      amisEmbedInner(
        { name: 'amis', value: { type: 'tpl', tpl: 'value' }, schema: { type: 'tpl', tpl: 'schema' } },
        { amis: { type: 'tpl', tpl: 'named' } },
      ),
    ).toEqual({ type: 'tpl', tpl: 'value' })
    expect(
      amisEmbedInner(
        { name: 'a.b', schema: { type: 'tpl', tpl: 'fallback' } },
        { a: { b: { type: 'tpl', tpl: 'nested' } } },
      ),
    ).toEqual({ type: 'tpl', tpl: 'nested' })
    expect(
      amisEmbedInner({ defaultValue: '{"type":"tpl","tpl":"default"}' }),
    ).toEqual({ type: 'tpl', tpl: 'default' })
  })

  it('reports parse diagnostics for invalid JSON and non-object values', () => {
    const invalid = resolveAmisEmbed({ name: 'conf', value: '{not json' })
    expect(invalid.inner).toBeNull()
    expect(invalid.invalid).toBe(true)
    expect(invalid.error).toBeTruthy()
    const primitive = resolveAmisEmbed({ value: '"hello"' })
    expect(primitive.inner).toBeNull()
    expect(primitive.invalid).toBe(true)
  })

  it('name wins over schema; missing name falls through', () => {
    expect(
      amisEmbedInner(
        { name: 'amis', schema: { type: 'tpl', tpl: 'schema' } },
        { amis: { type: 'tpl', tpl: 'named' } },
      ),
    ).toEqual({ type: 'tpl', tpl: 'named' })
    expect(amisEmbedInner({ name: 'amis', schema: { type: 'tpl', tpl: 'schema' } })).toEqual({
      type: 'tpl',
      tpl: 'schema',
    })
  })
})
