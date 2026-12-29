export type ProProgressStatus = 'idle' | 'active' | 'finishing'

export interface ProProgressState {
  count: number
  visible: boolean
  active: boolean
  finishing: boolean
  status: ProProgressStatus
}

export interface ProProgressControllerOptions {
  delayMs?: number
  minVisibleMs?: number
  now?: () => number
}

export interface ProProgressConfigPatch {
  delayMs?: number
  minVisibleMs?: number
}

export interface ProProgressController {
  /** 登记一个任务并返回幂等释放函数；重复调用释放函数只生效一次。`immediate` 跳过 delayMs 立即进入 active（用于路由切换）。 */
  start(options?: { immediate?: boolean }): () => void
  /** 清空全部挂起任务（等价所有任务同时完成，仍遵守最短停留时长）。 */
  doneAll(): void
  /** 订阅状态快照：非 disposed 时立即回调一次当前快照，之后每次状态/计数变化回调；返回幂等取消订阅函数。 */
  subscribe(fn: (state: ProProgressState) => void): () => void
  /** 更新后续计时参数；已排程的 timer 保持原到期时间不变，新参数从下一次排程生效。 */
  updateConfig(partial: ProProgressConfigPatch): void
  /** 清空全部定时器与任务集，通知订阅者一次归零 idle 快照后清空订阅并标记 disposed。 */
  dispose(): void
  getState(): ProProgressState
  /** 收束过渡动画提前结束确认：仅当处于 finishing 且无挂起任务时立即回 idle。 */
  ackFinished(): void
}

export const PROGRESS_FINISH_DURATION_MS = 200

type TimerHandle = ReturnType<typeof setTimeout>

function validDuration(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export function createProProgressController(
  options: ProProgressControllerOptions = {},
): ProProgressController {
  let delayMs = validDuration(options.delayMs) ? options.delayMs : 120
  let minVisibleMs = validDuration(options.minVisibleMs) ? options.minVisibleMs : 200
  const now = typeof options.now === 'function' ? options.now : () => Date.now()

  const tokens = new Set<symbol>()
  const listeners = new Set<(state: ProProgressState) => void>()
  let status: ProProgressStatus = 'idle'
  let shownAt = 0
  let delayTimer: TimerHandle | null = null
  let minTimer: TimerHandle | null = null
  let finishTimer: TimerHandle | null = null
  let disposed = false

  function clearDelay(): void {
    if (delayTimer !== null) {
      clearTimeout(delayTimer)
      delayTimer = null
    }
  }

  function clearMin(): void {
    if (minTimer !== null) {
      clearTimeout(minTimer)
      minTimer = null
    }
  }

  function clearFinish(): void {
    if (finishTimer !== null) {
      clearTimeout(finishTimer)
      finishTimer = null
    }
  }

  function setStatus(next: ProProgressStatus): void {
    status = next
  }

  function snapshot(): ProProgressState {
    return {
      count: tokens.size,
      visible: status !== 'idle',
      active: status === 'active',
      finishing: status === 'finishing',
      status,
    }
  }

  function emit(): void {
    if (disposed) return
    const state = snapshot()
    for (const fn of [...listeners]) {
      if (disposed) return
      try {
        fn(state)
      } catch {
        /* 单个订阅回调异常不影响其它订阅者与计时器 */
      }
    }
  }

  function enterFinishing(): void {
    clearDelay()
    clearMin()
    clearFinish()
    setStatus('finishing')
    finishTimer = setTimeout(() => {
      finishTimer = null
      if (disposed || tokens.size > 0 || status !== 'finishing') return
      setStatus('idle')
      emit()
    }, PROGRESS_FINISH_DURATION_MS)
    emit()
  }

  function scheduleMinFinish(): void {
    clearMin()
    const remaining = Math.max(0, minVisibleMs - (now() - shownAt))
    if (remaining <= 0) {
      enterFinishing()
      return
    }
    minTimer = setTimeout(() => {
      minTimer = null
      if (disposed || tokens.size > 0 || status !== 'active') return
      enterFinishing()
    }, remaining)
  }

  function onDelayElapsed(): void {
    delayTimer = null
    if (disposed || tokens.size === 0 || status !== 'idle') return
    shownAt = now()
    setStatus('active')
    emit()
  }

  function onTaskRemoved(): void {
    if (tokens.size > 0) {
      emit()
      return
    }
    if (status === 'idle') {
      clearDelay()
      emit()
    } else if (status === 'active') {
      scheduleMinFinish()
    } else {
      emit()
    }
  }

  return {
    start(options?: { immediate?: boolean }): () => void {
      if (disposed) return () => {}
      const token = Symbol('pro-progress-task')
      tokens.add(token)

      if (status === 'finishing') {
        clearFinish()
        clearMin()
        clearDelay()
        shownAt = now()
        setStatus('active')
      } else if (status === 'active') {
        clearMin()
      } else if (options?.immediate) {
        clearDelay()
        clearMin()
        shownAt = now()
        setStatus('active')
      } else if (delayTimer === null) {
        delayTimer = setTimeout(onDelayElapsed, delayMs)
      }
      emit()

      let released = false
      return () => {
        if (released || disposed) return
        released = true
        if (tokens.delete(token)) onTaskRemoved()
      }
    },
    doneAll(): void {
      if (disposed || tokens.size === 0) return
      tokens.clear()
      onTaskRemoved()
    },
    subscribe(fn: (state: ProProgressState) => void): () => void {
      if (disposed || typeof fn !== 'function') return () => {}
      listeners.add(fn)
      try {
        fn(snapshot())
      } catch {
        /* 初始回调异常不阻断订阅 */
      }
      let cancelled = false
      return () => {
        if (cancelled) return
        cancelled = true
        listeners.delete(fn)
      }
    },
    updateConfig(partial: ProProgressConfigPatch): void {
      if (disposed || !partial || typeof partial !== 'object') return
      if (validDuration(partial.delayMs)) delayMs = partial.delayMs
      if (validDuration(partial.minVisibleMs)) minVisibleMs = partial.minVisibleMs
    },
    dispose(): void {
      if (disposed) return
      clearDelay()
      clearMin()
      clearFinish()
      tokens.clear()
      setStatus('idle')
      emit()
      listeners.clear()
      disposed = true
    },
    getState(): ProProgressState {
      return snapshot()
    },
    ackFinished(): void {
      if (disposed || status !== 'finishing' || tokens.size > 0) return
      clearFinish()
      clearMin()
      setStatus('idle')
      emit()
    },
  }
}
