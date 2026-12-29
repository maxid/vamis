import type { BlockContract } from '@maxid-open/vamis/blocks'
import PipelineBoardBlock from './PipelineBoardBlock.vue'

export interface PipelineStage {
  key: string
  label: string
}

export interface PipelineCard {
  id: string
  title: string
  amount: number
  stage: string
  ownerId?: string
  locked?: boolean
  version?: number
}

export const PIPELINE_SOURCE_API_URL = '/api/pro-mock/benchmark/blocks/pipeline'
export const PIPELINE_MOVE_API_URL = '/api/pro-mock/benchmark/blocks/pipeline/move'

export const pipelineBoardContract: Omit<BlockContract, 'type'> = {
  protocol: 1,
  formItem: false,
  name: '销售管道看板',
  description: '宿主自定义 Block：看板阶段列、卡片按钮与拖拽移动、悲观写回滚、服务端错误提示与外部 reload',
  propsSchema: {
    type: 'object',
    additionalProperties: true,
    properties: {
      sourceUrl: { type: 'string', description: '看板数据拉取地址' },
      moveUrl: { type: 'string', description: '卡片移动提交地址' },
    },
  },
  actions: {
    reload: { label: '重新拉取看板数据' },
  },
}

export { PipelineBoardBlock }
