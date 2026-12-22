import { describe, expect, it } from 'vitest'
import {
  drawerActions,
  drawerBody,
  drawerCloseOnEsc,
  drawerCloseOnOutside,
  drawerHasHeader,
  drawerPosition,
  drawerShowClose,
  drawerShowOverlay,
  drawerSize,
  drawerSizeClass,
  drawerTitle,
} from '../src/utils/drawer'
import { overlayFrameStyle } from '../src/utils/dialog'
import { makeTranslator } from '../src/locale'

describe('drawer defaults', () => {
  it('defaults position right / size md / showClose true / overlay true', () => {
    expect(drawerPosition({})).toBe('right')
    expect(drawerPosition({ position: 'left' })).toBe('left')
    expect(drawerPosition({ position: 'top' })).toBe('top')
    expect(drawerPosition({ position: 'bottom' })).toBe('bottom')
    expect(drawerPosition({ position: 'oops' })).toBe('right')
    // Amis UI Drawer.defaultProps.size = 'md'（只在 prop 为 undefined 时生效）。
    expect(drawerSize({})).toBe('md')
    expect(drawerSize({ size: '' })).toBe('')
    expect(drawerSize({ size: 'xs' })).toBe('xs')
    expect(drawerSize({ size: 'xl' })).toBe('xl')
    expect(drawerSize({ size: 'full' })).toBe('')
    expect(drawerShowClose({})).toBe(true)
    expect(drawerShowClose({ showCloseButton: false })).toBe(false)
    expect(drawerShowOverlay({})).toBe(true)
    expect(drawerShowOverlay({ overlay: false })).toBe(false)
    expect(drawerCloseOnEsc({})).toBe(false)
    expect(drawerCloseOnEsc({ closeOnEsc: true })).toBe(true)
    expect(drawerCloseOnOutside({})).toBe(false)
  })

  it('maps size to width / height classes by position', () => {
    expect(drawerSizeClass({})).toContain('500px')
    expect(drawerSizeClass({ size: '' })).toContain('400px')
    expect(drawerSizeClass({ size: 'xs' })).toContain('200px')
    expect(drawerSizeClass({ size: 'sm' })).toContain('300px')
    expect(drawerSizeClass({ size: 'md' })).toContain('500px')
    expect(drawerSizeClass({ size: 'lg' })).toContain('800px')
    expect(drawerSizeClass({ size: 'xl' })).toContain('90%')
    expect(drawerSizeClass({ position: 'bottom', size: 'sm' })).toContain('h-[300px]')
  })

  it('reads title / body / default close+confirm / custom size', () => {
    expect(drawerTitle({ title: '抽屉 ${who}' }, { who: '甲' })).toBe('抽屉 甲')
    expect(drawerHasHeader({})).toBe(false)
    expect(drawerHasHeader({ title: '' })).toBe(false)
    expect(drawerHasHeader({ title: '标题' })).toBe(true)
    expect(drawerHasHeader({ title: { type: 'tpl', tpl: '标题' } })).toBe(true)
    expect(drawerHasHeader({ title: 0 })).toBe(false)
    expect(drawerBody({ body: '文案' })).toEqual(['文案'])
    expect(drawerBody({ body: { type: 'form', body: [] } })).toEqual([
      { type: 'form', mode: 'horizontal', wrapWithPanel: false, body: [] },
    ])
    expect(drawerActions({})).toEqual([
      { type: 'button', actionType: 'close', label: '取消' },
      { type: 'button', actionType: 'confirm', label: '确认', primary: true },
    ])
    expect(drawerActions({}, makeTranslator('en-US'))).toEqual([
      { type: 'button', actionType: 'close', label: 'Cancel' },
      { type: 'button', actionType: 'confirm', label: 'Confirm', primary: true },
    ])
    expect(drawerActions({ actions: [] })).toEqual([])
    expect(overlayFrameStyle({ width: 300 }, 'drawer')).toEqual({ width: '300px' })
    expect(overlayFrameStyle({ position: 'bottom', height: 240 }, 'drawer')).toEqual({
      height: '240px',
    })
    expect(overlayFrameStyle({ position: 'top', width: 300, height: 240 }, 'drawer')).toEqual({
      height: '240px',
    })
    expect(overlayFrameStyle({ position: 'right', width: 300, height: 240 }, 'drawer')).toEqual({
      width: '300px',
    })
    expect(overlayFrameStyle({ size: 'lg' }, 'drawer')).toEqual({})
  })
})
