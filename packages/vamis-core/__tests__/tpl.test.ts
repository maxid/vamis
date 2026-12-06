import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tplMaxLine, tplPlainPlaceholder, tplPlainText, tplPlainValue, tplWrapperIsInline, tplWrapperTag } from '../src/utils/tpl'

const here = dirname(fileURLToPath(import.meta.url))
const tplVue = readFileSync(join(here, '../../vamis/src/renderers/Tpl.vue'), 'utf8')

describe('tplMaxLine', () => {
  it('keeps positive integers and drops the rest', () => {
    expect(tplMaxLine({ maxLine: 2 })).toBe(2)
    expect(tplMaxLine({ maxLine: '3' })).toBe(3)
    expect(tplMaxLine({ maxLine: 0 })).toBe(0)
    expect(tplMaxLine({ maxLine: -1 })).toBe(0)
    expect(tplMaxLine({})).toBe(0)
  })
})

describe('tplPlainText', () => {
  it('strips tags for showNativeTitle', () => {
    expect(tplPlainText('<b>Hello</b> World')).toBe('Hello World')
    expect(tplPlainText('plain')).toBe('plain')
    expect(tplPlainText('')).toBe('')
  })
})

describe('tplPlainPlaceholder', () => {
  it('matches Amis PlainField empty: default -, author placeholder, skip tpl/html', () => {
    expect(tplPlainPlaceholder({ type: 'plain' }, undefined)).toBe('-')
    expect(tplPlainPlaceholder({ type: 'plain' }, '')).toBe('-')
    expect(tplPlainPlaceholder({ type: 'plain' }, null)).toBe('-')
    expect(tplPlainPlaceholder({ type: 'plain', placeholder: '空' }, '')).toBe('空')
    expect(tplPlainPlaceholder({ type: 'plain' }, 'a1')).toBeUndefined()
    expect(tplPlainPlaceholder({ type: 'tpl' }, '')).toBeUndefined()
    expect(tplPlainPlaceholder({ type: 'plain', tpl: '${a}' }, '')).toBeUndefined()
    expect(tplVue).toContain('tplPlainPlaceholder')
    expect(tplVue).toContain('tplPlainValue')
    expect(tplVue).toContain('text-muted')
  })
})

describe('tplPlainValue', () => {
  it('reads name via getPathValue, never falls back to the field name literal', () => {
    expect(tplPlainValue({ type: 'plain', name: 'a' }, {})).toBeUndefined()
    expect(tplPlainValue({ type: 'plain', name: 'a' }, { a: '' })).toBe('')
    expect(tplPlainValue({ type: 'plain', name: 'a' }, { a: 'a1' })).toBe('a1')
    expect(tplPlainValue({ type: 'plain', name: 'a', value: 'x' }, { a: 'a1' })).toBe('x')
    expect(tplPlainPlaceholder({ type: 'plain', name: 'a' }, tplPlainValue({ type: 'plain', name: 'a' }, {}))).toBe('-')
  })
})

describe('tplWrapperTag', () => {
  it('defaults to span, or div when inline is false', () => {
    expect(tplWrapperTag({})).toBe('span')
    expect(tplWrapperTag({ inline: false })).toBe('div')
  })

  it('keeps Amis wrapperComponent p and ignores unsafe tags', () => {
    expect(tplWrapperTag({ wrapperComponent: 'p' })).toBe('p')
    expect(tplWrapperTag({ wrapperComponent: 'P', inline: false })).toBe('p')
    expect(tplWrapperTag({ wrapperComponent: 'iframe' })).toBe('span')
    expect(tplWrapperTag({ wrapperComponent: 'script', inline: false })).toBe('div')
    expect(tplWrapperIsInline({ wrapperComponent: 'p' })).toBe(false)
    expect(tplWrapperIsInline({ type: 'tpl' })).toBe(true)
  })
})
