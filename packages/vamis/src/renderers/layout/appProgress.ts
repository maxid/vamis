import { ref } from 'vue'
import type { Ref } from 'vue'

export type AppProgressState = 'idle' | 'active' | 'finishing'

export interface AppProgressTiming {
  delayMs: number
  minVisibleMs: number
}

export interface AppProgressController {
  state: Ref<AppProgressState>
  start: (options?: { immediate?: boolean }) => void
  done: () => void
  reset: () => void
  dispose: () => void
}

export const APP_PROGRESS_FINISH_MS = 200

export function createAppProgressController(getTiming: () => AppProgressTiming): AppProgressController {
  const state = ref<AppProgressState>('idle')
  let activeCount = 0
  let disposed = false
  let minVisibleDeadline = 0
  let delayTimer: ReturnType<typeof setTimeout> | undefined
  let minTimer: ReturnType<typeof setTimeout> | undefined
  let finishTimer: ReturnType<typeof setTimeout> | undefined

  function clearDelay() {
    if (delayTimer !== undefined) {
      clearTimeout(delayTimer)
      delayTimer = undefined
    }
  }

  function clearMin() {
    if (minTimer !== undefined) {
      clearTimeout(minTimer)
      minTimer = undefined
    }
  }

  function clearFinish() {
    if (finishTimer !== undefined) {
      clearTimeout(finishTimer)
      finishTimer = undefined
    }
  }

  function enterFinishing() {
    if (disposed || activeCount > 0) return
    clearDelay()
    clearMin()
    clearFinish()
    state.value = 'finishing'
    finishTimer = setTimeout(() => {
      finishTimer = undefined
      if (disposed || activeCount > 0) return
      state.value = 'idle'
    }, APP_PROGRESS_FINISH_MS)
  }

  function start(options?: { immediate?: boolean }) {
    if (disposed) return
    activeCount += 1
    const { minVisibleMs } = getTiming()
    if (state.value === 'finishing') {
      clearFinish()
      clearMin()
      clearDelay()
      state.value = 'active'
      minVisibleDeadline = Date.now() + minVisibleMs
      return
    }
    if (state.value === 'active') {
      clearMin()
      return
    }
    if (options?.immediate) {
      clearDelay()
      clearMin()
      state.value = 'active'
      minVisibleDeadline = Date.now() + minVisibleMs
      return
    }
    if (delayTimer !== undefined) return
    clearMin()
    const { delayMs } = getTiming()
    delayTimer = setTimeout(() => {
      delayTimer = undefined
      if (disposed || activeCount <= 0) return
      state.value = 'active'
      minVisibleDeadline = Date.now() + getTiming().minVisibleMs
    }, delayMs)
  }

  function done() {
    if (disposed) return
    activeCount = Math.max(0, activeCount - 1)
    if (activeCount > 0) return
    clearDelay()
    if (state.value !== 'active') return
    clearMin()
    const remaining = Math.max(0, minVisibleDeadline - Date.now())
    if (remaining <= 0) {
      enterFinishing()
      return
    }
    minTimer = setTimeout(() => {
      minTimer = undefined
      if (disposed || activeCount > 0) return
      enterFinishing()
    }, remaining)
  }

  function reset() {
    activeCount = 0
    clearDelay()
    clearMin()
    clearFinish()
    state.value = 'idle'
  }

  function dispose() {
    reset()
    disposed = true
  }

  return { state, start, done, reset, dispose }
}
