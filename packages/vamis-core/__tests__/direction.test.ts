import { describe, expect, it } from 'vitest'
import {
  isRtlLocale,
  languageOfLocale,
  normalizeDirection,
  readElementDirection,
  resolveDirection,
} from '../src/direction'

describe('direction parsing and locale fallback', () => {
  it('normalizes only ltr / rtl and trims case', () => {
    expect(normalizeDirection(' RTL ')).toBe('rtl')
    expect(normalizeDirection('ltr')).toBe('ltr')
    expect(normalizeDirection('auto')).toBeUndefined()
    expect(normalizeDirection('')).toBeUndefined()
    expect(normalizeDirection(undefined)).toBeUndefined()
  })

  it('extracts the primary language tag from common locale spellings', () => {
    expect(languageOfLocale('zh-CN')).toBe('zh')
    expect(languageOfLocale('ar_EG')).toBe('ar')
    expect(languageOfLocale('FA-ir')).toBe('fa')
    expect(languageOfLocale('')).toBe('')
    expect(languageOfLocale(undefined)).toBe('')
  })

  it('recognizes RTL locales and ignores LTR locales', () => {
    for (const locale of ['ar', 'ar-EG', 'he_IL', 'fa-IR', 'ur-PK', 'ps', 'ug', 'yi']) {
      expect(isRtlLocale(locale), locale).toBe(true)
    }
    for (const locale of ['zh-CN', 'en-US', 'de-DE', 'ja-JP', 'ru-RU', undefined, '']) {
      expect(isRtlLocale(locale), String(locale)).toBe(false)
    }
  })

  it('explicit direction wins; auto falls back to locale, otherwise inherits (undefined)', () => {
    expect(resolveDirection('rtl', 'en-US')).toBe('rtl')
    expect(resolveDirection('ltr', 'ar-EG')).toBe('ltr')
    expect(resolveDirection('auto', 'ar')).toBe('rtl')
    expect(resolveDirection(undefined, 'he_IL')).toBe('rtl')
    expect(resolveDirection('auto', 'zh-CN')).toBeUndefined()
    expect(resolveDirection('bogus', 'en-US')).toBeUndefined()
  })

  it('readElementDirection is safe in a non-DOM environment', () => {
    expect(readElementDirection()).toBe('ltr')
  })
})

import { scrollEdges, textAlignForDirection } from '../src/direction'

describe('scrollEdges / textAlignForDirection', () => {
  it('normalizes LTR scrollLeft to start/end distances', () => {
    expect(scrollEdges({ scrollLeft: 0, scrollWidth: 1000, clientWidth: 400 }, 'ltr')).toEqual({ fromStart: 0, fromEnd: 600 })
    expect(scrollEdges({ scrollLeft: 250, scrollWidth: 1000, clientWidth: 400 }, 'ltr')).toEqual({ fromStart: 250, fromEnd: 350 })
    expect(scrollEdges({ scrollLeft: 0, scrollWidth: 300, clientWidth: 400 }, 'ltr')).toEqual({ fromStart: 0, fromEnd: 0 })
  })

  it('normalizes modern negative RTL scrollLeft and legacy positive RTL values', () => {
    expect(scrollEdges({ scrollLeft: 0, scrollWidth: 1000, clientWidth: 400 }, 'rtl')).toEqual({ fromStart: 0, fromEnd: 600 })
    expect(scrollEdges({ scrollLeft: -250, scrollWidth: 1000, clientWidth: 400 }, 'rtl')).toEqual({ fromStart: 250, fromEnd: 350 })
    expect(scrollEdges({ scrollLeft: -600, scrollWidth: 1000, clientWidth: 400 }, 'rtl')).toEqual({ fromStart: 600, fromEnd: 0 })
    // older WebKit: 0 at inline-start, positive toward inline-end
    expect(scrollEdges({ scrollLeft: 100, scrollWidth: 1000, clientWidth: 400 }, 'rtl')).toEqual({ fromStart: 500, fromEnd: 100 })
  })

  it('keeps LTR text align untouched and flips left/right + start/end only under RTL', () => {
    expect(textAlignForDirection('left', 'ltr')).toBe('left')
    expect(textAlignForDirection('right', 'ltr')).toBe('right')
    expect(textAlignForDirection('left', 'rtl')).toBe('right')
    expect(textAlignForDirection('right', 'rtl')).toBe('left')
    expect(textAlignForDirection('start', 'rtl')).toBe('end')
    expect(textAlignForDirection('center', 'rtl')).toBe('center')
    expect(textAlignForDirection('', 'rtl')).toBeUndefined()
    expect(textAlignForDirection(undefined, 'rtl')).toBeUndefined()
  })
})
