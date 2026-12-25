export function resolveStageViewport(stage: HTMLElement | null | undefined): HTMLElement | null {
  if (!stage) return null
  return stage.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
}

/**
 * 跟踪 ScrollArea viewport 高度。预览态卸载 stage 时只断开旧观察目标、保留上次有效高度；
 * 退出预览重挂后 bind() 重新查询并 observe 新 viewport，立即同步一次 clientHeight。
 */
export class StageViewportTracker {
  private observer: ResizeObserver | null = null
  private observerTarget: HTMLElement | null = null
  private lastHeight: number | null = null

  constructor(
    private readonly getStage: () => HTMLElement | null | undefined,
    private readonly onHeight: (height: number) => void,
    private readonly observerImpl: typeof ResizeObserver | undefined =
      typeof ResizeObserver !== 'undefined' ? ResizeObserver : undefined,
  ) {}

  get height(): number | null {
    return this.lastHeight
  }

  get activeTarget(): HTMLElement | null {
    return this.observerTarget
  }

  sync(): number | null {
    const viewport = resolveStageViewport(this.getStage())
    const height = viewport?.clientHeight || 0
    if (viewport && height > 0) {
      this.lastHeight = height
      this.onHeight(height)
    }
    return this.lastHeight
  }

  bind(): void {
    this.disconnect()
    const stage = this.getStage()
    if (!stage) return
    this.sync()
    const viewport = resolveStageViewport(stage)
    if (viewport && this.observerImpl) {
      this.observer = new this.observerImpl(() => this.sync())
      this.observerTarget = viewport
      this.observer.observe(viewport)
    }
  }

  disconnect(): void {
    this.observer?.disconnect()
    this.observer = null
    this.observerTarget = null
  }
}
