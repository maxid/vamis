import { describe, expect, it } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import {
  ACTION_CONTRACT,
  ACTION_EVENT_LOCALES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { composeStyleContractPanel, localizeStyleContractPanel } from './style-contract'
import { panelBodyForType } from './panels'
import './builtins'
import { EditorManager } from './manager'
import { registerRenderer } from '@maxid-open/vamis-core'

registerRenderer({ type: 'button', component: { render: () => null } })
registerRenderer({ type: 'action', component: { render: () => null } })

function allNodes(nodes: unknown): SchemaObject[] {
  if (!Array.isArray(nodes)) return []
  return (nodes as SchemaObject[]).flatMap((n) => [
    n,
    ...allNodes(n.body),
    ...((n.tabs as SchemaObject[]) || []).flatMap((t) => allNodes(t.body)),
  ])
}

function appearanceBodyOf(body: SchemaObject[]): SchemaObject[] {
  const tabs = body.find((n) => n.type === 'tabs')!.tabs as SchemaObject[]
  return tabs.find((t) => t.__editorId === 'appearance')!.body as SchemaObject[]
}

function configsOf(group: SchemaObject): SchemaObject[] {
  const fields = (group.body as SchemaObject[]).find((n) => n.type === 'theme-base-fields')!
  return fields.fieldConfigs as SchemaObject[]
}

describe('Action iconClassName style contract and iconSize extra migration', () => {
  it('declares iconClassName region aligned with Action.vue mount with only real font capability, i selector target and valid locales', () => {
    const styles = ACTION_CONTRACT.styles || []
    expect(styles.map((s) => s.className)).toEqual(['className', 'iconClassName'])
    expect(styles[0]).toMatchObject({
      className: 'className',
      labelKey: 'Action.style.className',
      states: ['default', 'hover', 'active'],
      capabilities: ['font', 'background', 'border', 'padding', 'margin', 'radius'],
      selectors: [
        { labelKey: 'Action.style.className.selector.root', selector: '.vamis-button', isRoot: true },
        { labelKey: 'Action.style.className.selector.content', selector: 'span' },
      ],
    })
    const region = styles[1]
    expect(region).toMatchObject({
      className: 'iconClassName',
      labelKey: 'Action.style.iconClassName',
      states: ['default', 'hover', 'active'],
      capabilities: ['font'],
    })
    expect(region.capabilities).not.toContain('background')
    expect(region.capabilities).not.toContain('border')
    expect(region.selectors).toHaveLength(1)
    expect(region.selectors![0]).toMatchObject({ selector: 'i' })
    expect(region.selectors![0].isRoot).toBeFalsy()
    expect(ACTION_EVENT_LOCALES['zh-CN'][region.labelKey]).toBe('图标样式')
    expect(ACTION_EVENT_LOCALES['en-US'][region.labelKey]).toBe('Icon styles')
    expect(validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES)).toEqual([])
  })

  it('places iconSize extra only on iconClassName ref once with unified key labels/options and keeps className group unchanged', () => {
    for (const type of ['button', 'action']) {
      const body = panelBodyForType(type)!
      const appBody = appearanceBodyOf(body)
      const nodes = allNodes(appBody)

      const classBase = nodes.find((n) => n.__editorId === 'contract-style:base:className')!
      expect(classBase).toBeTruthy()
      expect(configsOf(classBase).map((c) => c.kind)).toEqual(['font', 'background', 'border', 'padding-and-margin', 'radius'])
      expect(configsOf(classBase).some((c) => JSON.stringify(c).includes('themeCss.iconClassName.iconSize'))).toBe(false)

      const iconBase = nodes.find((n) => n.__editorId === 'contract-style:base:iconClassName')!
      expect(iconBase).toBeTruthy()
      expect(iconBase.title).toBe('图标样式')
      const iconConfigs = configsOf(iconBase)
      expect(iconConfigs[0]).toMatchObject({ kind: 'font', baseName: 'themeCss.iconClassName.font' })
      const sizeConfigs = iconConfigs.filter((c) => c.baseName === 'themeCss.iconClassName.iconSize')
      expect(sizeConfigs).toHaveLength(1)
      expect(sizeConfigs[0].kind).toBe('custom')
      expect(sizeConfigs[0].__editorLabelKey).toBe('Action.style.iconSize')
      const customSchema = sizeConfigs[0].customSchema as SchemaObject
      expect(customSchema).toMatchObject({
        type: 'select',
        name: 'themeCss.iconClassName.iconSize',
        __editorLabelKey: 'Action.style.iconSize',
        __editorPlaceholderKey: 'Action.style.iconSize',
      })
      const sizeOptions = customSchema.options as SchemaObject[]
      expect(sizeOptions.length).toBeGreaterThan(0)
      expect(sizeOptions.find((o) => o.value === '0rem')?.__editorLabelKey).toBe('Editor.box.sizeNone')
      const allConfigs = nodes
        .filter((n) => n.type === 'theme-base-fields')
        .flatMap((n) => n.fieldConfigs as SchemaObject[])
      expect(allConfigs.filter((c) => c.baseName === 'themeCss.iconClassName.iconSize')).toHaveLength(1)

      const iconCss = nodes.find((n) => n.__editorId === 'contract-style:css:iconClassName')!
      expect(iconCss).toBeTruthy()
      const cssFields = iconCss.body as SchemaObject[]
      expect(cssFields.map((f) => [f.name, f.label, f.selector])).toEqual([
        ['wrapperCustomStyle[i]', '图标元素', 'i'],
      ])

      const en = localizeStyleContractPanel(body, makeTranslator('en-US'))
      const enNodes = allNodes(appearanceBodyOf(en))
      expect(enNodes.find((n) => n.__editorId === 'contract-style:base:iconClassName')?.title).toBe('Icon styles')
      expect(enNodes.find((n) => n.__editorId === 'contract-style:css:iconClassName')?.body).toMatchObject([
        { label: 'Icon element', name: 'wrapperCustomStyle[i]' },
      ])
      const enSizeCfg = configsOf(enNodes.find((n) => n.__editorId === 'contract-style:base:iconClassName')!)
        .find((c) => c.baseName === 'themeCss.iconClassName.iconSize')!
      expect(enSizeCfg.label).toBe('Icon size')
    }

    const raw = panelBodyForType('button', { composeContractProperties: false, composeContractStyles: false })!
    const refs = allNodes(raw).filter((n) => n.type === 'contract-style')
    expect(refs.map((r) => r.className)).toEqual(['className', 'iconClassName'])
    expect(refs[0].extra).toBeUndefined()
    expect((refs[1].extra as SchemaObject[])).toHaveLength(1)

    const once = composeStyleContractPanel(raw, ACTION_CONTRACT.styles!, { type: 'button' })
    const twice = composeStyleContractPanel(once.body, ACTION_CONTRACT.styles!, { type: 'button' })
    expect(allNodes(twice.body).filter((n) => n.__editorId === 'contract-style:base:iconClassName')).toHaveLength(1)
    expect(configsOf(allNodes(twice.body).find((n) => n.__editorId === 'contract-style:base:iconClassName')!)
      .filter((c) => c.baseName === 'themeCss.iconClassName.iconSize')).toHaveLength(1)
  })
})
