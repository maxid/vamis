import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as proExports from '../src'
import { createOrderCenterMock } from '../test-fixtures/order-center-mock'

const here = dirname(fileURLToPath(import.meta.url))
const proDir = resolve(here, '..')
const repoDir = resolve(proDir, '../..')

describe('§9.6.1 订单 Mock 移出 vamis-pro/src 边界验收', () => {
  it('vamis-pro/src 不再含 Mock 实现，src/index.ts 不导出任何 Mock 符号', () => {
    expect(existsSync(resolve(proDir, 'src/mock'))).toBe(false)
    expect(existsSync(resolve(proDir, 'src/mock/order-center.ts'))).toBe(false)
    const indexText = readFileSync(resolve(proDir, 'src/index.ts'), 'utf8')
    expect(indexText.toLowerCase()).not.toContain('mock')
    expect('createOrderCenterMock' in proExports).toBe(false)
  })

  it('Mock 实现归文档站 playground/src/mock/pro/，测试夹具模块与 playground 桶入口提供同源导出且功能完整', () => {
    const proMockPath = resolve(repoDir, 'playground/src/mock/pro/order-center.ts')
    const proBarrelPath = resolve(repoDir, 'playground/src/mock/pro/index.ts')
    expect(existsSync(proMockPath)).toBe(true)
    expect(existsSync(proBarrelPath)).toBe(true)

    const mockText = readFileSync(proMockPath, 'utf8')
    expect(mockText).not.toMatch(/\bfetch\s*\(/)
    expect(mockText).not.toContain('localStorage')
    expect(mockText).not.toContain('@maxid-open/vamis-pro')

    // 功能与隔离行为验证（与迁移前同一纯内存契约）
    const mock = createOrderCenterMock({ locale: 'zh-CN', enableApprove: true })
    const list = mock.handle({ method: 'GET', url: '/api/orders?page=1&perPage=2' })
    expect(list.httpStatus).toBe(200)
    expect(JSON.parse(list.bodyText).status).toBe(0)
    expect(JSON.parse(list.bodyText).data.items).toHaveLength(2)

    // viewer 无审核权限 403、敏感 body 键不进请求日志
    const forbidden = mock.handle({
      method: 'POST',
      url: '/api/orders/2/approve',
      role: 'viewer',
      body: { version: 1, reason: 'ok', password: 'secret-should-drop' },
    })
    expect(forbidden.httpStatus).toBe(403)
    const records = mock.snapshotRequests()
    expect(records.at(-1)?.body).toEqual({ version: 1, reason: 'ok' })
    expect(JSON.stringify(records)).not.toContain('secret-should-drop')
  })
})
