import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 6; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 3; i += 1) await nextTick()
}

function mount(schema: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, {} as never)
  mounts.push(scoped)
  return host
}

const tipEl = () => document.querySelector<HTMLElement>('[role="tooltip"]')

describe('B-F01 TooltipWrapper runtime trigger/delay/enterable/rootClose/tag behavior', () => {
  it('opens and closes real overlay for hover/focus/click, honors delays, enterable layer hover, outside rootClose, disabled and wrapper tag whitelist', async () => {
    const hoverHost = mount({ type: 'tooltip-wrapper', tooltip: '悬浮提示甲', body: [{ type: 'tpl', tpl: '触发器甲' }] })
    await flush()
    const hoverTrigger = hoverHost.querySelector<HTMLElement>('[data-vamis-tooltip-wrapper]')!
    expect(tipEl()).toBeNull()
    hoverTrigger.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.waitFor(() => expect(tipEl()?.textContent).toContain('悬浮提示甲'))
    hoverTrigger.dispatchEvent(new MouseEvent('mouseleave'))
    await new Promise((r) => setTimeout(r, 50))
    expect(tipEl()).toBeTruthy()
    await vi.waitFor(() => expect(tipEl()).toBeNull(), { timeout: 1500 })

    const enterHost = mount({
      type: 'tooltip-wrapper',
      content: '可进入提示',
      trigger: ['hover'],
      mouseEnterDelay: 40,
      mouseLeaveDelay: 120,
      enterable: true,
      tooltipTheme: 'dark',
      showArrow: false,
      tooltipStyle: { fontSize: '15px' },
      tooltipClassName: 'custom-tip-cls',
      body: [{ type: 'tpl', tpl: '触发器乙' }],
    })
    await flush()
    const enterTrigger = enterHost.querySelector<HTMLElement>('[data-vamis-tooltip-wrapper]')!
    enterTrigger.dispatchEvent(new MouseEvent('mouseenter'))
    await new Promise((r) => setTimeout(r, 15))
    expect(tipEl()).toBeNull()
    await vi.waitFor(() => expect(tipEl()?.textContent).toContain('可进入提示'))
    const layer = tipEl()!
    expect(document.querySelector('.vamis-overlay--tooltip')?.className).toContain('custom-tip-cls')
    expect(layer.className).toContain('dark')
    expect(layer.querySelector('.vamis-tooltip__arrow')).toBeNull()
    expect(layer.style.fontSize).toBe('15px')
    enterTrigger.dispatchEvent(new MouseEvent('mouseleave'))
    await new Promise((r) => setTimeout(r, 20))
    layer.dispatchEvent(new MouseEvent('mouseenter'))
    await new Promise((r) => setTimeout(r, 150))
    expect(tipEl()?.textContent).toContain('可进入提示')
    layer.dispatchEvent(new MouseEvent('mouseleave'))
    await vi.waitFor(() => expect(tipEl()).toBeNull(), { timeout: 1500 })

    const clickHost = mount({ type: 'tooltip-wrapper', content: '点击提示', trigger: 'click', rootClose: true, body: [{ type: 'tpl', tpl: '点我' }] })
    await flush()
    const clickTrigger = clickHost.querySelector<HTMLElement>('[data-vamis-tooltip-wrapper]')!
    clickTrigger.click()
    await vi.waitFor(() => expect(tipEl()?.textContent).toContain('点击提示'))
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await vi.waitFor(() => expect(tipEl()).toBeNull())

    const noRootCloseHost = mount({ type: 'tooltip-wrapper', content: '不外侧关', trigger: 'click', rootClose: false, body: [{ type: 'tpl', tpl: '点我2' }] })
    await flush()
    noRootCloseHost.querySelector<HTMLElement>('[data-vamis-tooltip-wrapper]')!.click()
    await vi.waitFor(() => expect(tipEl()?.textContent).toContain('不外侧关'))
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 60))
    expect(tipEl()?.textContent).toContain('不外侧关')
    noRootCloseHost.querySelector<HTMLElement>('[data-vamis-tooltip-wrapper]')!.click()
    await vi.waitFor(() => expect(tipEl()).toBeNull())

    const disabledHost = mount({ type: 'tooltip-wrapper', tooltip: '禁用提示', disabled: true, trigger: ['click', 'hover'], body: [{ type: 'tpl', tpl: '禁用触发' }] })
    await flush()
    const dTrig = disabledHost.querySelector<HTMLElement>('[data-vamis-tooltip-wrapper]')!
    dTrig.dispatchEvent(new MouseEvent('mouseenter'))
    dTrig.click()
    await new Promise((r) => setTimeout(r, 60))
    expect(tipEl()).toBeNull()

    const tagHost = mount({ type: 'tooltip', content: '别名提示', wrapperComponent: 'script', inline: true, body: [{ type: 'tpl', tpl: '别名包裹' }] })
    await flush()
    expect(tagHost.querySelector('span[data-vamis-tooltip-wrapper]')).toBeTruthy()
    const secHost = mount({ type: 'tooltip-wrapper', content: '块级提示', wrapperComponent: 'section', body: [{ type: 'tpl', tpl: '块包裹' }] })
    await flush()
    expect(secHost.querySelector('section[data-vamis-tooltip-wrapper]')).toBeTruthy()
  }, 20000)
})
