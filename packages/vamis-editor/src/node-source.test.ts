import { describe, expect, it } from 'vitest'
import { parseYaml } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { JSONPipeOut } from './util'
import {
  cleanNodeSourceValue,
  nodeSourceText,
  nodeSourceTexts,
  parseNodeSourcePatch,
} from './node-source'

describe('node-source local schema codec', () => {
  const current = {
    type: 'button',
    $$id: 'root-$$-1',
    __editorPath: 'body.0',
    label: '按钮甲',
    body: [
      { type: 'tpl', $$id: 'child-1', tpl: '旧子项' },
      { type: 'tpl', $$id: 'child-2', tpl: '旧子项二' },
    ],
  }

  it('defaults to YAML 1.2 Core and strips internal fields in both YAML and JSON', () => {
    const yaml = nodeSourceText(current)
    const json = nodeSourceText(current, 'json')
    expect(yaml).toContain('type: button')
    expect(yaml).not.toContain('$$id')
    expect(yaml).not.toContain('__editor')
    expect(json).not.toContain('$$id')
    expect(json).not.toContain('__editor')
    expect(parseYaml(yaml)).toEqual(JSON.parse(json))
    expect(parseYaml('v: yes\nb: true\nn: 012\n')).toEqual({ v: 'yes', b: true, n: 12 })
  })

  it('formats both synced representations from clean schema without $$ keys', () => {
    const texts = nodeSourceTexts(current)
    expect(texts.yaml).toContain('label: 按钮甲')
    expect(JSON.parse(texts.json).label).toBe('按钮甲')
    expect(parseYaml(texts.yaml)).toEqual(JSON.parse(texts.json))
    expect(texts.yaml).not.toContain('$$')
    expect(texts.json).not.toContain('$$')
  })

  it('builds a patch from YAML and JSON with stable root $$id and clean output', () => {
    for (const [format, text] of [
      ['yaml', 'type: container\nlabel: YAML改\n$$id: forged\n__editorPath: bad\nid: biz-1\n'],
      ['json', JSON.stringify({ type: 'container', label: 'JSON改', $$id: 'forged', __editorPlaceholder: true, id: 'biz-1' })],
    ] as const) {
      const result = parseNodeSourcePatch(text, current, format)
      expect(result.ok).toBe(true)
      expect(result.value!.$$id).toBe('root-$$-1')
      expect(result.value!.label).toBe(format === 'yaml' ? 'YAML改' : 'JSON改')
      expect(result.value!.__editorPlaceholder).toBeUndefined()
      expect(result.value!.id).toBe('biz-1')
      const exported = JSONPipeOut(result.value!)
      expect(JSON.stringify(exported)).not.toContain('$$id')
      expect(nodeSourceText(result.value!, format)).not.toContain('$$')
    }
  })

  it('rejects malformed YAML/JSON, arrays and missing type', () => {
    expect(parseNodeSourcePatch('type: [unclosed\n', current, 'yaml')).toMatchObject({ ok: false })
    expect(parseNodeSourcePatch('{ broken: ', current, 'json')).toMatchObject({ ok: false })
    expect(parseNodeSourcePatch('[{"type":"button"}]', current, 'json')).toMatchObject({ ok: false })
    expect(parseNodeSourcePatch('- button\n- text', current, 'yaml')).toMatchObject({ ok: false })
    expect(parseNodeSourcePatch('label: 无类型\n', current, 'yaml')).toMatchObject({
      ok: false,
      error: expect.stringContaining('type'),
    })
  })

  it('writes only the target node through manager.panelChangeValue and survives undo/redo', () => {
    const manager = new EditorManager(
      {},
      { type: 'page', title: '整页标题', body: [{ type: 'button', label: '甲' }, { type: 'button', label: '乙' }] },
    )
    manager.setSchema({ type: 'page', title: '整页标题', body: [{ type: 'button', label: '甲' }, { type: 'button', label: '乙' }] })
    const first = manager.getNodeByPath('body.0')!
    const patch = parseNodeSourcePatch('type: button\nlabel: YAML源码后\n', first.schema, 'yaml')
    expect(patch.ok).toBe(true)
    expect(manager.panelChangeValue(patch.value!, undefined, first.id)).toBe(true)
    expect((manager.value.body as Array<Record<string, unknown>>)[0].label).toBe('YAML源码后')
    expect((manager.value.body as Array<Record<string, unknown>>)[1].label).toBe('乙')
    expect(manager.value.title).toBe('整页标题')
    manager.undo()
    expect((manager.value.body as Array<Record<string, unknown>>)[0].label).toBe('甲')
    expect(nodeSourceText(manager.getNodeByPath('body.0')!.schema, 'yaml')).toContain('label: 甲')
    manager.redo()
    expect((manager.value.body as Array<Record<string, unknown>>)[0].label).toBe('YAML源码后')
    expect(JSON.stringify(manager.value)).not.toContain('$$id')
  })
})
