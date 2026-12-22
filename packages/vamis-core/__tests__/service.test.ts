import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { initServiceDataProviders, serviceRemoteSchema } from '../src/utils/service'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')

describe('service', () => {
  it('supports polling and lifecycle events', () => {
    const vue = read('../../vamis/src/renderers/Service.vue')
    for (const token of [
      'startPolling',
      'silentPolling',
      'stopAutoRefreshWhen',
      "emitServiceEvent('init'",
      "emitServiceEvent('fetchInited'",
      "emitServiceEvent('fetchSchemaInited'",
      'showErrorMsg',
      'rebuild',
      'setData',
      'data-vamis-service',
      'runDataProvider',
      "runDataProvider('inited')",
      "runDataProvider('onApiFetched')",
      "runDataProvider('onSchemaApiFetched')",
      "runDataProvider('onWsFetched')",
      'normalizeServiceWsApi',
      'closeWs',
      'env.wsFetcher',
      'autoAppend: true',
    ]) {
      expect(vue).toContain(token)
    }
    expect(vue).not.toContain('space-y-3')
  })
  it('tracks api linkage from parent data, not the last fetched store overlay', () => {
    const vue = read('../../vamis/src/renderers/Service.vue')
    expect(vue).toContain('isApiOutdated(prev[0], curr[0], prevData, currData)')
    expect(vue).toContain('{ ...store.data, ...props.data, ...extra }')
    expect(vue).not.toContain('...(prev[2] || {}), ...(prev[3] || {})')
    expect(vue).not.toContain('props.schema.api, props.schema.schemaApi, props.data, store.data')
  })
  it('schemaApi controls become form items', () => {
    expect(serviceRemoteSchema({ type: 'tabs', tabs: [{ title: 'A' }] })).toEqual([
      { type: 'tabs', tabs: [{ title: 'A' }] },
    ])
    expect(
      serviceRemoteSchema({
        controls: [
          { type: 'input-text', name: 'name' },
          { type: 'input-text', name: 'author' },
        ],
      }),
    ).toEqual([
      { type: 'input-text', name: 'name' },
      { type: 'input-text', name: 'author' },
    ])
  })
  it('compiles trusted string dataProvider and skips it when untrusted', async () => {
    const setData = vi.fn()
    const trusted = initServiceDataProviders('setData({ now: "ok" })', true)
    await trusted.inited?.({}, setData, {})
    expect(setData).toHaveBeenCalledWith({ now: 'ok' })
    expect(initServiceDataProviders('setData({ now: "nope" })', false)).toEqual({})
  })

  it('keeps function dataProvider without trusted and maps event collection', async () => {
    const fn = vi.fn()
    const fromFn = initServiceDataProviders(fn, false)
    await fromFn.inited?.({ n: 1 }, () => {}, { notify: true })
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn.mock.calls[0][0]).toEqual({ n: 1 })

    const setData = vi.fn()
    const mapped = initServiceDataProviders(
      {
        inited: 'setData({ a: 1 })',
        onApiFetched: 'setData({ b: data.n + 1 })',
        bogus: 'setData({ c: 3 })',
      },
      true,
    )
    expect(Object.keys(mapped).sort()).toEqual(['inited', 'onApiFetched'])
    await mapped.onApiFetched?.({ n: 8 }, setData, {})
    expect(setData).toHaveBeenCalledWith({ b: 9 })
  })

  it('returns a cleanup function from async dataProvider strings', async () => {
    const providers = initServiceDataProviders(
      'const timer = 1; return () => { timer }',
      true,
    )
    const cleanup = await providers.inited?.({}, () => {}, {})
    expect(typeof cleanup).toBe('function')
  })

  it('doc covers service chapters', () => {
    const doc = read('../../../website/src/components/service.md')
    for (const heading of [
      '## 基本使用',
      '## 展示列表',
      '## 动态渲染页面',
      '## 动态渲染表单项',
      '## 接口联动',
      '## 定时轮询刷新',
      '### 静默轮询',
      '## 通过 WebSocket 实时获取数据',
      '## 调用外部函数获取数据',
      '## 隐藏错误信息',
      '## 属性表',
      '## 事件表',
      '## 动作表',
      '### rebuild',
    ]) {
      expect(doc).toContain(heading)
    }
    expect(doc).toContain('实现进度 100% · 已完成')
    expect(read('../../../docs/design/component/functional/service.md')).toContain(
      '> 状态：**已完成 100%**',
    )
    expect(doc).toContain('```schema')
    expect(doc).toMatch(/"dataProvider":\s*"setData/)
    expect(doc).not.toMatch(/dataProvider[\s\S]{0,240}尚未接入/)
    expect(doc).toMatch(/```schema[\s\S]{0,120}schemaApi: jsonp:\/api\/mock2\/service\/jsonp/)
    expect(doc).toMatch(/```schema[\s\S]{0,120}schemaApi: js:\/api\/mock2\/service\/jsschema/)
    expect(doc).not.toMatch(/jsonp:\/api\/mock2\/service\/jsonp`? 尚未接入/)
    expect(doc).not.toContain('`ws` / `env.wsFetcher` 尚未接入')
    expect(doc).toContain('env.trusted')
  })

  it('rebuild schema mock keeps Amis form static and full crud', () => {
    const handler = read('../../../playground/src/mock/handler.ts')
    expect(handler).toContain("value: 'https://maxid.github.io/vamis/'")
    expect(handler).toContain("title: '条件搜索'")
    expect(handler).toContain("label: 'Rendering engine'")
    expect(handler).toContain('perPage: 50')
    expect(handler).toContain("label: '批量删除'")
    expect(handler).toMatch(/bulkActions:[\s\S]*type: 'button'/)
    expect(handler).not.toMatch(/crud:\s*\{[\s\S]{0,180}label: 'Engine'/)
  })
})
