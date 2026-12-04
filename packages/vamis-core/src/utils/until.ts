/** 对齐 Amis `helper.until`：立刻跑一次，未完成再按间隔重试，直到 when 为真。 */

export function until<T>(
  fn: () => Promise<T>,
  when: (ret: T) => boolean,
  getCanceler?: (cancel: () => void) => void,
  interval = 5000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  return new Promise<T>((resolve, reject) => {
    const cancel = () => {
      if (timer != null) clearTimeout(timer)
      timer = undefined
      stopped = true
    }
    const check = async () => {
      try {
        const ret = await fn()
        if (stopped) return
        if (when(ret)) {
          stopped = true
          resolve(ret)
          return
        }
        timer = setTimeout(() => {
          void check()
        }, interval)
      } catch (error) {
        reject(error)
      }
    }
    void check()
    getCanceler?.(cancel)
  })
}
