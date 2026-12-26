import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { INPUT_TEXT_PROPERTIES, INPUT_TEXT_STYLES } from '@maxid-open/vamis/contracts'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

function walkNodes(nodes: unknown, visit: (node: SchemaObject) => void): void {
  if (!Array.isArray(nodes)) return
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    const node = item as SchemaObject
    visit(node)
    if (Array.isArray(node.body)) walkNodes(node.body, visit)
    if (Array.isArray(node.tabs)) {
      for (const tab of node.tabs as SchemaObject[]) walkNodes(tab?.body, visit)
    }
  }
}

function tabBody(body: SchemaObject[], id: string): SchemaObject[] {
  const root = body.find((n) => n.type === 'tabs')
  const tab = (root?.tabs as SchemaObject[] | undefined)?.find((t) => t.__editorId === id)
  return (tab?.body as SchemaObject[]) || []
}

for (const type of ['input-text', 'input-password', 'input-email', 'input-url']) {
  registerRenderer({ type, name: type, component: { name: `PanelProbe_${type}` } })
}

function oneNodeType(all: SchemaObject[], name: string): string | undefined {
  return all.find((n) => n.__editorContractField === name)?.type as string | undefined
}

describe('P-IT InputText panel contract references and style cleanup', () => {
  it('replaces handwritten properties/options/themeCss/wrapper and G4 FormItem lists with contract refs and zero diagnostics on buildPanelBody and Manager', () => {
    for (const type of ['input-text', 'input-password', 'input-email', 'input-url']) {
      const rawBody = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
      const rawContractNamed: string[] = []
      walkNodes(rawBody, (node) => {
        if (node.type !== 'contract-property' && typeof node.name === 'string' && INPUT_TEXT_PROPERTIES.some((p) => p.name === node.name)) {
          rawContractNamed.push(node.name)
        }
      })
      expect(rawContractNamed, `${type} raw handwritten contract fields`).toEqual([])

      const resolvedProps = resolveEditorProperties({ type })
      const propCompose = composePropertyContractPanel(rawBody, resolvedProps.properties, {
        type,
        autoCollect: true,
        strict: false,
      })
      const resolvedStyles = resolveEditorStyles({ type, schema: { type } })
      const styleCompose = composeStyleContractPanel(propCompose.body, resolvedStyles.styles, {
        type,
        autoCollect: true,
        strict: false,
      })
      expect(propCompose.diagnostics, `${type} prop compose diagnostics`).toEqual([])
      expect(styleCompose.diagnostics, `${type} style compose diagnostics`).toEqual([])
      expect(styleCompose.consumed).toEqual(INPUT_TEXT_STYLES.map((s) => s.className))

      const buildBody = buildPanelBody(type, { schema: { type } })!
      const manager = new EditorManager({ autoFocus: true }, { type, label: 'Probe' })
      manager.buildPanels()
      manager.getPluginProperties(type, { type })
      manager.getPluginStyles(type, { type })
      manager.getPluginEvents(type, { type })
      const managerBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []

      for (const [label, body] of [
        ['buildPanelBody', buildBody],
        ['Manager', managerBody],
      ] as const) {
        const propTabBody = tabBody(body, 'properties')
        expect(propTabBody.map((g) => g.title), `${type} ${label} prop group titles`).toEqual([
          '基本',
          '输入设置',
          '长度与样式',
          '其他属性',
          '状态',
          '校验',
        ])
        const all: SchemaObject[] = []
        walkNodes(body, (n) => all.push(n))

        const expectedProps = type === 'input-password'
          ? INPUT_TEXT_PROPERTIES.map((p) => p.name)
          : INPUT_TEXT_PROPERTIES.filter((p) => p.name !== 'revealPassword').map((p) => p.name)
        for (const propName of expectedProps) {
          const propMeta = INPUT_TEXT_PROPERTIES.find((p) => p.name === propName)!
          if (propMeta.edit === 'custom' && (propName === 'labelRemark' || propName === 'remark' || propName === 'validateApi' || propName === 'labelWidth')) {
            expect(
              all.filter((n) => n.__editorContractField === propName),
              `${type} ${label} dedicated custom editor ${propName}`,
            ).toHaveLength(1)
            const expectedEditorType =
              propName === 'validateApi' ? 'api-config-control' : propName === 'labelWidth' ? 'input-text' : 'remark-switch-control'
            expect(oneNodeType(all, propName), `${type} ${label} dedicated custom editor type ${propName}`).toBe(expectedEditorType)
            continue
          }
          if (propMeta.edit === 'custom' && propName !== 'addOn') {
            expect(
              all.filter((n) => n.name === propName),
              `${type} ${label} custom ${propName} not stringified`,
            ).toHaveLength(0)
            expect(
              all.filter((n) => n.type === 'contract-property-readonly' && n.fieldName === propName),
              `${type} ${label} readonly card ${propName}`,
            ).toHaveLength(1)
            continue
          }
          const namedCount = all.filter(
            (n) => n.name === propName && n.type !== 'collapse' && n.type !== 'tabs' && n.type !== 'contract-property',
          ).length
          expect(namedCount, `${type} ${label} property ${propName} count`).toBe(1)
        }
        if (type !== 'input-password') {
          expect(all.filter((n) => n.name === 'revealPassword')).toHaveLength(0)
        }
        const otherGroup = propTabBody.find((g) => g.__editorId === 'other-properties')
        expect((otherGroup?.body as SchemaObject[]).map((n) => n.name)).toEqual(['inputControlClassName', 'nativeInputClassName'])

        for (const shared of ['name', 'label', 'description', 'labelRemark', 'remark', 'required', 'validateApi', 'validateOnChange']) {
          expect(all.filter((n) => n.name === shared), `${type} ${label} shared ${shared}`).toHaveLength(1)
        }
        for (const nonContractStyleField of ['labelAlign', 'labelWidth', 'themeCss.descriptionClassName.font:default']) {
          expect(all.filter((n) => n.name === nonContractStyleField), `${type} ${label} shared style ${nonContractStyleField}`).toHaveLength(1)
        }
        const sizeExtras = all.flatMap((n) => (Array.isArray(n.fieldConfigs) ? (n.fieldConfigs as SchemaObject[]) : []))
          .filter((cfg) => (cfg.customSchema as SchemaObject | undefined)?.name === 'size')
        expect(sizeExtras, `${type} ${label} legacy handwritten size extra`).toHaveLength(0)
        expect(
          all.filter((n) => n.name === 'size' && n.__editorContractField === 'size'),
          `${type} ${label} shared size contract field`,
        ).toHaveLength(1)

        for (const style of INPUT_TEXT_STYLES) {
          expect(all.filter((n) => n.__editorId === `contract-style:base:${style.className}`), `${type} ${label} base group`).toHaveLength(1)
          expect(
            all.filter((n) => n.type === 'theme-base-fields' && n.classname === style.className),
            `${type} ${label} theme-base-fields`,
          ).toHaveLength(1)
          for (const sel of style.selectors || []) {
            const key = sel.isRoot ? 'root' : sel.selector
            const cssFields = all.filter((n) => n.name === `wrapperCustomStyle[${key}]`)
            expect(cssFields, `${type} ${label} css field ${key}`).toHaveLength(1)
            expect(cssFields[0].selector).toBe(key)
          }
        }
        expect(all.filter((n) => n.type === 'contract-style')).toHaveLength(0)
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
  })
})
