// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { computed, createApp, defineComponent, h, nextTick, type App } from 'vue'
import {
  Dialog,
  DialogContent,
  ModalPortalTargetKey,
  Sheet,
  SheetContent,
} from '@maxid-open/vamis-ui'
import DialogScrollContent from '../../vamis-ui/src/ui/dialog/DialogScrollContent.vue'
import {
  EnvKey,
  OverlayKey,
  createDefaultEnv,
  createOverlay,
  registerRenderer,
} from '@maxid-open/vamis-core'
import OverlayHost from '../../vamis/src/OverlayHost.vue'

const apps: App[] = []
const cleanups: Array<() => void> = []

afterEach(() => {
  while (apps.length) apps.pop()?.unmount()
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function createFakeIframeBody() {
  const iframeBody = document.createElement('div')
  iframeBody.setAttribute('data-testid', 'fake-iframe-body')
  document.body.appendChild(iframeBody)
  return iframeBody
}

function mountWithPortalTarget(target: HTMLElement | null | undefined, content: () => unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const Root = defineComponent({
    setup() {
      return () => content()
    },
  })
  const app = createApp(Root)
  apps.push(app)
  if (target !== undefined) {
    app.provide(ModalPortalTargetKey, computed(() => target))
  }
  app.mount(host)
  cleanups.push(() => host.remove())
  return { app, host }
}

describe('ModalPortalTargetKey portal container', () => {
  it('Teleports DialogContent and its overlay into provided iframe body', async () => {
    const iframeBody = createFakeIframeBody()

    mountWithPortalTarget(iframeBody, () =>
      h(Dialog, { open: true }, () => h(DialogContent, () => 'dialog-body')),
    )
    await flush()

    const dialog = iframeBody.querySelector('[data-slot="dialog-content"]')
    expect(dialog).toBeTruthy()
    expect(iframeBody.contains(dialog)).toBe(true)
    expect(dialog?.textContent).toContain('dialog-body')
    expect(iframeBody.querySelector('[data-slot="dialog-overlay"]')).toBeTruthy()
    expect(document.body.querySelector(':scope > [data-slot="dialog-content"]')).toBeNull()
    expect(document.body.querySelector(':scope > [data-slot="dialog-overlay"]')).toBeNull()
  })

  it('Teleports DialogScrollContent into provided iframe body', async () => {
    const iframeBody = createFakeIframeBody()

    mountWithPortalTarget(iframeBody, () =>
      h(Dialog, { open: true }, () =>
        h(DialogScrollContent, { class: 'scroll-dialog' }, () => 'scroll-body'),
      ),
    )
    await flush()

    const scrollContent = iframeBody.querySelector('.scroll-dialog')
    expect(scrollContent).toBeTruthy()
    expect(scrollContent?.textContent).toContain('scroll-body')
    expect(iframeBody.querySelector('.fixed.inset-0.z-50')).toBeTruthy()
  })

  it('Teleports SheetContent and its overlay into provided iframe body', async () => {
    const iframeBody = createFakeIframeBody()

    mountWithPortalTarget(iframeBody, () =>
      h(Sheet, { open: true }, () => h(SheetContent, () => 'sheet-body')),
    )
    await flush()

    const sheet = iframeBody.querySelector('[data-slot="sheet-content"]')
    expect(sheet).toBeTruthy()
    expect(iframeBody.contains(sheet)).toBe(true)
    expect(sheet?.textContent).toContain('sheet-body')
    expect(iframeBody.querySelector('[data-slot="sheet-overlay"]')).toBeTruthy()
    expect(document.body.querySelector(':scope > [data-slot="sheet-content"]')).toBeNull()
    expect(document.body.querySelector(':scope > [data-slot="sheet-overlay"]')).toBeNull()
  })

  it('keeps default document.body mounting when no portal target is provided', async () => {
    mountWithPortalTarget(undefined, () => [
      h(Dialog, { open: true }, () => h(DialogContent, () => 'default-dialog')),
      h(Sheet, { open: true, modal: false }, () => h(SheetContent, () => 'default-sheet')),
    ])
    await flush()

    expect(document.querySelector('[data-slot="dialog-content"]')).toBeTruthy()
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeTruthy()
    const iframeBody = createFakeIframeBody()
    expect(iframeBody.querySelector('[data-slot="dialog-content"]')).toBeNull()
  })

  it('keeps default document.body mounting when target ref resolves to null', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(
      defineComponent({
        setup() {
          return () => h(Dialog, { open: true }, () => h(DialogContent, () => 'null-target-dialog'))
        },
      }),
    )
    apps.push(app)
    app.provide(ModalPortalTargetKey, computed(() => null))
    app.mount(host)
    await flush()

    expect(document.body.querySelector('[data-slot="dialog-content"]')).toBeTruthy()
    host.remove()
  })
})

describe('Business OverlayHost with ModalPortalTargetKey', () => {
  it('mounts opened Dialog and Drawer inside the iframe document body', async () => {
    registerRenderer({
      type: 'test-portal-body',
      component: defineComponent({
        setup: () => () => h('div', { class: 'test-portal-body' }, '弹层正文'),
      }),
    })

    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const frameDoc = iframe.contentDocument!
    expect(frameDoc?.body).toBeTruthy()
    cleanups.push(() => iframe.remove())

    const overlay = createOverlay()
    const env = createDefaultEnv({
      mobileUI: true,
      getModalContainer: () => frameDoc.body,
    })

    const host = document.createElement('div')
    document.body.appendChild(host)
    cleanups.push(() => host.remove())

    const app = createApp(OverlayHost)
    apps.push(app)
    app.provide(OverlayKey, overlay)
    app.provide(EnvKey, env)
    app.provide(ModalPortalTargetKey, computed(() => frameDoc?.body || null))
    app.mount(host)
    await flush()

    overlay.openDialog({ type: 'dialog', title: '业务弹窗标题', body: { type: 'test-portal-body' } })
    overlay.openDrawer({ type: 'drawer', title: '业务抽屉标题', body: { type: 'test-portal-body' } })
    await flush()

    const dialogEl = frameDoc.body.querySelector('[data-vamis-overlay="dialog"]')
    const drawerEl = frameDoc.body.querySelector('[data-vamis-overlay="drawer"]')
    expect(dialogEl).toBeTruthy()
    expect(drawerEl).toBeTruthy()
    expect(dialogEl?.textContent).toContain('业务弹窗标题')
    expect(drawerEl?.textContent).toContain('业务抽屉标题')
    expect(frameDoc.body.querySelectorAll('[data-slot="dialog-overlay"]').length).toBeGreaterThan(0)
    expect(document.body.querySelector('[data-vamis-overlay="dialog"]')).toBeNull()
    expect(document.body.querySelector('[data-vamis-overlay="drawer"]')).toBeNull()
  })
})
