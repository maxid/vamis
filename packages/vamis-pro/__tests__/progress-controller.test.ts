import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PROGRESS_FINISH_DURATION_MS,
  createProProgressController,
  type ProProgressController,
  type ProProgressState,
} from '../src/progress-controller'

let controllers: ProProgressController[] = []

function make(options?: Parameters<typeof createProProgressController>[0]) {
  const ctl = createProProgressController(options)
  controllers.push(ctl)
  return ctl
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})

afterEach(() => {
  for (const ctl of controllers) ctl.dispose()
  controllers = []
  vi.useRealTimers()
})

describe('createProProgressController 纯 TS 进度状态机', () => {
  it('默认 delayMs 120 / minVisibleMs 200，订阅立即收到当前快照', () => {
    const ctl = make()
    const seen: ProProgressState[] = []
    const off = ctl.subscribe((s) => seen.push(s))
    expect(seen).toHaveLength(1)
    expect(seen[0]).toEqual({ count: 0, visible: false, active: false, finishing: false, status: 'idle' })

    ctl.start()
    vi.advanceTimersByTime(119)
    expect(ctl.getState().status).toBe('idle')
    vi.advanceTimersByTime(1)
    expect(ctl.getState()).toMatchObject({ status: 'active', visible: true, active: true, finishing: false })
    off()
    off()
  })

  it('规则2：120ms 内完成的任务集从不进入 visible/active，delayTimer 被清理且状态序列始终 idle', () => {
    const ctl = make()
    const statuses: string[] = []
    ctl.subscribe((s) => statuses.push(s.status))

    const done = ctl.start()
    expect(ctl.getState().count).toBe(1)
    vi.advanceTimersByTime(119)
    done()
    expect(ctl.getState()).toMatchObject({ count: 0, status: 'idle', visible: false })
    vi.advanceTimersByTime(5000)
    expect(new Set(statuses)).toEqual(new Set(['idle']))
    expect(vi.getTimerCount()).toBe(0)
  })

  it('规则3：任务持续超过 120ms 后进入 active 显示', () => {
    const ctl = make()
    const done = ctl.start()
    vi.advanceTimersByTime(120)
    expect(ctl.getState()).toMatchObject({ status: 'active', visible: true, active: true, count: 1 })
    done()
  })

  it('规则4：显示后 100ms 任务全完成时遵守 minVisibleMs 200 到点才收束，收束后 ackFinished 或兜底 timer 回 idle', () => {
    const ctl = make()
    const done = ctl.start()
    vi.advanceTimersByTime(120)
    vi.advanceTimersByTime(100) // shownAt=120, now=220，已显示 100ms
    done()
    expect(ctl.getState().status).toBe('active')
    expect(ctl.getState().finishing).toBe(false)

    vi.advanceTimersByTime(99)
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(1) // 到 shownAt + 200 = 320ms
    expect(ctl.getState()).toMatchObject({ status: 'finishing', finishing: true, visible: true })

    // 收束过渡中 ackFinished 立即收束回 idle
    ctl.ackFinished()
    expect(ctl.getState()).toMatchObject({ status: 'idle', visible: false, finishing: false })
    expect(vi.getTimerCount()).toBe(0)

    // 不调 ackFinished 时走兜底收束 timer 回 idle
    const done2 = ctl.start()
    vi.advanceTimersByTime(120)
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(200) // 超过 minVisibleMs
    done2()
    expect(ctl.getState().status).toBe('finishing')
    vi.advanceTimersByTime(PROGRESS_FINISH_DURATION_MS)
    expect(ctl.getState().status).toBe('idle')
  })

  it('ackFinished 仅在 finishing 且任务集为空时生效', () => {
    const ctl = make()
    const done = ctl.start()
    vi.advanceTimersByTime(120)
    ctl.ackFinished()
    expect(ctl.getState().status).toBe('active')

    const done2 = ctl.start()
    done()
    vi.advanceTimersByTime(200) // done 剩余任务仍在，minTimer 不触发 finishing
    expect(ctl.getState().status).toBe('active')
    done2()
    vi.advanceTimersByTime(0)
    expect(ctl.getState().status).toBe('finishing')
    const done3 = ctl.start()
    ctl.ackFinished()
    expect(ctl.getState().status).toBe('active')
    done3()
  })

  it('规则5：两个重叠任务 A/B，A 先 done 不结束，B done 后才按最短停留收束', () => {
    const ctl = make()
    const doneA = ctl.start()
    vi.advanceTimersByTime(120)
    const doneB = ctl.start()
    vi.advanceTimersByTime(80) // shownAt=120, now=200，已显示 80ms
    doneA()
    expect(ctl.getState()).toMatchObject({ count: 1, status: 'active', visible: true })
    vi.advanceTimersByTime(500)
    expect(ctl.getState().status).toBe('active') // B 未完成持续保持

    doneB() // 已超过 minVisibleMs（距 shownAt 580ms）立即进入 finishing
    expect(ctl.getState().status).toBe('finishing')
    vi.advanceTimersByTime(PROGRESS_FINISH_DURATION_MS)
    expect(ctl.getState().status).toBe('idle')
  })

  it('规则6：同一任务释放函数重复调用只减一次计数，不误清其它任务也不会负数', () => {
    const ctl = make()
    const doneA = ctl.start()
    const doneB = ctl.start()
    expect(ctl.getState().count).toBe(2)
    doneA()
    doneA()
    doneA()
    expect(ctl.getState().count).toBe(1)
    doneB()
    doneB()
    expect(ctl.getState().count).toBe(0)
  })

  it('规则7：收束中途新 start 取消收束立即恢复 active 流动态，后续正常按最短停留收束', () => {
    const ctl = make()
    const done1 = ctl.start()
    vi.advanceTimersByTime(120)
    vi.advanceTimersByTime(200) // 已超过最短停留
    done1()
    expect(ctl.getState().status).toBe('finishing')

    vi.advanceTimersByTime(50) // 收束 timer 尚未到期
    const done2 = ctl.start()
    expect(ctl.getState()).toMatchObject({ status: 'active', finishing: false, visible: true, active: true })

    // 跨过原收束 timer 到期时间，进度条仍未被旧收束打断
    vi.advanceTimersByTime(PROGRESS_FINISH_DURATION_MS)
    expect(ctl.getState().status).toBe('active')

    vi.advanceTimersByTime(200) // 满足重新显示后的最短停留
    done2()
    expect(ctl.getState().status).toBe('finishing')
    vi.advanceTimersByTime(PROGRESS_FINISH_DURATION_MS)
    expect(ctl.getState().status).toBe('idle')
  })

  it('规则8：doneAll 清空全部任务 token，等价所有任务同时完成且后续单个 done 幂等无害', () => {
    const ctl = make()
    const doneA = ctl.start()
    const doneB = ctl.start()
    vi.advanceTimersByTime(120)
    vi.advanceTimersByTime(200) // 显示满 minVisibleMs
    ctl.doneAll()
    expect(ctl.getState().count).toBe(0)
    expect(ctl.getState().status).toBe('finishing') // 已显示满 minVisibleMs，立即进入收束
    doneA()
    doneB()
    expect(ctl.getState().count).toBe(0)
    vi.advanceTimersByTime(PROGRESS_FINISH_DURATION_MS)
    expect(ctl.getState().status).toBe('idle')

    // 延迟期 doneAll 直接取消出现计时，从不显示
    ctl.start()
    vi.advanceTimersByTime(50)
    ctl.doneAll()
    vi.advanceTimersByTime(1000)
    expect(ctl.getState().status).toBe('idle')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('规则9：dispose 清全部 timer、通知归零 idle 快照一次、清订阅且后续 start/done 全部无效', () => {
    const ctl = make()
    const seen: ProProgressState[] = []
    ctl.subscribe((s) => seen.push(s))
    const done = ctl.start()
    vi.advanceTimersByTime(120)
    expect(ctl.getState().status).toBe('active')

    ctl.dispose()
    expect(vi.getTimerCount()).toBe(0)
    const afterDisposeCount = seen.length
    expect(seen[afterDisposeCount - 1]).toMatchObject({ count: 0, status: 'idle', visible: false })

    done()
    done()
    ctl.doneAll()
    ctl.ackFinished()
    const noopDone = ctl.start()
    noopDone()
    expect(seen).toHaveLength(afterDisposeCount)
    expect(ctl.getState()).toMatchObject({ count: 0, status: 'idle', visible: false })
    expect(vi.getTimerCount()).toBe(0)
    ctl.dispose()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('dispose 延迟未显示阶段的 delayTimer 也清零（fake timer 无残留）', () => {
    const ctl = make()
    ctl.start()
    expect(vi.getTimerCount()).toBe(1)
    ctl.dispose()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('updateConfig 更新后续排程参数，已排 timer 保持原到期时间', () => {
    const ctl = make({ delayMs: 100, minVisibleMs: 300 })
    ctl.updateConfig({ delayMs: 250, minVisibleMs: 400 })
    ctl.start()
    vi.advanceTimersByTime(100)
    expect(ctl.getState().status).toBe('idle')
    vi.advanceTimersByTime(150)
    expect(ctl.getState().status).toBe('active')

    // 已显示 50ms，done 时按新 minVisibleMs 400 剩余 350ms
    vi.advanceTimersByTime(50)
    const off = ctl.subscribe(() => {})
    off()
    const releases: number[] = []
    ctl.subscribe((s) => releases.push(s.count))
    ctl.doneAll()
    vi.advanceTimersByTime(349)
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(1)
    expect(ctl.getState().status).toBe('finishing')
  })

  it('自定义 now 函数可驱动最短停留计算（纯 TS 无 Date 强绑定）', () => {
    let clock = 1000
    const ctl = make({ now: () => clock, delayMs: 100, minVisibleMs: 200 })
    const done = ctl.start()
    vi.advanceTimersByTime(100)
    clock += 100 // shownAt=1100，now=1200
    expect(ctl.getState().status).toBe('active')
    clock += 50
    vi.advanceTimersByTime(50) // 已显示 150ms
    done()
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(50)
    expect(ctl.getState().status).toBe('finishing')
  })

  it('immediate: true 跳过 delayMs 立即进入 active，仍遵守 minVisibleMs 与 finishing 收束；释放幂等', () => {
    const ctl = make({ delayMs: 500, minVisibleMs: 120 })
    const release = ctl.start({ immediate: true })
    expect(ctl.getState()).toMatchObject({ status: 'active', visible: true, count: 1 })

    vi.advanceTimersByTime(20)
    release()
    release()
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(99)
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(1)
    expect(ctl.getState().status).toBe('finishing')
    vi.advanceTimersByTime(PROGRESS_FINISH_DURATION_MS)
    expect(ctl.getState()).toMatchObject({ status: 'idle', count: 0, visible: false })
  })

  it('immediate 任务与延迟任务并发：延迟任务在 delayMs 内完成不影响 immediate 任务的最短可见收束', () => {
    const ctl = make({ delayMs: 120, minVisibleMs: 150 })
    const releaseNav = ctl.start({ immediate: true })
    const releaseApi = ctl.start()
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(30)
    releaseApi()
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(20)
    releaseNav()
    vi.advanceTimersByTime(99)
    expect(ctl.getState().status).toBe('active')
    vi.advanceTimersByTime(1)
    expect(ctl.getState().status).toBe('finishing')
  })
})
