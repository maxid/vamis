// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@maxid-open/vamis-ui'
import EditorPaletteItem from './EditorPaletteItem.vue'
import type { SubRendererInfo } from './plugin'

let app: App | null = null
let host: HTMLElement | null = null

afterEach(() => {
  app?.unmount()
  app = null
  host?.remove()
  host = null
  document.body.innerHTML = ''
})

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function pointerEvent(type: string) {
  if (typeof PointerEvent !== 'undefined') {
    return new PointerEvent(type, { bubbles: type !== 'pointerenter' && type !== 'pointerleave', pointerType: 'mouse' })
  }
  return new MouseEvent(type, { bubbles: type !== 'pointerenter' && type !== 'pointerleave' })
}

describe('vamis-ui HoverCard and palette item help', () => {
  it('opens rich card only from help icon trigger, keeps link interactive and closes outside', async () => {
    const item = {
      id: 'container-item',
      name: '容器',
      type: 'container',
      rendererName: 'container',
      description: '一个简单的容器，可以将多个渲染器放置在一起。',
      docLink: '/components/container',
      icon: 'editor-help',
    } as unknown as SubRendererInfo

    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      render: () => h('div', [
        h('div', { id: 'other-area' }, 'other'),
        h(EditorPaletteItem, { item }),
      ]),
    })
    app.mount(host)
    await nextTick()

    const card = host.querySelector<HTMLElement>('.vamis-editor-palette-item')!
    const mainBtn = card.querySelector<HTMLButtonElement>('.vamis-editor-palette-main')!
    const helpBtn = card.querySelector<HTMLButtonElement>('[data-help-icon="容器"]')!

    expect(card.getAttribute('title')).toBeNull()
    expect(mainBtn.getAttribute('title')).toBeNull()
    expect(helpBtn).toBeTruthy()
    expect(mainBtn.contains(helpBtn)).toBe(false)
    expect(card.textContent).toContain('容器')

    helpBtn.dispatchEvent(pointerEvent('pointerenter'))
    await sleep(250)
    await nextTick()

    const thumbs = Array.from(document.querySelectorAll<HTMLElement>('.vamis-editor-renderer-thumb'))
    expect(thumbs.length).toBe(1)
    const thumb = thumbs[0]
    expect(thumb.textContent).toContain('容器')
    expect(thumb.textContent).toContain('一个简单的容器，可以将多个渲染器放置在一起。')
    const link = thumb.querySelector<HTMLAnchorElement>('a.vamis-editor-renderer-link')!
    expect(link.textContent).toBe('详情')
    expect(link.target).toBe('_blank')
    expect(new URL(link.href).origin).toBe(window.location.origin)
    expect(new URL(link.href).pathname).toBe('/components/container')

    helpBtn.dispatchEvent(pointerEvent('pointerleave'))
    thumb.dispatchEvent(pointerEvent('pointerenter'))
    await sleep(300)
    expect(document.querySelectorAll('.vamis-editor-renderer-thumb').length).toBe(1)

    thumb.dispatchEvent(pointerEvent('pointerleave'))
    host.querySelector('#other-area')!.dispatchEvent(pointerEvent('pointerdown'))
    host.querySelector('#other-area')!.dispatchEvent(pointerEvent('pointerup'))
    await sleep(300)
    await nextTick()
    expect(document.querySelectorAll('.vamis-editor-renderer-thumb').length).toBe(0)
  })

  it('exports standalone HoverCard primitives', async () => {
    expect(HoverCard).toBeTruthy()
    expect(HoverCardTrigger).toBeTruthy()
    expect(HoverCardContent).toBeTruthy()
  })
})
