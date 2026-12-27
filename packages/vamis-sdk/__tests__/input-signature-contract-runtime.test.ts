// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { INPUT_SIGNATURE_RUNTIME_LOCALES } from '../../vamis/src/renderers/form/InputSignature.locale'
import '@maxid-open/vamis'

let paintStrokes = 0
const events: Array<{ type: string; value?: unknown; sig?: unknown; native: boolean }> = []
let preventChange = false

registerAction('b2SigCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  events.push({
    type: event.type,
    value: event.data.value,
    sig: event.data.sig,
    native: !!event.context?.nativeEvent,
  })
  if (event.type === 'change' && preventChange) event.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

beforeEach(() => {
  paintStrokes = 0
  const ctx = {
    setTransform() {},
    clearRect() { paintStrokes = 0 },
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    stroke() { paintStrokes += 1 },
    closePath() {},
    save() {},
    restore() {},
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 2,
    lineCap: 'round',
    lineJoin: 'round',
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => `data:image/png;base64,STROKES_${paintStrokes}`)
})

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  vi.restoreAllMocks()
  events.length = 0
  preventChange = false
  extendLocale('en-US', { ...INPUT_SIGNATURE_RUNTIME_LOCALES['en-US'] })
  extendLocale('zh-CN', { ...INPUT_SIGNATURE_RUNTIME_LOCALES['zh-CN'] })
  await nextTick()
  document.body.innerHTML = ''
})

function draw(canvas: HTMLCanvasElement, dx = 0) {
  const rect = { left: 0, top: 0, width: 320, height: 180, right: 320, bottom: 180, x: 0, y: 0, toJSON: () => ({}) } as DOMRect
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(rect)
  canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 10 + dx, clientY: 10 }))
  canvas.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, cancelable: true, clientX: 30 + dx, clientY: 30 }))
  canvas.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 30 + dx, clientY: 30 }))
}

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB2 input-signature runtime contract', () => {
  it('writes dataURL only on confirm (change before write, prevented keeps old store), clear writes undefined without change, and localizes tool labels zh->en', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'form',
      name: 'sigForm',
      actions: [],
      body: [
        {
          type: 'input-signature',
          name: 'sig',
          label: '业务签名',
          width: 320,
          height: 180,
          color: '#112233',
          bgColor: '#fafafa',
          onEvent: {
            change: { actions: [{ actionType: 'b2SigCapture' }] },
            click: { actions: [{ actionType: 'b2SigCapture' }] },
          },
        },
      ],
    }, undefined, { locale: 'zh-CN' } as never)
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('sigForm') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.() || {}
    const canvas = host.querySelector<HTMLCanvasElement>('.vamis-signature__canvas')!
    expect(canvas.style.width).toBe('320px')
    expect(canvas.style.height).toBe('180px')

    const clearBtn = () => host.querySelector<HTMLButtonElement>('.vamis-signature__actions-left button[aria-label="清空"], .vamis-signature__actions-left button[aria-label="clear"]')!
    const undoBtn = () => host.querySelectorAll<HTMLButtonElement>('.vamis-signature__actions-left button')[1]
    const confirmBtn = () => host.querySelector<HTMLButtonElement>('.vamis-signature__actions-right button')!

    expect(clearBtn().getAttribute('aria-label')).toBe('清空')
    expect(undoBtn().getAttribute('aria-label')).toBe('撤销')
    expect(confirmBtn().textContent?.trim()).toBe('确认')

    draw(canvas, 0)
    draw(canvas, 5)
    await flush(3)
    expect(paintStrokes).toBe(2)
    expect(data().sig).toBeUndefined()
    expect(events.filter((e) => e.type === 'change')).toHaveLength(0)

    undoBtn().click()
    await flush(3)
    expect(paintStrokes).toBe(1)
    expect(data().sig).toBeUndefined()
    expect(events.filter((e) => e.type === 'change')).toHaveLength(0)

    confirmBtn().click()
    await flush(6)
    const ch1 = events.filter((e) => e.type === 'change')
    expect(ch1).toHaveLength(1)
    expect(ch1[0].value).toBe('data:image/png;base64,STROKES_1')
    expect(ch1[0].sig).toBe('data:image/png;base64,STROKES_1')
    expect(ch1[0].native).toBe(false)
    expect(data().sig).toBe('data:image/png;base64,STROKES_1')

    draw(canvas, 9)
    await flush(3)
    preventChange = true
    confirmBtn().click()
    await flush(6)
    expect(data().sig).toBe('data:image/png;base64,STROKES_1')
    expect(events.filter((e) => e.type === 'change')).toHaveLength(2)
    preventChange = false

    scoped.updateProps({ locale: 'en-US' })
    await flush(6)
    expect(clearBtn().getAttribute('aria-label')).toBe('clear')
    expect(undoBtn().getAttribute('aria-label')).toBe('undo')
    expect(confirmBtn().textContent?.trim()).toBe('confirm')

    const beforeClearChangeCount = events.filter((e) => e.type === 'change').length
    clearBtn().click()
    await flush(6)
    expect(data().sig).toBeUndefined()
    expect(paintStrokes).toBe(0)
    expect(events.filter((e) => e.type === 'change')).toHaveLength(beforeClearChangeCount)
  })
it('runs embed modal author-label priority, cancel without write/change, confirm prevented staying open then allowed close, and localized preview close aria-label', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'form',
      name: 'sigEmbedForm',
      actions: [],
      body: [
        {
          type: 'input-signature',
          name: 'esig',
          label: '业务签名标题',
          embed: true,
          embedBtnLabel: '业务打开签名',
          onEvent: { change: { actions: [{ actionType: 'b2SigCapture' }] } },
        },
        { type: 'input-signature', name: 'esig2', embed: true },
      ],
    }, undefined, { locale: 'zh-CN' } as never)
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('sigEmbedForm') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.() || {}
    const embedRoots = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-signature--embed'))
    const trigger0 = () => embedRoots()[0].querySelector<HTMLButtonElement>('.vamis-signature__embed > button, button')!

    expect(trigger0().textContent?.trim()).toBe('业务打开签名')
    expect(embedRoots()[1].querySelector('button')!.textContent?.trim()).toBe('点击签名')

    scoped.updateProps({ locale: 'en-US' })
    await flush(5)
    expect(trigger0().textContent?.trim()).toBe('业务打开签名')
    expect(embedRoots()[1].querySelector('button')!.textContent?.trim()).toBe('Click to sign')

    const dialogEl = () => document.querySelector<HTMLElement>('.vamis-signature__dialog')
    const footerByText = (txt: string) => Array.from(dialogEl()!.querySelectorAll<HTMLButtonElement>('button')).filter((b) => (b.textContent || '').trim() === txt).pop()!

    trigger0().click()
    await flush(8)
    expect(dialogEl()).toBeTruthy()
    expect(dialogEl()!.textContent).toContain('业务签名标题')
    const fCancel = footerByText('cancel')
    const fConfirm = footerByText('confirm')
    expect(fCancel).toBeTruthy()
    expect(fConfirm).toBeTruthy()

    draw(dialogEl()!.querySelector<HTMLCanvasElement>('canvas')!, 2)
    await flush(3)
    fCancel.click()
    await vi.waitFor(() => expect(dialogEl()).toBeNull(), { timeout: 3000 })
    expect(data().esig).toBeUndefined()
    expect(events.filter((e) => e.type === 'change')).toHaveLength(0)

    trigger0().click()
    await flush(8)
    draw(dialogEl()!.querySelector<HTMLCanvasElement>('canvas')!, 4)
    await flush(3)
    preventChange = true
    footerByText('confirm').click()
    await flush(6)
    expect(events.filter((e) => e.type === 'change')).toHaveLength(1)
    expect(data().esig).toBeUndefined()
    expect(dialogEl()).toBeTruthy()
    preventChange = false

    footerByText('confirm').click()
    await vi.waitFor(() => expect(dialogEl()).toBeNull(), { timeout: 3000 })
    expect(String(data().esig)).toMatch(/^data:image\/png;base64,/)
    expect(events.filter((e) => e.type === 'change')).toHaveLength(2)

    const previewClose = embedRoots()[0].querySelector<HTMLButtonElement>('.vamis-signature__embed-clear')!
    expect(previewClose).toBeTruthy()
    expect(previewClose.getAttribute('aria-label')).toBe('Close')
    const beforeDelChanges = events.filter((e) => e.type === 'change').length
    previewClose.click()
    await flush(6)
    expect(data().esig).toBeUndefined()
    expect(embedRoots()[0].querySelector('.vamis-signature__embed-preview')).toBeNull()
    expect(events.filter((e) => e.type === 'change')).toHaveLength(beforeDelChanges)
  })
})
