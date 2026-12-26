import { describe, expect, it } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { ACTION_CONTRACT, ACTION_EVENT_LOCALES, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { localizeStyleContractPanel } from './style-contract'
import { resolveEditorStyles } from './style-contract'
import { buildPanelBody } from './panel-metadata'
import { panelBodyForType } from './panels'
import './builtins'
import { EditorManager } from './manager'
import { registerRenderer } from '@maxid-open/vamis-core'

registerRenderer({ type: 'button', component: { render: () => null } })
registerRenderer({ type: 'action', component: { render: () => null } })

function appearanceTabOf(body: SchemaObject[]): SchemaObject {
  const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
  return tabs.find((tab) => (tab.__editorId ? tab.__editorId === 'appearance' : tab.title === '外观'))!
}

function allNodes(nodes: unknown): SchemaObject[] {
  if (!Array.isArray(nodes)) return []
  return (nodes as SchemaObject[]).flatMap((n) => [
    n,
    ...allNodes(n.body),
    ...((n.tabs as SchemaObject[]) || []).flatMap((t) => allNodes(t.body)),
  ])
}

describe('Action className and iconClassName style contracts', () => {
  it('declares className and iconClassName regions with verified states, capabilities, selectors and complete zh-CN/en-US keys', () => {
    const styles = ACTION_CONTRACT.styles || []
    expect(styles).toHaveLength(2)
    const region = styles[0]
    expect(region.className).toBe('className')
    expect(region.states).toEqual(['default', 'hover', 'active'])
    expect(region.capabilities).toEqual(['font', 'background', 'border', 'padding', 'margin', 'radius'])
    expect(region.selectors).toHaveLength(2)
    expect(region.selectors?.[0]).toMatchObject({ selector: '.vamis-button', isRoot: true })
    expect(region.selectors?.[1].selector).toBe('span')
    expect(region.selectors?.[1].isRoot).toBeFalsy()

    const iconRegion = styles[1]
    expect(iconRegion).toMatchObject({
      className: 'iconClassName',
      states: ['default', 'hover', 'active'],
      capabilities: ['font'],
    })
    expect(iconRegion.selectors).toEqual([
      { labelKey: 'Action.style.iconClassName.selector.icon', selector: 'i' },
    ])

    const zh = ACTION_EVENT_LOCALES['zh-CN'] || {}
    const en = ACTION_EVENT_LOCALES['en-US'] || {}
    for (const style of [region, iconRegion]) {
      for (const key of [style.labelKey, ...style.selectors!.map((s) => s.labelKey)]) {
        expect(zh[key]?.trim()).toBeTruthy()
        expect(en[key]?.trim()).toBeTruthy()
        expect(zh[key]).not.toBe(en[key])
      }
    }
    expect(validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES)).toEqual([])

    const actionResolved = resolveEditorStyles({ type: 'action' })
    const buttonResolved = resolveEditorStyles({ type: 'button' })
    expect(actionResolved.source).toBe('contract')
    expect(actionResolved.styles.map((s) => s.className)).toEqual(['className', 'iconClassName'])
    expect(buttonResolved.source).toBe('contract')
    expect(buttonResolved.canonicalType).toBe('action')
    expect(buttonResolved.styles.map((s) => s.className)).toEqual(['className', 'iconClassName'])
  })
})

describe('Button/Action panel className and iconClassName style contract composition', () => {
  it('places className and iconClassName contract refs once, moves iconSize extra to iconClassName and keeps level/activeLevel/size intact', () => {
    for (const type of ['button', 'action']) {
      const body = panelBodyForType(type)!
      const app = appearanceTabOf(body)
      const appBody = app.body as SchemaObject[]
      const nodes = allNodes(appBody)
      expect(nodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'className')).toHaveLength(1)
      expect(nodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'iconClassName')).toHaveLength(1)
      expect(nodes.some((n) => n.type === 'contract-style')).toBe(false)

      const baseGroup = nodes.find((n) => n.__editorId === 'contract-style:base:className')!
      expect(baseGroup).toBeTruthy()
      const fieldsNode = (baseGroup.body as SchemaObject[]).find((n) => n.type === 'theme-base-fields')!
      expect((fieldsNode.stateOptions as Array<{ value: string }>).map((o) => o.value)).toEqual(['default', 'hover', 'active'])
      const configs = fieldsNode.fieldConfigs as SchemaObject[]
      expect(configs.map((c) => c.kind)).toEqual(['font', 'background', 'border', 'padding-and-margin', 'radius'])
      expect(configs.map((c) => c.label)).toEqual(['文字', '背景', '边框', '边距', '圆角'])
      expect(configs.filter((c) => c.baseName === 'themeCss.iconClassName.iconSize')).toHaveLength(0)

      const iconBaseGroup = nodes.find((n) => n.__editorId === 'contract-style:base:iconClassName')!
      expect(iconBaseGroup.title).toBe('图标样式')
      const iconConfigs = iconBaseGroup
        ? (((iconBaseGroup.body as SchemaObject[]).find((n) => n.type === 'theme-base-fields')!).fieldConfigs as SchemaObject[])
        : []
      expect(iconConfigs.map((c) => c.kind)).toEqual(['font', 'custom'])
      expect(iconConfigs[0].baseName).toBe('themeCss.iconClassName.font')
      expect(iconConfigs[1].customSchema).toMatchObject({
        name: 'themeCss.iconClassName.iconSize',
        __editorLabelKey: 'Action.style.iconSize',
      })

      const cssGroup = nodes.find((n) => n.__editorId === 'contract-style:css:className')!
      expect(cssGroup.title).toBe('自定义样式')
      const cssFields = cssGroup.body as SchemaObject[]
      expect(cssFields.map((f) => [f.name, f.label, f.selector])).toEqual([
        ['wrapperCustomStyle[root]', '按钮基本样式', 'root'],
        ['wrapperCustomStyle[span]', '按钮内容样式', 'span'],
      ])
      const iconCssGroup = nodes.find((n) => n.__editorId === 'contract-style:css:iconClassName')!
      expect(iconCssGroup).toBeTruthy()
      expect((iconCssGroup.body as SchemaObject[]).map((f) => [f.name, f.label, f.selector])).toEqual([
        ['wrapperCustomStyle[i]', '图标元素', 'i'],
      ])
      expect(nodes.filter((n) => n.name === 'wrapperCustomStyle[root]')).toHaveLength(1)
      expect(nodes.filter((n) => n.name === 'wrapperCustomStyle[span]')).toHaveLength(1)
      expect(nodes.filter((n) => n.name === 'wrapperCustomStyle[i]')).toHaveLength(1)

      const basicGroup = appBody.find((n) => n.title === '基本')!
      const basicNames = (basicGroup.body as SchemaObject[]).map((n) => n.name)
      expect(basicNames).toEqual(['level', 'activeLevel', 'size'])
      expect((basicGroup.body as SchemaObject[])[2]).toMatchObject({ type: 'button-group-select', size: 'xs' })

      const en = localizeStyleContractPanel(body, makeTranslator('en-US'))
      const enApp = appearanceTabOf(en)
      expect((enApp.body as SchemaObject[]).some((n) => n.title === 'Basic styles')).toBe(true)
      expect((enApp.body as SchemaObject[]).some((n) => n.title === 'Icon styles')).toBe(true)
      const enCss = allNodes(enApp.body).find((n) => n.__editorId === 'contract-style:css:className')!
      expect(enCss.title).toBe('Custom CSS')
      expect((enCss.body as SchemaObject[]).map((f) => f.label)).toEqual(['Button base styles', 'Button content styles'])
      const enIconCss = allNodes(enApp.body).find((n) => n.__editorId === 'contract-style:css:iconClassName')!
      expect((enIconCss.body as SchemaObject[]).map((f) => f.label)).toEqual(['Icon element'])
    }

    const raw = panelBodyForType('button', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    const rawRefs = rawNodes.filter((n) => n.type === 'contract-style')
    expect(rawRefs).toHaveLength(2)
    expect(rawRefs.map((r) => r.className)).toEqual(['className', 'iconClassName'])
    expect(rawRefs[0].extra).toBeUndefined()
    expect((rawRefs[1].extra as SchemaObject[])[0].name).toBe('themeCss.iconClassName.iconSize')
    expect(rawNodes.some((n) => n.__editorStyleGroup === true)).toBe(false)
    expect(rawNodes.filter((n) => n.name === 'wrapperCustomStyle[span]')).toHaveLength(0)

    const builtManager = new EditorManager({ autoFocus: true }, { type: 'button', label: 'B' })
    const builtBody = (builtManager.state.panels.find((p) => p.key === 'config')!.body) as SchemaObject[]
    expect(allNodes(builtBody).filter((n) => n.type === 'theme-base-fields' && n.classname === 'className')).toHaveLength(1)
    expect(allNodes(builtBody).filter((n) => n.type === 'theme-base-fields' && n.classname === 'iconClassName')).toHaveLength(1)
    expect(allNodes(builtBody).filter((n) => n.name === 'wrapperCustomStyle[span]')).toHaveLength(1)
    expect(allNodes(builtBody).filter((n) => n.name === 'wrapperCustomStyle[i]')).toHaveLength(1)
  })

  it('keeps host styles:[] and properties:[] takeovers independent on the real button panel', async () => {
    const { BasePlugin } = await import('./plugin')
    class TakeoverPlugin extends BasePlugin {
      rendererName = 'button'
      styles: readonly never[] = []
    }
    class PropsOnlyEmptyPlugin extends BasePlugin {
      rendererName = 'button'
      properties = [] as const
    }
    const stylesOnlyManager = new EditorManager({ autoFocus: true, plugins: [TakeoverPlugin] }, { type: 'button', label: 'B' })
    const sBody = (stylesOnlyManager.state.panels.find((p) => p.key === 'config')!.body) as SchemaObject[]
    const sNodes = allNodes(sBody)
    expect(sNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'className')).toHaveLength(0)
    expect(sNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'iconClassName')).toHaveLength(0)
    expect(sNodes.filter((n) => n.name === 'wrapperCustomStyle[root]')).toHaveLength(0)
    expect(sNodes.filter((n) => n.name === 'wrapperCustomStyle[i]')).toHaveLength(0)
    expect(sNodes.filter((n) => n.name === 'level')).toHaveLength(1)

    const propsOnlyManager = new EditorManager({ autoFocus: true, plugins: [PropsOnlyEmptyPlugin] }, { type: 'button', label: 'B' })
    const pBody = (propsOnlyManager.state.panels.find((p) => p.key === 'config')!.body) as SchemaObject[]
    const pNodes = allNodes(pBody)
    expect(pNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'className')).toHaveLength(1)
    expect(pNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'iconClassName')).toHaveLength(1)
    expect(pNodes.filter((n) => n.name === 'level')).toHaveLength(0)
  })
})
