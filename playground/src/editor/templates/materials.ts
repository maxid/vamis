import { BasePlugin, type BasicSubRenderInfo } from '@maxid-open/vamis-editor'
import { TEMPLATE_MATERIAL_DEFINITIONS, instantiateTemplateDefinition } from './definitions'

/**
 * 通用模板物料插件：把空白模板与 Pro 模板统一上架到左侧「自定义组件」页签。
 * 每个物料的 `scaffold` 都是实例化后的普通 Schema（不含任何 `pro-*` type），插入即普通积木树。
 */
export class TemplateMaterialPlugin extends BasePlugin {
  static id = 'VamisTemplateMaterialPlugin'
  static order = -40
  order = -40
  disabledRendererPlugin = true
  isBaseComponent = false

  getRendererInfo(): undefined {
    return undefined
  }

  buildSubRenderers(): BasicSubRenderInfo[] {
    return TEMPLATE_MATERIAL_DEFINITIONS.map((def, index) => {
      const schema = instantiateTemplateDefinition(def)
      return {
        name: def.name,
        type: String(schema.type || 'container'),
        rendererName: String(schema.type || 'container'),
        icon: 'card-plugin',
        tags: [def.group],
        description: def.description,
        searchKeywords: `模板 空白 积木 ${def.group} ${def.name} ${def.id}`,
        previewSchema: schema,
        scaffold: schema,
        isBaseComponent: false,
        order: index + 1,
      }
    })
  }
}

export function createTemplateEditorPlugins() {
  return [TemplateMaterialPlugin]
}
