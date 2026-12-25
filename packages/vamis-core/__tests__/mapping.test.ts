import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { requestApi } from '../src/utils/api'
import { mappingSourceApi } from '../src/utils/mapping-source'
import type { RendererEnv } from '../src/types'
import { makeTranslator } from '../src/locale'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')

function env(fetcher: RendererEnv['fetcher']): RendererEnv {
  return {
    fetcher,
    notify: vi.fn(),
    jumpTo: vi.fn(),
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: makeTranslator(),
  }
}

describe('mapping', () => {
  const vue = read('../../vamis/src/renderers/Mapping.vue')

  it('defaults remote source cache to 30s like Amis Mapping.reload', () => {
    expect(mappingSourceApi('/api/mapping').cache).toBe(30_000)
    expect(mappingSourceApi({ url: '/api/mapping' }).cache).toBe(30_000)
    expect(mappingSourceApi({ url: '/api/mapping', cache: 0 }).cache).toBe(0)
    expect(mappingSourceApi({ url: '/api/mapping', cache: 5_000 }).cache).toBe(5_000)
    expect(vue).toContain('mappingSourceApi')
  })

  it('reuses the mapping source request within the default ttl', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { '1': '第一' } }))
    const context = { env: env(fetcher), data: {} }
    const api = mappingSourceApi('/api/mapping-cache-once')
    await requestApi(api, context)
    await requestApi(api, context)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('supports map shapes, source, itemSchema and placeholder', () => {
    expect(vue).toContain('normalizeMap')
    expect(vue).toContain('valueField')
    expect(vue).toContain('labelField')
    expect(vue).toContain('itemSchema')
    expect(vue).toContain('resolveVariableSource')
    expect(vue).toContain('isEffectiveApi')
    expect(vue).toContain("mapValue['1']")
    expect(vue).toContain("mapValue['0']")
    expect(vue).toContain("schema.placeholder || '-'")
    const register = read('../../vamis/src/register.ts')
    expect(register).toContain("type: 'mapping', alias: ['map']")
    const css = read('../../vamis-ui/src/styles.css')
    expect(css).toContain('.vamis-root .label-info')
    expect(css).toContain('.vamis-root .label-success')
    expect(css).toContain('.vamis-root .label-danger')
    expect(css).toContain('--label-success-bg: var(--colors-success-5)')
    expect(css).toContain('--label-default-bg: var(--colors-neutral-fill-3)')
    expect(css).toMatch(/\.vamis-root \.label,[^{]*\{[^}]*line-height:\s*1/)
    expect(css).toContain('.vamis-table-wrap [data-slot="table-cell"] .label {\n  font-size: 90%;\n  line-height: 1;')
    expect(css).toContain('.vamis-tag--rounded')
    const tag = read('../../vamis/src/renderers/rest/Tag.vue')
    expect(tag).toContain('vamis-tag')
    expect(tag).toContain('displayMode')
    expect(tag).not.toContain('Badge')
  })

  it('doc covers the Amis mapping chapters', () => {
    const doc = read('../../../website/src/components/mapping.md')
    for (const heading of [
      '## 基本用法',
      '## 渲染 HTML',
      '## 渲染其它组件',
      '## 渲染自定义模板',
      '### html 或字符串模板',
      '### SchemaNode 模板',
      '### 在模板中渲染数据',
      '## 映射展示多个',
      '## map 映射源',
      '### k-v 对象',
      '### 对象数组',
      '## 用作 Field 时',
      '### Table 中的列类型',
      '### Form 中静态展示',
      '### 布尔值映射',
      '### 远程拉取字典',
      '### 关联上下文变量',
      '## 占位文本',
      '## 属性表',
      '## 和 Amis 文档的差异',
    ]) {
      expect(doc).toContain(heading)
    }
    expect(doc).toContain('itemSchema')
    expect(doc).toContain('valueField')
    expect(doc).toContain('placeholder')
    expect(doc).toContain('默认缓存 30 秒')
    expect(doc).not.toContain('30s 缓存未单独实现')
    expect(doc).not.toContain('由宿主 env 控制')
    const mock = read('../../../playground/src/mock/handler.ts')
    const mappingMock = mock.slice(
      mock.indexOf("pathname === '/api/mapping'"),
      mock.indexOf("pathname === '/api/download'"),
    )
    expect(mappingMock).toContain("label-success")
    expect(mappingMock).toContain('开心')
  })
})
