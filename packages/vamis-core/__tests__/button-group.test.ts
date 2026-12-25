import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { buttonGroupButtons } from '../src/utils/button-group'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')

describe('button-group', () => {
  it('has seam styles and doc property rows', () => {
    const vue = read('../../vamis/src/renderers/ButtonGroup.vue')
    const css = read('../../vamis-ui/src/styles.css')
    expect(vue).toContain('data-vamis-button-group')
    expect(vue).toContain('is-vertical')
    expect(css).toContain('[data-vamis-button-group] > .vamis-node + .vamis-node')
    expect(css).toContain('margin-inline-start: -1px')
    expect(css).toContain('z-index: 1')
    expect(css).toContain('border-start-end-radius: 0')
    const doc = read('../../../website/src/components/button-group.md')
    expect(doc).toContain('btnActiveLevel')
    expect(doc).toContain('## 属性表')
    expect(doc).toContain('百度一下')
    const blocks = [...doc.matchAll(/```(?:schema|yaml|json)[^\n]*\n([\s\S]*?)```/g)]
    expect(blocks.length).toBeGreaterThan(0)
    const buttonLabels: unknown[] = []
    const visit = (node: unknown) => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        for (const item of node) visit(item)
        return
      }
      const record = node as Record<string, unknown>
      if (record.type === 'button' && 'label' in record) buttonLabels.push(record.label)
      for (const value of Object.values(record)) visit(value)
    }
    for (const [, body] of blocks) {
      const schema = parse(body)
      const serialized = JSON.stringify(schema)
      expect(serialized).not.toContain('cxd-')
      expect(serialized).not.toMatch(/(?<![A-Za-z])(?:amis|fex|aisuda)(?![A-Za-z])/i)
      visit(schema)
    }
    expect(buttonLabels).toContain('按钮1')
  })

  it('fills btnLevel unless the button has its own level', () => {
    const buttons = buttonGroupButtons({
      type: 'button-group',
      btnLevel: 'light',
      buttons: [
        { type: 'button', label: '按钮1' },
        { type: 'button', label: '按钮3', level: 'primary' },
      ],
    })
    expect(buttons[0]?.level).toBe('light')
    expect(buttons[1]?.level).toBe('primary')
  })
})
