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

describe('Action minimal className style contract pilot', () => {
  it('declares only className region with default/hover/active states, aligned capabilities, root/span selectors and complete zh-CN/en-US keys', () => {
    const styles = ACTION_CONTRACT.styles || []
    expect(styles).toHaveLength(1)
    const region = styles[0]
    expect(region.className).toBe('className')
    expect(region.className).not.toBe('iconClassName')
    expect(region.states).toEqual(['default', 'hover', 'active'])
    expect(region.capabilities).toEqual(['font', 'background', 'border', 'padding', 'margin', 'radius'])
    expect(region.selectors).toHaveLength(2)
    expect(region.selectors?.[0]).toMatchObject({ selector: '.vamis-button', isRoot: true })
    expect(region.selectors?.[1].selector).toBe('span')
    expect(region.selectors?.[1].isRoot).toBeFalsy()

    const zh = ACTION_EVENT_LOCALES['zh-CN'] || {}
    const en = ACTION_EVENT_LOCALES['en-US'] || {}
    for (const key of [region.labelKey, ...region.selectors!.map((s) => s.labelKey)]) {
      expect(zh[key]?.trim()).toBeTruthy()
      expect(en[key]?.trim()).toBeTruthy()
      expect(zh[key]).not.toBe(en[key])
    }
    expect(validateComponentContractLocales(ACTION_CONTRACT, ACTION_EVENT_LOCALES)).toEqual([])

    const actionResolved = resolveEditorStyles({ type: 'action' })
    const buttonResolved = resolveEditorStyles({ type: 'button' })
    expect(actionResolved.source).toBe('contract')
    expect(actionResolved.styles.map((s) => s.className)).toEqual(['className'])
    expect(buttonResolved.source).toBe('contract')
    expect(buttonResolved.canonicalType).toBe('action')
    expect(buttonResolved.styles.map((s) => s.className)).toEqual(['className'])
  })
})

describe('Button/Action panel className style pilot composition', () => {
  it('replaces handwritten base and CSS groups with one contract-style ref keeping iconSize extra and level/activeLevel/size intact', () => {
    for (const type of ['button', 'action']) {
      const body = panelBodyForType(type)!
      const app = appearanceTabOf(body)
      const appBody = app.body as SchemaObject[]
      const nodes = allNodes(appBody)
      const titleCount = (t: string) => appBody.filter((n) => n.title === t).length
      expect(titleCount('基本样式')).toBe(1)
      expect(titleCount('自定义样式')).toBe(1)
      expect(nodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'className')).toHaveLength(1)
      expect(nodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'iconClassName')).toHaveLength(0)
      expect(nodes.some((n) => n.type === 'contract-style')).toBe(false)

      const baseGroup = nodes.find((n) => n.__editorId === 'contract-style:base:className')!
      expect(baseGroup).toBeTruthy()
      const fieldsNode = (baseGroup.body as SchemaObject[]).find((n) => n.type === 'theme-base-fields')!
      expect((fieldsNode.stateOptions as Array<{ value: string }>).map((o) => o.value)).toEqual(['default', 'hover', 'active'])
      const configs = fieldsNode.fieldConfigs as SchemaObject[]
      expect(configs.slice(0, 5).map((c) => c.kind)).toEqual(['font', 'background', 'border', 'padding-and-margin', 'radius'])
      expect(configs.slice(0, 5).map((c) => c.label)).toEqual(['文字', '背景', '边框', '边距', '圆角'])
      const extraConfigs = configs.slice(5)
      expect(extraConfigs).toHaveLength(1)
      expect(extraConfigs[0].customSchema).toMatchObject({ name: 'themeCss.iconClassName.iconSize', label: '图标尺寸' })
      expect(configs.filter((c) => c.baseName === 'themeCss.iconClassName.iconSize')).toHaveLength(1)

      const cssGroup = nodes.find((n) => n.__editorId === 'contract-style:css:className')!
      expect(cssGroup.title).toBe('自定义样式')
      const cssFields = cssGroup.body as SchemaObject[]
      expect(cssFields.map((f) => [f.name, f.label, f.selector])).toEqual([
        ['wrapperCustomStyle[root]', '按钮基本样式', 'root'],
        ['wrapperCustomStyle[span]', '按钮内容样式', 'span'],
      ])
      expect(nodes.filter((n) => n.name === 'wrapperCustomStyle[root]')).toHaveLength(1)
      expect(nodes.filter((n) => n.name === 'wrapperCustomStyle[span]')).toHaveLength(1)

      const basicGroup = appBody.find((n) => n.title === '基本')!
      const basicNames = (basicGroup.body as SchemaObject[]).map((n) => n.name)
      expect(basicNames).toEqual(['level', 'activeLevel', 'size'])
      expect((basicGroup.body as SchemaObject[])[2]).toMatchObject({ type: 'button-group-select', size: 'xs' })

      const en = localizeStyleContractPanel(body, makeTranslator('en-US'))
      const enApp = appearanceTabOf(en)
      expect((enApp.body as SchemaObject[]).some((n) => n.title === 'Basic styles')).toBe(true)
      const enCss = allNodes(enApp.body).find((n) => n.__editorId === 'contract-style:css:className')!
      expect(enCss.title).toBe('Custom CSS')
      expect((enCss.body as SchemaObject[]).map((f) => f.label)).toEqual(['Button base styles', 'Button content styles'])
    }

    const raw = panelBodyForType('button', { composeContractProperties: false })!
    const rawNodes = allNodes(raw)
    const rawRefs = rawNodes.filter((n) => n.type === 'contract-style')
    expect(rawRefs).toHaveLength(1)
    expect(rawRefs[0].className).toBe('className')
    expect((rawRefs[0].extra as SchemaObject[])[0].name).toBe('themeCss.iconClassName.iconSize')
    expect(rawNodes.some((n) => n.__editorStyleGroup === true)).toBe(false)
    expect(rawNodes.filter((n) => n.name === 'wrapperCustomStyle[span]')).toHaveLength(0)

    const builtManager = new EditorManager({ autoFocus: true }, { type: 'button', label: 'B' })
    const builtBody = (builtManager.state.panels.find((p) => p.key === 'config')!.body) as SchemaObject[]
    expect(allNodes(builtBody).filter((n) => n.type === 'theme-base-fields' && n.classname === 'className')).toHaveLength(1)
    expect(allNodes(builtBody).filter((n) => n.name === 'wrapperCustomStyle[span]')).toHaveLength(1)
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
    expect(sNodes.filter((n) => n.name === 'wrapperCustomStyle[root]')).toHaveLength(0)
    expect(sNodes.filter((n) => n.name === 'level')).toHaveLength(1)

    const propsOnlyManager = new EditorManager({ autoFocus: true, plugins: [PropsOnlyEmptyPlugin] }, { type: 'button', label: 'B' })
    const pBody = (propsOnlyManager.state.panels.find((p) => p.key === 'config')!.body) as SchemaObject[]
    const pNodes = allNodes(pBody)
    expect(pNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === 'className')).toHaveLength(1)
    expect(pNodes.filter((n) => n.name === 'level')).toHaveLength(0)
  })
})
