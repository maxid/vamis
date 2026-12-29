import { describe, expect, it } from 'vitest'
import {
  ProCompileError,
  normalizeProMenuStyle,
  normalizeProMotion,
  normalizeProProgressBar,
} from '../src'

function expectShellError(fn: () => unknown, path: string) {
  let caught: unknown
  try {
    fn()
  } catch (err) {
    caught = err
  }
  expect(caught, `expected ProCompileError for ${path}`).toBeInstanceOf(ProCompileError)
  expect((caught as ProCompileError).code).toBe('INVALID_SHELL_CONFIG')
  expect((caught as ProCompileError).path).toBe(path)
}

describe('pro-admin 壳配置纯校验与规范化', () => {
  it('progressBar 默认值与 true 简写', () => {
    expect(normalizeProProgressBar(undefined)).toEqual({
      enabled: false,
      height: 2,
      showSpinner: false,
      delayMs: 120,
      minVisibleMs: 200,
      scope: 'shell',
      includeApiUrls: [],
    })
    expect(normalizeProProgressBar(false)).toEqual(normalizeProProgressBar(undefined))
    const fromTrue = normalizeProProgressBar(true)
    expect(fromTrue.enabled).toBe(true)
    expect(fromTrue.height).toBe(2)
    expect(fromTrue.showSpinner).toBe(false)
    expect(fromTrue.scope).toBe('shell')
  })

  it('progressBar 合法自定义输出新对象，height 合法边界 1 与 4 与 3 通过', () => {
    const urls = ['/api/special']
    const out = normalizeProProgressBar({
      enabled: true,
      height: 3,
      showSpinner: true,
      delayMs: 0,
      minVisibleMs: 50,
      scope: 'viewport',
      includeApiUrls: urls,
    })
    expect(out).toEqual({
      enabled: true,
      height: 3,
      showSpinner: true,
      delayMs: 0,
      minVisibleMs: 50,
      scope: 'viewport',
      includeApiUrls: ['/api/special'],
    })
    expect(out.includeApiUrls).not.toBe(urls)
    expect(normalizeProProgressBar({ height: 1 }).height).toBe(1)
    expect(normalizeProProgressBar({ height: 4 }).height).toBe(4)
  })

  it('progressBar.height 非法值（0/5/2.5/字符串"2"等）抛 INVALID_SHELL_CONFIG 且 path 精确到 progressBar.height', () => {
    for (const bad of [0, 5, 2.5, '2', -1, Number.NaN, Number.POSITIVE_INFINITY, null, true]) {
      expectShellError(() => normalizeProProgressBar({ height: bad } as never), 'progressBar.height')
    }
    expectShellError(() => normalizeProProgressBar({ height: 0 }, 'admin.progressBar'), 'admin.progressBar.height')
  })

  it('progressBar 其它字段类型校验抛对应 path', () => {
    expectShellError(() => normalizeProProgressBar({ delayMs: -1 }), 'progressBar.delayMs')
    expectShellError(() => normalizeProProgressBar({ delayMs: '120' as never }), 'progressBar.delayMs')
    expectShellError(() => normalizeProProgressBar({ minVisibleMs: Number.NaN }), 'progressBar.minVisibleMs')
    expectShellError(() => normalizeProProgressBar({ showSpinner: 1 as never }), 'progressBar.showSpinner')
    expectShellError(() => normalizeProProgressBar({ scope: 'page' as never }), 'progressBar.scope')
    expectShellError(() => normalizeProProgressBar({ includeApiUrls: 'all' as never }), 'progressBar.includeApiUrls')
    expectShellError(() => normalizeProProgressBar({ includeApiUrls: [1] as never }), 'progressBar.includeApiUrls')
    expectShellError(() => normalizeProProgressBar('true' as never), 'progressBar')
  })

  it('motion 默认开启与 false 关闭', () => {
    const expectedDefault = {
      sidebar: true,
      submenu: true,
      flyout: true,
      page: false,
      durationMs: 280,
      collapseWidth: 64,
    }
    expect(normalizeProMotion(undefined)).toEqual(expectedDefault)
    expect(normalizeProMotion(true)).toEqual(expectedDefault)
    expect(normalizeProMotion(false)).toEqual({
      sidebar: false,
      submenu: false,
      flyout: false,
      page: false,
      durationMs: 280,
      collapseWidth: 64,
    })
  })

  it('motion durationMs/collapseWidth/page 范围与类型校验抛对应 path', () => {
    for (const bad of [99, 501, 280.5, '280']) {
      expectShellError(() => normalizeProMotion({ durationMs: bad as never }), 'motion.durationMs')
    }
    expect(normalizeProMotion({ durationMs: 100 }).durationMs).toBe(100)
    expect(normalizeProMotion({ durationMs: 500 }).durationMs).toBe(500)

    for (const bad of [47, 97, 64.5, '64']) {
      expectShellError(() => normalizeProMotion({ collapseWidth: bad as never }), 'motion.collapseWidth')
    }
    expect(normalizeProMotion({ collapseWidth: 48 }).collapseWidth).toBe(48)
    expect(normalizeProMotion({ collapseWidth: 96 }).collapseWidth).toBe(96)

    for (const bad of ['slide', 'none', 0, null]) {
      expectShellError(() => normalizeProMotion({ page: bad as never }), 'motion.page')
    }
    for (const ok of [true, false, 'fade', 'fade-slide'] as const) {
      expect(normalizeProMotion({ page: ok }).page).toBe(ok)
    }
  })

  it('motion sidebar 关闭时 submenu/flyout 默认随 sidebar 关闭，显式覆盖优先', () => {
    expect(normalizeProMotion({ sidebar: false })).toMatchObject({ sidebar: false, submenu: false, flyout: false })
    expect(normalizeProMotion({ sidebar: false, submenu: true })).toMatchObject({ sidebar: false, submenu: true, flyout: false })
  })

  it('menuStyle 只接受 solid/indicator，默认 solid，其它抛 INVALID_SHELL_CONFIG', () => {
    expect(normalizeProMenuStyle(undefined)).toBe('solid')
    expect(normalizeProMenuStyle('solid')).toBe('solid')
    expect(normalizeProMenuStyle('indicator')).toBe('indicator')
    for (const bad of ['weird', '', true, null, 0]) {
      expectShellError(() => normalizeProMenuStyle(bad), 'menuStyle')
    }
  })
})
