import { describe, expect, it } from 'vitest'
import {
  panelActions,
  panelAffixFooter,
  panelBody,
  panelCollapsible,
  panelFooter,
  panelFooterPresent,
  panelHeader,
  panelShowBody,
  panelShowHeading,
  panelThemeClass,
  panelTitle,
} from '../src/utils/panel'

describe('panel heading', () => {
  it('uses title unless header is set', () => {
    expect(panelShowHeading({})).toBe(false)
    expect(panelShowHeading({ title: '面板标题' })).toBe(true)
    expect(panelTitle({ title: '面板标题' })).toBe('面板标题')
    expect(panelShowHeading({ title: false })).toBe(false)
    expect(panelShowHeading({ title: '' })).toBe(false)
  })

  it('lets header replace title', () => {
    expect(panelHeader({ header: '自定义头', title: '面板标题' })).toBe('自定义头')
    expect(panelTitle({ header: '自定义头', title: '面板标题' })).toBeUndefined()
    expect(panelShowHeading({ header: { type: 'tpl', tpl: '头' } })).toBe(true)
  })

  it('uses Amis truthy checks for header / title', () => {
    // Amis Panel.tsx：header ? ... : title ? ...；空数组 header 为 truthy，0 / '' / false 不是。
    expect(panelHeader({ header: [] })).toEqual([])
    expect(panelShowHeading({ header: [], title: '标题' })).toBe(true)
    expect(panelTitle({ header: [], title: '标题' })).toBeUndefined()
    expect(panelTitle({ title: 0 })).toBeUndefined()
    expect(panelTitle({ title: '0' })).toBe('0')
    expect(panelShowHeading({ title: 0 })).toBe(false)
  })
})

describe('panel body / footer / actions', () => {
  it('keeps string body and omits empty', () => {
    expect(panelShowBody({ body: '面板内容' })).toBe(true)
    expect(panelBody({ body: '面板内容' })).toEqual(['面板内容'])
    expect(panelShowBody({})).toBe(false)
    expect(panelBody({ body: ['a', 'b'] })).toEqual(['a', 'b'])
  })

  it('reads footer nodes', () => {
    expect(panelFooter({ footer: '底部' })).toEqual(['底部'])
    expect(panelFooter({})).toEqual([])
  })

  it('treats truthy footer as present (including empty array)', () => {
    // Amis `footer && footerDoms.push(...)`：空数组也会生成 footer div，空串 / false / 0 不生成。
    expect(panelFooterPresent({ footer: [] })).toBe(true)
    expect(panelFooterPresent({ footer: '底部' })).toBe(true)
    expect(panelFooterPresent({ footer: '' })).toBe(false)
    expect(panelFooterPresent({ footer: false })).toBe(false)
    expect(panelFooterPresent({ footer: 0 })).toBe(false)
    expect(panelFooterPresent({})).toBe(false)
  })

  it('defaults action type to button like Amis render', () => {
    expect(panelActions({})).toEqual([])
    expect(
      panelActions({
        actions: [{ label: '按钮 1', actionType: 'dialog' }, { type: 'submit', label: '提交' }],
      }),
    ).toEqual([
      { label: '按钮 1', actionType: 'dialog', type: 'button' },
      { type: 'submit', label: '提交' },
    ])
  })
})

describe('panel affixFooter / collapsible', () => {
  it('treats true and always as sticky footer', () => {
    expect(panelAffixFooter({})).toBe(false)
    expect(panelAffixFooter({ affixFooter: true })).toBe(true)
    expect(panelAffixFooter({ affixFooter: 'always' })).toBe(true)
    expect(panelAffixFooter({ affixFooter: false })).toBe(false)
    // Amis 用三元 truthy 判断（`affixFooter ? 'Panel-fixedBottom' : ''`）
    expect(panelAffixFooter({ affixFooter: 'yes' })).toBe(true)
  })

  it('keeps collapsible opt-in', () => {
    expect(panelCollapsible({})).toBe(false)
    expect(panelCollapsible({ collapsible: true })).toBe(true)
  })
})

describe('panelThemeClass', () => {
  it('defaults to Panel--default like Amis empty className', () => {
    expect(panelThemeClass({})).toBe('Panel--default')
    expect(panelThemeClass({ className: 'mb-0' })).toBe('Panel--default')
  })

  it('picks Amis editor color variants from className', () => {
    expect(panelThemeClass({ className: 'Panel--primary' })).toBe('Panel--primary')
    expect(panelThemeClass({ className: 'mb-0 Panel--success' })).toBe('Panel--success')
    expect(panelThemeClass({ className: { 'Panel--danger': true } })).toBe('Panel--danger')
  })

  it('falls back to panelClassName and interpolates templates', () => {
    expect(panelThemeClass({ panelClassName: 'Panel--info' })).toBe('Panel--info')
    expect(panelThemeClass({ className: 'Panel--${level}' }, { level: 'warning' })).toBe(
      'Panel--warning',
    )
  })
})
