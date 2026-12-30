import { collectBlockRenderers, type BlockEditorSource } from '@maxid-open/vamis-editor'
import { workflowCanvasBlock } from './workflow-canvas'
import { gisMapBlock } from './gis-map'
import { videoWallBlock } from './video-wall'

export const demoBlockSources: BlockEditorSource[] = [
  { contract: workflowCanvasBlock.contract, renderer: workflowCanvasBlock.renderer, group: '自定义积木' },
  { contract: gisMapBlock.contract, renderer: gisMapBlock.renderer, group: '自定义积木' },
  { contract: videoWallBlock.contract, renderer: videoWallBlock.renderer, group: '自定义积木' },
]

export const demoBlockRenderers = collectBlockRenderers(demoBlockSources)

export { workflowCanvasBlock, gisMapBlock, videoWallBlock }
