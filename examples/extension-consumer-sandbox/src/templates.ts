import type { SchemaObject } from '@maxid-open/vamis-core'
import type { SchemaValidationContext } from '@maxid-open/vamis-core/schema-ops'
import { blockContracts } from '@maxid-open/vamis/blocks'
import { TEMPLATE_API_VERSION, TEMPLATE_KIND, type UiTemplate } from '@maxid-open/vamis-core/template'
import { envMatrixBlock } from './blocks'

export const greenhouseMonitorTemplate: UiTemplate = {
  apiVersion: TEMPLATE_API_VERSION,
  kind: TEMPLATE_KIND,
  metadata: {
    name: 'gh-zone-monitor',
    version: '1.0.0',
    title: '温室分区监测与矩阵模板',
    category: 'monitoring',
    tags: ['monitoring', 'greenhouse'],
  },
  spec: {
    params: {
      type: 'object',
      required: ['listOperation', 'columns'],
      properties: {
        title: { type: 'string', title: '监测页标题', minLength: 1, default: '温室环境监测' },
        listOperation: { type: 'string', title: '分区列表 operation', minLength: 1 },
        columns: {
          type: 'array',
          title: '列表展示列',
          minItems: 1,
          default: [{ name: 'code', label: '分区编码' }, { name: 'name', label: '分区名称' }],
          items: {
            type: 'object',
            required: ['name', 'label'],
            properties: {
              name: { type: 'string', title: '字段名' },
              label: { type: 'string', title: '列标题' },
            },
          },
        },
        matrixTitle: { type: 'string', title: '矩阵卡片标题', default: '环境阈值矩阵' },
        zoneCode: { type: 'string', title: '分区编码', default: 'A' },
      },
    },
    bindings: [
      { from: 'title', to: '/title', transform: 'literal' },
      { from: 'listOperation', to: '/body/0/api', transform: 'operationApi' },
      { from: 'columns', to: '/body/0/columns', transform: 'columns' },
    ],
    slots: [
      {
        name: 'extraFields',
        path: '/body/0/filter/body',
        mode: 'appendItems',
        acceptTypes: ['input-text', 'select'],
        maxItems: 4,
      },
    ],
    schema: {
      type: 'page',
      title: '温室环境监测',
      body: [
        {
          type: 'crud',
          name: 'zoneCrud',
          title: '{{ $param.title }}',
          api: { operation: 'gh.pending' },
          columns: [],
          filter: { type: 'form', body: [] },
          headerToolbar: [
            { type: 'tpl', tpl: '共 ${count} 个分区', className: 'gh-zone-count-tpl' },
          ],
        },
        {
          type: 'gh-env-matrix',
          id: 'envMatrixBlock',
          props: {
            zoneCode: '${zone}',
            maxRows: 3,
            title: '{{ $param.matrixTitle }}',
          },
          onEvent: {
            presetApplied: {
              actions: [
                { actionType: 'ghBlockReceipt', args: { zoneCode: '${event.data.zoneCode}', preset: '${event.data.preset}' } },
              ],
            },
          },
        },
      ],
    },
    requirements: {
      renderers: ['page', 'crud', 'form', 'input-text', 'tpl', 'gh-env-matrix'],
      operationsFromParams: ['listOperation'],
    },
  },
}

/** 模拟 AI 高码直接产出的普通 A 类 Schema（无模板信封，可直接进运行时）。 */
export const sourceAiHighCodeSchema: SchemaObject = {
  type: 'page',
  title: '风机盘管台账',
  body: [
    {
      type: 'crud',
      name: 'fanCrud',
      api: { operation: 'gh.zones.list' },
      columns: [
        { name: 'code', label: '设备编码' },
        { name: 'name', label: '设备名称' },
      ],
    },
  ],
}

export function createGreenhouseValidationContext(): SchemaValidationContext {
  return {
    availableTypes: ['page', 'crud', 'form', 'input-text', 'input-number', 'select', 'switch', 'input-tag', 'textarea', 'button', 'tpl', 'gh-env-matrix'],
    contracts: blockContracts(envMatrixBlock),
    availableOperations: ['gh.zones.list', 'gh.sensors.list', 'gh.zones.save'],
    customActionTypes: ['ghBlockReceipt'],
    availableEnvCapabilities: ['gh.sensorMatrix'],
  }
}
