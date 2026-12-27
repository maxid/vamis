// @vitest-environment node
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(join(here, rel), 'utf8')

describe('Pro 皮肤归属与 SDK pro.css 边界守卫', () => {
  it('Pro 登录皮肤留在 vamis-pro/styles.css，不污染 vamis-ui 与基础 sdk.css；SDK 用独立 pro.css 编译 Pro 样式', () => {
    const uiCss = read('../../vamis-ui/src/styles.css')
    const proCss = read('../../vamis-pro/styles.css')
    const sdkCss = read('../src/style.css')
    const proStyleCss = read('../src/pro-style.css')
    const pgCss = read('../../../playground/src/style.css')
    const pkgJson = JSON.parse(read('../package.json'))

    // 公共 ui 皮肤层不含 Pro 专属登录壳样式
    expect(uiCss).not.toContain('.vamis-login-shell--split')
    expect(uiCss).not.toContain('.pro-metrics {')

    // Pro 皮肤源码唯一维护处在 vamis-pro/styles.css，且不含演示站业务类
    expect(proCss).toContain('@import "@maxid-open/vamis-ui/styles.css";')
    expect(proCss).toContain('.vamis-login-shell--split .vamis-login-shell__body')
    expect(proCss).toContain('.vamis-login-shell--brand-accent')
    expect(proCss).toContain('.vamis-auth-panel__submit')
    expect(proCss).toContain('.vamis-auth-panel__sms-row')
    expect(proCss).not.toContain('.pro-metrics {')

    // 演示站业务类归 playground 宿主
    expect(pgCss).toContain('.pro-metrics {')

    // 基础 sdk.css 保持纯净；Pro 场景引独立预编译 pro.css（编译 pro/styles.css 而来）
    expect(sdkCss).not.toContain('vamis-pro')
    expect(proStyleCss).toContain('@import "@maxid-open/vamis-pro/styles.css";')
    expect(pkgJson.exports['./pro.css']).toBe('./dist/pro.css')
    expect(pkgJson.scripts.build).toContain('build-pro-css.mjs')
  })
})
