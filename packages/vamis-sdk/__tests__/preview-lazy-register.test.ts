import { describe, expect, it } from 'vitest'
import { getRenderers, resolveRenderer } from '@maxid-open/vamis-core'
import '../../vamis/src/register-lazy'
import { RENDERER_DEFS } from '../../vamis/src/renderer-defs'

describe('preview on-demand registration runtime', () => {
  it('registers only async wrappers and resolves exact / alias / test fallback types', () => {
    expect(getRenderers().length).toBe(RENDERER_DEFS.length)
    for (const type of ['button', 'form', 'table', 'dialog', 'tpl']) {
      const config = resolveRenderer(type)
      expect(config, type).toBeTruthy()
      expect(typeof (config!.component as { __asyncLoader?: unknown }).__asyncLoader, type).toBe('function')
    }
    expect(resolveRenderer('static-date')?.type).toBe('static')
    expect(resolveRenderer('multi-select')?.component).toBe(resolveRenderer('select')?.component)
    expect(resolveRenderer('fieldSet')?.type).toBe('fieldset')
  })

  it('loads a renderer chunk through the async component loader on demand', async () => {
    const config = resolveRenderer('button')
    const loader = (config!.component as { __asyncLoader: () => Promise<unknown> }).__asyncLoader
    const loaded = (await loader()) as { default?: unknown }
    const component = loaded?.default ?? loaded
    expect(component).toBeTruthy()
    // 同一个 file 的多个 type（input-date / input-month…）共用同一个异步组件包装。
    expect(resolveRenderer('input-date')?.component).toBe(resolveRenderer('input-month')?.component)
  })
})
