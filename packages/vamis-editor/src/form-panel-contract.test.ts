// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, formPanelBody } from './panel-metadata'
import { panelBodyForType } from './panels'
import { buildPanelData, collectPanelFields, convertPanelWriteValue } from './SchemaControls.vue'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'form', name: 'Form', component: { name: 'FormPanelContractStub' } })

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}

const EIGHT_STYLES = [
  'panelClassName', 'formControlClassName', 'headerControlClassName', 'headerTitleControlClassName',
  'bodyControlClassName', 'actionsControlClassName', 'itemClassName', 'itemLabelClassName',
]

describe('B-FormCore Form migrated contract panel', () => {
  it('replaces handwritten property/options/themeCss/wrapperCustomStyle lists with refs and keeps 4 API + 2 JSON + pipes with zero diagnostics', () => {
    const raw = buildPanelBody('form', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    const propRefs = rawNodes.filter((n) => n.type === 'contract-property')
    expect(propRefs).toHaveLength(61)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'trackExpression')).toHaveLength(0)
    const styleRefs = rawNodes.filter((n) => n.type === 'contract-style')
    expect(styleRefs.map((n) => n.className)).toEqual(EIGHT_STYLES.filter((cn) => cn !== 'itemLabelClassName'))
    expect(rawNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(rawNodes.some((n) => n.type === 'theme-color-control' && String(n.name).startsWith('themeCss.'))).toBe(false)

    const schema62 = {
      type: 'form',
      persistData: 'persist-key-1',
      body: [{ type: 'input-text', name: 'n1', label: '姓名' }],
      actions: [{ type: 'submit', label: '存' }],
      rules: [{ rule: 'valids.required', message: '必填' }],
      messages: { saveSuccess: '业务成功' },
      onValidate: 'return true;',
      data: { a: 1 },
      debugConfig: { ellipsisThreshold: 20 },
      horizontal: { left: 2, right: 10 },
      affixFooter: 'always',
    }
    const built = buildPanelBody('form', { schema: schema62 })!
    const bNodes = allNodes(built)
    const all62 = (bNodes.map((n) => n.__editorContractField).filter((x): x is string => typeof x === 'string'))
    expect(all62.filter((v, i, arr) => arr.indexOf(v) === i).sort()).toHaveLength(62)
    expect(all62).toHaveLength(62)

    expect(bNodes.find((n) => n.__editorContractField === 'trackExpression')?.__editorContractAuto).toBe(true)
    expect(bNodes.find((n) => n.__editorContractField === 'affixFooter')?.type).toBe('contract-property-readonly')
    for (const complexName of ['body', 'actions', 'data', 'messages', 'onValidate', 'debugConfig', 'horizontal']) {
      const nodes = bNodes.filter((n) => n.__editorContractField === complexName)
      expect(nodes, complexName).toHaveLength(1)
      expect(nodes[0].type).toBe('contract-property-readonly')
    }

    const apiControls = bNodes.filter((n) => n.type === 'api-config-control')
    expect(apiControls.map((n) => n.name)).toEqual(['initApi', 'api', 'initAsyncApi', 'asyncApi'])
    for (const api of apiControls) {
      expect(api.label).not.toContain('Form.property.')
      expect(api.panelCustomControl).toBe(true)
    }
    expect(bNodes.filter((n) => n.name === 'rules')).toHaveLength(1)
    expect(bNodes.find((n) => n.name === 'rules')?.type).toBe('json')
    expect(bNodes.find((n) => n.name === 'persistDataKeys')?.type).toBe('json')
    expect(bNodes.find((n) => n.name === 'persistDataKeys')?.hiddenOn).toBe('!persistData')
    const labelOverflow = bNodes.find((n) => n.name === 'labelOverflow')!
    expect(labelOverflow.type).toBe('button-group-select')
    expect(typeof labelOverflow.pipeIn).toBe('function')

    const fieldMap = collectPanelFields(built)
    const panelData = buildPanelData(fieldMap, schema62)
    expect(panelData.persistData).toBe(true)
    expect(convertPanelWriteValue(fieldMap.get('persistData'), true, { name: 'login' })).toEqual({ ok: true, value: 'vamis-editor-form-login' })
    expect(convertPanelWriteValue(fieldMap.get('persistData'), false, { name: 'login', persistData: 'persist-key-1' })).toEqual({ ok: true, value: undefined })

    for (const cn of EIGHT_STYLES) {
      expect(bNodes.filter((n) => n.__editorId === `contract-style:base:${cn}`)).toHaveLength(1)
      expect(bNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === cn)).toHaveLength(1)
    }
    expect(bNodes.find((n) => n.__editorId === 'contract-style:base:itemLabelClassName')?.__editorContractAuto).toBe(true)
    expect(bNodes.filter((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle['))).toHaveLength(7)
    expect(bNodes.filter((n) => n.name === 'wrapperCustomStyle')).toHaveLength(0)
    expect(bNodes.filter((n) => n.name === 'onEvent' && n.type !== 'event-editor')).toHaveLength(0)

    const propTab = (built[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const propGroupTitles = (propTab.body as SchemaObject[]).map((g) => g.title)
    expect(propGroupTitles).toEqual(['数据源', '基本', '提交设置', '组合校验', '高级', '其他属性', '状态'])
    const stateGroup = (propTab.body as SchemaObject[]).find((g) => g.title === '状态')!
    expect((stateGroup.body as SchemaObject[]).map((f) => f.name)).toEqual(['visible', 'visibleOn', 'disabled'])

    expect(JSON.stringify(formPanelBody())).toBe(JSON.stringify(panelBodyForType('form')))

    const manager = new EditorManager({ autoFocus: true }, { type: 'form', title: '表单标题' })
    manager.buildPanels()
    manager.getPluginProperties('form')
    manager.getPluginStyles('form')
    manager.getPluginEvents('form')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = allNodes(mBody)
    for (const name of new Set(all62)) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `manager ${name}`).toHaveLength(1)
    }
    for (const cn of EIGHT_STYLES) {
      expect(mNodes.filter((n) => n.__editorId === `contract-style:base:${cn}`)).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginProperties('form')).toHaveLength(62)
    expect(manager.getPluginStyles('form')?.map((s) => s.className)).toEqual(EIGHT_STYLES)
  })
})
