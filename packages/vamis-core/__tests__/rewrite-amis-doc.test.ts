import { describe, expect, it } from 'vitest'
import {
  dropVersionColumns,
  escapeVueTemplateSyntax,
  insertBeforeDiff,
  isDiffHeading,
  moveDiffToEnd,
  rewriteAmisBody,
  rewriteProse,
  stripProductVersions,
} from '../../../website/scripts/rewrite-amis-doc.mjs'

describe('strip Amis product versions', () => {
  it('drops a 版本 column and version-only callouts', () => {
    const md = [
      '| 属性 | 说明 | 版本 |',
      '| --- | --- | --- |',
      '| foo | bar | 1.4.0 |',
      '',
      '> 1.1.6 版本',
      '',
      '> 2.8.0 及以上版本',
      '',
      '> 6.13.0 起支持',
      '',
      '> 1.1.6',
      '',
      '> 6.9.0 以上版本, 若设置固定高度会出滚动条',
      '',
      'addConfirm (3.6.4 及以上版本) 用于确认。',
      '',
      '属性 / 事件 / 动作表按 Amis 6.13.0 主路径列出。',
      '',
      '```schema',
      '{ "label": "版本号" }',
      '```',
    ].join('\n')
    const out = stripProductVersions(md)
    expect(out).not.toMatch(/1\.4\.0/)
    expect(out).not.toMatch(/版本 \|/)
    expect(out).not.toMatch(/1\.1\.6 版本/)
    expect(out).not.toMatch(/2\.8\.0/)
    expect(out).not.toMatch(/6\.13\.0 起支持/)
    expect(out).not.toMatch(/^> 1\.1\.6$/m)
    expect(out).toMatch(/若设置固定高度会出滚动条/)
    expect(out).toMatch(/addConfirm 用于确认/)
    expect(out).toMatch(/按 Amis 主路径列出/)
    expect(out).not.toMatch(/6\.13\.0/)
    expect(out).toMatch(/"label": "版本号"/)
  })

  it('keeps Mini 版本 feature titles', () => {
    expect(rewriteProse('## Mini 版本')).toBe('## Mini 版本')
  })

  it('dropVersionColumns only removes 版本 header', () => {
    const md = '| 属性 | 版本 |\n| --- | --- |\n| a | 2.2.0 |\n'
    expect(dropVersionColumns(md)).toBe('| 属性 |\n| --- |\n| a |\n')
  })
})

describe('Amis difference section placement', () => {
  it('recognizes both Vamis difference headings', () => {
    expect(isDiffHeading('与 Amis 的差异')).toBe(true)
    expect(isDiffHeading('和 Amis 文档的差异')).toBe(true)
    expect(isDiffHeading('Amis 差异')).toBe(false)
  })

  it('moves the difference section after the action table', () => {
    const md = [
      '# Select',
      '',
      '## 与 Amis 的差异',
      '',
      '- 差异',
      '',
      '## 属性表',
      '',
      '| 属性 |',
      '| --- |',
      '',
      '## 动作表',
      '',
      '### setValue',
    ].join('\n')
    const out = moveDiffToEnd(md)
    expect(out.indexOf('## 动作表')).toBeLessThan(out.indexOf('## 与 Amis 的差异'))
    expect(out.match(/## 与 Amis 的差异/g)).toHaveLength(1)
  })

  it('inserts a section before either difference heading', () => {
    expect(insertBeforeDiff('## 与 Amis 的差异\n', '## 属性表')).toContain(
      '## 属性表\n\n## 与 Amis 的差异',
    )
    expect(insertBeforeDiff('## 和 Amis 文档的差异\n', '## 属性表')).toContain(
      '## 属性表\n\n## 和 Amis 文档的差异',
    )
  })
})

describe('escapeVueTemplateSyntax', () => {
  it('converts inline-code mustaches to v-pre code tags and escapes bare Array<...> outside inline code', () => {
    const md = [
      '变量替换 `{{name}}` 与行循环 `{{#users}}` / `{{/}}`，嵌套 `${{outputVar}}`。',
      '类型 items: Array<DropdownButton>，行内代码 `Array<DropdownButton>` 保持反引号。',
      '',
      '```schema',
      '{ "tpl": "{{name}}" }',
      '```',
      '',
      '```ts',
      'const s = `{{name}}`',
      '```',
    ].join('\n')
    const out = escapeVueTemplateSyntax(md)
    expect(out).toContain('<code v-pre>{{name}}</code>')
    expect(out).toContain('<code v-pre>{{#users}}</code>')
    expect(out).toContain('<code v-pre>{{/}}</code>')
    expect(out).toContain('<code v-pre>${{outputVar}}</code>')
    expect(out).toContain('Array&lt;DropdownButton&gt;')
    expect(out).toContain('`Array<DropdownButton>`')
    expect(out).toContain('{ "tpl": "{{name}}" }')
    expect(out).toContain('const s = `{{name}}`')
    expect(out.split('\n', 1)[0]).not.toContain('`{{name}}`')
    expect(escapeVueTemplateSyntax(out)).toBe(out)
  })

  it('escapes HTML-sensitive chars inside v-pre code text and is applied by rewriteAmisBody', () => {
    const out = escapeVueTemplateSyntax('`{{a < b && c}}`')
    expect(out).toBe('<code v-pre>{{a &lt; b &amp;&amp; c}}</code>')
    const body = rewriteAmisBody('---\ntitle: t\n---\n\n循环 `{{#users}}` 与 items: Array<Item>\n')
    expect(body).toContain('<code v-pre>{{#users}}</code>')
    expect(body).toContain('Array&lt;Item&gt;')
  })
})
