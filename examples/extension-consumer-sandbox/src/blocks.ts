import type { LocalRendererEntry } from '@maxid-open/vamis-core'
import { defineVamisBlock } from '@maxid-open/vamis/blocks'
import EnvMatrixBlock from './blocks/EnvMatrixBlock.vue'

export const envMatrixBlock = defineVamisBlock({
  type: 'gh-env-matrix',
  component: EnvMatrixBlock,
  contract: {
    protocol: 1,
    type: 'gh-env-matrix',
    name: '温室环境阈值矩阵',
    description: '宿主封装的领域复合区块：多指标阈值矩阵与预设应用事件',
    formItem: false,
    propsSchema: {
      type: 'object',
      required: ['zoneCode', 'maxRows'],
      additionalProperties: false,
      properties: {
        zoneCode: { type: 'string', minLength: 1 },
        maxRows: { type: 'number', minimum: 1, maximum: 10 },
        title: { type: 'string' },
      },
    },
    events: {
      presetApplied: { label: '预设已应用' },
    },
    actions: {},
    requiredEnvCapabilities: ['gh.sensorMatrix'],
  },
})

export const greenhouseBlockRenderers: Record<string, LocalRendererEntry> = {
  'gh-env-matrix': envMatrixBlock.renderer,
}
