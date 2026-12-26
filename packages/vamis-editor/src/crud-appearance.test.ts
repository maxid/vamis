// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, crudPanelBody, dedicatedPanelTypes, formPanelBody } from './panel-metadata'
import { collectPanelFields } from './SchemaControls.vue'

const SUPPORTED_CONTROLS = new Set([
  'tabs',
  'collapse',
  'input-text',
  'textarea',
  'input-number',
  'switch',
  'select',
  'json',
  'event-editor',
  'list-items-editor',
  'checkboxes',
  'button-group-select',
  'api-config-control',
  'remark-switch-control',
  'theme-color-control',
  'theme-border-control',
  'theme-radius-control',
  'theme-padding-control',
  'theme-shadow-control',
  'theme-font-control',
  'theme-base-fields',
  'css-code-editor',
  'tpl',
  'contract-property-readonly',
])

function walk(nodes: unknown, visit: (node: SchemaObject) => void) {
  const list = Array.isArray(nodes) ? nodes : nodes && typeof nodes === 'object' ? [nodes] : []
  for (const node of list as SchemaObject[]) {
    if (!node || typeof node !== 'object') continue
    visit(node)
    for (const key of ['body', 'tabs', 'controls'] as const) {
      if (node[key] != null) walk(node[key], visit)
    }
  }
}

function allNamed(root: unknown): SchemaObject[] {
  const out: SchemaObject[] = []
  walk(root, (node) => {
    if (typeof node.name === 'string' && node.name) out.push(node)
  })
  return out
}

function namesOf(root: unknown): string[] {
  return allNamed(root).map((node) => String(node.name))
}

function findOne(root: unknown, name: string): SchemaObject | undefined {
  return allNamed(root).find((node) => node.name === name)
}

function countNamed(root: unknown, name: string): number {
  return allNamed(root).filter((node) => node.name === name).length
}

function outerTabs(body: SchemaObject[]): SchemaObject[] {
  expect(body[0]?.type).toBe('tabs')
  return body[0].tabs as SchemaObject[]
}

function appearanceTab(body: SchemaObject[]): SchemaObject {
  return outerTabs(body).find((tab) => tab.title === '外观')!
}

function appearanceGroups(body: SchemaObject[]): Map<string, SchemaObject> {
  const groups = (appearanceTab(body).body as SchemaObject[]).filter((node) => node.type === 'collapse')
  return new Map(groups.map((group) => [String(group.title), group]))
}

describe('CRUD top-level 5 tabs (ED-P0-06)', () => {
  const body = crudPanelBody()

  it('exposes 常规/接口/外观/事件/其他 directly as top-level tabs', () => {
    expect(body).toHaveLength(1)
    expect(body[0].type).toBe('tabs')
    expect(body[0].tabsMode).toBe('line')
    expect(body[0].className).toBeUndefined()
    expect(outerTabs(body).map((tab) => tab.title)).toEqual([
      '常规',
      '接口',
      '外观',
      '事件',
      '其他',
    ])
    expect(buildPanelBody('crud')).toEqual(body)
  })

  it('assigns fields to the expected top-level tabs and never duplicates any name in the whole tree', () => {
    const tabBody = (title: string) => outerTabs(body).find((tab) => tab.title === title)!.body

    expect(countNamed(tabBody('常规'), 'title')).toBe(1)
    expect(countNamed(tabBody('常规'), 'columns')).toBe(1)
    expect(countNamed(tabBody('常规'), 'filter')).toBe(1)
    expect(countNamed(tabBody('常规'), 'bulkActions')).toBe(1)
    expect(findOne(tabBody('常规'), 'columns')?.type).toBe('list-items-editor')

    expect(countNamed(tabBody('接口'), 'api')).toBe(1)
    expect(countNamed(tabBody('接口'), 'perPage')).toBe(1)
    expect(findOne(tabBody('接口'), 'api')?.type).toBe('api-config-control')
    expect(findOne(tabBody('接口'), 'api')?.label).toBe('数据拉取接口')

    expect(countNamed(tabBody('外观'), 'mode')).toBe(1)
    expect(countNamed(tabBody('外观'), 'headerToolbar')).toBe(1)
    expect(countNamed(tabBody('外观'), 'className')).toBe(1)
    expect(countNamed(tabBody('外观'), 'api')).toBe(0)
    const appearanceGroupTitles = (tabBody('外观') as SchemaObject[])
      .filter((node) => node.type === 'collapse')
      .map((node) => node.title)
    expect(appearanceGroupTitles).toEqual(expect.arrayContaining(['列表', '工具栏', '基本样式']))
    for (const name of ['className', 'style.width', 'style.height', 'style.background', 'style.color']) {
      expect(namesOf(tabBody('外观'))).toContain(name)
    }

    expect(countNamed(tabBody('其他'), 'visible')).toBe(1)
    expect(countNamed(tabBody('其他'), 'visibleOn')).toBe(1)

    expect(countNamed(tabBody('事件'), 'onEvent')).toBe(1)
    expect(findOne(tabBody('事件'), 'onEvent')).toMatchObject({
      type: 'event-editor',
      label: '事件配置',
    })

    let eventEditorCount = 0
    walk(body, (node) => {
      if (node.type === 'event-editor') eventEditorCount += 1
      expect(node.className).not.toBe('vamis-editor-crud-subtab-note')
    })
    expect(eventEditorCount).toBe(1)
    expect(countNamed(body, 'onEvent')).toBe(1)

    const names = namesOf(body)
    expect(new Set(names).size, `重复 name: ${names.filter((n, i) => names.indexOf(n) !== i).join(',')}`).toBe(
      names.length,
    )
    const collected = collectPanelFields(body)
    expect(collected.has('api')).toBe(false)
    expect(collected.has('mode')).toBe(true)
    expect(collected.get('mode')?.type).toBe('select')
  })
})

describe('Form and CRUD apiConfigField integration (ED-P0-03)', () => {
  it('uses api-config-control for Form 数据源 interfaces in place and without duplicates', () => {
    const body = formPanelBody()
    const tabs = outerTabs(body)
    const propGroups = tabs[0].body as SchemaObject[]
    const sourceGroup = propGroups.find((node) => node.title === '数据源')!
    const sourceNames = (sourceGroup.body as SchemaObject[]).map((node) => node.name)
    expect(sourceNames.slice(0, 4)).toEqual(['initApi', 'api', 'initAsyncApi', 'asyncApi'])

    const initApi = findOne(sourceGroup.body, 'initApi')
    const api = findOne(sourceGroup.body, 'api')
    expect(initApi).toMatchObject({
      type: 'api-config-control',
      name: 'initApi',
      label: '初始化接口',
      panelCustomControl: true,
      placeholder: 'http://',
    })
    expect(api).toMatchObject({
      type: 'api-config-control',
      name: 'api',
      label: '保存接口',
      panelCustomControl: true,
      placeholder: 'http://',
    })

    const names = namesOf(body)
    expect(new Set(names).size).toBe(names.length)
  })

  it('uses api-config-control for CRUD 数据拉取接口 and quickSave APIs', () => {
    const body = crudPanelBody()
    for (const name of ['api', 'quickSaveApi', 'quickSaveItemApi']) {
      const node = findOne(body, name)
      expect(node?.type, name).toBe('api-config-control')
      expect(node?.panelCustomControl).toBe(true)
    }
    expect(findOne(body, 'quickSaveApi')?.label).toBe('快速保存接口')
  })
})

describe('region appearance groups (ED-P2-01)', () => {
  const cases: Array<{ type: string; groups: string[]; names: string[] }> = [
    {
      type: 'form',
      groups: ['布局', 'Panel样式', '标题区样式', '内容区样式', '操作区样式'],
      names: ['panelClassName', 'headerClassName', 'titleClassName', 'bodyClassName', 'footerWrapClassName', 'actionsClassName'],
    },
    {
      type: 'panel',
      groups: ['基本样式', '标题区样式', '内容区样式', '底部区样式'],
      names: ['headerClassName', 'bodyClassName', 'footerClassName', 'footerWrapClassName', 'actionsClassName'],
    },
    { type: 'container', groups: ['内容区样式'], names: ['bodyClassName'] },
    {
      type: 'tabs',
      groups: ['标题区样式', '工具栏样式', '内容区样式'],
      names: ['linksClassName', 'toolbarClassName', 'contentClassName'],
    },
    { type: 'collapse', groups: ['标题区样式', '内容区样式'], names: ['headingClassName', 'bodyClassName'] },
    {
      type: 'table',
      groups: ['标题区样式', '工具栏样式', '内容区样式', '底部区样式'],
      names: ['headingClassName', 'headerToolbarClassName', 'footerToolbarClassName', 'tableClassName', 'footerClassName'],
    },
  ]

  it.each(cases.map((c) => [c.type, c] as const))(
    '%s 外观页提供真实消费的区域 className 分组且整树 name 唯一',
    (_type, config) => {
      const body = buildPanelBody(config.type)!
      const groupMap = appearanceGroups(body)
      for (const title of config.groups) {
        expect(groupMap.has(title), `${config.type} 外观缺少分组 ${title}`).toBe(true)
      }
      const appearance = appearanceTab(body)
      for (const name of config.names) {
        expect(countNamed(appearance, name), `${config.type} 外观缺少 ${name}`).toBe(1)
        expect(findOne(appearance, name)?.type).toBe('input-text')
      }
      const names = namesOf(body)
      expect(new Set(names).size, `${config.type} 面板重复 name`).toBe(names.length)
      expect(collectPanelFields(body).size).toBeGreaterThan(2)
    },
  )
})

describe('panel-metadata control constraints', () => {
  it('uses only supported control types, no nested form or type-editing fields, unique names per panel', () => {
    for (const type of dedicatedPanelTypes()) {
      const body = buildPanelBody(type) || []
      walk(body, (node) => {
        expect(node.type, `${type} 不应嵌入 form 子表单`).not.toBe('form')
        expect(node.name, `${type} 不允许直接改 type`).not.toBe('type')
        if (node.panelCustomControl === true) {
          expect(SUPPORTED_CONTROLS.has(String(node.type)), `${type}: custom ${String(node.type)}`).toBe(true)
          return
        }
        if (typeof node.type === 'string') {
          expect(SUPPORTED_CONTROLS.has(node.type), `${type}: unsupported ${node.type}`).toBe(true)
        }
        if (typeof node.name === 'string' && node.name && node.type !== 'tabs' && node.type !== 'collapse') {
          expect(node.name, `${type}.${node.name} 标签非空`).toBeTruthy()
        }
      })
      const names = namesOf(body).filter((name) => {
        const node = findOne(body, name)
        return node && node.type !== 'tabs' && node.type !== 'collapse'
      })
      expect(new Set(names).size, `${type} 全树重复 name: ${names.join(',')}`).toBe(names.length)
    }
  })
})
