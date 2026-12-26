import { describe, expect, it, vi } from 'vitest'
import { runAction, runActionWithOutcome, type ActionContext } from '../src/actions/run'
import { createVamisEvent } from '../src/actions/event'
import { makeTranslator } from '../src/locale'

const SECRET_PLAIN = 'CorePlainSecret!998877'

function makeCtx(envExtra: Record<string, unknown> = {}) {
  const notify = vi.fn()
  const env = {
    debug: true,
    fetcher: vi.fn(async () => ({ status: 0, msg: '', data: {} })),
    notify,
    jumpTo: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: makeTranslator(),
    ...envExtra,
  } as unknown as ActionContext['env']
  const event = createVamisEvent('click', { password: SECRET_PLAIN, normalText: 'visible-normal' })
  const ctx: ActionContext = {
    env,
    data: { password: SECRET_PLAIN, normalText: 'visible-normal' },
    event,
  }
  return { ctx, notify }
}

describe('run.ts 动作调试 console.debug 默认脱敏契约（§11.4 与 §9.5 脱敏口径补齐）', () => {
  it('debug:true 默认模式下 action args/data 与 action end event 的 console.debug 输出不含敏感键明文（默认脱敏为 [已脱敏]）', async () => {
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {})
    const groupSpy = vi.spyOn(console, 'group').mockImplementation(() => {})
    const groupEndSpy = vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
    try {
      const { ctx } = makeCtx()
      await runActionWithOutcome(
        {
          actionType: 'sequence',
          children: [
            { actionType: 'toast', args: { msg: '固定提示', password: '${password}' }, msg: '固定提示' },
          ],
        },
        ctx,
      )
      const serialized = JSON.stringify(debugSpy.mock.calls)
      expect(serialized).not.toContain(SECRET_PLAIN)
      expect(serialized).toContain('visible-normal')
      // 至少一处输出把 password 键替换为 [已脱敏]
      const hasMasked = debugSpy.mock.calls.some((call) => {
        const s = JSON.stringify(call)
        return s.includes(`"password":"[已脱敏]"`)
      })
      expect(hasMasked).toBe(true)
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('显式 env.rawDiagnosticDetail === true 时保留原文供受控审计', async () => {
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {})
    const groupSpy = vi.spyOn(console, 'group').mockImplementation(() => {})
    const groupEndSpy = vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
    try {
      const { ctx } = makeCtx({ rawDiagnosticDetail: true })
      await runAction({ actionType: 'toast', msg: 'ok' }, ctx)
      const serialized = JSON.stringify(debugSpy.mock.calls)
      expect(serialized).toContain(SECRET_PLAIN)
    } finally {
      vi.restoreAllMocks()
    }
  })
})
