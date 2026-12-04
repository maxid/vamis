import { describe, expect, it, vi } from 'vitest'
import { createDefaultEnv } from '../src/env'
import {
  formIsModified,
  formPromptPageLeaveMessage,
  formValuesEqual,
} from '../src/utils/form-leave'

describe('form leave prompt', () => {
  it('ignores __ keys and treats missing keys as different', () => {
    expect(formValuesEqual({ a: 1, __super: 2 }, { a: 1, __prev: 3 })).toBe(true)
    expect(formValuesEqual({ a: 1 }, { a: 2 })).toBe(false)
    expect(formValuesEqual({ a: [1, { b: 'x' }] }, { a: [1, { b: 'x' }] })).toBe(true)
  })

  it('uses savedData once the form has been saved', () => {
    const pristine = { name: '' }
    const data = { name: 'vamis' }
    expect(formIsModified(data, pristine)).toBe(true)
    expect(formIsModified(data, pristine, { name: 'vamis' })).toBe(false)
    expect(formIsModified({ name: 'x' }, pristine, { name: 'vamis' })).toBe(true)
  })

  it('prefers promptPageLeaveMessage over the locale default', () => {
    const translate = vi.fn(() => '新的修改没有保存，确认要离开？')
    expect(formPromptPageLeaveMessage({}, translate)).toBe('新的修改没有保存，确认要离开？')
    expect(formPromptPageLeaveMessage({ promptPageLeaveMessage: '还没保存' }, translate)).toBe(
      '还没保存',
    )
  })

  it('wraps jumpTo with blockRouting unless the host supplies its own', async () => {
    const jumpTo = vi.fn()
    const confirm = vi.fn().mockResolvedValue(true)
    const env = createDefaultEnv({ jumpTo, confirm })
    const off = env.blockRouting?.(() => 'leave?')
    env.jumpTo('/next')
    expect(jumpTo).not.toHaveBeenCalled()
    await vi.waitFor(() => {
      expect(confirm).toHaveBeenCalledWith('leave?')
      expect(jumpTo).toHaveBeenCalledWith('/next', undefined)
    })
    off?.()
    confirm.mockClear()
    jumpTo.mockClear()
    env.jumpTo('/after')
    expect(confirm).not.toHaveBeenCalled()
    expect(jumpTo).toHaveBeenCalledWith('/after', undefined)
  })

  it('does not wrap jumpTo when the host owns blockRouting', () => {
    const jumpTo = vi.fn()
    const blockRouting = vi.fn(() => () => {})
    const env = createDefaultEnv({ jumpTo, blockRouting })
    env.jumpTo('/next')
    expect(jumpTo).toHaveBeenCalledWith('/next')
    expect(blockRouting).not.toHaveBeenCalled()
  })

  it('skips the leave confirm for blank jumps', () => {
    const jumpTo = vi.fn()
    const confirm = vi.fn()
    const env = createDefaultEnv({ jumpTo, confirm })
    env.blockRouting?.(() => 'leave?')
    env.jumpTo('https://example.com', { blank: true })
    expect(confirm).not.toHaveBeenCalled()
    expect(jumpTo).toHaveBeenCalledWith('https://example.com', { blank: true })
  })

  it('blocks jumpTo when confirm is cancelled', async () => {
    const jumpTo = vi.fn()
    const confirm = vi.fn().mockResolvedValue(false)
    const env = createDefaultEnv({ jumpTo, confirm })
    env.blockRouting?.(() => 'leave?')
    env.jumpTo('/next')
    await vi.waitFor(() => {
      expect(confirm).toHaveBeenCalledWith('leave?')
    })
    expect(jumpTo).not.toHaveBeenCalled()
  })
})
