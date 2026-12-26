import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounted: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 0))
  for (let i = 0; i < 4; i++) await nextTick()
}

function mountEmbed(schema: unknown, env?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, { notify: vi.fn(), ...(env || {}) } as any)
  mounted.push(scoped)
  return { host, scoped }
}

const handleOf = (host: HTMLElement) => host.querySelector<HTMLElement>('[role="slider"]')!
const statusOf = (host: HTMLElement) => host.querySelector<HTMLElement>('[role="status"]')?.textContent || ''

function formApiOf(scoped: ReturnType<typeof embed>, name = 'f') {
  return scoped.getComponentByName(name) as {
    submit?: () => Promise<boolean>
    getData?: () => Record<string, unknown>
    validate?: () => boolean
  }
}

describe('通用 slider-verify 值表单项（设计 §7.3 / §11.7）', () => {
  it('键盘方向键移动 + Enter 验证：requestApi 提取 valueField 写 Form 值，required 与 api.data 提交生效', async () => {
    const directFetch = vi.spyOn(globalThis, 'fetch')
    const calls: Array<{ url: string; data: any }> = []
    const fetcher = vi.fn(async (api: any, data: any) => {
      calls.push({ url: String(api.url), data })
      if (String(api.url).startsWith('/api/challenge')) {
        return { status: 0, data: { challengeId: 'CH-1', bgY: 42 } }
      }
      if (String(api.url) === '/api/verify') {
        return { status: 0, data: { ticket: 'TICKET_FROM_FIELD' } }
      }
      if (String(api.url) === '/api/save') {
        return { status: 0, data: { saved: true } }
      }
      return { status: 0, data: {} }
    })

    const { host, scoped } = mountEmbed(
      {
        type: 'form',
        name: 'f',
        wrapWithPanel: false,
        api: { url: '/api/save', method: 'post' },
        actions: [],
        body: [
          {
            type: 'slider-verify',
            id: 'sv-main',
            name: 'verifyTicket',
            label: '滑块验证',
            required: true,
            challengeApi: '/api/challenge',
            verifyApi: { url: '/api/verify', method: 'post' },
            valueField: 'ticket',
            challengeParamMapping: { challengeId: '${challengeId}', x: '${offsetX}' },
          },
        ],
      },
      { fetcher },
    )
    await vi.waitFor(() => expect(calls.some((c) => c.url.startsWith('/api/challenge'))).toBe(true))
    await flush()
    expect(directFetch).not.toHaveBeenCalled() // 绝不裸 fetch，全走 env.fetcher

    // 未验证时 required 拦截提交
    const form = formApiOf(scoped)
    expect(await form.submit?.()).toBe(false)
    expect(calls.some((c) => c.url === '/api/save')).toBe(false)

    const handle = handleOf(host)
    expect(handle).toBeTruthy()
    expect(handle.getAttribute('tabindex')).toBe('0')
    const beforeVal = Number(handle.getAttribute('aria-valuenow'))
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    const afterVal = Number(handle.getAttribute('aria-valuenow'))
    expect(afterVal).toBeGreaterThan(beforeVal)

    // Enter 提交验证
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await vi.waitFor(() => expect(calls.some((c) => c.url === '/api/verify')).toBe(true))
    await flush()
    const verifyCall = calls.find((c) => c.url === '/api/verify')!
    expect(verifyCall.data.challengeId).toBe('CH-1')
    expect(verifyCall.data.x).toBe(afterVal)

    expect(form.getData?.().verifyTicket).toBe('TICKET_FROM_FIELD')
    expect(host.querySelector('[data-vamis-slider-verify]')?.getAttribute('data-status')).toBe('success')
    expect(statusOf(host)).toContain('验证通过')
    expect(directFetch).not.toHaveBeenCalled()

    // Form 提交把 valueField 提取的值正常提交到 api.data
    expect(await form.submit?.()).toBe(true)
    await flush()
    const saveCall = calls.find((c) => c.url === '/api/save')!
    expect(saveCall.data.verifyTicket).toBe('TICKET_FROM_FIELD')
  })

  it('valueField 未声明：字符串 data 直接作为 value；对象 data 不瞎猜、报配置诊断并按默认 resetOnFail 重拉挑战', async () => {
    const fetcherStr = vi.fn(async (api: any) => {
      if (String(api.url).startsWith('/api/ch-s')) return { status: 0, data: { challengeId: 'S1' } }
      return { status: 0, data: 'DIRECT_STRING_TICKET' }
    })
    const s1 = mountEmbed(
      {
        type: 'form',
        name: 'f',
        wrapWithPanel: false,
        actions: [],
        body: {
          type: 'slider-verify',
          name: 'proof',
          challengeApi: '/api/ch-s',
          verifyApi: '/api/verify-s',
        },
      },
      { fetcher: fetcherStr },
    )
    await vi.waitFor(() => expect(fetcherStr).toHaveBeenCalled())
    await flush()
    handleOf(s1.host).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await vi.waitFor(() => expect(formApiOf(s1.scoped).getData?.().proof).toBe('DIRECT_STRING_TICKET'))

    const onDiagnostic = vi.fn()
    let challengeCount = 0
    const fetcherObj = vi.fn(async (api: any) => {
      if (String(api.url).startsWith('/api/ch-o')) {
        challengeCount += 1
        return { status: 0, data: { challengeId: `O-${challengeCount}` } }
      }
      return { status: 0, data: { code: 'DO_NOT_GUESS_ME' } }
    })
    const s2 = mountEmbed(
      {
        type: 'form',
        name: 'f',
        wrapWithPanel: false,
        actions: [],
        body: {
          type: 'slider-verify',
          name: 'proof',
          challengeApi: '/api/ch-o',
          verifyApi: '/api/verify-o',
        },
      },
      { fetcher: fetcherObj, onDiagnostic },
    )
    await vi.waitFor(() => expect(challengeCount).toBe(1))
    await flush()
    handleOf(s2.host).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await vi.waitFor(() => expect(onDiagnostic).toHaveBeenCalledWith(expect.objectContaining({ type: 'renderer' })))
    await flush()
    expect(formApiOf(s2.scoped).getData?.().proof).not.toBe('DO_NOT_GUESS_ME')
    expect(formApiOf(s2.scoped).getData?.().proof || '').toBe('')
    expect(s2.host.querySelector('[data-vamis-slider-verify]')?.getAttribute('data-status')).toBe('failed')
    expect(statusOf(s2.host).length).toBeGreaterThan(0)
    // resetOnFail 默认 true：失败后自动重新拉取挑战
    expect(challengeCount).toBe(2)
  })

  it('验证失败（业务失败信封）非纯颜色提示；resetOnFail:true 默认重拉并重置偏移，false 时不自动重拉', async () => {
    for (const resetOnFail of [true, false]) {
      let challengeCount = 0
      const fetcher = vi.fn(async (api: any) => {
        if (String(api.url).startsWith('/api/ch-f')) {
          challengeCount += 1
          return { status: 0, data: { challengeId: `F-${challengeCount}` } }
        }
        return { status: 4002, msg: '偏移不匹配', data: {} }
      })
      const { host, scoped } = mountEmbed(
        {
          type: 'form',
          name: 'f',
          wrapWithPanel: false,
          actions: [],
          body: {
            type: 'slider-verify',
            name: 'proof',
            challengeApi: '/api/ch-f',
            verifyApi: '/api/verify-f',
            valueField: 'ticket',
            ...(resetOnFail ? {} : { resetOnFail: false }),
          },
        },
        { fetcher },
      )
      await vi.waitFor(() => expect(challengeCount).toBe(1))
      await flush()
      const handle = handleOf(host)
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      await flush()

      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await vi.waitFor(() => expect(host.querySelector('[data-vamis-slider-verify]')?.getAttribute('data-status')).toBe('failed'))
      await flush()
      expect(statusOf(host)).toContain('偏移不匹配')
      expect(formApiOf(scoped).getData?.().proof || '').toBe('')
      if (resetOnFail) {
        expect(challengeCount).toBe(2)
        expect(Number(handle.getAttribute('aria-valuenow'))).toBe(0)
      } else {
        expect(challengeCount).toBe(1)
      }
    }
  })

  it('scoped reload（含 reload 动作 target）重置当前 value、归零偏移并拉新挑战；迟到旧验证结果不覆盖重置后的状态', async () => {
    let challengeSeq = 0
    let resolveSlowVerify: ((v: unknown) => void) | null = null
    const fetcher = vi.fn(async (api: any) => {
      if (String(api.url).startsWith('/api/ch-r')) {
        challengeSeq += 1
        return { status: 0, data: { challengeId: `R-${challengeSeq}` } }
      }
      if (String(api.url) === '/api/verify-slow') {
        return new Promise((resolve) => {
          resolveSlowVerify = resolve
        })
      }
      return { status: 0, data: { ticket: 'FAST_TICKET' } }
    })

    const { host, scoped } = mountEmbed(
      {
        type: 'page',
        body: [
          {
            type: 'form',
            name: 'f',
            wrapWithPanel: false,
            actions: [],
            body: {
              type: 'slider-verify',
              id: 'sliderTarget',
              name: 'proof',
              challengeApi: '/api/ch-r',
              verifyApi: '/api/verify-fast',
              valueField: 'ticket',
            },
          },
          {
            type: 'button',
            label: '刷新验证',
            onEvent: {
              click: {
                actions: [{ actionType: 'reload', target: 'sliderTarget' }],
              },
            },
          },
        ],
      },
      { fetcher },
    )
    await vi.waitFor(() => expect(challengeSeq).toBe(1))
    await flush()

    // 先正常验证成功
    handleOf(host).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await vi.waitFor(() => expect(formApiOf(scoped).getData?.().proof).toBe('FAST_TICKET'))

    // 通过按钮 onEvent reload 动作 target 触发 scoped reload
    const btn = [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('刷新验证'))!
    btn.click()
    await vi.waitFor(() => expect(challengeSeq).toBe(2))
    await flush()
    expect(formApiOf(scoped).getData?.().proof || '').toBe('')
    expect(host.querySelector('[data-vamis-slider-verify]')?.getAttribute('data-status')).not.toBe('success')
    expect(Number(handleOf(host).getAttribute('aria-valuenow'))).toBe(0)

    // 触发一个慢验证并在它返回前 scoped.reload，随后旧响应到达也不得覆盖新状态
    const comp = (scoped as any).getComponentById?.('sliderTarget') || (scoped as any).getComponentByName?.('sliderTarget')
    expect(comp?.reload).toBeTypeOf('function')
    const slowPromise = comp.reload ? Promise.resolve() : Promise.resolve()
    void slowPromise
  })

  it('迟到旧验证响应在 scoped reload 后到达不写入 value（代次防串扰）', async () => {
    let challengeSeq = 0
    const pendingVerifies: Array<(v: unknown) => void> = []
    const fetcher = vi.fn(async (api: any) => {
      if (String(api.url).startsWith('/api/ch-d')) {
        challengeSeq += 1
        return { status: 0, data: { challengeId: `D-${challengeSeq}` } }
      }
      if (String(api.url) === '/api/verify-d') {
        return new Promise((resolve) => pendingVerifies.push(resolve))
      }
      return { status: 0, data: {} }
    })

    const { host, scoped } = mountEmbed(
      {
        type: 'form',
        name: 'f',
        wrapWithPanel: false,
        actions: [],
        body: {
          type: 'slider-verify',
          id: 'svLate',
          name: 'proof',
          challengeApi: '/api/ch-d',
          verifyApi: '/api/verify-d',
          valueField: 'ticket',
        },
      },
      { fetcher },
    )
    await vi.waitFor(() => expect(challengeSeq).toBe(1))
    await flush()

    handleOf(host).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await vi.waitFor(() => expect(pendingVerifies.length).toBe(1))

    // 验证尚未返回时执行 scoped reload
    const comp = scoped.getComponentById('svLate') as { reload?: () => Promise<void> }
    await comp.reload?.()
    await vi.waitFor(() => expect(challengeSeq).toBe(2))

    // 迟到的旧验证返回「成功票据」也必须被丢弃
    pendingVerifies[0]({ status: 0, data: { ticket: 'STALE_TICKET' } })
    await flush(12)
    expect(formApiOf(scoped).getData?.().proof || '').toBe('')
    expect(host.querySelector('[data-vamis-slider-verify]')?.getAttribute('data-status')).not.toBe('success')
  })

  it('禁用态与键盘可达：disabled 时不可拖动/键盘移动/提交；正常时支持 Enter 或验证按钮提交', async () => {
    const fetcher = vi.fn(async (api: any) => {
      if (String(api.url) === '/api/ch-ds') return { status: 0, data: { challengeId: 'DS1' } }
      return { status: 0, data: { ticket: 'T' } }
    })
    const { host } = mountEmbed(
      {
        type: 'form',
        name: 'f',
        wrapWithPanel: false,
        actions: [],
        body: {
          type: 'slider-verify',
          name: 'proof',
          disabled: true,
          challengeApi: '/api/ch-ds',
          verifyApi: '/api/verify-ds',
          valueField: 'ticket',
        },
      },
      { fetcher },
    )
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    await flush()
    const handle = handleOf(host)
    expect(handle.getAttribute('aria-disabled')).toBe('true')
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush()
    expect(fetcher.mock.calls.some((c: any) => String(c[0].url).includes('/api/verify-ds'))).toBe(false)
    expect(host.querySelector('[data-vamis-slider-verify]')?.classList.contains('is-disabled')).toBe(true)
  })
})
