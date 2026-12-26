import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { popOverOverlaySchema } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function btnByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === text)
}

describe('B-F01 PopOver dialog/drawer close action localization and custom actions override', () => {
  it('localizes default popOver close action label zh/en while honoring custom popOver.actions and opening real dialog/drawer', async () => {
    const overlayFn = popOverOverlaySchema as (s: unknown, d?: Record<string, unknown>, closeLabel?: string) => { actions?: Array<{ label?: string }> }
    expect(overlayFn({ popOver: { body: 'x' } }, {}, 'Close').actions?.[0]?.label).toBe('Close')
    expect(overlayFn({ popOver: { body: 'x' } }).actions?.[0]?.label).toBe('关闭')
    expect(overlayFn({ popOver: { body: 'x', actions: [{ type: 'button', label: '自有动作', actionType: 'cancel' }] } }, {}, 'Close').actions?.[0]?.label).toBe('自有动作')

    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'container',
      body: [
        { type: 'tpl', tpl: '弹窗入口', id: 'pop-dlg-src', popOver: { mode: 'dialog', title: '详情弹窗', body: '弹窗正文内容' } },
        { type: 'tpl', tpl: '抽屉入口', id: 'pop-drw-src', popOver: { mode: 'drawer', title: '详情抽屉', body: '抽屉正文内容' } },
        { type: 'tpl', tpl: '自定义动作入口', id: 'pop-custom-src', popOver: { mode: 'dialog', body: '自定义正文', actions: [{ type: 'button', label: '自有动作', actionType: 'cancel' }] } },
      ],
    }, { locale: 'zh-CN' }, {} as never)
    mounts.push(scoped)
    await flush()

    const icons = () => [...host.querySelectorAll<HTMLElement>('.vamis-popover-btn')]
    icons()[0].click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="dialog"]')).toBeTruthy())
    const dlgZh = document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')!
    expect(dlgZh.textContent).toContain('详情弹窗')
    expect(dlgZh.textContent).toContain('弹窗正文内容')
    const closeZh = btnByText(dlgZh, '关闭')
    expect(closeZh).toBeTruthy()
    closeZh!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="dialog"]')).toBeNull())

    scoped.updateProps({ locale: 'en-US' })
    await flush()
    icons()[0].click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="dialog"]')).toBeTruthy())
    const dlgEn = document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')!
    expect(dlgEn.textContent).toContain('弹窗正文内容')
    expect(btnByText(dlgEn, 'Close'), `buttons: ${[...dlgEn.querySelectorAll('button')].map((b) => b.textContent?.trim()).join(',')}`).toBeTruthy()
    btnByText(dlgEn, 'Close')!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="dialog"]')).toBeNull())

    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    icons()[1].click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')).toBeTruthy())
    const drw = document.querySelector<HTMLElement>('[data-vamis-overlay="drawer"]')!
    expect(drw.textContent).toContain('详情抽屉')
    expect(drw.textContent).toContain('抽屉正文内容')
    drw.querySelector<HTMLButtonElement>('.vamis-drawer-close')?.click()
    if (!btnByText(drw, '关闭')) {
      await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')).toBeNull())
    } else {
      btnByText(drw, '关闭')!.click()
      await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')).toBeNull())
    }

    icons()[2].click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="dialog"]')).toBeTruthy())
    const dlgCustom = document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')!
    expect(btnByText(dlgCustom, '自有动作')).toBeTruthy()
    btnByText(dlgCustom, '自有动作')!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="dialog"]')).toBeNull())
  }, 20000)
})
