import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')
const comboVue = readFileSync(resolve(here, '../../vamis/src/renderers/form/Combo.vue'), 'utf8')
const comboNonTabsStart = comboVue.indexOf('v-else', comboVue.indexOf('</Tabs>'))

describe('combo chrome', () => {
  it('matches Amis horizontal item gap and toolbar spacing', () => {
    expect(css).toContain('--combo-item-gap: var(--gap-xs)')
    expect(css).toContain('--combo-items-margin-bottom: var(--gap-sm)')
    expect(css).toMatch(/\.vamis-combo-items \{[^}]*margin-bottom: var\(--combo-items-margin-bottom\)/)
    expect(css).toMatch(
      /\.vamis-combo--hor \.vamis-combo-item \+ \.vamis-combo-item \{[^}]*margin-top: var\(--combo-item-gap\)/,
    )
  })

  it('sizes the delete control like the Amis icon action', () => {
    expect(css).toMatch(/\.vamis-combo-del \{[^}]*display: flex/)
    expect(css).toMatch(/\.vamis-combo-del \{[^}]*width: var\(--icon-size\)/)
    expect(css).toMatch(/\.vamis-combo-del \{[^}]*color: var\(--icon-color\)/)
    expect(css).toMatch(/\.vamis-combo-del svg \{[^}]*margin-top: calc\(var\(--gap-xs\) \/ 2\)/)
    expect(css).toMatch(/\.vamis-combo-del:hover \{[^}]*color: var\(--text-color\)/)
  })

  it('keeps the Amis 32×72 add button recipe', () => {
    expect(css).toMatch(
      /\.vamis-combo \.vamis-combo-add \{[^}]*gap: var\(--gap-xs\)[^}]*padding-block: var\(--gap-xs\);[^}]*padding-inline: var\(--gap-base\)/,
    )
    expect(css).toMatch(/\.vamis-combo \.vamis-combo-add svg \{[^}]*width: var\(--icon-size\)/)
  })

  it('stacks Combo row items on mobile and shrinks the delete action', () => {
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*\.vamis-combo--hor \.vamis-form-row \{[^}]*display: block/,
    )
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*\.vamis-combo--hor \.vamis-form-col \{[^}]*flex: none[^}]*width: 100%/,
    )
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*\.vamis-combo-del \{[^}]*height: 20px[^}]*padding-top: 0/,
    )
  })
})

describe('combo lazyLoad', () => {
  it('gates nested-row LazyComponent like Amis multiple Form, not tabs or single', () => {
    expect(comboVue).toContain('LazyComponent')
    expect(comboVue).toContain('schema.lazyLoad === true')
    expect(comboVue).toContain('multiple.value && !tabsMode.value')
    expect(comboVue).toContain(':default-visible="!lazyLoad"')
    const tabsBlock = comboVue.slice(
      comboVue.indexOf('v-if="tabsMode"'),
      comboNonTabsStart,
    )
    expect(tabsBlock).not.toContain('LazyComponent')
  })
})

describe('combo tabs mount', () => {
  it('keeps visited panes and mounts all when unique, matching Amis Tab props', () => {
    expect(comboVue).toContain('force-mount')
    expect(comboVue).toContain('keepComboTab')
    expect(comboVue).toContain('hasUnique')
    expect(comboVue).toContain('unmountOnExit')
    const tabsBlock = comboVue.slice(
      comboVue.indexOf('v-if="tabsMode"'),
      comboNonTabsStart,
    )
    expect(tabsBlock).toContain(':force-mount="keepComboTab(index)"')
    expect(tabsBlock).toContain(':field-errors="memberErrors[index]"')
    expect(css).toMatch(
      /\.vamis-combo-tabs \.vamis-combo-tabs-content\[data-state='inactive'\] \{[^}]*display: none/,
    )
  })
})

describe('combo unique remote', () => {
  it('provides ComboUniqueHost instead of patching static schema.options', () => {
    expect(comboVue).toContain('provideComboUniqueHost')
    expect(comboVue).toContain('comboUniqueUsedValues')
    expect(comboVue).toContain('uniqueOptionsFull')
    expect(comboVue).not.toContain('patchUniqueOptions')
  })
})

describe('combo box model', () => {
  it('fills its Form-control slot like Amis ComboControl, not a table-only override', () => {
    expect(css).toMatch(/(?:^|\n)\s*\.vamis-combo \{[^}]*display:\s*block/)
    expect(css).toMatch(/(?:^|\n)\s*\.vamis-combo \{[^}]*width:\s*100%/)
    expect(css).toMatch(/(?:^|\n)\s*\.vamis-combo \{[^}]*max-width:\s*100%/)
  })

  it('does not let table chrome restyle Combo separately', () => {
    expect(css).not.toMatch(/\.vamis-table-wrap[^{]*\.vamis-combo \{/)
    expect(css).not.toMatch(/:has\(\.vamis-combo\)/)
  })

  it('keeps table FormItem block-level: clear gap, width auto, never inline-block', () => {
    expect(css).not.toMatch(
      /\.vamis-table-wrap \.vamis-form-item(?:--normal|--horizontal)? \{[^}]*display:\s*inline-block/,
    )
    expect(css).toMatch(
      /\.vamis-table-wrap \[data-slot="table-cell"\] > (?:\.vamis-input-table__tree-cell > )?\.vamis-node > \.vamis-form-item--horizontal[^{]*\{[^}]*margin-bottom:\s*0[^}]*width:\s*auto/,
    )
    expect(css).toMatch(
      /\.vamis-table-wrap \[data-slot="table-cell"\] > \.vamis-node:has\(> \.vamis-form-item\) \{[^}]*display:\s*block[^}]*width:\s*auto[^}]*max-width:\s*none/,
    )
  })

  it('does not zero Combo inner Form-item gap from table chrome', () => {
    expect(css).not.toMatch(
      /\.vamis-table-wrap \.vamis-form-item,\s*\.vamis-table-wrap \.vamis-form-item--normal,/,
    )
    expect(css).not.toMatch(
      /\.vamis-table-wrap \[data-slot="table-cell"\] \.vamis-form-item \{[^}]*margin-bottom:\s*0/,
    )
  })

  it('zeros Combo last Form-item like Amis Combo-form', () => {
    expect(css).toMatch(
      /\.vamis-combo-item-inner \.vamis-node:last-child > \.vamis-form-item \{[^}]*margin-bottom:\s*0/,
    )
  })

  it('gives direct table Form-control the Amis widthBase floor except checkbox/switch/radios/static', () => {
    expect(css).toMatch(
      /\.vamis-table-wrap \[data-slot="table-cell"\] > (?:\.vamis-input-table__tree-cell > )?\.vamis-node > \.vamis-form-item > \.vamis-form-item__value > \.vamis-control--fluid[^{]*\{[^}]*min-width:\s*var\(--form-control-width\)/,
    )
    expect(css).toMatch(
      /\.vamis-control--fluid:has\(\.vamis-form-static\)[^{]*\{[^}]*min-width:\s*auto/,
    )
  })

  it('does not let FormItem minmax(0, 1fr) collapse table min-content', () => {
    expect(css).toMatch(
      /\.vamis-table-wrap \[data-slot="table-cell"\] > (?:\.vamis-input-table__tree-cell > )?\.vamis-node > \.vamis-form-item--normal[^{]*\{[^}]*grid-template-columns:\s*minmax\(min-content,\s*1fr\)/,
    )
  })
})
