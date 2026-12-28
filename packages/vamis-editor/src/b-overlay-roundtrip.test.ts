// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const EVENTS = ['click', 'mouseenter', 'mouseleave', 'confirm', 'cancel']

describe('B-Overlay A/B and B->A->B fidelity', () => {
  it('dialog upgrades draggable and confirm only in B, keeps unknown schema through A and restores full events in B2', async () => {
    const initial: SchemaObject = {
      type: 'dialog',
      id: 'dialog-roundtrip-1',
      title: '旧弹窗',
      body: '旧正文',
      size: 'md',
      width: 420,
      height: '260px',
      confirm: true,
      draggable: false,
      showCloseButton: true,
      unknownDialog: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownDialogEnum: 'legacy-dialog-value',
      themeCss: { unknownDialogTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-dialog': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        confirm: { actions: [{ actionType: 'toast', msg: 'KEEP-DIALOG-CONFIRM' }] },
        customDialogEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-DIALOG' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'dialog',
      initial,
      filter: { excludeProps: ['draggable'], excludeEvents: ['confirm'] },
      bEventNames: EVENTS,
      bOnlyPropName: 'draggable',
      bOnlyEventName: 'confirm',
      bWrite: { kind: 'switch', name: 'draggable', expectValue: true },
      aWrite: { kind: 'switch', name: 'showCloseButton', expectValue: false },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] [data-vamis-dialog-inline]')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(19)
    expect(res.aPropNames).not.toContain('draggable')
    expect(res.aEvents).not.toContain('confirm')
    expect(res.b1Events).toContain('confirm')
    expect(res.managerB2.getPluginEvents('dialog')?.map((event) => event.eventName)).toEqual(EVENTS)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    expect(res.b1StyleNames).toEqual([
      'dialogClassName', 'dialogMaskClassName', 'dialogHeaderClassName',
      'dialogTitleClassName', 'dialogBodyClassName', 'dialogFooterClassName',
    ])
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('dialog').status).toBe('found')
  }, 120000)

  it('drawer upgrades overlay and cancel only in B, keeps unknown schema through A and restores full events in B2', async () => {
    const initial: SchemaObject = {
      type: 'drawer',
      id: 'drawer-roundtrip-1',
      title: '旧抽屉',
      body: '旧正文',
      position: 'right',
      size: 'md',
      width: 420,
      height: '260px',
      overlay: true,
      confirm: true,
      showCloseButton: true,
      unknownDrawer: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownDrawerEnum: 'legacy-drawer-value',
      themeCss: { unknownDrawerTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-drawer': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        cancel: { actions: [{ actionType: 'toast', msg: 'KEEP-DRAWER-CANCEL' }] },
        customDrawerEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-DRAWER' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'drawer',
      initial,
      filter: { excludeProps: ['overlay'], excludeEvents: ['cancel'] },
      bEventNames: EVENTS,
      bOnlyPropName: 'overlay',
      bOnlyEventName: 'cancel',
      bWrite: { kind: 'switch', name: 'overlay', expectValue: false },
      aWrite: { kind: 'switch', name: 'showCloseButton', expectValue: false },
      eventTarget: (el) =>
        el.querySelector('[data-editor-canvas] [data-vamis-drawer-inline]')?.closest('.vamis-node') || null,
    })
    expect(res.fullPropNames).toHaveLength(17)
    expect(res.aPropNames).not.toContain('overlay')
    expect(res.aEvents).not.toContain('cancel')
    expect(res.b1Events).toContain('cancel')
    expect(res.managerB2.getPluginEvents('drawer')?.map((event) => event.eventName)).toEqual(EVENTS)
    expect((cleanNodeSourceValue(res.managerB2.schema) as SchemaObject).onEvent).toEqual(initial.onEvent)
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    expect(res.b1StyleNames).toEqual([
      'drawerClassName', 'drawerMaskClassName', 'drawerHeaderClassName',
      'drawerTitleClassName', 'drawerBodyClassName', 'drawerFooterClassName',
    ])
    expect(cleanNodeSourceValue(initial as SchemaObject)).toBeTruthy()
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('drawer').status).toBe('found')
  }, 120000)
})
