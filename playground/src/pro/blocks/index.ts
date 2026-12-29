import { defineVamisBlock } from '@maxid-open/vamis/blocks'
import {
  ThresholdMatrixBlock,
  thresholdMatrixContract,
  type ThresholdRow,
} from './threshold-matrix'
import {
  PipelineBoardBlock,
  pipelineBoardContract,
  type PipelineCard,
  type PipelineStage,
} from './pipeline-board'

export * from './threshold-matrix'
export * from './pipeline-board'

export const thresholdMatrixBlock = defineVamisBlock({
  type: 'demo-threshold-matrix',
  component: ThresholdMatrixBlock,
  contract: thresholdMatrixContract,
})

export const pipelineBoardBlock = defineVamisBlock({
  type: 'demo-pipeline-board',
  component: PipelineBoardBlock,
  contract: pipelineBoardContract,
})

export const proDemoBlockRenderers = {
  'demo-threshold-matrix': thresholdMatrixBlock.renderer,
  'demo-pipeline-board': pipelineBoardBlock.renderer,
}
