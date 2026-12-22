import { describe, expect, it } from 'vitest'
import {
  PULL_REFRESH_PULL_DISTANCE,
  pullRefreshDisplayText,
  pullRefreshEase,
  pullRefreshEnabled,
  pullRefreshStatus,
  pullRefreshTexts,
  pullRefreshTouchDirection,
  resolvePullRefreshConfig,
} from '../src/utils/pull-refresh'

describe('pullRefresh config', () => {
  it('mirrors the Page defaultProps disabled switch', () => {
    expect(resolvePullRefreshConfig(undefined)).toEqual({ disabled: true })
    expect(resolvePullRefreshConfig(false)).toEqual({ disabled: true })
    expect(resolvePullRefreshConfig({})).toEqual({})
    expect(resolvePullRefreshConfig(true)).toEqual({})
    expect(resolvePullRefreshConfig({ disabled: false, pullingText: '继续下拉' })).toEqual({
      disabled: false,
      pullingText: '继续下拉',
    })
    expect(pullRefreshEnabled({ disabled: false }, false)).toBe(false)
    expect(pullRefreshEnabled(undefined, true)).toBe(false)
    expect(pullRefreshEnabled({ disabled: true }, true)).toBe(false)
    expect(pullRefreshEnabled({}, true)).toBe(true)
    expect(pullRefreshEnabled({ disabled: false }, true)).toBe(true)
  })
})

describe('pullRefresh gesture math', () => {
  it('eases distances exactly like Amis PullRefresh', () => {
    expect(pullRefreshEase(10)).toBe(10)
    expect(pullRefreshEase(PULL_REFRESH_PULL_DISTANCE)).toBe(28)
    expect(pullRefreshEase(30)).toBe(29)
    expect(pullRefreshEase(40)).toBe(34)
    expect(pullRefreshEase(55)).toBe(42)
    expect(pullRefreshEase(56)).toBe(42)
    expect(pullRefreshEase(100)).toBe(53)
  })

  it('derives status from distance and loading flag', () => {
    expect(pullRefreshStatus(0)).toBe('normal')
    expect(pullRefreshStatus(12)).toBe('pulling')
    expect(pullRefreshStatus(-12)).toBe('pulling')
    expect(pullRefreshStatus(28)).toBe('loosing')
    expect(pullRefreshStatus(-28)).toBe('loosing')
    expect(pullRefreshStatus(0, true)).toBe('loading')
    expect(pullRefreshStatus(28, true)).toBe('loading')
  })

  it('locks the touch direction only after more than 10px', () => {
    expect(pullRefreshTouchDirection(10, 10)).toBe('')
    expect(pullRefreshTouchDirection(12, 8)).toBe('horizontal')
    expect(pullRefreshTouchDirection(8, 12)).toBe('vertical')
    expect(pullRefreshTouchDirection(4, 4)).toBe('')
  })
})

describe('pullRefresh text', () => {
  const translate = (key: string) => `t:${key}`

  it('falls back to locale keys and honors contentText overrides', () => {
    const texts = pullRefreshTexts(
      { pullingText: '继续下拉', loosingText: '', loadingText: null },
      translate,
    )
    expect(texts).toEqual({
      normalText: 't:pullRefresh.normalText',
      pullingText: '继续下拉',
      loosingText: '',
      loadingText: 't:pullRefresh.loadingText',
      successText: 't:pullRefresh.successText',
      completedText: 't:pullRefresh.completedText',
    })
  })

  it('ignores top-level pullingText / loosingText like Amis 6.13.0', () => {
    const texts = pullRefreshTexts(undefined, translate)
    expect(texts.pullingText).toBe('t:pullRefresh.pullingText')
    expect(texts.loosingText).toBe('t:pullRefresh.loosingText')
  })

  it('prefers loading, then completed, then the status text', () => {
    const texts = pullRefreshTexts(
      {
        normalText: '',
        pullingText: '下拉即可刷新...',
        loosingText: '释放即可刷新...',
        loadingText: '加载中...',
        successText: '加载成功',
        completedText: '没有更多了',
      },
      translate,
    )
    expect(pullRefreshDisplayText({ status: 'pulling', texts })).toBe('下拉即可刷新...')
    expect(pullRefreshDisplayText({ status: 'loosing', texts })).toBe('释放即可刷新...')
    expect(pullRefreshDisplayText({ status: 'loading', texts })).toBe('加载中...')
    expect(pullRefreshDisplayText({ status: 'success', texts })).toBe('加载成功')
    expect(pullRefreshDisplayText({ status: 'pulling', loading: true, texts })).toBe('加载中...')
    expect(pullRefreshDisplayText({ status: 'pulling', completed: true, texts })).toBe('没有更多了')
    expect(pullRefreshDisplayText({ status: 'normal', texts })).toBe('')
  })
})
