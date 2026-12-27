import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  regionAppearanceGroup,
  themeBaseFieldConfigs,
  themeBaseGroup,
  themeFontField,
} from './theme-base-builder'
import { buildPanelBody, formPanelBody } from './panel-metadata'
import { panelBodyForType } from './panels'
import { PagePlugin } from './builtins'
import { EditorManager } from './manager'

function appearanceGroups(body: SchemaObject[]): SchemaObject[] {
  const tabsNode = body[0]
  const tabs = (tabsNode.tabs || []) as SchemaObject[]
  const appearance = tabs.find((tab) => tab.title === '外观')!
  return appearance.body as SchemaObject[]
}

function fieldConfigsOf(group: SchemaObject): Array<{ label: string; kind: string; baseName: string; name: string }> {
  const field = (group.body as SchemaObject[]).find((item) => item.type === 'theme-base-fields')
  return field?.fieldConfigs as Array<{ label: string; kind: string; baseName: string; name: string }>
}

describe('theme-base-builder and cross-panel integration (ED-NP1-18)', () => {
  it('emits fixed state/border/radius/pm/background/shadow order and appends extra font at end with state suffix', () => {
    const group = themeBaseGroup({
      classname: 'headerControlClassName',
      title: '标题栏样式',
      extra: [themeFontField('文字', 'themeCss.titleControlClassName.font')],
    })
    const labels = fieldConfigsOf(group).map((c) => c.label)
    expect(labels).toEqual(['边框', '圆角', '边距', '背景', '阴影', '文字'])
    expect(fieldConfigsOf(group).map((c) => c.name)).toEqual([
      'themeCss.headerControlClassName.border:default',
      'themeCss.headerControlClassName.radius:default',
      'themeCss.headerControlClassName.padding-and-margin:default',
      'themeCss.headerControlClassName.background:default',
      'themeCss.headerControlClassName.boxShadow:default',
      'themeCss.titleControlClassName.font:default',
    ])
    const field = (group.body as SchemaObject[])[0]
    expect(field.stateOptions.map((o: { label: string }) => o.label)).toEqual(['常规', '悬浮', '点击'])
    expect(field.name).toBeUndefined()
  })

  it('themeStateOptions defaults filter custom state lists and hiddenOn/visibleOn pass through', () => {
    const group = regionAppearanceGroup({
      classname: 'bodyControlClassName',
      title: '内容区样式',
      region: 'body',
      states: ['default', 'hover', 'active', 'disabled'],
    })
    expect(group.hiddenOn).toBe("regions && !ARRAYINCLUDES(regions, 'body')")
    expect(group.visibleOn).toBeUndefined()
    expect(themeBaseFieldConfigs({ hideShadow: true, hideBorder: true }).map((c) => c.kind)).toEqual([
      'radius',
      'padding-and-margin',
      'background',
    ])
  })

  it('Page / Panel / Form content region groups share identical builder field sequence and runtime ctrl keys', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const pageGroups = appearanceGroups(new PagePlugin(manager).panelBody!)
    const panelGroups = appearanceGroups(buildPanelBody('panel')!)
    const formGroups = appearanceGroups(formPanelBody())

    const pageContent = pageGroups.find((g) => g.title === '内容区样式')!
    const panelContent = panelGroups.find((g) => g.title === '内容区样式')!
    const formContent = formGroups.find((g) => g.title === '内容区样式')!
    expect(fieldConfigsOf(pageContent).map((c) => c.label)).toEqual(['边框', '圆角', '边距', '背景', '阴影'])
    expect(JSON.stringify(pageContent.body).match(/themeCss\.\w+\.(?:border|radius|padding-and-margin|background|boxShadow):default/g)).toHaveLength(5)
    expect((panelContent.body as SchemaObject[])[0].needState).toBe(true)
    expect(((panelContent.body as SchemaObject[])[0].stateOptions as Array<{ value: string }>).map((o) => o.value)).toEqual([
      'default',
      'hover',
      'active',
      'focused',
      'disabled',
    ])
    expect(fieldConfigsOf(panelContent).map((c) => c.label)).toEqual(['文字', '背景', '边框', '圆角', '边距'])
    expect(fieldConfigsOf(formContent).map((c) => c.label)).toEqual(['背景', '边距'])
    expect(fieldConfigsOf(formContent).map((c) => c.kind)).toEqual(['background', 'padding-and-margin'])
    expect((formContent.body as SchemaObject[])[0].classname).toBe('bodyControlClassName')

    const pageTitles = pageGroups.map((g) => g.title)
    expect(pageTitles).toEqual(['基本样式', '内容区样式', '标题栏样式', '工具栏样式', '边栏样式', '自定义样式'])
    for (const title of ['基本样式', '内容区样式', '标题栏样式', '工具栏样式', '边栏样式']) {
      const g = pageGroups.find((item) => item.title === title)!
      const namesInGroup = JSON.stringify(g.body)
      expect(namesInGroup).not.toContain('style.width')
      expect(namesInGroup).not.toContain('style.background')
    }

    const inputTextAppearance = panelBodyForType('input-text')!.find((n) => n.type === 'tabs') as SchemaObject
    const appearanceTab = (inputTextAppearance.tabs as SchemaObject[]).find((t) => t.title === '外观')!
    expect((appearanceTab.body as SchemaObject[]).map((g) => g.title)).toEqual([
      '表单项',
      '标题样式',
      '描述样式',
      '输入框样式',
      '自定义样式',
      '标签样式',
      '自定义样式',
      'AddOn样式',
      '自定义样式',
    ])
    const appearanceBody = appearanceTab.body as SchemaObject[]
    expect(appearanceBody[1].visibleOn).toBe('this.label !== false')
    expect(appearanceBody[2].visibleOn).toBe('this.description')
    expect(appearanceBody[7].__editorStyleRegion).toBe('addOnClassName')
    const labelFields = (appearanceBody[1].body as SchemaObject[]).map((n) => n.type)
    expect(labelFields).toEqual(['select', 'input-text', 'input-text', 'input-text'])
    const labelBase = (appearanceBody[5].body as SchemaObject[]).find((n) => n.type === 'theme-base-fields')!
    expect(labelBase.classname).toBe('labelClassName')
  })

  it('removes unwired animation/colSize controls and exposes real consumed size width', () => {
    const manager = new EditorManager({}, { type: 'page', body: [] })
    const pageBody = new PagePlugin(manager).panelBody!
    const panelBody = buildPanelBody('panel')!
    const formBody = formPanelBody()
    const buttonBody = panelBodyForType('button')!
    const inputBody = panelBodyForType('input-text')!

    for (const body of [pageBody, panelBody, formBody, buttonBody, inputBody]) {
      const json = JSON.stringify(body)
      expect(json).not.toContain('animations.')
      expect(json).not.toContain('animationGroup')
      expect(json).not.toContain('colSize')
      expect(appearanceGroups(body).some((g) => g.title === '动画')).toBe(false)
    }

    const inputGroups = appearanceGroups(inputBody)
    const itemGroup = inputGroups.find((g) => g.title === '表单项')!
    const baseFields = (itemGroup.body as SchemaObject[]).find((n) => n.type === 'theme-base-fields')!
    const sizeCfg = (baseFields.fieldConfigs as SchemaObject[]).find((c) => c.baseName === 'size')
    expect(sizeCfg, 'legacy handwritten size extra removed').toBeUndefined()
    const sizeFields = (itemGroup.body as SchemaObject[]).filter((n) => n.name === 'size' && n.type === 'select')
    expect(sizeFields).toHaveLength(1)
    expect(sizeFields[0].__editorContractField).toBe('size')
    expect((sizeFields[0].options as Array<{ value: string }>).map((o) => o.value)).toEqual([
      'xs',
      'sm',
      'md',
      'lg',
      'full',
    ])

    const formBodyJson = JSON.stringify(formBody)
    expect(formBodyJson).toContain('"labelOverflow"')

    const selectSizeNodes: SchemaObject[] = []
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return
      const rec = node as Record<string, unknown>
      if (rec.type === 'select' && rec.name === 'size') selectSizeNodes.push(rec as SchemaObject)
      for (const v of Object.values(rec)) {
        if (Array.isArray(v)) v.forEach(walk)
        else if (v && typeof v === 'object') walk(v)
      }
    }
    walk(inputBody)
    expect(selectSizeNodes).toHaveLength(1)
  })
})
