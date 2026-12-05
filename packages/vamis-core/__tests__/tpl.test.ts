import { describe, expect, it } from 'vitest'
import { tplMaxLine, tplPlainText, tplWrapperIsInline, tplWrapperTag } from '../src/utils/tpl'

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
