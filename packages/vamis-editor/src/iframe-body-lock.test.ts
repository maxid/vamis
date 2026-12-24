import { describe, expect, it } from 'vitest'
import {
  IFRAME_BODY_LOCK_STYLE_ATTR,
  IFRAME_BODY_LOCK_STYLE_CSS,
  createIframeHostBodyLockSync,
  shouldUnlockHostBodyPointerEvents,
} from './iframe-body-lock'

interface MockStyle {
  textContent: string
  attrs: Record<string, string>
  removeCalls: number
  setAttribute(key: string, value: string): void
  remove(): void
}

function createHarness(initialPointerEvents = '') {
  let pointerEvents = initialPointerEvents
  const mounted: MockStyle[] = []
  const allCreated: MockStyle[] = []
  const instance = createIframeHostBodyLockSync({
    getIframeBodyStyle: () => ({ pointerEvents }),
    getHostStyle: () => mounted[0] ?? null,
    createHostStyle: () => {
      const style: MockStyle = {
        textContent: '',
        attrs: {},
        removeCalls: 0,
        setAttribute(key, value) {
          this.attrs[key] = value
        },
        remove() {
          this.removeCalls += 1
          const index = mounted.indexOf(this)
          if (index >= 0) mounted.splice(index, 1)
        },
      }
      allCreated.push(style)
      return style
    },
    appendHostStyle: (el) => {
      mounted.push(el as MockStyle)
    },
  })

  return {
    mounted,
    allCreated,
    instance,
    setPointerEvents(value: string) {
      pointerEvents = value
    },
  }
}

describe('shouldUnlockHostBodyPointerEvents', () => {
  it('只在 iframe body 内联 pointerEvents 精确为 none 时返回 true', () => {
    expect(shouldUnlockHostBodyPointerEvents('none')).toBe(true)
    expect(shouldUnlockHostBodyPointerEvents('auto')).toBe(false)
    expect(shouldUnlockHostBodyPointerEvents('')).toBe(false)
    expect(shouldUnlockHostBodyPointerEvents('NONE')).toBe(false)
    expect(shouldUnlockHostBodyPointerEvents(undefined)).toBe(false)
    expect(shouldUnlockHostBodyPointerEvents(null)).toBe(false)
  })
})

describe('createIframeHostBodyLockSync', () => {
  it('按 iframe body 锁状态幂等挂载与移除宿主豁免样式', () => {
    const harness = createHarness('none')

    harness.instance.sync()
    harness.instance.sync()
    expect(harness.mounted).toHaveLength(1)
    expect(harness.allCreated).toHaveLength(1)
    expect(harness.mounted[0].attrs).toEqual({ [IFRAME_BODY_LOCK_STYLE_ATTR]: '' })
    expect(harness.mounted[0].textContent).toBe(IFRAME_BODY_LOCK_STYLE_CSS)
    expect(harness.mounted[0].textContent).toContain('pointer-events: auto !important')

    harness.setPointerEvents('')
    harness.instance.sync()
    harness.instance.sync()
    expect(harness.mounted).toHaveLength(0)
    expect(harness.allCreated[0].removeCalls).toBe(1)

    harness.setPointerEvents('none')
    harness.instance.sync()
    expect(harness.mounted).toHaveLength(1)
    expect(harness.allCreated).toHaveLength(2)

    harness.instance.stop()
    harness.instance.stop()
    expect(harness.mounted).toHaveLength(0)
    expect(harness.allCreated[1].removeCalls).toBe(1)
  })

  it('初始未锁定时不会创建样式，stop 幂等且不报错', () => {
    const harness = createHarness('auto')
    harness.instance.sync()
    harness.instance.stop()
    expect(harness.mounted).toHaveLength(0)
    expect(harness.allCreated).toHaveLength(0)
  })
})
