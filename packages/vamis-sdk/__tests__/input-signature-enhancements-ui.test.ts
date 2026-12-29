// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { INPUT_SIGNATURE_RUNTIME_LOCALES } from '../../vamis/src/renderers/form/InputSignature.locale'
import '@maxid-open/vamis'

const VALID_PNG = 'data:image/png;base64,aGVsbG8='
const drawOps = { rotate: [] as unknown[][], drawImage: [] as unknown[][] }
const changeEvents: Array<{ value?: unknown; name?: unknown }> = []

registerAction('sigEnhancementCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  changeEvents.push({ value: event.data.value, name: event.data.sig ?? event.data.up })
})

beforeEach(() => {
  drawOps.rotate = []
  drawOps.drawImage = []
  changeEvents.length = 0
  const ctx = {
    setTransform() {},
    clearRect() {},
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    stroke() {},
    closePath() {},
    save() {},
    restore() {},
    rotate(...args: unknown[]) {
      drawOps.rotate.push(args)
    },
    drawImage(...args: unknown[]) {
      drawOps.drawImage.push(args)
    },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 2,
    lineCap: 'round',
    lineJoin: 'round',
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(VALID_PNG)
})

afterEach(async () => {
  vi.restoreAllMocks()
  extendLocale('en-US', { ...INPUT_SIGNATURE_RUNTIME_LOCALES['en-US'] })
  extendLocale('zh-CN', { ...INPUT_SIGNATURE_RUNTIME_LOCALES['zh-CN'] })
  await nextTick()
  document.body.innerHTML = ''
})

function draw(canvas: HTMLCanvasElement) {
  const rect = { left: 0, top: 0, width: 320, height: 180, right: 320, bottom: 180, x: 0, y: 0, toJSON: () => ({}) } as DOMRect
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(rect)
  canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }))
  canvas.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, cancelable: true, clientX: 30, clientY: 30 }))
  canvas.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 30, clientY: 30 }))
}

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(schema: Record<string, unknown>, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, { type: 'form', name: 'sigEnhanceForm', actions: [], ...schema }, undefined, {
    locale: 'zh-CN',
    ...env,
  } as never)
  return { host, scoped }
}

describe('InputSignature icon customization / fullscreen / uploadApi', () => {
  it('consumes custom button icons and labels, default undo-normal / close / full-screen and embed pen icon', async () => {
    const { host, scoped } = mount({
      body: [
        {
          type: 'input-signature',
          name: 'sig',
          clearBtnLabel: '清除',
          clearBtnIcon: 'trash',
          undoBtnLabel: '撤销一步',
          undoBtnIcon: 'star',
          confirmBtnLabel: '提交签名',
          confirmBtnIcon: 'check',
        },
        { type: 'input-signature', name: 'defaults' },
        {
          type: 'input-signature',
          name: 'embedSig',
          embed: true,
          embedBtnLabel: '去签名',
          embedBtnIcon: 'close',
          embedConfirmLabel: '保存',
          embedConfirmIcon: 'success',
          ebmedCancelLabel: '返回',
          ebmedCancelIcon: 'fail',
        },
      ],
    })
    await flush()
    const sigs = host.querySelectorAll<HTMLElement>('.vamis-signature')
    // 自定义图标 + aria-label 跟随自定义文案
    const left = sigs[0].querySelectorAll<HTMLButtonElement>('.vamis-signature__actions-left button')
    expect(left[0].getAttribute('aria-label')).toBe('清除')
    expect(left[0].innerHTML).toContain('icon-trash')
    expect(left[1].getAttribute('aria-label')).toBe('撤销一步')
    expect(left[1].innerHTML).toContain('icon-star')
    expect(left[2].innerHTML).toContain('icon-full-screen')
    expect(sigs[0].querySelector('.vamis-signature__actions-right button')!.innerHTML).toContain('icon-check')

    // 默认图标：close / undo-normal / full-screen
    const defaults = sigs[1].querySelectorAll<HTMLButtonElement>('.vamis-signature__actions-left button')
    expect(defaults[0].innerHTML).toContain('icon-close')
    expect(defaults[1].innerHTML).toContain('icon-undo-normal')
    expect(defaults[2].innerHTML).toContain('icon-full-screen')

    // 内嵌触发按钮自定义 close 图标与文案；弹窗底部取消/确认自定义图标
    const embedRoot = sigs[2]
    const trigger = embedRoot.querySelector<HTMLButtonElement>('.vamis-signature__embed > button')!
    expect(trigger.textContent?.trim()).toBe('去签名')
    expect(trigger.innerHTML).toContain('icon-close')
    trigger.click()
    await flush()
    const dialog = document.querySelector<HTMLElement>('.vamis-signature__dialog')!
    const buttons = [...dialog.querySelectorAll<HTMLButtonElement>('.vamis-signature__dialog-footer button')]
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['返回', '保存'])
    expect(buttons[0].innerHTML).toContain('icon-fail')
    expect(buttons[1].innerHTML).toContain('icon-success')
    scoped.unmount()
  })

  it('embed modal fullscreen hides footer, exposes cancel/confirm in rotated toolbar, and rotates exported PNG -90deg', async () => {
    const { host, scoped } = mount({
      body: [
        {
          type: 'input-signature',
          name: 'sig',
          embed: true,
          ebmedCancelLabel: '取消',
          embedConfirmLabel: '确认',
          onEvent: { change: { actions: [{ actionType: 'sigEnhancementCapture' }] } },
        },
      ],
    })
    await flush()
    host.querySelector<HTMLButtonElement>('.vamis-signature__embed > button')!.click()
    await flush()
    let body = document.querySelector<HTMLElement>('.vamis-signature__dialog-body')!
    expect(body.classList.contains('is-fullscreen')).toBe(false)
    expect(document.querySelector('.vamis-signature__dialog-footer')).toBeTruthy()
    const fsBtn = document.querySelectorAll<HTMLButtonElement>('.vamis-signature__dialog .vamis-signature__actions-left button')[2]
    fsBtn.click()
    await flush()
    body = document.querySelector<HTMLElement>('.vamis-signature__dialog-body')!
    expect(body.classList.contains('is-fullscreen')).toBe(true)
    expect(document.querySelector('.vamis-signature__dialog-footer')).toBeNull()
    const rightButtons = [...document.querySelectorAll<HTMLButtonElement>('.vamis-signature__actions-right button')]
    expect(rightButtons.map((b) => b.textContent?.trim())).toEqual(['取消', '确认'])

    draw(body.querySelector<HTMLCanvasElement>('canvas')!)
    await flush(3)
    drawOps.rotate.length = 0
    drawOps.drawImage.length = 0
    rightButtons[1].click()
    await vi.waitFor(() => {
      const form = scoped.getComponentByName('sigEnhanceForm') as { getData?: () => Record<string, unknown> }
      expect(form.getData?.().sig).toBe(VALID_PNG)
    })
    expect(drawOps.rotate).toHaveLength(1)
    expect(drawOps.rotate[0][0]).toBeCloseTo(-Math.PI / 2)
    expect(drawOps.drawImage).toHaveLength(1)
    expect(changeEvents.at(-1)?.value).toBe(VALID_PNG)
    scoped.unmount()
  })

  it('embed + uploadApi posts signature PNG file via form-data, shows loading preview, writes response url and keeps trigger update label', async () => {
    let resolveUpload: (value: unknown) => void = () => {}
    const alert = vi.fn()
    const fetcher = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveUpload = resolve
        }),
    )
    const { host, scoped } = mount(
      {
        body: [
          {
            type: 'input-signature',
            name: 'up',
            embed: true,
            uploadApi: '/api/upload/file',
            onEvent: { change: { actions: [{ actionType: 'sigEnhancementCapture' }] } },
          },
        ],
      },
      { fetcher, alert },
    )
    await flush()
    host.querySelector<HTMLButtonElement>('.vamis-signature__embed > button')!.click()
    await flush()
    const canvas = document.querySelector<HTMLCanvasElement>('.vamis-signature__dialog canvas')!
    draw(canvas)
    await flush(3)
    document.querySelectorAll<HTMLButtonElement>('.vamis-signature__dialog-footer button').item(1).click()
    await flush(6)

    // 确认后立即关闭弹窗，预览位显示 loading spinner，fetcher 收到 form-data 的 file
    expect(alert).not.toHaveBeenCalled()
    expect(document.querySelector('.vamis-signature__dialog')).toBeNull()
    expect(host.querySelector('.vamis-signature__spinner')).toBeTruthy()
    expect(fetcher).toHaveBeenCalledTimes(1)
    const [api] = fetcher.mock.calls[0] as unknown as [Record<string, unknown>]
    expect(api.url).toBe('/api/upload/file')
    expect(api.method).toBe('post')
    expect(api.dataType).toBe('form-data')
    const file = (api.data as { file?: File }).file
    expect(file).toBeTruthy()
    expect(file?.name).toBe('signature.png')
    expect(file?.type).toBe('image/png')

    resolveUpload({ status: 0, msg: 'ok', data: { url: 'https://vamis.example/upload/signature.png' } })
    await vi.waitFor(() => {
      const form = scoped.getComponentByName('sigEnhanceForm') as { getData?: () => Record<string, unknown> }
      expect(form.getData?.().up).toBe('https://vamis.example/upload/signature.png')
    })
    await flush(4)
    expect(host.querySelector('.vamis-signature__spinner')).toBeNull()
    const previewImg = host.querySelector<HTMLImageElement>('.vamis-signature__embed-preview img')
    expect(previewImg?.getAttribute('src')).toBe('https://vamis.example/upload/signature.png')
    expect(host.querySelector('.vamis-signature__embed > button')!.textContent?.trim()).toBe('更新签名')
    expect(changeEvents.at(-1)?.value).toBe('https://vamis.example/upload/signature.png')
    scoped.unmount()
  })

  it('embed + uploadApi failure writes empty string, alerts message, hides preview and skips change event', async () => {
    const alert = vi.fn()
    const fetcher = vi.fn(async () => ({ status: 500, msg: '签名上传失败' }))
    const { host, scoped } = mount(
      {
        body: [
          {
            type: 'input-signature',
            name: 'up',
            value: VALID_PNG,
            embed: true,
            uploadApi: { url: '/api/upload/signature', method: 'post' },
            onEvent: { change: { actions: [{ actionType: 'sigEnhancementCapture' }] } },
          },
        ],
      },
      { fetcher, alert },
    )
    await flush()
    // 初始已有签名值：预览与“更新签名”展示
    expect(host.querySelector('.vamis-signature__embed-preview img')?.getAttribute('src')).toBe(VALID_PNG)
    host.querySelector<HTMLButtonElement>('.vamis-signature__embed > button')!.click()
    await flush()
    const canvas = document.querySelector<HTMLCanvasElement>('.vamis-signature__dialog canvas')!
    draw(canvas)
    await flush(3)
    document.querySelectorAll<HTMLButtonElement>('.vamis-signature__dialog-footer button').item(1).click()
    await vi.waitFor(() => {
      const form = scoped.getComponentByName('sigEnhanceForm') as { getData?: () => Record<string, unknown> }
      expect(form.getData?.().up).toBe('')
    })
    await flush(4)
    expect(alert).toHaveBeenCalledWith('签名上传失败')
    expect(host.querySelector('.vamis-signature__embed-preview')).toBeNull()
    expect(host.querySelector('.vamis-signature__embed > button')!.textContent?.trim()).toBe('点击签名')
    expect(changeEvents).toHaveLength(0)
    scoped.unmount()
  })

  it('embed modal enters fullscreen layout immediately on mobile UA under 768px and hides fullscreen toggle', async () => {
    const ua = vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    )
    const width = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(375)
    const { host, scoped } = mount({
      body: [{ type: 'input-signature', name: 'sig', embed: true }],
    })
    await flush()
    host.querySelector<HTMLButtonElement>('.vamis-signature__embed > button')!.click()
    await flush()
    const body = document.querySelector<HTMLElement>('.vamis-signature__dialog-body')!
    expect(body.classList.contains('is-fullscreen')).toBe(true)
    expect(document.querySelector('.vamis-signature__dialog-footer')).toBeNull()
    // 隐藏全屏切换按钮，仅保留清空/撤销；右侧出现取消/确认
    expect(body.querySelectorAll('.vamis-signature__actions-left button')).toHaveLength(2)
    expect([...body.querySelectorAll('.vamis-signature__actions-right button')].map((b) => b.textContent?.trim())).toEqual([
      '取消',
      '确认',
    ])
    draw(body.querySelector<HTMLCanvasElement>('canvas')!)
    await flush(3)
    const confirm = [...body.querySelectorAll<HTMLButtonElement>('.vamis-signature__actions-right button')].at(-1)!
    confirm.click()
    await vi.waitFor(() => {
      const form = scoped.getComponentByName('sigEnhanceForm') as { getData?: () => Record<string, unknown> }
      expect(form.getData?.().sig).toBe(VALID_PNG)
    })
    expect(drawOps.rotate).toHaveLength(1)
    ua.mockRestore()
    width.mockRestore()
    scoped.unmount()
  })
})

