import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')

function source(path: string) {
  return readFileSync(resolve(root, path), 'utf8')
}

describe('overlay system contract', () => {
  it('mounts one shared data-tooltip host and keeps tooltips out of trigger DOM', () => {
    const app = source('vamis/src/VamisApp.vue')
    const host = source('vamis/src/overlay/DataTooltipHost.vue')
    const root = source('vamis-core/src/VamisRoot.vue')
    const overlay = source('vamis/src/overlay/VamisOverlay.vue')
    const css = source('vamis-ui/src/styles.css')

    expect(app).toContain('DataTooltipHost')
    expect(root).toContain('provideOverlayOwner')
    expect(host).toContain('VamisTooltipLayer')
    expect(host).toContain("closest<HTMLElement>('[data-tooltip]')")
    expect(host).toContain('[data-vamis-overlay-owner]')
    expect(host).toContain("theme.value === 'dark' && !arrow.value ? 'vamis-tooltip-attr-host' : ''")
    expect(host).toContain("data-tooltip-theme")
    expect(host).toContain("data-tooltip-class")
    expect(overlay).toContain('data-vamis-overlay-owner')
    expect(css).toContain('.vamis-tooltip-attr-host .vamis-tooltip')
    expect(css).not.toContain('[data-tooltip]::after')
  })

  it('does not render completion PopOver menus as local absolute layers', () => {
    expect(source('vamis/src/renderers/form/ChainedSelect.vue')).toContain('VamisOverlay')
    expect(source('vamis/src/renderers/form/ChainedSelect.vue')).toContain('VamisPopUp')
    expect(source('vamis/src/renderers/form/NestedSelect.vue')).toContain('VamisOverlay')
    expect(source('vamis/src/renderers/data/Table2.vue')).toContain('VamisOverlay')
    expect(source('vamis/src/renderers/Breadcrumb.vue')).toContain('VamisOverlay')
    expect(source('vamis/src/renderers/QuickEditHost.vue')).toContain('VamisOverlay')
    expect(source('vamis/src/renderers/layout/App.vue')).toContain('VamisOverlay')

    const renderers = [
      source('vamis/src/renderers/form/NestedSelect.vue'),
      source('vamis/src/renderers/data/Table2.vue'),
      source('vamis/src/renderers/Breadcrumb.vue'),
      source('vamis/src/renderers/QuickEditHost.vue'),
    ].join('\n')
    expect(renderers).not.toMatch(/class="[^"]*(?:menu|popover)[^"]*\babsolute\b/i)
    expect(renderers).not.toMatch(/class="[^"]*\babsolute\b[^"]*(?:menu|popover)[^"]*"/i)
  })
})
