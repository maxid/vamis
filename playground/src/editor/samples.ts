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
  workflow: '非模板：流程审批组装（空白工作区 + 原生步骤表单 + 水印）',
  cockpit: '非模板：驾驶舱大屏（深色画布 + 指标积木 + 动态水印）',
  security: '非模板：安防管理（水印容器 + 设备树 + 监控卡片 + 处置表单）',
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

function actionBtn(label: string, actionType: string, args: Record<string, unknown>, extra: SchemaObject = {}): SchemaObject {
  return { type: 'button', label, actionType, args, size: 'sm', ...extra }
}

export function createNonProSampleSchema(key: NonProSampleKey): SchemaObject {
  switch (key) {
    case 'blank':
      return startFromTemplate('blank-page')

    case 'workflow':
      return startFromTemplate('blank-workspace', (root) => {
        root.data = { applicant: '张敏', processTitle: '设备接入审批' }
        root.body = [
          {
            type: 'watermark',
            id: 'processWatermark',
            content: 'Vamis 流程审批 · ${applicant}',
            rotate: -20,
            opacity: 0.1,
            body: [
              {
                type: 'panel',
                title: '${processTitle}',
                body: [
                  {
                    type: 'steps',
                    value: 1,
                    steps: [
                      { title: '提交申请' },
                      { title: '主管审批' },
                      { title: '安全复核' },
                      { title: '归档完成' },
                    ],
                  },
                  {
                    type: 'form',
                    title: false,
                    wrapWithPanel: false,
                    body: [
                      { type: 'input-text', name: 'deviceName', label: '设备名称', value: '边缘网关 A-01', required: true },
                      { type: 'select', name: 'dept', label: '归属部门', value: 'iot', options: [{ label: '物联中心', value: 'iot' }, { label: '信息安全部', value: 'sec' }] },
                      { type: 'textarea', name: 'reason', label: '接入说明', value: '车间二期新增边缘采集网关' },
                    ],
                    actions: [
                      { type: 'button', label: '提交审批', level: 'primary', actionType: 'toast', msg: '审批已提交至下一节点' },
                      actionBtn('更新审批水印', 'updateWatermark', { content: '已复核 · ${applicant}' }, { componentId: 'processWatermark' }),
                    ],
                  },
                ],
              },
            ],
          },
        ]
      })

    case 'cockpit':
      return startFromTemplate('blank-cockpit', (root) => {
        root.cssVars = { '--colors-brand-5': '#38bdf8' }
        root.data = { operator: '总控中心', regionFocus: '华东' }
        root.body = [
          {
            type: 'grid',
            columns: [
              {
                md: 4,
                xs: 12,
                body: [
                  { type: 'panel', title: '在线设备', body: [{ type: 'tpl', tpl: '12,840', className: 'text-2xl font-semibold' }] },
                  { type: 'progress', progress: 86, label: '在线率 86%' },
                ],
              },
              {
                md: 4,
                xs: 12,
                body: [
                  { type: 'panel', title: '今日告警', body: [{ type: 'tpl', tpl: '17', className: 'text-2xl font-semibold' }] },
                  actionBtn('切换局部深色外观', 'setAppearance', { dark: true }, { level: 'primary' }),
                ],
              },
              {
                md: 4,
                xs: 12,
                body: [
                  { type: 'panel', title: '动态水印控制', body: [{ type: 'tpl', tpl: '水印与主题仅作用于当前实例' }] },
                  {
                    type: 'button-toolbar',
                    buttons: [
                      actionBtn('改为华北水印', 'updateWatermark', { content: '总控中心 · 华北态势' }, { componentId: 'cockpitWatermark' }),
                      actionBtn('切浅色绿主题', 'setAppearance', { dark: false, pack: 'green' }),
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: 'watermark',
            id: 'cockpitWatermark',
            content: '${operator} · ${regionFocus}态势',
            color: '#38bdf8',
            opacity: 0.12,
            tileWidth: 260,
            tileHeight: 140,
            style: { marginTop: '16px' },
            body: [
              {
                type: 'grid',
                columns: [
                  {
                    md: 6,
                    xs: 12,
                    body: {
                      type: 'panel',
                      title: '重点区域负载',
                      body: [
                        { type: 'progress', progress: 72, label: '华东节点 72%' },
                        { type: 'progress', progress: 64, label: '华南节点 64%' },
                        { type: 'progress', progress: 58, label: '华北节点 58%' },
                      ],
                    },
                  },
                  {
                    md: 6,
                    xs: 12,
                    body: {
                      type: 'panel',
                      title: '水印动作演示',
                      body: [
                        {
                          type: 'button-toolbar',
                          buttons: [
                            actionBtn('改为华南水印', 'updateWatermark', { content: '总控中心 · 华南态势' }, { componentId: 'cockpitWatermark' }),
                            actionBtn('重绘水印底图', 'refreshWatermark', {}, { componentId: 'cockpitWatermark' }),
                          ],
                        },
                        { type: 'tpl', tpl: '水印经 Vamis 标准 registerRenderer 注册为生产级组件，专有动作通过标准组件动作链执行。', className: 'text-xs opacity-75' },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        ]
      })

    case 'security':
      return startFromTemplate('blank-page', (root) => {
        root.data = { operatorName: '安防坐席-01' }
        root.body = [
          {
            type: 'watermark',
            id: 'securityWatermark',
            content: '${operatorName}',
            rotate: -24,
            opacity: 0.12,
            tileWidth: 220,
            tileHeight: 130,
            body: [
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
                      type: 'panel',
                      title: '监控态势窗口（原生积木）',
                      body: [
                        {
                          type: 'grid',
                          columns: [
                            { md: 6, xs: 6, body: { type: 'alert', level: 'info', body: '东门摄像头 · 在线' } },
                            { md: 6, xs: 6, body: { type: 'alert', level: 'warning', body: '仓库摄像头 · 告警' } },
                            { md: 6, xs: 6, body: { type: 'alert', level: 'info', body: '南门摄像头 · 在线' } },
                            { md: 6, xs: 6, body: { type: 'alert', level: 'info', body: '机房摄像头 · 在线' } },
                          ],
                        },
                        {
                          type: 'button-toolbar',
                          className: 'mt-3',
                          buttons: [
                            actionBtn('坐席二水印', 'updateWatermark', { content: '安防坐席-02' }, { componentId: 'securityWatermark' }),
                            actionBtn('局部换肤深色', 'setAppearance', { dark: true }),
                          ],
                        },
                      ],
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
                            { type: 'select', name: 'level', label: '告警级别', value: 'info', options: [{ label: '一般', value: 'info' }, { label: '紧急', value: 'urgent' }] },
                            { type: 'textarea', name: 'note', label: '处置备注' },
                          ],
                          actions: [{ type: 'submit', label: '提交处置' }],
                        },
                      ],
                    },
                  },
                ],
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
