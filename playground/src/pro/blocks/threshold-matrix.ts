import type { BlockContract } from '@maxid-open/vamis/blocks'
import ThresholdMatrixBlock from './ThresholdMatrixBlock.vue'

export interface ThresholdRow {
  id: string
  label: string
  min: number
  max: number
}

export const THRESHOLD_DEFAULT_ROWS: ThresholdRow[] = [
  { id: 't1', label: 'CPU 使用率', min: 0, max: 80 },
  { id: 't2', label: '内存使用率', min: 0, max: 85 },
]

export const THRESHOLD_SAVE_API_URL = '/api/pro-mock/benchmark/blocks/thresholds'

export const thresholdMatrixContract: Omit<BlockContract, 'type'> = {
  protocol: 1,
  formItem: true,
  name: '监控告警阈值矩阵',
  description: '宿主自定义表单项 Block：数组行增删、行内 max 编辑、required 校验、change 事件与外部动作控制',
  propsSchema: {
    type: 'object',
    additionalProperties: true,
    properties: {
      max: { type: 'number', description: '单行 max 上限' },
      unit: { type: 'string', description: '阈值单位' },
    },
  },
  events: {
    change: { label: '阈值数组变化' },
  },
  actions: {
    setValue: { label: '设置阈值数组', argsSchema: { type: 'object' } },
    resetThresholds: { label: '重置为默认两行阈值' },
  },
}

export { ThresholdMatrixBlock }
