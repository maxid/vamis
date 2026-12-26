import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addApiRequestAdaptor,
  addApiResponseAdaptor,
  removeApiRequestAdaptor,
  removeApiResponseAdaptor,
} from '@maxid-open/vamis-core'
import { embed, type EmbedEnv } from '../src/embed'
import '@maxid-open/vamis'

const mounted: Array<ReturnType<typeof embed>> = []
const cleanups: Array<() => void> = []

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount()
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 0))
  for (let i = 0; i < 4; i++) await nextTick()
}

function mountEmbed(schema: unknown, env?: EmbedEnv) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounted.push(scoped)
  return { host, scoped }
}

describe('请求/响应拦截器与真实 Form store.data 集成验收', () => {
  it('实例数组 apiRequestInterceptors 支持宿主动态 push/splice，作用于请求拷贝不改 store.data', async () => {
    const instList: Array<(api: any) => any> = []
    const bodies: Array<Record<string, unknown>> = []
    const fetcher = vi.fn(async (api: any) => {
      bodies.push({ ...(api.data || {}) })
      return { status: 0, msg: '', data: {} }
    })

    const { scoped } = mountEmbed(
      {
        type: 'form',
        name: 'arrForm',
        wrapWithPanel: false,
        api: { url: '/api/arr-submit', method: 'post' },
        actions: [],
        body: [{ type: 'input-text', name: 'noteText', label: '备注', value: 'hello' }],
      },
      { fetcher, notify: vi.fn(), apiRequestInterceptors: instList },
    )
    await flush()
    const form = scoped.getComponentByName('arrForm') as {
      submit?: () => Promise<boolean>
      getData?: () => Record<string, unknown>
    }

    // 先无拦截器提交一次（空数组引用）
    await form.submit?.()
    expect(bodies[0].noteText).toBe('hello')

    const added = (api: any) => ({ ...api, data: { ...(api.data || {}), noteText: `WRAPPED_${api.data?.noteText}` } })
    instList.push(added)
    await form.submit?.()
    expect(bodies[1].noteText).toBe('WRAPPED_hello')
    expect(form.getData?.().noteText).toBe('hello')

    instList.splice(instList.indexOf(added), 1)
    await form.submit?.()
    expect(bodies[2].noteText).toBe('hello')
  })

  it('POST 请求拦截器只加密请求拷贝：失败后 Form store.data 仍为最新原文，修改重试时重新加密为新密文', async () => {
    const bodies: Array<Record<string, unknown>> = []
    let attempt = 0
    const fetcher = vi.fn(async (api: any) => {
      bodies.push({ ...(api.data || {}) })
      attempt += 1
      return attempt === 1
        ? { status: 500, msg: '首次失败请重试', data: {} }
        : { status: 0, msg: '', data: { okFlag: true } }
    })

    const reqInterceptor = (api: any) => {
      const copy = { ...(api.data || {}) }
      const raw = copy.credential
      copy.credential = `ENC(${raw})-${Math.random().toString(36).slice(2, 8)}`
      return { ...api, data: copy }
    }

    const { scoped } = mountEmbed(
      {
        type: 'form',
        name: 'secureForm',
        wrapWithPanel: false,
        api: { url: '/api/secure-form', method: 'post' },
        actions: [],
        body: [{ type: 'input-text', name: 'credential', label: '凭据', value: 'raw-secret-123' }],
      },
      { fetcher, notify: vi.fn(), apiRequestInterceptors: [reqInterceptor] },
    )
    await flush()
    const form = scoped.getComponentByName('secureForm') as {
      submit?: () => Promise<boolean>
      getData?: () => Record<string, unknown>
      setData?: (d: Record<string, unknown>) => void
    }

    const r1 = await form.submit!()
    expect(r1).toBe(false)
    await flush()
    expect(form.getData?.().credential).toBe('raw-secret-123')

    form.setData?.({ credential: 'raw-secret-UPDATED' })
    await flush()
    const r2 = await form.submit!()
    expect(r2).toBe(true)
    await flush()

    expect(bodies.length).toBe(2)
    expect(String(bodies[0].credential)).toContain('ENC(raw-secret-123)-')
    expect(String(bodies[1].credential)).toContain('ENC(raw-secret-UPDATED)-')
    expect(bodies[0].credential).not.toBe(bodies[1].credential)
    expect(form.getData?.().credential).toBe('raw-secret-UPDATED')
  })

  it('响应拦截器对真实表单提交返回业务 data 做通用还原后，submitSucc 收到还原后的 result', async () => {
    const submitSuccResults: unknown[] = []
    const { scoped } = mountEmbed(
      {
        type: 'form',
        name: 'decForm',
        wrapWithPanel: false,
        api: { url: '/api/enc-resp', method: 'post' },
        actions: [],
        body: [{ type: 'input-text', name: 'code', label: '编号', value: 'A1' }],
        onEvent: {
          submitSucc: {
            actions: [
              {
                actionType: 'invoke',
                handler: 'captureDecSucc',
                input: { payload: '${result}' },
              },
            ],
          },
        },
      },
      {
        fetcher: vi.fn(async () => ({ status: 0, data: { cipherToken: 'RAW_CIPHER_TEXT' } })),
        notify: vi.fn(),
        apiResponseInterceptors: [
          (businessData: any) => ({ ...businessData, plainToken: 'DECRYPTED_' + businessData.cipherToken }),
        ],
        actionHandlers: {
          captureDecSucc: (input: any) => {
            submitSuccResults.push(input.payload)
            return true
          },
        },
      },
    )
    await flush()
    const form = scoped.getComponentByName('decForm') as { submit?: () => Promise<boolean>; getData?: () => any }
    const ok = await form.submit?.()
    expect(ok).toBe(true)
    await flush(14)
    expect(form.getData?.().plainToken).toBe('DECRYPTED_RAW_CIPHER_TEXT')
    expect(submitSuccResults).toHaveLength(1)
    expect(submitSuccResults[0]).toMatchObject({ cipherToken: 'RAW_CIPHER_TEXT', plainToken: 'DECRYPTED_RAW_CIPHER_TEXT' })
  })

  it('全局 addApiRequestAdaptor / addApiResponseAdaptor 从 core 根导出可对 embed 实例生效并可注销', async () => {
    const reqAdaptor = (api: any) => ({ ...api, headers: { ...(api.headers || {}), 'X-Global-Demo': 'on' } })
    const resAdaptor = (payload: any) => ({ ...payload, globalMark: 'yes' })
    const removeReq = addApiRequestAdaptor(reqAdaptor)
    const removeRes = addApiResponseAdaptor(resAdaptor)
    cleanups.push(removeReq, removeRes)

    const fetcher = vi.fn(async (api: any) => ({ status: 0, data: { v: api.headers?.['X-Global-Demo'] } }))
    mountEmbed(
      {
        type: 'page',
        initApi: { url: '/api/global-demo', method: 'get' },
        body: 'ok',
      },
      { fetcher, notify: vi.fn() },
    )
    await flush(16)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect((fetcher.mock.calls[0][0] as any).headers?.['X-Global-Demo']).toBe('on')

    removeReq()
    removeApiResponseAdaptor(resAdaptor)
    removeApiResponseAdaptor(resAdaptor)
    expect(removeApiRequestAdaptor(reqAdaptor)).toBeUndefined()
  })
})
