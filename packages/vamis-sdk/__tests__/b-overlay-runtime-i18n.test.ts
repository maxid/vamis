// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []

afterEach(async () => {
  while (rootMounts.length) {
    const item = rootMounts.pop()!
    item.unmount()
    item.remove()
  }
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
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
  options: { locale?: string; data?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, {
    ...(options.locale ? { locale: options.locale } : {}),
    ...(options.data ? { data: options.data } : {}),
  })
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string) => string } = {},
) {
  const rootHost = document.createElement('div')
  document.body.appendChild(rootHost)
  const app = createApp(
    defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema,
            locale: options.locale || 'zh-CN',
            ...(options.translate ? { translate: options.translate } : {}),
          })
      },
    }),
  )
  app.mount(rootHost)
  rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
  return rootHost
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

const dialogPage = (dialog: Record<string, unknown>, label = '打开弹窗') => ({
  type: 'page',
  body: [{ type: 'button', label, actionType: 'dialog', dialog }],
})

const drawerPage = (drawer: Record<string, unknown>, label = '打开抽屉') => ({
  type: 'page',
  body: [{ type: 'button', label, actionType: 'drawer', drawer }],
})

function footerLabels(kind: 'dialog' | 'drawer') {
  const overlay = kind === 'dialog' ? dialogOverlay() : drawerOverlay()
  const selector = kind === 'dialog' ? '[data-slot="dialog-footer"] button' : '.vamis-drawer-footer button'
  return Array.from(overlay?.querySelectorAll<HTMLButtonElement>(selector) || []).map((node) =>
    (node.textContent || '').trim(),
  )
}

function closeLabel(kind: 'dialog' | 'drawer') {
  const overlay = kind === 'dialog' ? dialogOverlay() : drawerOverlay()
  const selector = kind === 'dialog' ? '[data-slot="dialog-close"]' : '.vamis-drawer-close'
  return overlay?.querySelector<HTMLElement>(selector)?.getAttribute('aria-label') || ''
}

describe('B-Overlay runtime i18n: core copy reuse, live locale switch and host override', () => {
  it('reuses core Dialog.title/Dialog.close/cancel/confirm copy for dialog overlays and switches live zh->en->zh', async () => {
    for (const type of ['dialog', 'drawer']) {
      const lookup = ns.getComponentContractLocales(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(Object.keys(lookup.locales['zh-CN']).filter((key) => key.includes('.runtime.')), type).toEqual([])
    }

    const { host, scoped } = mount(
      dialogPage({
        id: 'rt-i18n-dialog',
        body: '业务弹窗内容',
        title: undefined,
      }),
      { locale: 'zh-CN' },
    )
    clickButton(host, '打开弹窗')
    await flush(10)
    expect(dialogOverlay()).toBeTruthy()
    expect(dialogOverlay()?.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('弹框')
    expect(closeLabel('dialog')).toBe('关闭')
    expect(footerLabels('dialog')).toEqual(['取消', '确认'])
    expect(dialogOverlay()?.textContent).toContain('业务弹窗内容')

    scoped.updateProps({ locale: 'en-US' })
    await flush(12)
    expect(dialogOverlay()?.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('Title')
    expect(closeLabel('dialog')).toBe('Close')
    expect(footerLabels('dialog')).toEqual(['Cancel', 'Confirm'])
    expect(dialogOverlay()?.textContent).toContain('业务弹窗内容')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(12)
    expect(dialogOverlay()?.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('弹框')
    expect(closeLabel('dialog')).toBe('关闭')
    expect(footerLabels('dialog')).toEqual(['取消', '确认'])
  })

  it('keeps drawer business title stable while default buttons/close aria switch live zh->en->zh', async () => {
    const { host, scoped } = mount(
      drawerPage({
        id: 'rt-i18n-drawer',
        title: '业务抽屉标题',
        body: '业务抽屉内容',
      }),
      { locale: 'zh-CN' },
    )
    clickButton(host, '打开抽屉')
    await flush(10)
    expect(drawerOverlay()).toBeTruthy()
    expect(drawerOverlay()?.querySelector('.vamis-drawer-title')?.textContent?.trim()).toBe('业务抽屉标题')
    expect(closeLabel('drawer')).toBe('关闭')
    expect(footerLabels('drawer')).toEqual(['取消', '确认'])
    expect(drawerOverlay()?.textContent).toContain('业务抽屉内容')

    scoped.updateProps({ locale: 'en-US' })
    await flush(12)
    expect(drawerOverlay()?.querySelector('.vamis-drawer-title')?.textContent?.trim()).toBe('业务抽屉标题')
    expect(closeLabel('drawer')).toBe('Close')
    expect(footerLabels('drawer')).toEqual(['Cancel', 'Confirm'])
    expect(drawerOverlay()?.textContent).toContain('业务抽屉内容')

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(12)
    expect(drawerOverlay()?.querySelector('.vamis-drawer-title')?.textContent?.trim()).toBe('业务抽屉标题')
    expect(closeLabel('drawer')).toBe('关闭')
    expect(footerLabels('drawer')).toEqual(['取消', '确认'])
  })

  it('honors registerLocale presets, later extendLocale overrides and VamisRoot translate fallback', async () => {
    try {
      registerLocale('zh-CN', { 'Dialog.title': '预设弹框', 'Dialog.close': '预设关闭' })
      const preset = mount(dialogPage({ id: 'rt-i18n-preset', body: '内容' }), { locale: 'zh-CN' })
      clickButton(preset.host, '打开弹窗')
      await flush(10)
      expect(dialogOverlay()?.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('预设弹框')
      expect(closeLabel('dialog')).toBe('预设关闭')
    } finally {
      registerLocale('zh-CN', { 'Dialog.title': '弹框', 'Dialog.close': '关闭' })
      while (mounts.length) {
        const item = mounts.pop()!
        item.scoped.unmount()
        item.host.remove()
      }
      document.body.innerHTML = ''
      await flush(4)
    }
    try {
      extendLocale('en-US', { 'Dialog.title': 'LATE TITLE', 'Dialog.close': 'LATE CLOSE' })
      const late = mount(dialogPage({ id: 'rt-i18n-late', body: '内容' }), { locale: 'en-US' })
      clickButton(late.host, '打开弹窗')
      await flush(10)
      expect(dialogOverlay()?.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('LATE TITLE')
      expect(closeLabel('dialog')).toBe('LATE CLOSE')
    } finally {
      registerLocale('en-US', { 'Dialog.title': 'Title', 'Dialog.close': 'Close' })
      while (mounts.length) {
        const item = mounts.pop()!
        item.scoped.unmount()
        item.host.remove()
      }
      document.body.innerHTML = ''
      await flush(4)
    }

    const root = mountRoot(
      {
        type: 'page',
        body: [
          {
            type: 'button',
            label: '宿主弹窗',
            actionType: 'dialog',
            dialog: { id: 'rt-i18n-root', body: '内容', title: '业务标题' },
          },
        ],
      },
      {
        locale: 'zh-CN',
        translate: (key: string) => {
          if (key === 'Dialog.title') return 'ROOT_TITLE'
          if (key === 'Dialog.close') return 'ROOT_CLOSE'
          if (key === 'cancel') return 'ROOT_CANCEL'
          if (key === 'confirm') return 'ROOT_CONFIRM'
          return key
        },
      },
    )
    clickButton(root, '宿主弹窗')
    await flush(10)
    // explicit business title stays untouched; host translate affects default close/action copy
    expect(dialogOverlay()?.querySelector('[data-slot="dialog-title"]')?.textContent?.trim()).toBe('业务标题')
    expect(closeLabel('dialog')).toBe('ROOT_CLOSE')
    expect(footerLabels('dialog')).toEqual(['ROOT_CANCEL', 'ROOT_CONFIRM'])
  })
})
