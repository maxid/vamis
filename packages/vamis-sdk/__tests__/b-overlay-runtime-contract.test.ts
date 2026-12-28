// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface CapturedEvent {
  type: string
  data: Record<string, any>
  hasContext: boolean
  prevented: boolean
}

const captured: CapturedEvent[] = []
let preventOnceCount = 0

registerAction('bOverlayCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  captured.push({
    type: event.type,
    data: { ...((event.data || {}) as Record<string, any>) },
    hasContext: Boolean(event.context && Object.keys(event.context).length > 0),
    prevented: event.prevented,
  })
})

registerAction('bOverlayPrevent', (_action, ctx) => {
  ctx.event?.preventDefault()
})

registerAction('bOverlayPreventOnce', (_action, ctx) => {
  preventOnceCount += 1
  if (preventOnceCount === 1) ctx.event?.preventDefault()
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

beforeEach(() => {
  captured.length = 0
  preventOnceCount = 0
})

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  captured.length = 0
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: {
    data?: Record<string, unknown>
    locale?: string
    notify?: (level: string, msg: string, conf?: Record<string, unknown>) => void
  } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const env = options.notify ? { notify: options.notify } : {}
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.data ? { data: options.data } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
    },
    env,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function clickButton(root: ParentNode, text: string) {
  const button = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
    (node) => (node.textContent || '').trim() === text,
  )
  if (!button) throw new Error(`Button not found: ${text}`)
  button.click()
}

function dialogOverlay() {
  return document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')
}

function drawerOverlay() {
  return document.querySelector<HTMLElement>('[data-vamis-overlay="drawer"]')
}

function overlayCloseButton(kind: 'dialog' | 'drawer') {
  return document.querySelector<HTMLElement>(
    kind === 'dialog' ? '[data-vamis-overlay="dialog"] [data-slot="dialog-close"]' : '.vamis-drawer-close',
  )
}

describe('B-Overlay runtime contract: inline Dialog/Drawer host surface', () => {
  it('renders inline dialog/drawer classes, themeCss, wrapperCustomStyle and host mouse events once', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'dialog',
            id: 'inline-dialog-1',
            title: '内嵌弹窗',
            body: '内嵌正文',
            size: 'sm',
            width: 360,
            height: '200px',
            headerClassName: 'inline-h',
            bodyClassName: 'inline-b',
            footerClassName: 'inline-f',
            confirm: false,
            themeCss: {
              dialogClassName: { 'background:default': 'rgb(10, 20, 30)' },
              dialogMaskClassName: { 'background:default': 'rgb(1, 2, 3)' },
              dialogHeaderClassName: { 'background:default': 'rgb(4, 5, 6)' },
              dialogTitleClassName: { 'font:default': { fontSize: '21px' } },
              dialogBodyClassName: { 'color:default': 'rgb(7, 8, 9)' },
              dialogFooterClassName: { 'background:default': 'rgb(11, 12, 13)' },
            },
            wrapperCustomStyle: { root: { 'letter-spacing': '3px' } },
            onEvent: {
              click: { actions: [{ actionType: 'bOverlayCapture' }] },
              mouseenter: { actions: [{ actionType: 'bOverlayCapture' }] },
              mouseleave: { actions: [{ actionType: 'bOverlayCapture' }] },
            },
          },
          {
            type: 'drawer',
            id: 'inline-drawer-1',
            title: '内嵌抽屉',
            body: '抽屉正文',
            position: 'left',
            size: 'lg',
            overlay: false,
            confirm: false,
            themeCss: {
              drawerClassName: { 'background:default': 'rgb(20, 30, 40)' },
              drawerMaskClassName: { 'background:default': 'rgb(2, 3, 4)' },
              drawerHeaderClassName: { 'background:default': 'rgb(5, 6, 7)' },
              drawerTitleClassName: { 'font:default': { fontSize: '22px' } },
              drawerBodyClassName: { 'color:default': 'rgb(8, 9, 10)' },
              drawerFooterClassName: { 'background:default': 'rgb(12, 13, 14)' },
            },
            wrapperCustomStyle: { root: { 'letter-spacing': '4px' } },
          },
        ],
      },
    )
    await flush(10)
    const dialog = host.querySelector<HTMLElement>('[data-vamis-dialog-inline]')!
    expect(dialog).toBeTruthy()
    expect(dialog.classList.contains('vamis-dialog--sm')).toBe(true)
    expect(dialog.classList.contains('dialogClassName-inline-dialog-1')).toBe(true)
    expect(dialog.classList.contains('wrapperCustomStyle-inline-dialog-1')).toBe(true)
    expect(dialog.querySelector('.inline-h')?.classList.contains('dialogHeaderClassName-inline-dialog-1')).toBe(true)
    expect(dialog.querySelector('.inline-h')?.classList.contains('dialogTitleClassName-inline-dialog-1')).toBe(true)
    expect(dialog.querySelector('.inline-b')?.classList.contains('dialogBodyClassName-inline-dialog-1')).toBe(true)
    expect(dialog.querySelector('.inline-f')?.classList.contains('dialogFooterClassName-inline-dialog-1')).toBe(true)
    expect(dialog.textContent).toContain('内嵌弹窗')
    expect(dialog.textContent).toContain('内嵌正文')
    const dialogFooterButtons = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).map((node) =>
      (node.textContent || '').trim(),
    )
    expect(dialogFooterButtons).toEqual(['取消'])

    const drawer = host.querySelector<HTMLElement>('[data-vamis-drawer-inline]')!
    expect(drawer).toBeTruthy()
    expect(drawer.classList.contains('drawerClassName-inline-drawer-1')).toBe(true)
    expect(drawer.classList.contains('wrapperCustomStyle-inline-drawer-1')).toBe(true)
    expect(drawer.querySelector('.mb-3')?.classList.contains('drawerHeaderClassName-inline-drawer-1')).toBe(true)
    expect(drawer.querySelector('.mb-3')?.classList.contains('drawerTitleClassName-inline-drawer-1')).toBe(true)
    expect(drawer.querySelector('.space-y-3')?.classList.contains('drawerBodyClassName-inline-drawer-1')).toBe(true)
    expect(drawer.querySelector('.mt-4')?.classList.contains('drawerFooterClassName-inline-drawer-1')).toBe(true)
    expect(dialog.querySelector('.dialogMaskClassName-inline-dialog-1')).toBeNull()

    const dialogStyle = document.getElementById('amis-inline-dialog-1')
    expect(dialogStyle?.textContent).toContain('.dialogClassName-inline-dialog-1')
    expect(dialogStyle?.textContent).toContain('.dialogBodyClassName-inline-dialog-1')
    const drawerStyle = document.getElementById('amis-inline-drawer-1')
    expect(drawerStyle?.textContent).toContain('.drawerClassName-inline-drawer-1')
    expect(document.getElementById('amis-wrapperCustomStyle-inline-dialog-1')?.textContent).toContain(
      '.wrapperCustomStyle-inline-dialog-1',
    )

    const node = dialog.closest('.vamis-node')!
    node.dispatchEvent(new MouseEvent('mouseenter'))
    node.dispatchEvent(new MouseEvent('mouseleave'))
    dialog.click()
    await flush(8)
    expect(captured.map((item) => item.type)).toEqual(['mouseenter', 'mouseleave', 'click'])
    expect(captured.every((item) => item.hasContext)).toBe(true)
  })
})

describe('B-Overlay runtime contract: real Dialog overlay', () => {
  it('renders theme regions, exposes payload once for confirm/cancel, honors prevented, setValue and cleans styles', async () => {
    const { host } = mount(
      {
        type: 'page',
        data: { user: 'Alice', note: '初始' },
        body: [
          {
            type: 'button',
            label: '打开弹窗',
            actionType: 'dialog',
            dialog: {
              id: 'rt-dialog',
              name: 'rtDialog',
              title: '运行弹窗',
              body: [
                { type: 'tpl', tpl: '用户=${user}；备注=${note}；扩展=${extra}' },
                {
                  type: 'button',
                  label: '更新数据',
                  actionType: 'setValue',
                  componentId: 'rt-dialog',
                  args: { value: { note: '已更新' } },
                },
              ],
              data: { extra: '来自schema' },
              size: 'md',
              width: 520,
              height: 300,
              className: 'rt-dlg-root',
              headerClassName: 'rt-dlg-header',
              bodyClassName: 'rt-dlg-body',
              footerClassName: 'rt-dlg-footer',
              showCloseButton: true,
              closeOnEsc: true,
              closeOnOutside: true,
              confirm: true,
              disabled: false,
              draggable: true,
              themeCss: {
                dialogClassName: { 'background:default': 'rgb(10, 20, 30)' },
                dialogMaskClassName: { 'background:default': 'rgb(1, 2, 3)' },
                dialogHeaderClassName: { 'background:default': 'rgb(4, 5, 6)' },
                dialogTitleClassName: { 'font:default': { fontSize: '21px' } },
                dialogBodyClassName: { 'color:default': 'rgb(7, 8, 9)' },
                dialogFooterClassName: { 'background:default': 'rgb(11, 12, 13)' },
              },
              wrapperCustomStyle: {
                root: { 'letter-spacing': '3px' },
                '.rt-dlg-body': { 'line-height': '2' },
              },
              onEvent: {
                confirm: { actions: [{ actionType: 'bOverlayCapture' }] },
                cancel: { actions: [{ actionType: 'bOverlayPreventOnce' }, { actionType: 'bOverlayCapture' }] },
              },
            },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    clickButton(host, '打开弹窗')
    await vi.waitFor(() => expect(dialogOverlay()).toBeTruthy(), { timeout: 5000 })
    await flush(8)
    const overlay = dialogOverlay()!
    expect(overlay.classList.contains('vamis-dialog--md')).toBe(true)
    expect(overlay.classList.contains('rt-dlg-root')).toBe(true)
    expect(overlay.classList.contains('dialogClassName-rt-dialog')).toBe(true)
    expect(overlay.classList.contains('wrapperCustomStyle-rt-dialog')).toBe(true)
    expect(overlay.querySelector('[data-slot="dialog-header"]')?.classList.contains('rt-dlg-header')).toBe(true)
    expect(
      overlay.querySelector('[data-slot="dialog-header"]')?.classList.contains('dialogHeaderClassName-rt-dialog'),
    ).toBe(true)
    expect(overlay.querySelector('[data-slot="dialog-title"]')?.classList.contains('dialogTitleClassName-rt-dialog')).toBe(true)
    expect(overlay.querySelector('[data-vamis-overlay-body="dialog"]')?.classList.contains('rt-dlg-body')).toBe(true)
    expect(
      overlay.querySelector('[data-vamis-overlay-body="dialog"]')?.classList.contains('dialogBodyClassName-rt-dialog'),
    ).toBe(true)
    expect(overlay.querySelector('[data-slot="dialog-footer"]')?.classList.contains('rt-dlg-footer')).toBe(true)
    expect(
      overlay.querySelector('[data-slot="dialog-footer"]')?.classList.contains('dialogFooterClassName-rt-dialog'),
    ).toBe(true)
    const mask = document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')
    expect(mask?.classList.contains('dialogMaskClassName-rt-dialog')).toBe(true)
    expect(overlay.textContent).toContain('用户=Alice')
    expect(overlay.textContent).toContain('备注=初始')
    expect(overlay.textContent).toContain('扩展=来自schema')
    expect(document.getElementById('amis-rt-dialog')?.textContent).toContain('.dialogClassName-rt-dialog')
    expect(document.getElementById('amis-rt-dialog')?.textContent).toContain('.dialogMaskClassName-rt-dialog')
    expect(document.getElementById('amis-wrapperCustomStyle-rt-dialog')?.textContent).toContain(
      '.wrapperCustomStyle-rt-dialog',
    )
    expect(document.getElementById('amis-wrapperCustomStyle-rt-dialog')?.textContent).toContain('.rt-dlg-body')

    clickButton(overlay, '更新数据')
    await flush(8)
    expect(overlay.textContent).toContain('备注=已更新')

    const closeButton = overlayCloseButton('dialog')!
    expect(closeButton.getAttribute('aria-label')).toBe('关闭')
    closeButton.click()
    await flush(10)
    expect(dialogOverlay()).toBeTruthy()
    expect(captured).toHaveLength(1)
    expect(captured[0]).toMatchObject({ type: 'cancel', prevented: true })
    expect(captured[0].data).toMatchObject({ user: 'Alice', note: '已更新', extra: '来自schema' })

    closeButton.click()
    await vi.waitFor(() => expect(dialogOverlay()).toBeNull(), { timeout: 5000 })
    await flush(8)
    expect(captured.map((item) => item.type)).toEqual(['cancel', 'cancel'])
    expect(captured[1].prevented).toBe(false)
    expect(captured[1].data).toMatchObject({ user: 'Alice', note: '已更新' })
    expect(document.getElementById('amis-rt-dialog')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-rt-dialog')).toBeNull()

    clickButton(host, '打开弹窗')
    await vi.waitFor(() => expect(dialogOverlay()).toBeTruthy(), { timeout: 5000 })
    await flush(8)
    const reopened = dialogOverlay()!
    const footerButtons = Array.from(reopened.querySelectorAll<HTMLButtonElement>('[data-slot="dialog-footer"] button'))
    expect(footerButtons.map((node) => (node.textContent || '').trim())).toEqual(['取消', '确认'])
    footerButtons[1].click()
    await vi.waitFor(() => expect(dialogOverlay()).toBeNull(), { timeout: 5000 })
    await flush(8)
    const confirms = captured.filter((item) => item.type === 'confirm')
    expect(confirms).toHaveLength(1)
    expect(confirms[0].data).toMatchObject({ user: 'Alice', note: '初始', extra: '来自schema' })
    expect(confirms[0].hasContext).toBe(false)
    expect(captured.filter((item) => item.type === 'cancel')).toHaveLength(2)
    expect(document.getElementById('amis-rt-dialog')).toBeNull()
  })

  it('honors dialog showCloseButton/actions/confirm/disabled and custom actions labels', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'button',
            label: '关闭按钮隐藏',
            actionType: 'dialog',
            dialog: {
              id: 'rt-dialog-min',
              title: '最小弹窗',
              body: '内容',
              showCloseButton: false,
              actions: [],
            },
          },
          {
            type: 'button',
            label: '禁用弹窗',
            actionType: 'dialog',
            dialog: {
              id: 'rt-dialog-disabled',
              title: '禁用弹窗',
              body: '内容',
              disabled: true,
              confirm: false,
              actions: [
                { type: 'button', label: '只读确认', actionType: 'confirm', primary: true },
              ],
            },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    clickButton(host, '关闭按钮隐藏')
    await vi.waitFor(() => expect(dialogOverlay()).toBeTruthy(), { timeout: 5000 })
    await flush(6)
    let overlay = dialogOverlay()!
    expect(overlayCloseButton('dialog')).toBeNull()
    expect(overlay.querySelector('[data-slot="dialog-footer"]')).toBeNull()
    expect(overlay.textContent).toContain('最小弹窗')
    // programmatic cancel through a dialog button is not part of this fixture; close via host page state
    const hostScoped = mounts[0].scoped
    expect(hostScoped).toBeTruthy()
    // open the second dialog on top of the first to assert disabled flag on its actions
    clickButton(host, '禁用弹窗')
    await vi.waitFor(() => expect(document.querySelectorAll('[data-vamis-overlay="dialog"]').length).toBe(2), {
      timeout: 5000,
    })
    await flush(6)
    const dialogOverlays = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"]')
    overlay = dialogOverlays[dialogOverlays.length - 1]
    expect(overlay.textContent).toContain('禁用弹窗')
    expect(overlay.querySelector('[data-slot="dialog-close"]')).toBeTruthy()
    const actionButton = Array.from(overlay.querySelectorAll<HTMLButtonElement>('[data-slot="dialog-footer"] button')).find(
      (node) => (node.textContent || '').trim() === '只读确认',
    )
    expect(actionButton).toBeTruthy()
    expect(actionButton!.disabled).toBe(true)
  })
})

describe('B-Overlay runtime contract: real Drawer overlay', () => {
  it('renders position/theme regions, exposes payload once for confirm/cancel, honors prevented, setValue and style cleanup', async () => {
    const { host } = mount(
      {
        type: 'page',
        data: { user: 'Bob', note: '抽屉初始' },
        body: [
          {
            type: 'button',
            label: '打开抽屉',
            actionType: 'drawer',
            drawer: {
              id: 'rt-drawer',
              name: 'rtDrawer',
              title: '运行抽屉',
              position: 'left',
              size: 'lg',
              width: '460px',
              height: 300,
              className: 'rt-drw-root',
              headerClassName: 'rt-drw-header',
              bodyClassName: 'rt-drw-body',
              footerClassName: 'rt-drw-footer',
              overlay: true,
              showCloseButton: true,
              closeOnEsc: true,
              closeOnOutside: true,
              confirm: true,
              body: [
                { type: 'tpl', tpl: '抽屉用户=${user}；备注=${note}' },
                {
                  type: 'button',
                  label: '更新抽屉',
                  actionType: 'setValue',
                  componentId: 'rtDrawer',
                  args: { value: { note: '抽屉已更新' } },
                },
              ],
              themeCss: {
                drawerClassName: { 'background:default': 'rgb(20, 30, 40)' },
                drawerMaskClassName: { 'background:default': 'rgb(2, 3, 4)' },
                drawerHeaderClassName: { 'background:default': 'rgb(5, 6, 7)' },
                drawerTitleClassName: { 'font:default': { fontSize: '22px' } },
                drawerBodyClassName: { 'color:default': 'rgb(8, 9, 10)' },
                drawerFooterClassName: { 'background:default': 'rgb(12, 13, 14)' },
              },
              wrapperCustomStyle: {
                root: { 'letter-spacing': '4px' },
                '.rt-drw-body': { 'line-height': '3' },
              },
              onEvent: {
                confirm: { actions: [{ actionType: 'bOverlayCapture' }] },
                cancel: { actions: [{ actionType: 'bOverlayPreventOnce' }, { actionType: 'bOverlayCapture' }] },
              },
            },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    clickButton(host, '打开抽屉')
    await vi.waitFor(() => expect(drawerOverlay()).toBeTruthy(), { timeout: 5000 })
    await flush(8)
    const overlay = drawerOverlay()!
    expect(overlay.getAttribute('data-vamis-drawer-side')).toBe('left')
    expect(overlay.getAttribute('data-vamis-drawer-size')).toBe('lg')
    expect(overlay.classList.contains('vamis-drawer-panel')).toBe(true)
    expect(overlay.classList.contains('rt-drw-root')).toBe(true)
    expect(overlay.classList.contains('drawerClassName-rt-drawer')).toBe(true)
    expect(overlay.classList.contains('wrapperCustomStyle-rt-drawer')).toBe(true)
    expect((overlay.getAttribute('style') || '').replace(/\s+/g, '')).toContain('width:460px')
    expect(overlay.querySelector('.vamis-drawer-header')?.classList.contains('rt-drw-header')).toBe(true)
    expect(
      overlay.querySelector('.vamis-drawer-header')?.classList.contains('drawerHeaderClassName-rt-drawer'),
    ).toBe(true)
    expect(overlay.querySelector('.vamis-drawer-title')?.classList.contains('drawerTitleClassName-rt-drawer')).toBe(true)
    expect(overlay.querySelector('.vamis-drawer-body')?.classList.contains('rt-drw-body')).toBe(true)
    expect(overlay.querySelector('.vamis-drawer-body')?.classList.contains('drawerBodyClassName-rt-drawer')).toBe(true)
    expect(overlay.querySelector('.vamis-drawer-footer')?.classList.contains('rt-drw-footer')).toBe(true)
    expect(
      overlay.querySelector('.vamis-drawer-footer')?.classList.contains('drawerFooterClassName-rt-drawer'),
    ).toBe(true)
    const mask = document.querySelector<HTMLElement>('[data-slot="sheet-overlay"]')
    expect(mask?.classList.contains('vamis-drawer-overlay')).toBe(true)
    expect(mask?.classList.contains('drawerMaskClassName-rt-drawer')).toBe(true)
    expect(overlay.textContent).toContain('抽屉用户=Bob')
    expect(overlay.textContent).toContain('备注=抽屉初始')
    expect(document.getElementById('amis-rt-drawer')?.textContent).toContain('.drawerClassName-rt-drawer')
    expect(document.getElementById('amis-rt-drawer')?.textContent).toContain('.drawerMaskClassName-rt-drawer')
    expect(document.getElementById('amis-wrapperCustomStyle-rt-drawer')?.textContent).toContain(
      '.wrapperCustomStyle-rt-drawer',
    )
    expect(document.getElementById('amis-wrapperCustomStyle-rt-drawer')?.textContent).toContain('.rt-drw-body')

    clickButton(overlay, '更新抽屉')
    await flush(8)
    expect(overlay.textContent).toContain('备注=抽屉已更新')

    const closeButton = overlayCloseButton('drawer')!
    expect(closeButton.getAttribute('aria-label')).toBe('关闭')
    closeButton.click()
    await flush(10)
    expect(drawerOverlay()).toBeTruthy()
    expect(captured).toHaveLength(1)
    expect(captured[0]).toMatchObject({ type: 'cancel', prevented: true })
    expect(captured[0].data).toMatchObject({ user: 'Bob', note: '抽屉已更新' })

    closeButton.click()
    await vi.waitFor(() => expect(drawerOverlay()).toBeNull(), { timeout: 5000 })
    await flush(8)
    expect(captured.map((item) => item.type)).toEqual(['cancel', 'cancel'])
    expect(captured[1].data).toMatchObject({ user: 'Bob', note: '抽屉已更新' })
    expect(document.getElementById('amis-rt-drawer')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-rt-drawer')).toBeNull()

    clickButton(host, '打开抽屉')
    await vi.waitFor(() => expect(drawerOverlay()).toBeTruthy(), { timeout: 5000 })
    await flush(8)
    const reopened = drawerOverlay()!
    const footerButtons = Array.from(reopened.querySelectorAll<HTMLButtonElement>('.vamis-drawer-footer button'))
    expect(footerButtons.map((node) => (node.textContent || '').trim())).toEqual(['取消', '确认'])
    footerButtons[1].click()
    await vi.waitFor(() => expect(drawerOverlay()).toBeNull(), { timeout: 5000 })
    await flush(8)
    const confirms = captured.filter((item) => item.type === 'confirm')
    expect(confirms).toHaveLength(1)
    expect(confirms[0].data).toMatchObject({ user: 'Bob', note: '抽屉初始' })
    expect(confirms[0].hasContext).toBe(false)
    expect(captured.filter((item) => item.type === 'cancel')).toHaveLength(2)
    expect(document.getElementById('amis-rt-drawer')).toBeNull()
  })

  it('honors drawer overlay=false, showCloseButton=false, actions=[] and non-cancel confirm mode', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'button',
            label: '无遮罩抽屉',
            actionType: 'drawer',
            drawer: {
              id: 'rt-drawer-nomask',
              title: '无遮罩',
              body: '内容',
              position: 'bottom',
              size: 'sm',
              overlay: false,
              showCloseButton: false,
              actions: [],
            },
          },
          {
            type: 'button',
            label: '仅取消抽屉',
            actionType: 'drawer',
            drawer: {
              id: 'rt-drawer-cancelonly',
              title: '仅取消',
              body: '内容',
              position: 'top',
              size: 'xl',
              confirm: false,
            },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    clickButton(host, '无遮罩抽屉')
    await vi.waitFor(() => expect(drawerOverlay()).toBeTruthy(), { timeout: 5000 })
    await flush(6)
    let overlay = drawerOverlay()!
    expect(overlay.getAttribute('data-vamis-drawer-side')).toBe('bottom')
    expect(overlay.getAttribute('data-vamis-drawer-size')).toBe('sm')
    expect(document.querySelector('[data-slot="sheet-overlay"]')).toBeNull()
    expect(overlay.querySelector('.vamis-drawer-close')).toBeNull()
    expect(overlay.querySelector('.vamis-drawer-footer')).toBeNull()
    expect(overlay.textContent).toContain('无遮罩')

    clickButton(host, '仅取消抽屉')
    await vi.waitFor(() => expect(document.querySelectorAll('[data-vamis-overlay="drawer"]').length).toBe(2), {
      timeout: 5000,
    })
    await flush(6)
    const drawers = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="drawer"]')
    overlay = drawers[drawers.length - 1]
    expect(overlay.getAttribute('data-vamis-drawer-side')).toBe('top')
    expect(overlay.getAttribute('data-vamis-drawer-size')).toBe('xl')
    const cancelOnly = Array.from(overlay.querySelectorAll<HTMLButtonElement>('.vamis-drawer-footer button'))
    expect(cancelOnly.map((node) => (node.textContent || '').trim())).toEqual(['取消'])
  })
})
