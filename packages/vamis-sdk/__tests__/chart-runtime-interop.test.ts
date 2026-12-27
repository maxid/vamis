import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadChartRuntime, resetChartRuntimeLoader, setChartRuntimeLoader } from '../../vamis/src/renderers/chartRuntime'

afterEach(() => {
  resetChartRuntimeLoader()
})

describe('chartRuntime loadChartRuntime interop normalization', () => {
  it('unwraps CJS default-only namespace when init is not a named export and preserves modules that already expose init', async () => {
    const init = vi.fn()
    setChartRuntimeLoader(async () => ({ default: { init, marker: 'cjs-default' } } as never))
    const runtime = await loadChartRuntime()
    expect(typeof runtime.init).toBe('function')
    expect((runtime as unknown as { marker?: string }).marker).toBe('cjs-default')

    const esmLike = { init, getInstanceByDom: vi.fn() }
    setChartRuntimeLoader(async () => esmLike as never)
    expect(await loadChartRuntime()).toBe(esmLike)
  })
})
