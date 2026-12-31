import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { getComponentContract, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { WATERMARK_CONTRACT } from '../../vamis/src/renderers/display/Watermark.meta'
import { WATERMARK_LOCALES } from '../../vamis/src/renderers/display/Watermark.locale'
import { buildWatermarkTileDataUrl } from '../../vamis/src/renderers/display/watermark-tile'

const apps: Array<{ app: App; host: HTMLElement }> = []

beforeEach(() => {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ status: 0, data: {} }), { status: 200 })) as typeof fetch
  window.fetch = globalThis.fetch
})

afterEach(() => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

async function flush(rounds = 10): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 10))
  }
}

function mountSchema(schema: Record<string, unknown>, env?: Record<string, unknown>) {
  const state = reactive({ schema, env })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp({
    render: () => h(VamisRoot as never, { schema: state.schema, env: state.env }),
  }).use(createPinia())
  app.mount(host)
  apps.push({ app, host })
  return { host, state }
}

function stubCanvas2d(fillTexts: string[]) {
  const fakeCtx = {
    fillStyle: '#000000',
    font: '',
    textAlign: '',
    textBaseline: '',
    globalAlpha: 1,
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    fillText: vi.fn((t: string) => { fillTexts.push(String(t)) }),
  }
  const origCreate = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string, options?: unknown) => {
    if (tag === 'canvas') {
      return { width: 200, height: 120, getContext: () => fakeCtx, toDataURL: () => 'data:image/png;base64,dGVzdA==' } as unknown as HTMLCanvasElement
    }
    return origCreate(tag, options as never)
  }) as typeof document.createElement)
}

describe('生产级水印组件 watermark（经 Vamis registerRenderer 标准注册）', () => {
  it('标准注册后 getComponentContract 命中且契约与双语词包卫生完整（name !== labelKey）', () => {
    expect(getComponentContract('watermark').status).toBe('found')
    expect(validateComponentContractLocales(WATERMARK_CONTRACT, WATERMARK_LOCALES)).toEqual([])
    for (const prop of WATERMARK_CONTRACT.properties || []) {
      expect(prop.name).not.toBe(prop.labelKey)
      expect(WATERMARK_LOCALES['zh-CN'][prop.labelKey]?.trim()).toBeTruthy()
      expect(WATERMARK_LOCALES['en-US'][prop.labelKey]?.trim()).toBeTruthy()
    }
    expect(WATERMARK_CONTRACT.slots?.map((s) => s.key)).toEqual(['body'])
  })

  it('渲染包裹子组件且水印层 pointer-events: none 点击穿透，下层原生按钮动作正常执行且无渲染报错', async () => {
    const notify = vi.fn()
    const { host } = mountSchema(
      {
        type: 'watermark',
        content: '内部资料',
        body: [{ type: 'button', label: '底层按钮', actionType: 'toast', msg: 'clicked-under-watermark' }],
      },
      { notify },
    )
    await flush(10)
    expect(host.querySelector('.vamis-renderer-error')).toBeNull()
    const layer = host.querySelector<HTMLElement>('[data-vamis-watermark-layer]')!
    expect(layer).toBeTruthy()
    expect(layer.classList.contains('vamis-watermark__layer')).toBe(true)
    const btn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('底层按钮'))!
    expect(btn).toBeTruthy()
    btn.click()
    await flush(8)
    expect(JSON.stringify(notify.mock.calls)).toContain('clicked-under-watermark')
  })

  it('具备 Canvas 2D 时生成平铺底图，标准专有动作 updateWatermark 覆盖后外部 Schema 变更自动复位', async () => {
    const fillTexts: string[] = []
    stubCanvas2d(fillTexts)
    const { host, state } = mountSchema({
      type: 'watermark',
      id: 'wm1',
      content: '初始水印',
      opacity: 0.2,
      body: [
        { type: 'button', label: '改水印', actionType: 'updateWatermark', componentId: 'wm1', args: { content: '动态新水印' } },
      ],
    })
    await flush(12)
    const layer = host.querySelector<HTMLElement>('[data-vamis-watermark-layer]')!
    expect(layer.style.backgroundImage).toContain('data:image/png')
    expect(fillTexts.some((t) => t.includes('初始水印'))).toBe(true)

    fillTexts.length = 0
    const btn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('改水印'))!
    btn.click()
    await flush(10)
    expect(fillTexts.some((t) => t.includes('动态新水印'))).toBe(true)

    // 外部 Schema 字段变化清除覆盖，使用新 Schema 文案
    fillTexts.length = 0
    state.schema.content = '外部新文案'
    await flush(10)
    expect(fillTexts.some((t) => t.includes('外部新文案'))).toBe(true)
    expect(fillTexts.some((t) => t.includes('动态新水印'))).toBe(false)
  })

  it('按钮顶层 actionType + componentId（Amis 主点击行为写法，不带 target/name）点击即触发水印专有动作', async () => {
    const fillTexts: string[] = []
    stubCanvas2d(fillTexts)
    const { host } = mountSchema({
      type: 'page',
      body: [
        {
          type: 'watermark',
          id: 'wmTopAction',
          content: '顶层初始水印',
          body: [{ type: 'panel', title: '内容卡片' }],
        },
        {
          type: 'button',
          label: '顶层动作改水印',
          actionType: 'updateWatermark',
          componentId: 'wmTopAction',
          args: { content: '顶层动作生效水印' },
        },
      ],
    })
    await flush(12)
    fillTexts.length = 0
    const btn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('顶层动作改水印'))!
    btn.click()
    await flush(10)
    expect(fillTexts.some((t) => t.includes('顶层动作生效水印'))).toBe(true)
  })

  it('标准 componentId 按 schema.id 跨数据域与嵌套作用域定位（不受业务 name 干扰），且支持 ${} 动态表达式', async () => {
    const fillTexts: string[] = []
    stubCanvas2d(fillTexts)
    // 水印放在 form 内、业务 name 与 id 不同；按钮放在外层 page 下，通过 componentId（含表达式）跨数据域定位 id。
    const { host } = mountSchema({
      type: 'page',
      data: { targetWm: 'wmCrossId' },
      body: [
        {
          type: 'form',
          body: [
            {
              type: 'watermark',
              id: 'wmCrossId',
              name: 'businessFieldName',
              content: '跨域初始水印',
              body: [{ type: 'tpl', tpl: '表单内被水印包裹的内容' }],
            },
          ],
        },
        {
          type: 'button',
          label: '外层跨域改水印',
          actionType: 'updateWatermark',
          componentId: '${targetWm}',
          args: { content: '跨域命中水印', rotate: -35 },
        },
      ],
    })
    await flush(12)
    expect(fillTexts.some((t) => t.includes('跨域初始水印'))).toBe(true)

    fillTexts.length = 0
    const btn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('外层跨域改水印'))!
    btn.click()
    await flush(10)
    expect(fillTexts.some((t) => t.includes('跨域命中水印'))).toBe(true)
    expect(fillTexts.some((t) => t.includes('businessFieldName'))).toBe(false)
  })

  it('buildWatermarkTileDataUrl 在无 document（SSR）与无 2D context 时安全返回空串，多行文本分行绘制', async () => {
    vi.stubGlobal('document', undefined)
    await expect(buildWatermarkTileDataUrl({
      text: 'A', rotate: -22, fontSize: 14, fallbackColor: 'gray', opacity: 0.2, tileWidth: 200, tileHeight: 120, imageWidth: 100, imageHeight: 50,
    })).resolves.toBe('')
    vi.unstubAllGlobals()

    const lines: string[] = []
    const ctx = { fillStyle: '', font: '', globalAlpha: 1, clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {}, fillText: (t: string) => lines.push(t) }
    vi.spyOn(document, 'createElement').mockReturnValue({ width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,xyz' } as unknown as HTMLCanvasElement)
    const out = await buildWatermarkTileDataUrl({
      text: '第一行\n第二行', rotate: -15, fontSize: 16, fallbackColor: 'gray', opacity: 5, tileWidth: 200, tileHeight: 100, imageWidth: 100, imageHeight: 50,
    })
    expect(out).toBe('data:image/png;base64,xyz')
    expect(lines).toEqual(['第一行', '第二行'])
  })
})
