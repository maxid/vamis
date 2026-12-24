import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema)
  mounts.push(scoped)
  return host
}

describe('data-tooltip UI', () => {
  it('teleports hover tooltips outside clipped preview containers', async () => {
    const host = mount({
      type: 'page',
      body: {
        type: 'container',
        className: 'preview-clip',
        style: { overflow: 'clip' },
        body: {
          type: 'tpl',
          tpl: '<button type="button" data-tooltip="共享提示" data-position="bottom">悬停</button>',
        },
      },
    })

    await nextTick()
    const trigger = host.querySelector<HTMLButtonElement>('[data-tooltip]')!
    trigger.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }))

    const tooltip = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-tooltip-attr-host .vamis-tooltip')
      expect(next).toBeTruthy()
      return next!
    })
    expect(tooltip.textContent?.trim()).toBe('共享提示')
    expect(tooltip.closest('.preview-clip')).toBeNull()
    expect(tooltip.closest('.vamis-tooltip-attr-host')).not.toBeNull()

    trigger.dispatchEvent(new MouseEvent('pointerout', { bubbles: true }))
    await vi.waitFor(() =>
      expect(document.querySelector('.vamis-tooltip-attr-host .vamis-tooltip')).toBeNull(),
    )
  })

  it('ignores disabled data-tooltip triggers', async () => {
    const host = mount({
      type: 'page',
      body: {
        type: 'tpl',
        tpl: '<button type="button" class="is-disabled" data-tooltip="不可显示">禁用</button>',
      },
    })

    await nextTick()
    host
      .querySelector<HTMLButtonElement>('[data-tooltip]')!
      .dispatchEvent(new MouseEvent('pointerover', { bubbles: true }))
    await nextTick()
    expect(document.querySelector('.vamis-tooltip-attr-host .vamis-tooltip')).toBeNull()
  })

  it('inherits the Vamis owner through teleported Dialogs', async () => {
    const host = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '打开',
        actionType: 'dialog',
        dialog: {
          title: '提示',
          showCloseButton: true,
          body: '内容',
        },
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('button')?.click()
    const close = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('[data-slot="dialog-close"][data-tooltip]')
      expect(next).toBeTruthy()
      return next!
    })
    expect(close.closest('[data-vamis-overlay-owner]')).not.toBeNull()
    expect(document.activeElement).not.toBe(close)
    expect(document.querySelector('.vamis-tooltip-attr-host .vamis-tooltip')).toBeNull()

    close.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }))
    const tooltip = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-tooltip-attr-host .vamis-tooltip')
      expect(next).toBeTruthy()
      return next!
    })
    expect(tooltip.textContent?.trim()).toBe('关闭')
  })
})
