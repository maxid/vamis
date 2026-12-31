import { describe, expect, it } from 'vitest'
import {
  compileResourceCrud,
  ProCompileError,
  type ProCrudSpec,
  type ProOverlayPresentation,
  type ProResourceActionBinding,
} from '../src'

describe('SIG-04：ProResourceActionBinding.presentation 类型与运行时保护一致', () => {
  it('编译期类型只接受 ProOverlayPresentation（dialog / drawer）', () => {
    const p1: ProOverlayPresentation = 'drawer'
    const p2: ProResourceActionBinding = { url: '/x', presentation: p1 }
    const p3: ProResourceActionBinding = { url: '/x', presentation: 'dialog' }
    const p4: ProResourceActionBinding = { url: '/x' }

    // @ts-expect-error page presentation unsupported
    const badPage: ProResourceActionBinding = { url: '/x', presentation: 'page' }
    // @ts-expect-error inline presentation unsupported
    const badInline: ProResourceActionBinding = { url: '/x', presentation: 'inline' }

    expect(p1).toBe('drawer')
    expect(p2.presentation).toBe('drawer')
    expect(p3.presentation).toBe('dialog')
    expect(p4.presentation).toBeUndefined()
    expect(badPage).toBeTruthy()
    expect(badInline).toBeTruthy()
  })

  it('纯 JS 绕过 TS 类型传 page / inline 时运行时保护原样保留（抛 UNSUPPORTED_PATTERN 且路径不变）', () => {
    for (const action of ['create', 'update'] as const) {
      for (const pres of ['page', 'inline']) {
        const spec: ProCrudSpec = {
          resource: 'asset',
          fields: [{ name: 'code', label: '编码', type: 'input-text' }],
          actions: {
            list: { url: '/api/assets' },
            [action]: { url: '/api/assets', presentation: pres as never },
          },
        }
        let caught: unknown
        try {
          compileResourceCrud(spec)
        } catch (err) {
          caught = err
        }
        expect(caught).toBeInstanceOf(ProCompileError)
        expect((caught as ProCompileError).code).toBe('UNSUPPORTED_PATTERN')
        expect((caught as ProCompileError).path).toBe(`actions.${action}.presentation`)
      }
    }
  })
})
