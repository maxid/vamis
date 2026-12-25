// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import { buildLeftPanelHandleStyle, buildLeftPanelStyle, LEFT_RAIL_WIDTH } from './left-panel-layout'

let app: App | null = null
let host: HTMLElement | null = null

afterEach(() => {
  app?.unmount()
  app = null
  host?.remove()
  host = null
})

function cssBlock(selector: string, css = readFileSync(resolve(__dirname, './editor.css'), 'utf8')) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1] || ''
}

describe('left panel floating geometry and collapse handle', () => {
  it('places the non-floating handle at railRight + width - 1 without re-adding body.left', () => {
    const bodyLeft = 17
    const railRight = bodyLeft + LEFT_RAIL_WIDTH
    const width = 260
    const floatingRect = { left: railRight, top: 175.5, height: 811.5 }
    const panelStyle = buildLeftPanelStyle({ width, floating: false, collapsed: false, floatingRect })
    const handleStyle = buildLeftPanelHandleStyle({ width, floating: false, collapsed: false, floatingRect })

    expect(panelStyle).toEqual({ width: '260px', position: 'relative' })
    expect(handleStyle).toEqual({ position: 'absolute', left: '307px' })
    expect(handleStyle).not.toHaveProperty('top')

    const panelLeft = bodyLeft + LEFT_RAIL_WIDTH
    const panelRight = panelLeft + width
    const handleLeft = bodyLeft + Number.parseFloat(handleStyle.left)
    expect(handleLeft).toBe(panelRight - 1)
    expect(handleLeft + 16 - panelRight).toBe(15)
  })

  it('uses viewport coordinates for a fixed floating handle so panel right edge minus 1 holds', () => {
    const bodyLeft = 17
    const railRight = bodyLeft + LEFT_RAIL_WIDTH
    const width = 260
    const floatingRect = { left: railRight, top: 175.5, height: 811.5 }
    const panelStyle = buildLeftPanelStyle({ width, floating: true, collapsed: false, floatingRect })
    const handleStyle = buildLeftPanelHandleStyle({ width, floating: true, collapsed: false, floatingRect })

    expect(panelStyle).toEqual({
      width: '260px',
      left: '65px',
      top: '175.5px',
      height: '811.5px',
      position: 'fixed',
    })
    expect(handleStyle).toEqual({ position: 'fixed', left: '324px', top: '581.25px' })

    const panelLeft = Number.parseFloat(panelStyle.left)
    const panelRight = panelLeft + width
    const handleLeft = Number.parseFloat(handleStyle.left)
    const panelCenterY = Number.parseFloat(panelStyle.top) + Number.parseFloat(panelStyle.height) / 2
    expect(handleLeft).toBe(panelRight - 1)
    expect(Number.parseFloat(handleStyle.top)).toBe(panelCenterY)
  })

  it('keeps collapsed handle on the 48px rail right edge for both normal and floating states', () => {
    const floatingRect = { left: 65, top: 175.5, height: 811.5 }
    for (const floating of [false, true]) {
      const panelStyle = buildLeftPanelStyle({ width: 360, floating, collapsed: true, floatingRect })
      const handleStyle = buildLeftPanelHandleStyle({ width: 360, floating, collapsed: true, floatingRect })
      expect(panelStyle).toEqual({ width: '360px', position: 'relative' })
      expect(handleStyle).toEqual({ position: 'absolute', left: '47px' })
      expect(handleStyle).not.toHaveProperty('top')
    }
  })

  it('tracks every supported panel width at the right edge in expanded states', () => {
    const bodyLeft = 32
    const floatingRect = { left: bodyLeft + LEFT_RAIL_WIDTH, top: 120, height: 700 }
    for (const width of [212, 260, 320, 360, 480]) {
      for (const floating of [false, true]) {
        const handle = buildLeftPanelHandleStyle({ width, floating, collapsed: false, floatingRect })
        const panelRight = floatingRect.left + width
        const globalHandleLeft = floating ? Number.parseFloat(handle.left) : bodyLeft + Number.parseFloat(handle.left)
        expect(globalHandleLeft).toBe(panelRight - 1)
        expect(globalHandleLeft + 16 - panelRight).toBe(15)
      }
    }
  })

  it('removes stale inline fixed left/top/height/position when closing floating mode', async () => {
    const floating = ref(true)
    const floatingRect = { left: 65, top: 175.5, height: 811.5 }
    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render: () =>
        h('div', {
          class: 'panel',
          style: buildLeftPanelStyle({ width: 260, floating: floating.value, collapsed: false, floatingRect }),
        }),
    })
    app.mount(host)
    await nextTick()
    const panel = host.querySelector<HTMLElement>('.panel')!
    expect(panel.style.position).toBe('fixed')
    expect(panel.style.left).toBe('65px')
    expect(panel.style.top).toBe('175.5px')
    expect(panel.style.height).toBe('811.5px')

    floating.value = false
    await nextTick()
    expect(panel.style.position).toBe('relative')
    expect(panel.style.left).toBe('')
    expect(panel.style.top).toBe('')
    expect(panel.style.height).toBe('')
  })

  it('declares 16x50 edge handle metrics, floating stacking above panel, and modal suppression', () => {
    const css = readFileSync(resolve(__dirname, './editor.css'), 'utf8')
    const base = cssBlock('.vamis-editor-panel-collapse', css)
    expect(base).toContain('position: absolute')
    expect(base).toContain('top: 50%')
    expect(base).toContain('width: 16px')
    expect(base).toContain('height: 50px')
    expect(base).toContain('margin-top: -25px')
    expect(base).toContain('z-index: 60')

    expect(cssBlock('.vamis-editor-panel-collapse--floating', css)).toContain('z-index: 1965')
    expect(cssBlock('.vamis-editor-left-panel--floating', css)).toContain('z-index: 1960')

    const modalRule = css.match(/body\.vamis-editor-modal-open \.vamis-editor-toolbar-popover,[\s\S]*?\{([^}]+)\}/)?.[0] || ''
    expect(modalRule).toContain('body.vamis-editor-modal-open .vamis-editor-left-panel--floating')
    expect(modalRule).toContain('body.vamis-editor-modal-open .vamis-editor-panel-collapse')
    expect(modalRule).toContain('z-index: var(--z-fixed, 1200) !important')
    expect(modalRule).toContain('pointer-events: none')
  })

  it('hides only the pin while collapsed by keeping it inside the expandable aside, and hides handle in preview/mini', () => {
    const vueSource = readFileSync(resolve(__dirname, './VamisEditor.vue'), 'utf8')
    const asideStart = vueSource.indexOf('v-if="!mini && !leftPanelCollapsed"')
    const pinIndex = vueSource.indexOf('vamis-editor-panel-pin')
    const asideEnd = vueSource.indexOf('</aside>', asideStart)
    expect(asideStart).toBeGreaterThan(-1)
    expect(pinIndex).toBeGreaterThan(asideStart)
    expect(pinIndex).toBeLessThan(asideEnd)
    expect(vueSource).toContain('v-if="!isPreview && !mini"\n        type="button"\n        class="vamis-editor-panel-collapse vamis-editor-panel-collapse--left"')
  })
})
