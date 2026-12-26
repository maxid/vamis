import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSensitiveDebugKey, registerSensitiveDebugKeys } from '@maxid-open/vamis-core'
import { embed, type EmbedEnv } from '../src/embed'
import '@maxid-open/vamis'

const mounted: Array<ReturnType<typeof embed>> = []
const disposers: Array<() => void> = []

afterEach(async () => {
  while (mounted.length) mounted.pop()?.unmount()
  while (disposers.length) disposers.pop()?.()
  localStorage.clear()
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 0))
  for (let i = 0; i < 4; i++) await nextTick()
}

function mountEmbed(schema: unknown, props?: Record<string, unknown>, env?: EmbedEnv) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, props, env)
  mounted.push(scoped)
  return { host, scoped }
}

describe('Action.vue countDown 模板插值与 onDiagnostic 默认脱敏端到端', () => {
  it('按钮 countDown 模板读取当前数据域驱动倒计时，纯数字不变，非正数不进入倒计时', async () => {
    const c1 = mountEmbed({
      type: 'page',
      data: { cooldownSec: 26 },
      body: {
        type: 'button',
        label: '发送',
        countDown: '${cooldownSec}',
        countDownTpl: '${timeLeft}秒',
        actionType: 'toast',
        msg: 'ok',
      },
    })
    await flush()
    const btn1 = c1.host.querySelector('button')!
    btn1.click()
    await flush()
    expect((btn1.textContent || '').trim()).toBe('26秒')
    expect(btn1.disabled).toBe(true)

    const c2 = mountEmbed({
      type: 'button',
      label: '重发',
      countDown: 19,
      countDownTpl: '${timeLeft}秒',
      actionType: 'toast',
      msg: 'ok',
    })
    await flush()
    const btn2 = c2.host.querySelector('button')!
    btn2.click()
    await flush()
    expect((btn2.textContent || '').trim()).toBe('19秒')

    const c3 = mountEmbed({
      type: 'page',
      data: { cooldownSec: 0 },
      body: {
        type: 'button',
        label: '立即重试',
        countDown: '${cooldownSec}',
        countDownTpl: '${timeLeft}秒',
        actionType: 'toast',
        msg: 'ok',
      },
    })
    await flush()
    const btn3 = c3.host.querySelector('button')!
    btn3.click()
    await flush()
    expect((btn3.textContent || '').trim()).toBe('立即重试')
    expect(btn3.disabled).toBe(false)
  })

  it('根入口导出 registerSensitiveDebugKeys 且 onDiagnostic 默认脱敏请求 URL/参数中的敏感值，rawDiagnosticDetail:true 可开原文', async () => {
    const diagDefault: Array<{ message: string; detail?: unknown }> = []
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { ok: true } }))
    mountEmbed(
      {
        type: 'page',
        initApi: {
          url: '/api/mock-probe?access_token=URL_SECRET_123&keep=1',
          method: 'get',
          data: { tenantInternalMark: 'BIZ_SECRET_456' },
        },
        body: 'ok',
      },
      undefined,
      {
        fetcher,
        onDiagnostic: (d) => diagDefault.push(d as { message: string; detail?: unknown }),
      },
    )
    await flush(16)
    expect(diagDefault.length).toBeGreaterThan(0)
    const dumped = JSON.stringify(diagDefault)
    expect(dumped).not.toContain('URL_SECRET_123')
    expect(dumped).toContain('access_token=***')
    expect(dumped).toContain('keep=1')

    // 动态注册业务敏感键后进入诊断出口脱敏
    expect(isSensitiveDebugKey('tenantInternalMark')).toBe(false)
    const dispose = registerSensitiveDebugKeys(['tenantInternalMark'])
    disposers.push(dispose)
    expect(isSensitiveDebugKey('tenantInternalMark')).toBe(true)

    const diagCustom: Array<{ message: string; detail?: unknown }> = []
    mountEmbed(
      {
        type: 'page',
        initApi: {
          url: '/api/mock-probe-2',
          method: 'get',
          data: { tenantInternalMark: 'BIZ_SECRET_789', keepField: 'KEEP_OK' },
        },
        body: 'ok',
      },
      undefined,
      {
        fetcher,
        onDiagnostic: (d) => diagCustom.push(d as { message: string; detail?: unknown }),
      },
    )
    await flush(16)
    const dump2 = JSON.stringify(diagCustom)
    expect(dump2).not.toContain('BIZ_SECRET_789')
    expect(dump2).toContain('KEEP_OK')

    // 显式 rawDiagnosticDetail:true 恢复原文供受控审计
    const diagRaw: Array<{ message: string }> = []
    mountEmbed(
      {
        type: 'page',
        initApi: { url: '/api/mock-probe?access_token=RAW_AUDIT_TOKEN_1', method: 'get' },
        body: 'ok',
      },
      undefined,
      {
        fetcher,
        rawDiagnosticDetail: true,
        onDiagnostic: (d) => diagRaw.push(d as { message: string }),
      },
    )
    await flush(16)
    expect(diagRaw.some((d) => d.message.includes('RAW_AUDIT_TOKEN_1'))).toBe(true)
  })
})
