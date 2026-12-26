// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'

vi.mock('@maxid-open/vamis/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
  return {
    ...actual,
    getComponentContract: (type: string) => {
      if (type.toLowerCase() === 'input-email') {
        return {
          status: 'unsupported' as const,
          requestedType: 'input-email',
          canonicalType: 'input-text',
          diagnostics: [
            {
              type: 'input-email',
              path: 'contract.properties[1].name',
              reason: 'Duplicate property name "block" in contract.properties',
            },
          ],
        }
      }
      return actual.getComponentContract(type)
    },
  }
})

import { resolveEditorProperties } from './property-contract'
import { EditorManager } from './manager'
import './builtins'

describe('unsupported/absent property contract handling in editor resolver', () => {
  it('returns empty properties with diagnostics for unsupported contracts without falling back to contract block or legacy lists', () => {
    const unsupported = resolveEditorProperties({ type: 'input-email' })
    expect(unsupported.source).toBe('unsupported')
    expect(unsupported.properties).toEqual([])
    expect(unsupported.diagnostics).toEqual([
      expect.objectContaining({
        type: 'input-email',
        path: 'contract.properties[1].name',
        reason: expect.stringContaining('Duplicate property name'),
      }),
    ])

    const absent = resolveEditorProperties({ type: 'no-such-component-xyz' })
    expect(absent.source).toBe('none')
    expect(absent.properties).toEqual([])
    expect(absent.diagnostics).toEqual([])

    const button = resolveEditorProperties({ type: 'button' })
    expect(button.source).toBe('contract')
    expect(button.properties.map((item) => item.name)).toEqual([
      'block',
      'label',
      'level',
      'size',
      'confirmText',
      'confirmTitle',
      'tooltip',
      'disabledTip',
      'tooltipPlacement',
      'badge',
      'icon',
      'rightIcon',
      'actionType',
      'msg',
      'url',
      'api',
      'activeLevel',
      'primary',
      'active',
      'activeClassName',
      'countDown',
      'countDownTpl',
      'hotKey',
      'loading',
      'loadingOn',
      'redirect',
      'downloadFileName',
      'fileName',
      'blank',
      'copyFormat',
      'title',
      'iconOnly',
      'tooltipRootClose',
      'vendor',
      'popOverContainerSelector',
      'body',
      'feedback',
      'dialog',
      'drawer',
      'toast',
      'required',
      'nextCondition',
      'close',
      'tooltipTrigger',
      'reload',
      'args',
      'messages',
      'onClick',
    ])
  })
})

describe('EditorManager property contract diagnostics and APIs', () => {
  it('returns [] for unsupported plugin properties and deduplicates type/path/reason diagnostics without breaking button', () => {
    const manager = new EditorManager({ autoFocus: false }, { type: 'input-email' })
    expect(manager.getPluginProperties('input-email')).toEqual([])
    expect(manager.getPluginProperties('input-email')).toEqual([])
    expect(manager.getPluginProperties('button')?.map((item) => item.name)).toEqual([
      'block',
      'label',
      'level',
      'size',
      'confirmText',
      'confirmTitle',
      'tooltip',
      'disabledTip',
      'tooltipPlacement',
      'badge',
      'icon',
      'rightIcon',
      'actionType',
      'msg',
      'url',
      'api',
      'activeLevel',
      'primary',
      'active',
      'activeClassName',
      'countDown',
      'countDownTpl',
      'hotKey',
      'loading',
      'loadingOn',
      'redirect',
      'downloadFileName',
      'fileName',
      'blank',
      'copyFormat',
      'title',
      'iconOnly',
      'tooltipRootClose',
      'vendor',
      'popOverContainerSelector',
      'body',
      'feedback',
      'dialog',
      'drawer',
      'toast',
      'required',
      'nextCondition',
      'close',
      'tooltipTrigger',
      'reload',
      'args',
      'messages',
      'onClick',
    ])
    const diagnostics = manager.getPropertyContractDiagnostics()
    expect(diagnostics.filter((item) => item.type === 'input-email')).toHaveLength(1)
    expect(diagnostics[0]).toMatchObject({ type: 'input-email', path: 'contract.properties[1].name' })
  })
})
