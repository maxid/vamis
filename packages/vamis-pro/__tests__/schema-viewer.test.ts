import { describe, expect, it } from 'vitest'
import {
  normalizeProSchemaViewerConfig,
  toJsonSafeValue,
  tokenizeSchemaSource,
} from '../src/schema-viewer'

describe('schemaViewer 纯配置与数据归一', () => {
  it('默认关闭；true 或对象开启，entry/entryLabel 按规则归一', () => {
    expect(normalizeProSchemaViewerConfig(undefined)).toEqual({ enabled: false, entry: 'header' })
    expect(normalizeProSchemaViewerConfig(false)).toEqual({ enabled: false, entry: 'header' })
    expect(normalizeProSchemaViewerConfig(null)).toEqual({ enabled: false, entry: 'header' })
    expect(normalizeProSchemaViewerConfig('true')).toEqual({ enabled: false, entry: 'header' })
    expect(normalizeProSchemaViewerConfig([])).toEqual({ enabled: false, entry: 'header' })

    expect(normalizeProSchemaViewerConfig(true)).toEqual({ enabled: true, entry: 'header' })
    expect(normalizeProSchemaViewerConfig({})).toEqual({ enabled: true, entry: 'header' })
    expect(normalizeProSchemaViewerConfig({ enabled: false })).toEqual({ enabled: false, entry: 'header' })
    expect(normalizeProSchemaViewerConfig({ entry: 'none', entryLabel: '  ' })).toEqual({ enabled: true, entry: 'none' })
    expect(normalizeProSchemaViewerConfig({ entry: 'invalid' as never })).toEqual({ enabled: true, entry: 'header' })
    expect(normalizeProSchemaViewerConfig({ entryLabel: '查看源码' })).toEqual({ enabled: true, entry: 'header', entryLabel: '查看源码' })
  })

  it('toJsonSafeValue 保留 ${...} 模板字符串，剔除函数/undefined，处理循环引用且不误删共享兄弟引用', () => {
    const shared = { label: '共享节点' }
    const cyclic: Record<string, unknown> = { name: 'root' }
    cyclic.self = cyclic
    const input: Record<string, unknown> = {
      tpl: '${username} / ${password}',
      expr: "username === 'admin'",
      onClick: () => 'fn',
      sym: Symbol('s'),
      undef: undefined,
      list: [undefined, () => 1, '${id}'],
      nan: Number.NaN,
      inf: Number.POSITIVE_INFINITY,
      big: 10n,
      date: new Date('2026-12-31T00:00:00.000Z'),
      sharedA: shared,
      sharedB: shared,
      cyclic,
    }

    const out = toJsonSafeValue(input) as Record<string, unknown>
    expect(out.tpl).toBe('${username} / ${password}')
    expect(out.expr).toBe("username === 'admin'")
    expect('onClick' in out).toBe(false)
    expect('sym' in out).toBe(false)
    expect('undef' in out).toBe(false)
    expect(out.list).toEqual([null, null, '${id}'])
    expect(out.nan).toBeNull()
    expect(out.inf).toBeNull()
    expect(out.big).toBe('10')
    expect(out.date).toBe('2026-12-31T00:00:00.000Z')
    expect(out.sharedA).toEqual({ label: '共享节点' })
    expect(out.sharedB).toEqual({ label: '共享节点' })
    expect(out.cyclic).toEqual({ name: 'root' })
    expect(() => JSON.stringify(out)).not.toThrow()
    expect(toJsonSafeValue(undefined)).toBeNull()
  })

  it('tokenizeSchemaSource 逐行无损且分类正确：键/字符串/数字/布尔/注释/块标量与 ${} 原样保留', () => {
    const yaml = [
      'type: page # 页面注释',
      'title: "订单 ${title}"',
      'orderNo: ${orderNo}',
      'count: -12.5',
      'enabled: true',
      'empty: null',
      'raw: |',
      '  line one ${a}',
      '  line two: x',
      'next: ok',
    ].join('\n') + '\n'
    const lines = tokenizeSchemaSource(yaml)
    expect(lines.map((tokens) => tokens.map((t) => t.text).join(''))).toEqual(yaml.replace(/\n$/, '').split('\n'))
    expect(lines[0]!.some((t) => t.kind === 'key' && t.text === 'type')).toBe(true)
    expect(lines[0]!.some((t) => t.kind === 'comment' && t.text.includes('页面注释'))).toBe(true)
    expect(lines[1]!.some((t) => t.kind === 'string' && t.text === '"订单 ${title}"')).toBe(true)
    expect(lines[2]!.some((t) => t.kind === 'string' && t.text.includes('${orderNo}'))).toBe(true)
    expect(lines[0]!.some((t) => t.kind === 'string' && t.text.trim() === 'page')).toBe(true)
    expect(lines[3]!.some((t) => t.kind === 'number' && t.text === '-12.5')).toBe(true)
    expect(lines[4]!.some((t) => t.kind === 'literal' && t.text === 'true')).toBe(true)
    expect(lines[5]!.some((t) => t.kind === 'literal' && t.text === 'null')).toBe(true)
    expect(lines[7]![0]).toEqual({ kind: 'string', text: '  line one ${a}' })
    expect(lines[8]![0]).toEqual({ kind: 'string', text: '  line two: x' })
    expect(lines[9]![0]).toEqual({ kind: 'key', text: 'next' })

    const json = '{\n  "type": "page",\n  "n": 3\n}\n'
    const jLines = tokenizeSchemaSource(json)
    expect(jLines.map((tokens) => tokens.map((t) => t.text).join(''))).toEqual(json.replace(/\n$/, '').split('\n'))
    expect(jLines[1]!.some((t) => t.kind === 'key' && t.text === '"type"')).toBe(true)
    expect(tokenizeSchemaSource('')).toEqual([])
  })
})
