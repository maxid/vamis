import { describe, expect, it } from 'vitest'
import { blockContracts, makeTranslator, type BlockContract, type SchemaObject } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { collectBlockRenderers, createBlockEditorPlugins } from './block-plugin'
import { registerBlockEditorLocales } from './block-plugin.locale'

const contract: BlockContract = {
  protocol: 1,
  type: 'test-flow-block',
  name: '测试流程块',
  description: '单测用自定义积木契约',
  propsSchema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      title: { type: 'string', title: '标题', default: '初始标题' },
      mode: { type: 'string', title: '模式', enum: ['edit', 'view'], default: 'edit' },
      count: { type: 'integer', title: '数量', minimum: 1, maximum: 10, default: 2 },
      tags: { type: 'array', title: '标签', items: { type: 'string' }, default: ['A'] },
      styleCfg: {
        type: 'object',
        title: '样式组',
        properties: {
          dense: { type: 'boolean', title: '紧凑', default: false },
        },
      },
    },
  },
  slots: {
    main: { label: '主插槽', multiple: true, acceptTypes: ['button', 'tpl'] },
    corner: { label: '角标单对象插槽', multiple: false },
  },
  events: {
    itemClick: { label: '点击项' },
  },
  actions: {
    reloadItems: { label: '重载数据' },
  },
}

function makeManager() {
  const plugins = createBlockEditorPlugins([{ contract, group: '测试积木' }])
  return new EditorManager(
    {
      plugins: plugins as never,
      extraChildCollections: undefined,
    },
    { type: 'page', body: [] },
  )
}

describe('BlockContract 设计器通用桥（createBlockEditorPlugins）', () => {
  it('上架 Block 物料，注册契约事件与动作，可用 addElem 插入带默认 props 的积木', () => {
    const manager = makeManager()
    const sub = manager.state.availableRenderers.find((item) => item.rendererName === 'test-flow-block')
    expect(sub).toBeTruthy()
    expect(sub!.tags).toContain('测试积木')
    expect((sub!.scaffold as SchemaObject).props).toMatchObject({ title: '初始标题', mode: 'edit', count: 2 })
    expect(manager.getPluginActions('test-flow-block')?.map((a) => a.actionType)).toContain('reloadItems')

    const inserted = manager.addElem(sub!)
    expect(inserted).toBeTruthy()
    expect(inserted!.schema.type).toBe('test-flow-block')
    expect(manager.state.schema.body).toHaveLength(1)
    manager.dispose()
  })

  it('propsSchema 生成属性面板（props.* 路径、enum select、数组 input-tag joinValues:false），写回只改 props', () => {
    const manager = makeManager()
    const inserted = manager.addElem({
      type: 'test-flow-block',
      props: { title: 'A', tags: ['A'] },
    } as never)
    const id = inserted!.id
    manager.setActiveId(id)
    const panels = manager.buildPanels(id)
    expect(panels).toHaveLength(1)
    const rawBody = JSON.stringify(panels[0].body)
    expect(rawBody).toContain('"name":"props.title"')
    expect(rawBody).toContain('"name":"props.mode"')
    expect(rawBody).toContain('"name":"props.tags"')
    expect(rawBody).toContain('"joinValues":false')

    manager.updateField(id, 'props.title', '改后标题')
    const nodeSchema = manager.getSchema(id)
    expect((nodeSchema.props as Record<string, unknown>).title).toBe('改后标题')
    expect(nodeSchema.type).toBe('test-flow-block')
    expect(JSON.stringify(manager.value)).not.toContain('$$id')
    manager.dispose()
  })

  it('props 参数袋内对象含 type 字段时不注入 $$id；插槽子积木正常索引与寻址', () => {
    const plugins = createBlockEditorPlugins([{ contract }])
    const manager = new EditorManager(
      { plugins: plugins as never },
      {
        type: 'page',
        body: [
          {
            type: 'test-flow-block',
            props: { lineSpec: { type: 'line', color: 'red' } },
            main: [{ type: 'button', label: '插槽按钮' }],
          },
        ],
      },
    )
    const blockNode = manager.getNodeByPath('body.0')
    expect(blockNode).toBeTruthy()
    const propsJson = JSON.stringify(blockNode!.schema.props)
    expect(propsJson).not.toContain('$$id')
    expect(blockNode!.schema.$$id).toBeTruthy()

    // 插槽内子积木索引在 manager.nodes 且 path 带 .main.0
    const slotChild = manager.getNodeByPath('body.0.main.0')
    expect(slotChild).toBeTruthy()
    expect(slotChild!.schema.label).toBe('插槽按钮')
    manager.dispose()
  })

  it('regions acceptTypes 过滤插槽可放类型；multiple:false 单对象插槽写入不变成数组且不被 splice 破坏', () => {
    const manager = makeManager()
    const blockNode = manager.addElem({ type: 'test-flow-block', props: {} } as never)!
    expect(blockNode).toBeTruthy()
    const regions = blockNode.info?.regions || []
    const mainRegion = regions.find((r) => r.key === 'main')!
    expect(mainRegion.accept?.({ type: 'button' }, blockNode)).toBe(true)
    expect(mainRegion.accept?.({ type: 'form' }, blockNode)).toBe(false)

    // 单对象插槽 corner 插入单个按钮
    manager.addChild(blockNode.id, 'corner', { type: 'button', label: '角落按钮' })
    const rawCorner = manager.getSchema(blockNode.id).corner
    expect(Array.isArray(rawCorner)).toBe(false)
    expect((rawCorner as SchemaObject).label).toBe('角落按钮')

    // 删除单对象插槽里的节点不能把 corner 变成空数组
    const cornerNode = manager.getNodeByPath('body.0.corner.0')
    expect(cornerNode).toBeTruthy()
    expect(manager.del(cornerNode!.id)).toBe(false)
    expect(Array.isArray(manager.getSchema(blockNode.id).corner)).toBe(false)

    // 再次拖入新按钮替换单对象插槽
    manager.addChild(blockNode.id, 'corner', { type: 'button', label: '新角标' })
    expect(Array.isArray(manager.getSchema(blockNode.id).corner)).toBe(false)
    expect((manager.getSchema(blockNode.id).corner as SchemaObject).label).toBe('新角标')
    manager.dispose()
  })

  it('面板文案经统一 registerLocalePack 词包随 translate 切换中英文', () => {
    registerBlockEditorLocales()
    const zh = new EditorManager(
      { plugins: createBlockEditorPlugins([{ contract }]) as never, translate: makeTranslator('zh-CN') },
      { type: 'page', body: [{ type: 'test-flow-block' }] },
    )
    const zhNode = zh.getNodeByPath('body.0')!
    const zhBody = JSON.stringify(zh.buildPanels(zhNode.id)[0].body)
    expect(zhBody).toContain('样式与布局')
    zh.dispose()

    const en = new EditorManager(
      { plugins: createBlockEditorPlugins([{ contract }]) as never, translate: makeTranslator('en-US') },
      { type: 'page', body: [{ type: 'test-flow-block' }] },
    )
    const enNode = en.getNodeByPath('body.0')!
    const enBody = JSON.stringify(en.buildPanels(enNode.id)[0].body)
    expect(enBody).toContain('Style &amp; Layout'.replace('&amp;', '&'))
    expect(enBody).not.toContain('样式与布局')
    expect(en.plugins.find((p) => p.rendererName === 'test-flow-block')?.tags).toEqual(['Custom blocks'])
    en.dispose()
  })

  it('collectBlockRenderers 只收集带渲染器的 Block，blockContracts 键匹配', () => {
    const fakeRenderer = { type: 'test-flow-block', component: {} as never }
    const renderers = collectBlockRenderers([
      { contract, renderer: fakeRenderer },
      { contract: { ...contract, type: 'contract-only-block' } },
    ])
    expect(Object.keys(renderers)).toEqual(['test-flow-block'])
    expect(Object.keys(blockContracts(contract))).toEqual(['test-flow-block'])
  })
})
