import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract, INPUT_TEXT_PROPERTIES } from '@maxid-open/vamis/contracts'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { resolveEditorProperties } from './property-contract'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

for (const type of ['input-text', 'input-password', 'input-email', 'input-url']) {
  registerRenderer({ type, name: type, component: { name: `G4PanelProbe_${type}` } })
}

function walk(nodes: unknown, visit: (n: SchemaObject) => void): void {
  if (!Array.isArray(nodes)) return
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    const node = item as SchemaObject
    visit(node)
    walk(node.body, visit)
    if (Array.isArray(node.tabs)) for (const t of node.tabs as SchemaObject[]) walk(t?.body, visit)
  }
}

function tabBody(body: SchemaObject[], id: string): SchemaObject[] {
  const root = body.find((n) => n.type === 'tabs')
  return ((root?.tabs as SchemaObject[] | undefined)?.find((t) => t.__editorId === id)?.body as SchemaObject[]) || []
}

describe('G4 InputText panel uses shared FormItem/Options contract refs', () => {
  it('replaces handwritten FormItem/state/validation/size lists with contract refs, renders real remark/API editors once per field with zero diagnostics on build and Manager paths, and preserves un-migrated Select/Textarea panels', () => {
    const contractNames = new Set(INPUT_TEXT_PROPERTIES.map((p) => p.name))

    for (const type of ['input-text', 'input-password', 'input-email', 'input-url']) {
      const rawBody = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
      const rawHandwritten: string[] = []
      walk(rawBody, (node) => {
        if (node.type !== 'contract-property' && typeof node.name === 'string' && contractNames.has(node.name)) {
          rawHandwritten.push(node.name)
        }
      })
      expect(rawHandwritten, `${type} raw handwritten`).toEqual([])

      const resolved = resolveEditorProperties({ type, schema: { type } })
      expect(resolved.source).toBe('contract')
      expect(resolved.properties).toHaveLength(type === 'input-password' ? 65 : 64)

      const buildBody = buildPanelBody(type, { schema: { type } })!
      const manager = new EditorManager({ autoFocus: true }, { type, label: 'G4 Probe' })
      manager.buildPanels()
      manager.getPluginProperties(type, { type })
      manager.getPluginStyles(type, { type })
      manager.getPluginEvents(type, { type })
      const managerBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []

      for (const [label, body] of [['buildPanelBody', buildBody], ['Manager', managerBody]] as const) {
        const all: SchemaObject[] = []
        walk(body, (n) => all.push(n))
        expect(all.filter((n) => n.type === 'contract-property'), `${type} ${label} leftover refs`).toHaveLength(0)
        expect(all.filter((n) => n.type === 'contract-style'), `${type} ${label} leftover style refs`).toHaveLength(0)

        for (const prop of resolved.properties) {
          expect(
            all.filter((n) => n.__editorContractField === prop.name),
            `${type} ${label} contract field ${prop.name}`,
          ).toHaveLength(1)
        }
        for (const propName of contractNames) {
          const foreign = all.filter(
            (n) =>
              n.type !== 'contract-property' &&
              n.__editorContractField !== propName &&
              n.name === propName &&
              n.__editorContractAuto !== true,
          )
          expect(foreign, `${type} ${label} foreign field ${propName}`).toHaveLength(0)
        }

        const oneOfName = (name: string) => all.filter((n) => n.name === name)
        expect(oneOfName('labelRemark')[0].type).toBe('remark-switch-control')
        expect(oneOfName('remark')[0].type).toBe('remark-switch-control')
        expect(oneOfName('validateApi')[0].type).toBe('api-config-control')
        const sizeNodes = oneOfName('size')
        expect(sizeNodes).toHaveLength(1)
        expect(sizeNodes[0]).toMatchObject({ type: 'select', clearable: true })
        expect(sizeNodes[0].options).toHaveLength(5)
        expect(oneOfName('labelAlign')[0].options.map((o: SchemaObject) => o.value)).toEqual(['inherit', 'left', 'right'])
        expect(oneOfName('labelWidth')[0].type).toBe('input-text')
        expect(all.filter((n) => n.type === 'contract-property-readonly' && n.fieldName === 'horizontal')).toHaveLength(1)
        expect(all.filter((n) => n.type === 'contract-property-readonly' && n.fieldName === 'validations')).toHaveLength(1)
        const sizeExtras = all
          .flatMap((n) => (Array.isArray(n.fieldConfigs) ? (n.fieldConfigs as SchemaObject[]) : []))
          .filter((cfg) => (cfg.customSchema as SchemaObject | undefined)?.name === 'size')
        expect(sizeExtras).toHaveLength(0)

        const propTab = tabBody(body, 'properties')
        expect(propTab.filter((g) => g.__editorId === 'basic')).toHaveLength(1)
        expect(propTab.filter((g) => g.__editorId === 'state')).toHaveLength(1)
        expect(propTab.filter((g) => g.__editorId === 'validation')).toHaveLength(1)
        const other = propTab.find((g) => g.__editorId === 'other-properties')
        expect((other?.body as SchemaObject[]).map((n) => n.name)).toEqual(['inputControlClassName', 'nativeInputClassName'])
      }

      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
      for (const keys of [
        (legacyFieldsForPanel(type) || []).map((f) => f.key),
        (typeProps[type] || []).map((f) => f.key),
        fieldsForType(type).map((f) => f.key),
      ]) {
        expect(new Set(keys).size).toBe(keys.length)
      }
    }

    const selectLookup = getComponentContract('select')
    expect(selectLookup.status).toBe('found')
    if (selectLookup.status === 'found') expect(selectLookup.canonicalType).toBe('select')
    const selectBody = buildPanelBody('select')!
    const selectNodes: SchemaObject[] = []
    walk(selectBody, (n) => selectNodes.push(n))
    expect(selectNodes.some((n) => n.type === 'list-items-editor' && n.name === 'options')).toBe(true)
    expect(selectNodes.some((n) => n.type === 'switch' && n.name === 'searchable')).toBe(true)
    expect(selectNodes.some((n) => n.type === 'remark-switch-control' && n.name === 'remark')).toBe(true)
    expect(selectNodes.some((n) => n.name === 'required' && n.type === 'switch')).toBe(true)

    const textareaBody = buildPanelBody('textarea')!
    const taNodes: SchemaObject[] = []
    walk(textareaBody, (n) => taNodes.push(n))
    expect(taNodes.some((n) => n.name === 'name' && n.type === 'input-text')).toBe(true)
    expect(taNodes.some((n) => n.name === 'validateApi')).toBe(true)
  })
})
