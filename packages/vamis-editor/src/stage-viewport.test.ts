// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { StageViewportTracker, resolveStageViewport } from './stage-viewport'

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = []
  targets = new Set<Element>()
  disconnected = 0
  constructor(private readonly callback: () => void) {
    FakeResizeObserver.instances.push(this)
  }
  observe(el: Element) {
    this.targets.add(el)
  }
  unobserve(el: Element) {
    this.targets.delete(el)
  }
  disconnect() {
    this.targets.clear()
    this.disconnected += 1
  }
  fire() {
    this.callback()
  }
}

function setClientHeight(el: HTMLElement, value: number) {
  Object.defineProperty(el, 'clientHeight', { configurable: true, value })
}

function createViewportStage(height: number) {
  const viewport = document.createElement('div')
  viewport.setAttribute('data-slot', 'scroll-area-viewport')
  const stage = document.createElement('div')
  stage.className = 'vamis-editor-stage'
  viewport.appendChild(stage)
  document.body.appendChild(viewport)
  setClientHeight(viewport, height)
  return { viewport, stage }
}

describe('StageViewportTracker', () => {
  it('resolves viewport and rebinds observer to new viewport DOM after preview unmount/remount without collapsing', () => {
    FakeResizeObserver.instances = []
    const root = document.createElement('div')
    document.body.appendChild(root)

    const first = createViewportStage(780)
    root.appendChild(first.viewport)
    let currentStage: HTMLElement | null = first.stage
    const heights: number[] = []
    const tracker = new StageViewportTracker(
      () => currentStage,
      (height) => heights.push(height),
      FakeResizeObserver as unknown as typeof ResizeObserver,
    )

    tracker.bind()
    expect(resolveStageViewport(currentStage)).toBe(first.viewport)
    expect(tracker.height).toBe(780)
    expect(tracker.activeTarget).toBe(first.viewport)
    expect(FakeResizeObserver.instances[0].targets.has(first.viewport)).toBe(true)

    currentStage = null
    first.viewport.remove()
    tracker.disconnect()
    setClientHeight(first.viewport, 0)
    FakeResizeObserver.instances[0].fire()
    tracker.sync()
    expect(tracker.height).toBe(780)
    expect(heights).toEqual([780])

    const second = createViewportStage(780)
    root.appendChild(second.viewport)
    currentStage = second.stage
    tracker.bind()
    expect(FakeResizeObserver.instances[0].disconnected).toBeGreaterThanOrEqual(1)
    expect(tracker.activeTarget).toBe(second.viewport)
    expect(FakeResizeObserver.instances.at(-1)!.targets.has(second.viewport)).toBe(true)
    expect(FakeResizeObserver.instances.at(-1)!.targets.has(first.viewport)).toBe(false)
    expect(heights.at(-1)).toBe(780)

    setClientHeight(second.viewport, 702)
    FakeResizeObserver.instances.at(-1)!.fire()
    expect(tracker.height).toBe(702)

    currentStage = null
    tracker.disconnect()
    const third = createViewportStage(698)
    root.appendChild(third.viewport)
    currentStage = third.stage
    tracker.bind()
    expect(tracker.height).toBe(698)
    expect(tracker.activeTarget).toBe(third.viewport)
    tracker.disconnect()
    root.remove()
  })

  it('never overwrites last valid height when viewport clientHeight is zero', () => {
    FakeResizeObserver.instances = []
    const { viewport, stage } = createViewportStage(780)
    let currentStage: HTMLElement | null = stage
    let height = 0
    const tracker = new StageViewportTracker(
      () => currentStage,
      (next) => {
        height = next
      },
      FakeResizeObserver as unknown as typeof ResizeObserver,
    )
    tracker.bind()
    setClientHeight(viewport, 0)
    tracker.sync()
    expect(height).toBe(780)
    currentStage = null
    tracker.disconnect()
    viewport.remove()
  })
})
