import { describe, expect, it } from 'vitest'
import { actionCountDownTpl } from '../src/utils/action'

describe('actionCountDownTpl default template parameter', () => {
  it('keeps ${timeLeft} default and author countDownTpl priority while honoring caller-provided fallback template', () => {
    expect(actionCountDownTpl({})).toBe('${timeLeft} 秒')
    expect(actionCountDownTpl({}, 'Wait for ${timeLeft}s')).toBe('Wait for ${timeLeft}s')
    expect(actionCountDownTpl({ countDownTpl: '' }, 'Wait for ${timeLeft}s')).toBe('Wait for ${timeLeft}s')
    expect(actionCountDownTpl({ countDownTpl: '${timeLeft} 秒后重发' }, 'Wait for ${timeLeft}s')).toBe('${timeLeft} 秒后重发')
  })
})
