import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import { getComponentContract, getComponentContractLocales } from '@maxid-open/vamis/contracts'

const PURE_TYPES = [
  { type: 'container', sampleKeys: ['Container.property.wrapperComponent', 'Container.style.baseControlClassName', 'Container.event.click'] },
  { type: 'flex', sampleKeys: ['Flex.property.direction', 'Flex.style.baseControlClassName', 'Flex.event.click'] },
  { type: 'grid', sampleKeys: ['Grid.property.gap', 'Grid.style.baseControlClassName', 'Grid.event.click'] },
  { type: 'grid-2d', sampleKeys: ['Grid2D.property.gap', 'Grid2D.event.click'] },
  { type: 'hbox', sampleKeys: ['HBox.property.gap', 'HBox.event.click'] },
  { type: 'wrapper', sampleKeys: ['Wrapper.property.size', 'Wrapper.event.click'] },
  { type: 'switch-container', sampleKeys: ['SwitchContainer.property.items', 'SwitchContainer.style.baseControlClassName', 'SwitchContainer.event.click'] },
  { type: 'panel', sampleKeys: ['Panel.property.title', 'Panel.style.baseControlClassName', 'Panel.event.click'] },
]

describe('B-L01 contracts pure entry locale side effects', () => {
  it('does not auto-register any of the 8 component metadata locale packs on pure contracts import while core Panel.collapse remains available', () => {
    for (const item of PURE_TYPES) {
      expect(getComponentContract(item.type).status).toBe('found')
      const locales = getComponentContractLocales(item.type)
      expect(locales.status).toBe('found')
      for (const key of item.sampleKeys) {
        expect(makeTranslator('zh-CN')(key)).toBe(key)
        expect(makeTranslator('en-US')(key)).toBe(key)
      }
    }
    expect(makeTranslator('zh-CN')('Panel.collapse')).toBe('折叠')
    expect(makeTranslator('en-US')('Panel.collapse')).toBe('Collapse')
  })
})
