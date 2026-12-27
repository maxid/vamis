import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as proExports from '../src'
import { createOrderApp, createOrderCenterApp, buildOrderCenterPages } from '../test-fixtures/order-templates'
import { createOrderCenterMock } from '../test-fixtures/order-center-mock'

const here = dirname(fileURLToPath(import.meta.url))
const proDir = resolve(here, '..')
const repoDir = resolve(proDir, '../..')

describe('§9.6.1 具体订单模板移出 vamis-pro/src 与根导出边界验收', () => {
  it('vamis-pro/src/templates 目录已移出，src/index.ts 只保留通用布局/模式/错误导出', () => {
    expect(existsSync(resolve(proDir, 'src/templates'))).toBe(false)
    expect(existsSync(resolve(proDir, 'src/templates/order-center.ts'))).toBe(false)
    expect(existsSync(resolve(proDir, 'src/templates/orders.ts'))).toBe(false)

    const indexText = readFileSync(resolve(proDir, 'src/index.ts'), 'utf8')
    expect(indexText).not.toContain('templates')
    expect(indexText.toLowerCase()).not.toContain('mock')
    for (const sym of ['createOrderApp', 'createOrderCenterApp', 'buildOrderCenterPages']) {
      expect(sym in proExports).toBe(false)
    }
    // 通用布局/模式与编译错误仍在根入口
    for (const sym of ['createAdminApp', 'compileResourcePage', 'ProCompileError']) {
      expect(sym in proExports).toBe(true)
    }
  })

  it('示例配方归文档站 playground/src/examples/pro/，测试夹具同源可用且 playground Mock 菜单引用同步一致', () => {
    for (const rel of [
      'playground/src/examples/pro/order-center.ts',
      'playground/src/examples/pro/orders.ts',
      'playground/src/examples/pro/index.ts',
    ]) {
      expect(existsSync(resolve(repoDir, rel))).toBe(true)
    }
    const fixtureText = readFileSync(resolve(proDir, 'test-fixtures/order-templates.ts'), 'utf8')
    expect(fixtureText).toContain('playground/src/examples/pro/')

    const opts = { listUrl: '/api/orders', locale: 'zh-CN' as const, role: 'admin' as const, perPage: 2 }
    const app = createOrderCenterApp(opts)
    expect(app).toEqual(createOrderCenterApp(opts))
    expect(JSON.parse(JSON.stringify(app))).toEqual(app)
    expect(createOrderApp({ listUrl: '/api/orders' })).toBeTruthy()

    for (const locale of ['zh-CN', 'en-US'] as const) {
      for (const role of ['admin', 'viewer'] as const) {
        for (const enableApprove of [false, true]) {
          const mock = createOrderCenterMock({ locale, enableApprove })
          const menuReply = mock.handle({ method: 'GET', url: '/api/order-center/menu', role })
          const menuPages = JSON.parse(menuReply.bodyText).data.pages
          expect(menuPages).toEqual(buildOrderCenterPages(locale, role, '/api/orders', 2, { enableApprove }))
        }
      }
    }
  })
})
