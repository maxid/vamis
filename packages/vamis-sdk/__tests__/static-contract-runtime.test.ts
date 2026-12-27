// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Row {
  type: string
  tag?: string
  data: Record<string, unknown>
  context: Record<string, unknown>
}

const rows: Row[] = []
registerAction('bFormB1StaticCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({ type: event.type, tag: action.tag ? String(action.tag) : undefined, data: { ...event.data }, context: { ...event.context } })
})

afterAll(() => unregisterAction('bFormB1StaticCapture'))
const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  rows.length = 0
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB1 static display branches and event boundaries', () => {
  it('renders plain text/filterTpl, tpl HTML, placeholder fallback, borderMode classes with zero proprietary change and single host click', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'staticForm',
      data: { user: { name: '张三' }, who: '甲' },
      actions: [],
      body: [
        {
          type: 'static',
          id: 'static-plain',
          name: 's1',
          label: '静态一',
          value: '初始静态',
          borderMode: 'full',
          onEvent: {
            change: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 's1-change' }] },
            click: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 's1-click' }] },
            mouseenter: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 's1-enter' }] },
            mouseleave: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 's1-leave' }] },
          },
        },
        { type: 'static', name: 's2', text: '文本:${user.name}', value: '被text覆盖' },
        { type: 'static', name: 's3', tpl: '<b class="biz-b">加粗${who}</b>', onEvent: { click: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 's3-click' }] } } },
        { type: 'static', name: 's4', placeholder: '业务空态占位' },
        { type: 'static', name: 's5' },
        { type: 'static', name: 's6', value: '无边框', borderMode: 'none' },
      ],
    }, { locale: 'zh-CN' })
    mounts.push(handle)
    await flush()

    const statics = host.querySelectorAll<HTMLElement>('.vamis-static')
    expect(statics.length).toBe(6)
    expect(statics[0].classList.contains('vamis-static--border-full')).toBe(true)
    expect(statics[0].querySelector('.vamis-static__text')?.textContent).toBe('初始静态')
    expect(statics[1].querySelector('.vamis-static__text')?.textContent).toBe('文本:张三')
    expect(statics[2].querySelector('.biz-b')?.textContent).toBe('加粗甲')
    expect(statics[3].querySelector('.vamis-static__text')?.textContent).toBe('业务空态占位')
    expect(statics[4].querySelector('.vamis-static__text')?.textContent).toBe('-')
    expect(statics[5].classList.contains('vamis-static--border-full')).toBe(false)
    expect(statics[5].classList.contains('vamis-static--border-half')).toBe(false)

    statics[0].querySelector('.vamis-static__text')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    const s0Wrap = statics[0].closest('.vamis-node')!
    s0Wrap.dispatchEvent(new MouseEvent('mouseenter'))
    s0Wrap.dispatchEvent(new MouseEvent('mouseleave'))
    statics[2].querySelector('.biz-b')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()

    expect(rows.filter((r) => r.tag === 's1-click')).toHaveLength(1)
    expect(rows.filter((r) => r.tag === 's1-click')[0].context.nativeEvent).toBeTruthy()
    expect(rows.filter((r) => r.tag === 's1-enter')).toHaveLength(1)
    expect(rows.filter((r) => r.tag === 's1-leave')).toHaveLength(1)
    expect(rows.filter((r) => r.tag === 's3-click')).toHaveLength(1)
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(0)
  })

  it('routes static-tpl and static-image aliases to sub-renderers with alias event/click behavior recorded from runtime', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'staticAliasForm',
      actions: [],
      body: [
        {
          type: 'static-tpl',
          name: 'st1',
          tpl: '<span class="alias-tpl-text">别名模板</span>',
          onEvent: { click: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 'st-click' }] } },
        },
        {
          type: 'static-image',
          name: 'si1',
          value: 'https://example.invalid/pic.png',
          onEvent: { click: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 'si-click' }] }, mouseenter: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 'si-enter' }] } },
        },
      ],
    })
    mounts.push(handle)
    await flush()

    expect(host.querySelector('.alias-tpl-text')?.textContent).toBe('别名模板')
    const imageField = host.querySelector('.vamis-image-field')
    expect(imageField).toBeTruthy()

    const stWrap = host.querySelector('.alias-tpl-text')!.closest('.vamis-node') as HTMLElement
    stWrap.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(rows.filter((r) => r.tag === 'st-click')).toHaveLength(1)

    const imgTarget = host.querySelector('img.vamis-image') || imageField!
    rows.length = 0
    imgTarget.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    const siClickCount = rows.filter((r) => r.tag === 'si-click').length
    rows.length = 0
    const innerImgWrap = imgTarget.closest('.vamis-node') as HTMLElement
    innerImgWrap.dispatchEvent(new MouseEvent('mouseenter'))
    await flush()
    const siEnterOnInnerWrap = rows.filter((r) => r.tag === 'si-enter').length
    rows.length = 0
    const outerSiWrap = (imageField!.closest('.vamis-node') as HTMLElement)
    expect(siClickCount).toBe(1)
    expect(siEnterOnInnerWrap).toBe(1)
    expect(innerImgWrap === outerSiWrap).toBe(true)
  })
})

describe('B-FormB1 static quickEdit, popOver and copyable hosts', () => {
  it('runs quickEdit quickSaveItemApi save with resetOnFailed guard without static change event and renders popOver/copyable hosts bilingually', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      const url = String(api.url || '')
      if (url.includes('/fail-save')) return { status: 500, msg: '上游保存失败msg', data: {} }
      return { status: 0, msg: 'ok', data: { saved: true } }
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(
      host,
      {
        type: 'form',
        name: 'staticQeForm',
        data: { fieldA: '初值A', fieldB: '初值B', fieldC: '详情值C' },
        actions: [],
        body: [
          {
            type: 'static',
            name: 'fieldA',
            label: '字段A',
            quickEdit: { type: 'text', saveImmediately: true, resetOnFailed: false },
            quickSaveItemApi: '/ok-save',
            onEvent: { change: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 's-qe-change' }] } },
          },
          {
            type: 'static',
            name: 'fieldB',
            label: '字段B',
            quickEdit: { type: 'text', saveImmediately: true, resetOnFailed: true },
            quickSaveItemApi: '/fail-save',
            onEvent: { change: { actions: [{ actionType: 'bFormB1StaticCapture', tag: 's-qe-change' }] } },
          },
          {
            type: 'static',
            name: 'fieldC',
            label: '字段C',
            popOver: { title: '业务详情标题', body: { type: 'tpl', tpl: '详情正文内容' } },
            copyable: true,
          },
        ],
      },
      { locale: 'zh-CN' },
      { fetcher, notify: vi.fn() } as never,
    )
    mounts.push(handle)
    await flush()
    const form = handle.getComponentByName('staticQeForm') as { getData?: () => Record<string, unknown> }

    const editBtns = () => host.querySelectorAll<HTMLButtonElement>('.vamis-field-quick-edit-btn')
    expect(editBtns().length).toBe(2)
    editBtns()[0].click()
    const inputA = await vi.waitFor(() => {
      const el = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
      expect(el).toBeTruthy()
      return el!
    })
    inputA.value = '保存后的A'
    inputA.dispatchEvent(new Event('input', { bubbles: true }))
    inputA.dispatchEvent(new Event('change', { bubbles: true }))
    inputA.dispatchEvent(new FocusEvent('blur', { bubbles: true }))
    await flush(2)
    const footerBtnsA = document.querySelectorAll<HTMLButtonElement>('.vamis-quick-edit-popover__footer [data-slot="button"]')
    footerBtnsA[footerBtnsA.length - 1]!.click()
    await vi.waitFor(() => expect(form.getData!().fieldA).toBe('保存后的A'), { timeout: 3000 })
    expect(fetcher.mock.calls.some((c) => String(c[0]?.url || '').includes('/ok-save'))).toBe(true)

    editBtns()[1].click()
    const inputB = await vi.waitFor(() => {
      const els = Array.from(document.querySelectorAll<HTMLInputElement>('.vamis-quick-edit-popover input'))
      expect(els.length).toBeGreaterThan(0)
      return els[els.length - 1]!
    })
    inputB.value = '失败的新B'
    inputB.dispatchEvent(new Event('input', { bubbles: true }))
    inputB.dispatchEvent(new Event('change', { bubbles: true }))
    inputB.dispatchEvent(new FocusEvent('blur', { bubbles: true }))
    await flush(2)
    const footerBtnsB = document.querySelectorAll<HTMLButtonElement>('.vamis-quick-edit-popover__footer [data-slot="button"]')
    footerBtnsB[footerBtnsB.length - 1]!.click()
    await vi.waitFor(() => expect(fetcher.mock.calls.some((c) => String(c[0]?.url || '').includes('/fail-save'))).toBe(true), { timeout: 3000 })
    await flush(6)
    expect(form.getData!().fieldB).toBe('初值B')
    expect(rows.filter((r) => r.tag === 's-qe-change')).toHaveLength(0)

    const popBtn = host.querySelector<HTMLElement>('.vamis-popover-btn')!
    expect(popBtn.getAttribute('aria-label')).toBe('查看详情')
    popBtn.click()
    await flush()
    expect(document.body.textContent).toContain('详情正文内容')
    expect(document.body.textContent).toContain('业务详情标题')
    const copyBtn = host.querySelector<HTMLElement>('.vamis-field-copy-btn')!
    expect(copyBtn).toBeTruthy()
    expect(copyBtn.getAttribute('aria-label')).toBe('点击复制')

    handle.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.querySelector<HTMLElement>('.vamis-popover-btn')?.getAttribute('aria-label')).toBe('View details')
  })
})

describe('B-FormB1 static runtime i18n boundaries', () => {
  it('localizes quickEdit trigger aria-label via shared core key and copy tip while keeping business text/title/placeholder verbatim', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(
      host,
      {
        type: 'form',
        name: 'staticI18nForm',
        actions: [],
        body: [
          {
            type: 'static',
            name: 'qeField',
            text: '业务静态文案勿译',
            value: '业务静态文案勿译',
            quickEdit: true,
          },
          {
            type: 'static',
            name: 'popField',
            value: '业务可复制内容',
            popOver: { title: '业务标题勿译', body: '业务详情勿译' },
            copyable: true,
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    mounts.push(handle)
    await flush()

    const qeBtn = () => host.querySelector<HTMLElement>('.vamis-field-quick-edit-btn')
    const copyBtn = () => host.querySelector<HTMLElement>('.vamis-field-copy-btn')
    expect(qeBtn()?.getAttribute('aria-label')).toBe('编辑')
    expect(copyBtn()?.getAttribute('aria-label')).toBe('点击复制')
    expect(host.textContent).toContain('业务静态文案勿译')

    handle.updateProps({ locale: 'en-US' })
    await flush()
    expect(qeBtn()?.getAttribute('aria-label')).toBe('Edit')
    expect(copyBtn()?.getAttribute('aria-label')).toBe('Copy')
    expect(host.textContent).toContain('业务静态文案勿译')
    expect(host.textContent).toContain('业务可复制内容')
    host.querySelector<HTMLElement>('.vamis-popover-btn')?.click()
    await flush()
    expect(document.body.textContent).toContain('业务标题勿译')
    expect(document.body.textContent).toContain('业务详情勿译')
  })
})
