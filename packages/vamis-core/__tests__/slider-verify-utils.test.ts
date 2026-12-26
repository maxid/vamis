import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  buildSliderChallengeMapping,
  extractSliderVerifyValue,
} from '../src/utils/slider-verify'
import { TYPE_CATALOGS } from '../src/schema-type-catalogs'
import { SCHEMA_TYPE_DOCS } from '../src/schema-type-docs'

const here = dirname(fileURLToPath(import.meta.url))

describe('slider-verify 纯值提取与参数映射 helper（设计 §7.3）', () => {
  it('valueField 点路径从业务 data 精确提取（支持嵌套对象与数组下标）', () => {
    const data = { result: { items: [{ token: 'TK-99' }] } }
    expect(extractSliderVerifyValue(data, 'result.items[0].token')).toEqual({ ok: true, value: 'TK-99' })
    expect(extractSliderVerifyValue(data, 'result.ticket')).toEqual({ ok: false, reason: 'missing-field' })
    expect(extractSliderVerifyValue({ ticket: '' }, 'ticket')).toEqual({ ok: false, reason: 'missing-field' })
  })

  it('未声明 valueField 时：字符串 data 原样取，非字符串 data 不瞎猜并报原因', () => {
    expect(extractSliderVerifyValue('PLAIN_STR_TICKET', undefined)).toEqual({ ok: true, value: 'PLAIN_STR_TICKET' })
    expect(extractSliderVerifyValue('', undefined)).toEqual({ ok: false, reason: 'unconfigured-value-field' })
    expect(extractSliderVerifyValue({ code: 'SOMETHING' }, undefined)).toEqual({
      ok: false,
      reason: 'unconfigured-value-field',
    })
    expect(extractSliderVerifyValue(undefined, '')).toEqual({ ok: false, reason: 'unconfigured-value-field' })
  })

  it('challengeParamMapping 复用 dataMapping：映射挑战字段与 offsetX，未传 mapping 默认给 offsetX', () => {
    const mapped = buildSliderChallengeMapping(
      { challengeId: '${challengeId}', offset: '${offsetX}', nested: '${extra.code}' },
      {
        data: { extra: { code: 'SCOPE_CODE' }, passwordLikeSecret: 'SCOPE_SECRET' },
        challengeData: { challengeId: 'CH-100', extra: { code: 'IGNORED_IN_CHALLENGE' } },
        offsetX: 36,
      },
    )
    expect(mapped).toEqual({ challengeId: 'CH-100', offset: 36, nested: 'IGNORED_IN_CHALLENGE' })

    expect(buildSliderChallengeMapping(undefined, { data: {}, challengeData: { a: 1 }, offsetX: 12 })).toEqual({
      offsetX: 12,
    })
  })

  it('目录与中文标题注册完备，皮肤样式全 token 且无厂商脚本', () => {
    expect(SCHEMA_TYPE_DOCS['slider-verify']?.title).toBe('滑块行为验证')
    expect(TYPE_CATALOGS['slider-verify']?.formItem).toBe(true)
    expect(TYPE_CATALOGS['slider-verify']?.properties?.challengeApi).toBeTruthy()
    expect(TYPE_CATALOGS['slider-verify']?.properties?.verifyApi).toBeTruthy()
    expect(TYPE_CATALOGS['slider-verify']?.properties?.valueField).toBeTruthy()
    expect(TYPE_CATALOGS['slider-verify']?.properties?.challengeParamMapping).toBeTruthy()
    expect(TYPE_CATALOGS['slider-verify']?.properties?.resetOnFail).toBeTruthy()
    expect(TYPE_CATALOGS['slider-verify']?.actions?.reload).toBeTruthy()

    const vue = readFileSync(resolve(here, '../../vamis/src/renderers/form/SliderVerify.vue'), 'utf8')
    expect(vue).not.toMatch(/<style[\s>]/)
    expect(vue).not.toMatch(/\bfetch\s*\(/)
    expect(vue).toContain('requestApi')
    expect(vue).not.toContain("createElement('script')")
    expect(vue).not.toContain('createElement("script")')

    const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')
    const block = css.slice(css.indexOf('.vamis-slider-verify'), css.length)
    expect(block.length).toBeGreaterThan(100)
    const rules = block.split('/* slider-verify end */')[0]
    expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(rules).not.toMatch(/font-size:\s*[\d.]+px/)
  })
})
