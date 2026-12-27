import { describe, expect, it } from 'vitest'
import {
  dumpOptionsValue,
  getSelectedOptions,
  normalizeOptions,
  optionsMultiple,
  optionsValueConfig,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { dumpTextValue, readTextOptions } from '../../vamis/src/renderers/form/input-text'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import * as C from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'

function countNodes(nodes: unknown, pred: (n: SchemaObject) => boolean): number {
  let count = 0
  const walk = (list: unknown) => {
    if (!Array.isArray(list)) return
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      const node = item as SchemaObject
      if (pred(node)) count++
      walk(node.body)
      if (Array.isArray(node.tabs)) for (const tab of node.tabs as SchemaObject[]) walk(tab?.body)
    }
  }
  walk(nodes)
  return count
}

describe('G4 Options fine-grained fragments and cross-consumer reuse isolation', () => {
  it('exports source/projection/serialization/interaction pure sub-fragments and composes Select, Checkboxes and InputText fixtures with distinct real serialization and un-migrated consumer panels intact', () => {
    const m = C as Record<string, any>
    expect(typeof m.createOptionsSourceProperties).toBe('function')
    expect(typeof m.createOptionsFieldProjectionProperties).toBe('function')
    expect(typeof m.createOptionsValueSerializationProperties).toBe('function')
    expect(typeof m.createOptionsInteractionProperties).toBe('function')

    const source = m.createOptionsSourceProperties()
    const projection = m.createOptionsFieldProjectionProperties()
    const serialization = m.createOptionsValueSerializationProperties()
    const interaction = m.createOptionsInteractionProperties()
    expect(source.map((p: { name: string }) => p.name)).toEqual(['options', 'source', 'autoComplete'])
    expect(projection.map((p: { name: string }) => p.name)).toEqual(['labelField', 'valueField'])
    expect(serialization.map((p: { name: string }) => p.name)).toEqual(['multiple', 'joinValues', 'extractValue', 'delimiter'])
    expect(interaction.map((p: { name: string }) => p.name)).toEqual(['creatable', 'clearable'])
    expect([...source, ...projection, ...serialization, ...interaction]).toEqual(m.createOptionsBaseProperties())

    // Select fixture: full FormItem + full Options base + Options search, minus staticSelect fields.
    const selectFixture = m.composeContractProperties([
      m.createFormItemProperties(),
      m.createOptionsProperties(),
    ])
    // Checkboxes fixture: FormItem basic/state + Options source/projection/serialization (no searchable/searchApi).
    const checkboxesFixture = m.composeContractProperties([
      m.createFormItemBasicProperties(),
      m.createOptionsSourceProperties({ exclude: ['autoComplete'] }),
      m.createOptionsFieldProjectionProperties(),
      m.createOptionsValueSerializationProperties(),
      m.createOptionsInteractionProperties(),
    ])
    // InputText real contract reuses FormItem + base Options (without selector-only search fields).
    const inputTextProps = C.INPUT_TEXT_PROPERTIES

    const namesOf = (list: ReadonlyArray<{ name: string }>) => list.map((p) => p.name)
    for (const prop of projection) {
      const inSelect = selectFixture.find((p: { name: string }) => p.name === prop.name)
      expect(inSelect).toEqual(prop)
    }
    expect(namesOf(selectFixture)).toContain('searchable')
    expect(namesOf(selectFixture)).toContain('searchApi')
    expect(namesOf(checkboxesFixture)).not.toContain('searchable')
    expect(namesOf(checkboxesFixture)).not.toContain('searchApi')
    expect(namesOf(inputTextProps)).not.toContain('searchable')
    expect(namesOf(inputTextProps)).not.toContain('searchApi')
    expect(namesOf(inputTextProps)).not.toContain('filterOption')
    expect(namesOf(selectFixture)).not.toContain('borderMode')
    expect(namesOf(checkboxesFixture)).not.toContain('revealPassword')
    expect(selectFixture.filter((p: { name: string }) => p.name === 'placeholder')).toHaveLength(1)
    expect(selectFixture.filter((p: { name: string }) => p.name === 'options')).toHaveLength(1)

    // Mutating Select fixture cannot touch Checkboxes fixture or Options factory source.
    selectFixture.find((p: { name: string }) => p.name === 'valueField').edit = 'readonly'
    expect(checkboxesFixture.find((p: { name: string }) => p.name === 'valueField').edit).toBe('auto')
    expect(m.createOptionsFieldProjectionProperties()[1].edit).toBe('auto')

    // Real serialization: Select projects custom text/id fields and stays single by default.
    const selectSchema = { type: 'select', labelField: 'text', valueField: 'id' }
    const selectOptions = normalizeOptions(
      [{ text: '业务甲', id: 'A' }, { text: '业务乙', id: 'B' }],
      optionsValueConfig(selectSchema).labelField,
      optionsValueConfig(selectSchema).valueField,
    )
    expect(optionsMultiple(selectSchema)).toBe(false)
    const selectCfg = optionsValueConfig(selectSchema)
    expect(dumpOptionsValue(getSelectedOptions('A', selectOptions, selectCfg), selectCfg)).toBe('A')
    const selectMultiCfg = { ...selectCfg, multiple: true, delimiter: ';' }
    expect(dumpOptionsValue(getSelectedOptions('A;B', selectOptions, selectMultiCfg), selectMultiCfg)).toBe('A;B')
    const unjoined = dumpOptionsValue(
      getSelectedOptions('A;B', selectOptions, { ...selectMultiCfg, joinValues: false }),
      { ...selectMultiCfg, joinValues: false, extractValue: false },
    ) as Array<Record<string, unknown>>
    expect(Array.isArray(unjoined) && unjoined).toHaveLength(2)
    expect(unjoined[0]).toMatchObject({ text: '业务甲', id: 'A', label: '业务甲', value: 'A' })

    // Real serialization: Checkboxes forces multiple by type and supports delimiter + extractValue variants.
    const cbSchema = { type: 'checkboxes', options: ['a', 'b', 'c'] }
    expect(optionsMultiple(cbSchema)).toBe(true)
    const cbOptions = normalizeOptions(cbSchema.options)
    const cbDefaultCfg = optionsValueConfig(cbSchema)
    expect(dumpOptionsValue(getSelectedOptions(['a', 'c'], cbOptions, cbDefaultCfg), cbDefaultCfg)).toBe('a,c')
    const cbCustomCfg = { ...cbDefaultCfg, delimiter: '|' }
    expect(dumpOptionsValue(getSelectedOptions('a|c', cbOptions, cbCustomCfg), cbCustomCfg)).toBe('a|c')
    const cbExtractCfg = { ...cbDefaultCfg, joinValues: false, extractValue: true }
    expect(dumpOptionsValue(getSelectedOptions(['a', 'c'], cbOptions, cbExtractCfg), cbExtractCfg)).toEqual(['a', 'c'])

    // InputText text state machine stays separate and intact (own read/dump path, creatable/suggest behavior).
    const textItems = readTextOptions([{ text: '甲', id: 'A' }, { text: '乙', id: 'B' }], 'text', 'id')
    expect(dumpTextValue(textItems, true, true, false, ',')).toBe('A,B')
    expect(dumpTextValue(textItems, false, false, true, ',')).toEqual('A')

    // B-Opt1 migrated Select/Checkboxes now resolve found canonical contracts while keeping a single options list editor.
    expect(getComponentContract('select').status).toBe('found')
    expect(getComponentContract('checkboxes').status).toBe('found')
    expect(hasDedicatedPanel('checkboxes')).toBe(true)
    const selectPanel = buildPanelBody('select')!
    expect(countNodes(selectPanel, (n) => n.type === 'list-items-editor' && n.name === 'options')).toBe(1)
    expect(countNodes(selectPanel, (n) => n.type === 'contract-property' && n.name === 'options')).toBe(0)
    expect(countNodes(selectPanel, (n) => n.name === 'labelRemark')).toBeGreaterThan(0)
  })
})
