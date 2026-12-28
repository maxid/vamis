import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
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

  it('Mock 实现集中在文档站 src/pro/server/（src/mock/pro 不再存放 Pro 业务文件），桶入口提供同源导出且功能完整', () => {
    const proMockPath = resolve(repoDir, 'playground/src/pro/server/order-center.ts')
    const proBarrelPath = resolve(repoDir, 'playground/src/pro/server/index.ts')
    expect(existsSync(resolve(repoDir, 'playground/src/mock/pro'))).toBe(false)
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

  it('前后端目录严格分层：src/pro 前端代码不 import server/，src/pro/server 后端代码不 import Vue 或前端模块', () => {
    const frontDir = resolve(repoDir, 'playground/src/pro')
    const serverDir = resolve(frontDir, 'server')
    const listFiles = (dir: string): string[] => {
      const out: string[] = []
      for (const name of readdirSync(dir)) {
        const full = resolve(dir, name)
        if (statSync(full).isDirectory()) out.push(...listFiles(full))
        else if (/\.(ts|vue)$/.test(name)) out.push(full)
      }
      return out
    }
    for (const file of listFiles(frontDir).filter((f) => !f.startsWith(serverDir + '/'))) {
      const src = readFileSync(file, 'utf8')
      expect(src, `${file} 不得引用后端 server/ 目录`).not.toMatch(/from\s+['"][^'"]*\/server(\/|['"])/)
      expect(src, `${file} 不得引用通用 mock 目录`).not.toMatch(/from\s+['"][^'"]*src\/mock|\/\.\.\/mock\//)
    }
    for (const file of listFiles(serverDir)) {
      const src = readFileSync(file, 'utf8')
      expect(src, `${file} 后端模拟不得 import Vue`).not.toMatch(/from\s+['"]vue['"]/)
      expect(src, `${file} 后端模拟不得直接依赖上级前端目录文件`).not.toMatch(/from\s+['"]\.\.\/(?!\.\.\/)/)
    }
  })
})
