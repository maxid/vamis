// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { popOverHostPropertyPanelLayout } from './panel-metadata'
import { bfFlush, runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 popOver host property A/B on real tpl host and PopOverHost', () => {
  it('upgrades host property panel via contract only (B-only popOverEnabled) on real tpl+PopOverHost, preserves nested popOver/unknown fields and restores live layer editing in B2', async () => {
    const initial: SchemaObject = {
      type: 'tpl',
      tpl: '宿主正文内容',
      popOver: { title: '嵌套标题', body: '嵌套正文', trigger: 'click' },
      popOverEnableOn: '1 == 1',
      themeCss: { keepPopTheme: { fontSize: '21px' } },
      wrapperCustomStyle: { '.keep-pop': { marginLeft: '2px' } },
      unknownPop: { keep: [0, false, ''] },
      onEvent: {
        keepPopEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-POP-EVT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'popover',
      type: 'tpl',
      initial,
      filter: { excludeProps: ['popOverEnabled'], excludeOptionValues: { textOverflow: ['ellipsis'] } },
      bEventNames: [],
      skipEvents: true,
      bOnlyPropName: 'popOverEnabled',
      bWrite: { kind: 'switch', name: 'popOverEnabled', expectValue: true },
      aWrite: { kind: 'input', name: 'popOverEnableOn', value: '1 == 2', expectValue: '1 == 2' },
      configureManager: (m, resolveProps) => {
        const plugin = m.plugins.find((p) => p.rendererName === 'tpl' && (p as unknown as { contractPanelLayout?: boolean }).contractPanelLayout === true) as unknown as { panelBody: SchemaObject[] } | undefined
        expect(plugin).toBeTruthy()
        plugin!.panelBody = popOverHostPropertyPanelLayout()
        m.pluginProperties['tpl'] = () => resolveProps('popOver')
      },
    })
    expect(res.fullPropNames).toEqual(['popOver', 'popOverEnable', 'popOverEnabled', 'popOverEnableOn', 'textOverflow'])
    expect(res.aPropNames).toEqual(['popOver', 'popOverEnable', 'popOverEnableOn', 'textOverflow'])

    // A's popOverEnableOn '1 == 2' survived B2 reopen: real PopOverHost is disabled (slot-only, no .vamis-popover-host).
    const mB2 = res.managerB2
    expect(mB2.schema.popOverEnableOn).toBe('1 == 2')
    expect(res.b2.querySelector('[data-vamis-popover]')).toBeNull()

    // B2 restored popOverEnableOn input can re-enable real PopOverHost on canvas with exact undo/redo.
    const input = res.b2.querySelector<HTMLInputElement>('.vamis-editor-right-panel .vamis-form-item[data-name="popOverEnableOn"] input')!
    expect(input).toBeTruthy()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '1 == 1')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await bfFlush()
    expect(mB2.schema.popOverEnableOn).toBe('1 == 1')
    expect(res.b2.querySelector('[data-editor-canvas] [data-vamis-popover]')).toBeTruthy()
    mB2.undo()
    await bfFlush()
    expect(mB2.schema.popOverEnableOn).toBe('1 == 2')
    expect(res.b2.querySelector('[data-editor-canvas] [data-vamis-popover]')).toBeNull()
    mB2.redo()
    await bfFlush()
    expect(res.b2.querySelector('[data-editor-canvas] [data-vamis-popover]')).toBeTruthy()

    // Real nested popOver icon opens real local layer from B2 canvas.
    res.b2.querySelector<HTMLElement>('[data-editor-canvas] .vamis-popover-btn')!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-popover-layer]')?.textContent).toContain('嵌套正文'))

    const lookup = getComponentContract('popOver')
    expect(lookup.status).toBe('found')
    const locales = getComponentContractLocales('popOver')
    if (lookup.status === 'found' && locales.status === 'found') {
      expect(validateComponentContractLocales(lookup.contract, locales.locales)).toEqual([])
    }
  }, 60000)
})
