// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function flush(times = 5) {
  for (let i = 0; i < times; i += 1) await nextTick()
}

async function waitFor(check: () => boolean, timeout = 2000) {
  const start = Date.now()
  while (!check()) {
    if (Date.now() - start > timeout) throw new Error('waitFor timeout')
    await new Promise((resolve) => setTimeout(resolve, 20))
    await nextTick()
  }
  await nextTick()
}

function mountOne(schema: Record<string, unknown>, data?: Record<string, unknown>, envExtra?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data === undefined ? undefined : { data }, envExtra as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return host
}

describe('Action.vue real runtime for complex tooltip, confirm and badge props', () => {
  it('opens real tooltip bubbles for string tooltip at each tooltipPlacement and defaults to top without writing placement', async () => {
    for (const [placement, expectedPlace] of [
      [undefined, 'top'],
      ['top', 'top'],
      ['right', 'right'],
      ['bottom', 'bottom'],
      ['left', 'left'],
    ] as const) {
      const schema: Record<string, unknown> = { type: 'button', label: `按钮-${String(placement)}`, tooltip: '普通提示 ${who}' }
      if (placement !== undefined) schema.tooltipPlacement = placement
      const host = mountOne(schema, { who: 'Vamis' })
      await flush()

      const trigger = host.querySelector<HTMLElement>('[data-vamis-action]')!
      trigger.dispatchEvent(new MouseEvent('mouseenter'))
      await waitFor(() => document.body.querySelector('.vamis-tooltip') !== null)
      const tip = document.body.querySelector<HTMLElement>('.vamis-tooltip')!
      expect(tip.textContent).toContain('普通提示 Vamis')
      expect(tip.getAttribute('data-place')).toBe(expectedPlace)
      expect(tip.className).toContain(`vamis-tooltip--${expectedPlace}`)

      mounts.pop()?.unmount()
      document.body.innerHTML = ''
    }
  })

  it('opens TooltipObject tooltip with object placement taking precedence over Action tooltipPlacement', async () => {
    const host = mountOne({
      type: 'action',
      label: '对象提示按钮',
      tooltipPlacement: 'right',
      tooltip: {
        title: '对象标题',
        content: '对象内容 <strong>重点</strong>',
        placement: 'left',
      },
    })
    await flush()

    host.querySelector<HTMLElement>('[data-vamis-action]')!.dispatchEvent(new MouseEvent('mouseenter'))
    await waitFor(() => document.body.querySelector('.vamis-tooltip') !== null)
    const tip = document.body.querySelector<HTMLElement>('.vamis-tooltip')!
    expect(tip.getAttribute('data-place')).toBe('left')
    expect(tip.querySelector('.vamis-tooltip__title')?.textContent).toBe('对象标题')
    expect(tip.querySelector('.vamis-tooltip__body strong')?.textContent).toBe('重点')
  })

  it('shows disabledTip on disabled Action and never falls back to normal tooltip when disabledTip is absent', async () => {
    const host = mountOne({
      type: 'button',
      label: '禁用甲',
      disabled: true,
      tooltip: '普通提示',
      disabledTip: '禁用专属提示',
    })
    await flush()
    const trigger = host.querySelector<HTMLElement>('[data-vamis-action]')!
    expect(trigger.querySelector('button')?.disabled).toBe(true)
    trigger.dispatchEvent(new MouseEvent('mouseenter'))
    await waitFor(() => document.body.querySelector('.vamis-tooltip') !== null)
    const tip = document.body.querySelector<HTMLElement>('.vamis-tooltip')!
    expect(tip.textContent).toContain('禁用专属提示')
    expect(tip.textContent).not.toContain('普通提示')

    mounts.pop()?.unmount()
    document.body.innerHTML = ''

    const fallbackHost = mountOne({
      type: 'button',
      label: '禁用乙',
      disabled: true,
      tooltip: '普通提示不应回退',
    })
    await flush()
    fallbackHost.querySelector<HTMLElement>('[data-vamis-action]')!.dispatchEvent(new MouseEvent('mouseenter'))
    await new Promise((resolve) => setTimeout(resolve, 60))
    await flush()
    expect(document.body.querySelector('.vamis-tooltip')).toBeNull()
  })

  it('runs Action confirmText/confirmTitle gate on real click and treats empty string or false confirmText as no confirmation', async () => {
    const confirm = vi.fn(async () => false)
    const notify = vi.fn()
    const host = mountOne(
      {
        type: 'page',
        data: { item: '订单A' },
        body: [
          {
            type: 'button',
            label: '执行删除',
            confirmText: '确认删除 ${item}？',
            confirmTitle: '危险操作确认',
            actionType: 'toast',
            msg: '删除完成',
          },
          { type: 'button', label: '空串直接执行', confirmText: '', actionType: 'toast', msg: '空串执行完成' },
          { type: 'button', label: 'false直接执行', confirmText: false, actionType: 'toast', msg: 'false执行完成' },
        ],
      },
      undefined,
      { confirm, notify },
    )
    await flush()

    const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>('button'))
    expect(buttons).toHaveLength(3)
    buttons[0].click()
    await waitFor(() => confirm.mock.calls.length === 1)
    expect(confirm).toHaveBeenLastCalledWith('确认删除 订单A？', '危险操作确认')
    expect(notify.mock.calls.some((call) => call[1] === '删除完成')).toBe(false)

    confirm.mockResolvedValue(true)
    buttons[0].click()
    await waitFor(() => notify.mock.calls.some((call) => call[1] === '删除完成'))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(confirm).toHaveBeenLastCalledWith('确认删除 订单A？', '危险操作确认')

    buttons[1].click()
    await waitFor(() => notify.mock.calls.some((call) => call[1] === '空串执行完成'))
    buttons[2].click()
    await waitFor(() => notify.mock.calls.some((call) => call[1] === 'false执行完成'))
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('renders badge object text and numeric dot on real Action BadgeHost path', async () => {
    const host = mountOne({
      type: 'page',
      body: [
        { type: 'button', label: '文字徽章', badge: { mode: 'text', text: 15, overflowCount: 20, level: 'success' } },
        { type: 'button', label: '圆点徽章', badge: 5 },
      ],
    })
    await flush()

    const marks = host.querySelectorAll<HTMLElement>('[data-vamis-badge]')
    expect(marks).toHaveLength(2)
    expect(marks[0].classList.contains('vamis-badge__text')).toBe(true)
    expect(marks[0].textContent?.trim()).toBe('15')
    expect(marks[1].classList.contains('vamis-badge__dot')).toBe(true)
  })
})
