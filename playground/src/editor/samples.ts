import { cloneSchema, type SchemaObject } from '@maxid-open/vamis-core'
import {
  TEMPLATE_MATERIAL_DEFINITIONS,
  instantiateTemplateDefinition,
  type TemplateMaterialDefinition,
} from './templates/definitions'

export const NON_PRO_SAMPLE_KEYS = [
  'blank',
  'workflow',
  'cockpit',
  'security',
  'shell-blocks',
  'app-shell',
] as const
export type NonProSampleKey = (typeof NON_PRO_SAMPLE_KEYS)[number]

export const NON_PRO_SAMPLE_LABELS: Record<NonProSampleKey, string> = {
  blank: '空白页模板（从零起步）',
  workflow: '非模板：工作流设计器（自定义积木拼装）',
  cockpit: '非模板：驾驶舱大屏（深色画布 + 地图积木）',
  security: '非模板：安防管理（树 + 视频矩阵 + 处置表单）',
  'shell-blocks': '积木拼装壳（顶栏 + nav 菜单 + 内容区）',
  'app-shell': '原生 app 壳模板（侧栏布局）',
}

function templateById(id: string): TemplateMaterialDefinition {
  const def = TEMPLATE_MATERIAL_DEFINITIONS.find((item) => item.id === id)
  if (!def) throw new Error(`未知模板定义: ${id}`)
  return def
}

/** 从指定空白/预置模板实例化起步（普通 Schema），由 builder 往里拼积木。 */
export function startFromTemplate(templateId: string, builder?: (schema: SchemaObject) => void): SchemaObject {
  const schema = instantiateTemplateDefinition(templateById(templateId))
  builder?.(schema)
  return schema
}

export function createNonProSampleSchema(key: NonProSampleKey): SchemaObject {
  switch (key) {
    case 'blank':
      return startFromTemplate('blank-page')

    case 'workflow':
      return startFromTemplate('blank-workspace', (root) => {
        const body = root.body as SchemaObject[]
        body[0] = {
          type: 'button-toolbar',
          buttons: [
            {
              type: 'button',
              label: '新增节点',
              level: 'primary',
              actionType: 'addNode',
              target: 'workflowCanvas',
              args: { title: '扩展审批节点' },
            },
            { type: 'button', label: '切换深色外观', actionType: 'setAppearance', args: { dark: true } },
          ],
        }
        const grid = body[1] as SchemaObject
        const columns = grid.columns as Array<{ body: SchemaObject }>
        columns[0].body = {
          type: 'container',
          body: [
            {
              type: 'demo-workflow-canvas',
              name: 'workflowCanvas',
              props: {
                title: '设备接入审批流',
                direction: 'horizontal',
                accentColor: '#2468f2',
                tags: ['自定义 Block', '可替换'],
              },
              onEvent: {
                nodeSelected: {
                  actions: [
                    {
                      actionType: 'setValue',
                      value: {
                        selectedNodeTitle: '${event.data.title}',
                        selectedNodeIndex: '${event.data.index}',
                      },
                    },
                  ],
                },
              },
            },
          ],
        }
        columns[1].body = {
          type: 'panel',
          title: '节点属性（原生表单积木）',
          body: [
            {
              type: 'input-text',
              name: 'newNodeTitle',
              label: '选中节点名',
              value: '',
              placeholder: '${selectedNodeTitle}',
            },
            {
              type: 'button',
              label: '应用新名称',
              level: 'default',
              actionType: 'updateNode',
              target: 'workflowCanvas',
              args: { title: '${newNodeTitle}' },
            },
          ],
        }
      })

    case 'cockpit':
      return startFromTemplate('blank-cockpit', (root) => {
        const body = root.body as SchemaObject[]
        root.cssVars = { '--colors-brand-5': '#38bdf8', '--card': '#16233b', '--foreground': '#e2e8f0' }
        const grid = body[0] as SchemaObject
        const columns = grid.columns as Array<{ body: SchemaObject[] }>
        columns[0].body = [
          { type: 'panel', title: '在线设备', body: [{ type: 'tpl', tpl: '12,840', className: 'text-2xl font-semibold' }] },
          { type: 'progress', progress: 86, label: '在线率 86%' },
        ]
        columns[1].body = [
          { type: 'panel', title: '今日告警', body: [{ type: 'tpl', tpl: '17', className: 'text-2xl font-semibold' }] },
          { type: 'button', label: '切换浅色大屏', actionType: 'setAppearance', args: { dark: false, cssVars: { '--colors-brand-5': '#2468f2' } } },
        ]
        body.push({
          type: 'grid',
          columns: [
            {
              md: 7,
              xs: 12,
              body: {
                type: 'demo-gis-map',
                name: 'activeRegion',
                value: '华东',
                props: { title: '区域态势', columns: 3 },
                onEvent: {
                  regionClick: {
                    actions: [{ actionType: 'setValue', value: { currentRegionLabel: '${event.data.region}' } }],
                  },
                },
              },
            },
            {
              md: 5,
              xs: 12,
              body: {
                type: 'panel',
                title: '选中区域详情',
                body: [{ type: 'tpl', tpl: '当前区域：${currentRegionLabel || "未选择"}', className: 'text-lg' }],
              },
            },
          ],
        })
      })

    case 'security':
      return startFromTemplate('blank-page', (root) => {
        root.body = [
          {
            type: 'grid',
            columns: [
              {
                md: 3,
                xs: 12,
                body: {
                  type: 'panel',
                  title: '区域设备树（原生积木）',
                  body: [
                    {
                      type: 'input-tree',
                      name: 'areaId',
                      label: false,
                      options: [
                        { label: '一号园区', value: 'park-1', children: [{ label: '东门', value: 'gate-e' }, { label: '仓库', value: 'depot' }] },
                        { label: '二号园区', value: 'park-2' },
                      ],
                    },
                  ],
                },
              },
              {
                md: 6,
                xs: 12,
                body: {
                  type: 'demo-video-wall',
                  name: 'videoWall',
                  props: { title: '园区监控矩阵', columns: 2, showTimestamp: true },
                  // 演示 Block 开放插槽：里面放的就是普通原生按钮积木，画布与大纲可见可换
                  overlay: [{ type: 'button', label: '矩阵操作', size: 'sm' }],
                },
              },
              {
                md: 3,
                xs: 12,
                body: {
                  type: 'panel',
                  title: '告警处置（原生表单积木）',
                  body: [
                    {
                      type: 'form',
                      title: false,
                      wrapWithPanel: false,
                      body: [
                        { type: 'select', name: 'level', label: '告警级别', options: [{ label: '一般', value: 'info' }, { label: '紧急', value: 'urgent' }] },
                        { type: 'textarea', name: 'note', label: '处置备注' },
                      ],
                      actions: [{ type: 'submit', label: '提交处置' }],
                    },
                  ],
                },
              },
            ],
          },
        ]
      })

    case 'shell-blocks':
      return startFromTemplate('blank-app-shell')

    case 'app-shell':
      return startFromTemplate('shell-app-side')
  }
}

export function cloneNonProSampleSchema(key: NonProSampleKey): SchemaObject {
  return cloneSchema(createNonProSampleSchema(key))
}
