import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import {
  getRenderers,
  listRuntimeComponentContracts,
  parseSchemaText,
  validateSchema,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { componentNav, isCompGroup, type CompItem } from '../../../website/nav.mjs'
import { applySchemaScope } from '../../../playground/src/docs/schema-scope'
import genComponentPagesSource from '../../../website/scripts/gen-component-pages.mjs?raw'

const docRawFiles = import.meta.glob('../../../website/src/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const docByRel = new Map<string, string>()
for (const [key, raw] of Object.entries(docRawFiles)) {
  const i = key.indexOf('/website/src/')
  if (i < 0) continue
  docByRel.set(key.slice(i + '/website/src'.length), raw)
}

const PROGRESS_BANNER_RE = /^::: (?:tip|info|warning|danger) 实现进度 (\d+)\s*%/m
const mounted: Array<{ app: App; host: HTMLElement }> = []

afterEach(() => {
  while (mounted.length) {
    const item = mounted.pop()!
    item.app.unmount()
    item.host.remove()
  }
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

async function flush(rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 10))
  }
}

function flattenComponentNav(): CompItem[] {
  const out: CompItem[] = []
  for (const entry of componentNav) {
    if (isCompGroup(entry)) out.push(...entry.items)
    else out.push(entry)
  }
  return out
}

function relForLink(link: string): string {
  return `/${link.replace(/^\//, '').replace(/\/$/, '/index')}.md`
}

function extractSchemaFences(md: string): Array<{ scope?: string; raw: string }> {
  const out: Array<{ scope?: string; raw: string }> = []
  for (const m of md.matchAll(/^```schema([^\n]*)\n([\s\S]*?)^```/gm)) {
    const info = m[1] || ''
    const scope = /scope\s*=\s*"?([^"\s]+)"?/.exec(info)?.[1]
    out.push({ ...(scope ? { scope } : {}), raw: (m[2] || '').trim() })
  }
  return out
}

function scopedFenceToSchema(fence: { scope?: string; raw: string }): SchemaObject {
  const parsed = parseSchemaText(fence.raw)
  return applySchemaScope(parsed, fence.scope) as SchemaObject
}

function availableTypesAll(): string[] {
  return getRenderers().flatMap((r) => [r.type, ...(r.alias || [])])
}

function mountDocSchema(schema: SchemaObject, env?: Record<string, unknown>) {
  const state = reactive({ schema, env })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp({
    render: () => h(VamisRoot as never, { schema: state.schema, env: state.env }),
  }).use(createPinia())
  app.mount(host)
  mounted.push({ app, host })
  return { host, state }
}

function mockCanvasDraw(): string[] {
  const texts: string[] = []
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
    drawImage: vi.fn(),
    fillText: vi.fn((t: string) => {
      texts.push(String(t))
    }),
  }
  const origCreate = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string, options?: unknown) => {
    if (tag === 'canvas') {
      return {
        width: 200,
        height: 120,
        getContext: () => fakeCtx,
        toDataURL: () => 'data:image/png;base64,d2F0ZXJtYXJr',
      } as unknown as HTMLCanvasElement
    }
    return origCreate(tag, options as never)
  }) as typeof document.createElement)
  return texts
}

function findButton(host: HTMLElement, label: string): HTMLButtonElement {
  const btn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim().includes(label))
  expect(btn, `找不到按钮「${label}」`).toBeTruthy()
  return btn as HTMLButtonElement
}

describe('新增组件必须同步文档站（通用门禁：运行时契约注册组件）', () => {
  const entries = listRuntimeComponentContracts()

  it('所有经 registerComponentContract / registerRenderer({ contract }) 注册的组件都必须有文档页、侧栏入口与防覆盖保护', () => {
    expect(entries.length).toBeGreaterThanOrEqual(1)
    const navItems = flattenComponentNav()
    const handwrittenBlock = /const HANDWRITTEN = new Set\(\[([\s\S]*?)\]\)/.exec(genComponentPagesSource)?.[1] || ''
    expect(handwrittenBlock.length).toBeGreaterThan(0)

    for (const entry of entries) {
      const contract = entry.contract
      const type = contract.type.toLowerCase()
      const navItem = navItems.find((item) => String(item.type || '').toLowerCase() === type)
      expect(navItem, `组件 ${type} 未登记到 website/nav.mjs componentNav`).toBeTruthy()
      const rel = relForLink(navItem!.link)
      expect(docByRel.has(rel), `组件 ${type} 缺文档页 website/src${rel}`).toBe(true)
      expect(
        handwrittenBlock.includes(`'${navItem!.link}'`),
        `组件 ${type} 文档页 ${navItem!.link} 必须加入 gen-component-pages.mjs 的 HANDWRITTEN 防止生成器覆盖`,
      ).toBe(true)

      const md = docByRel.get(rel)!
      expect(PROGRESS_BANNER_RE.test(md), `组件 ${type} 文档页缺少进度 banner`).toBe(true)

      const fences = extractSchemaFences(md)
      expect(fences.length, `组件 ${type} 文档页至少包含 1 个 schema 活示例`).toBeGreaterThanOrEqual(1)
      const types = availableTypesAll()
      fences.forEach((fence, index) => {
        const schema = scopedFenceToSchema(fence)
        const res = validateSchema(schema, { availableTypes: types })
        const errors = res.diagnostics.filter((d) => d.severity === 'error')
        expect(errors, `${type} 第 ${index + 1} 个示例校验失败: ${JSON.stringify(errors)}`).toEqual([])
        expect(res.valid).toBe(true)
      })
    }
  })
})

describe('watermark 文档页结构与真实渲染交互', () => {
  const md = docByRel.get('/components/watermark.md')!

  it('章节顺序符合 site.mdc（示例 → 属性表/事件表/动作表 → 末节差异说明），属性/事件/动作全覆盖', () => {
    const h2s = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())
    expect(h2s.slice(-4)).toEqual(['属性表', '事件表', '动作表', '和 Amis 文档的差异'])
    expect(md).not.toMatch(/\|\s*版本\s*\|/)

    const propSection = md.slice(md.indexOf('## 属性表'), md.indexOf('## 事件表'))
    for (const name of [
      'content', 'image', 'rotate', 'fontSize', 'color', 'opacity',
      'tileWidth', 'tileHeight', 'imageWidth', 'imageHeight', 'zIndex', 'fullPage', 'body',
    ]) {
      expect(propSection).toContain(`| ${name}`)
    }
    const eventSection = md.slice(md.indexOf('## 事件表'), md.indexOf('## 动作表'))
    for (const ev of ['click', 'mouseenter', 'mouseleave']) expect(eventSection).toContain(`\`${ev}\``)
    const actionSection = md.slice(md.indexOf('## 动作表'), md.indexOf('## 和 Amis 文档的差异'))
    expect(actionSection).toContain('`updateWatermark`')
    expect(actionSection).toContain('`refreshWatermark`')
  })

  it('文档页全部 schema 活示例在 VamisRoot 中真实挂载且无渲染错误块', async () => {
    for (const [index, fence] of extractSchemaFences(md).entries()) {
      const { host } = mountDocSchema(scopedFenceToSchema(fence))
      await flush(6)
      expect(
        host.querySelector('.vamis-renderer-error'),
        `第 ${index + 1} 个示例出现渲染错误: ${host.innerHTML.slice(0, 500)}`,
      ).toBeNull()
      expect(host.querySelector('.vamis-watermark'), `第 ${index + 1} 个示例应渲染 watermark`).toBeTruthy()
    }
  })

  it('「运行时动态更新」示例按钮调用 updateWatermark / refreshWatermark 实时重绘 Canvas 水印', async () => {
    const texts = mockCanvasDraw()
    const fence = extractSchemaFences(md).find((f) => f.raw.includes('mainWatermark'))!
    const { host } = mountDocSchema(scopedFenceToSchema(fence))
    await flush(8)
    expect(texts).toContain('默认水印文案')

    texts.length = 0
    findButton(host, '切换为机密水印').click()
    await flush(8)
    expect(texts).toContain('Vamis 机密文件')

    texts.length = 0
    findButton(host, '重绘水印底图').click()
    await flush(8)
    expect(texts).toContain('Vamis 机密文件')
  })

  it('「鼠标事件」示例点击一次内部按钮：内部动作与容器 onEvent 各恰好触发一次（防双弹回归），并校验事件上下文表达式', async () => {
    const notify = vi.fn()
    const fence = extractSchemaFences(md).find((f) => f.raw.includes('水印容器收到 click 事件'))!
    const { host } = mountDocSchema(scopedFenceToSchema(fence), { notify })
    await flush(6)

    findButton(host, '内部按钮（弹出提示）').click()
    await flush(8)
    const messages = notify.mock.calls.map((call) => String(call[1]))
    // 一次点击应恰好产生 2 条 toast：内部按钮 1 条 + 水印容器 click 1 条（不能出现第 2 条「水印容器收到 click 事件」）
    expect(messages).toHaveLength(2)
    expect(messages.filter((m) => m === '内部按钮动作已执行')).toHaveLength(1)
    expect(messages.filter((m) => m === '水印容器收到 click 事件')).toHaveLength(1)

    // 额外验证 mouseenter / mouseleave 由 SchemaRenderer 统一派发且恰好一次，以及文档事件表给出的表达式真实可解析
    const extra = mountDocSchema({
      type: 'watermark',
      content: 'hover',
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'entered' }] },
        mouseleave: { actions: [{ actionType: 'toast', msg: 'left' }] },
        click: { actions: [{ actionType: 'toast', msg: '原生类型:${event.context.nativeEvent.type}' }] },
      },
      body: [{ type: 'tpl', tpl: 'hover area' }],
    }, { notify })
    await flush(4)
    notify.mockClear()
    const wrapperNode = extra.host.querySelector('.vamis-node') as HTMLElement
    expect(wrapperNode).toBeTruthy()
    wrapperNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    wrapperNode.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    wrapperNode.click()
    await flush(8)
    const allMessages = notify.mock.calls.map((call) => String(call[1]))
    expect(allMessages.filter((m) => m === 'entered')).toHaveLength(1)
    expect(allMessages.filter((m) => m === 'left')).toHaveLength(1)
    expect(allMessages.filter((m) => m === '原生类型:click')).toHaveLength(1)
  })
})
