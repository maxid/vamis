/** /blocks-lab 宿主自定义 Block 演示页纯 Schema 配方（Block 组件由 Wave 2 注册实现）。 */

import {
  BENCHMARK_COMPETITOR_URLS as URLS,
  SELF_CHECK_MODES as MODES,
  buildBenchmarkPage,
  buildBenchmarkSelfCheckCard,
  type SchemaRec,
} from './benchmark-shared'

export const PIPELINE_SOURCE_URL = '/api/pro-mock/benchmark/blocks/pipeline'
export const PIPELINE_MOVE_URL = '/api/pro-mock/benchmark/blocks/pipeline/move'
export const THRESHOLD_SAVE_URL = '/api/pro-mock/benchmark/blocks/thresholds'

export const THRESHOLD_DEFAULT_ROWS = [
  { id: 't1', label: 'CPU 使用率', min: 0, max: 80 },
  { id: 't2', label: '内存使用率', min: 0, max: 85 },
]

/**
 * 外部阈值动作按钮（独立导出便于 Wave 2 按 useBlockActions 分发协议微调自定义 actionType）。
 * 注意：内置 setValue 带 target 时，core applySetValue 最终调用目标 scoped 组件的 setData({ value })。
 */
export function buildThresholdExternalActionButtons(): SchemaRec {
  return {
    type: 'button-group',
    className: 'threshold-external-actions mb-3',
    buttons: [
      {
        type: 'button',
        label: '外部设为高阈值',
        actionType: 'setValue',
        target: 'thresholdMatrix',
        args: {
          value: [{ id: 'ext1', label: '外部阈值', min: 10, max: 95 }],
        },
      },
      {
        type: 'button',
        label: '外部重置阈值',
        actionType: 'resetThresholds',
        target: 'thresholdMatrix',
      },
    ],
  }
}

export function buildBlocksLabPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.blocksLab.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Refine 自定义表单控件扩展（https://refine.dev/docs/）',
        competitorUrl: URLS.refineDoc,
        mode: MODES.block,
        verified: '阈值矩阵 demo-threshold-matrix 以 name=thresholds 接入外层 Form 数据收集（valueApi/useBlockValue），支持行编辑、增删、change 事件与外部 setValue/resetThresholds 动作、阈值提交接口写库；销售管道 demo-pipeline-board 从 props.sourceUrl 拉看板、props.moveUrl 悲观写移动（成功才更新，失败保留原阶段并展示服务端 msg），同时支持卡片按钮移动与刷新动作。',
        gaps: '两个块均为宿主自定义 Block（自定义 Block（宿主扩展）承载），非 pro-* 包内聚组件。',
      }),
      {
        type: 'fieldset',
        title: '阈值矩阵 Block（demo-threshold-matrix）',
        body: [
          {
            type: 'form',
            name: 'thresholdForm',
            className: 'threshold-form',
            wrapWithPanel: false,
            mode: 'normal',
            data: { thresholds: THRESHOLD_DEFAULT_ROWS },
            api: {
              method: 'post',
              url: THRESHOLD_SAVE_URL,
              dataType: 'json',
              data: { thresholds: '${thresholds}' },
            },
            body: [
              {
                type: 'demo-threshold-matrix',
                id: 'thresholdMatrix',
                name: 'thresholds',
                label: '监控告警阈值规则',
                required: true,
                maxItems: 5,
                props: { max: 100, unit: '%' },
              },
              { type: 'tpl', className: 'threshold-summary block mb-3', tpl: '当前阈值条数：${thresholds.length}；首条上限：${thresholds[0].max}' },
              { type: 'submit', label: '保存阈值配置', level: 'primary', className: 'threshold-submit-btn' },
            ],
          },
          buildThresholdExternalActionButtons(),
        ],
      },
      {
        type: 'fieldset',
        title: '销售管道看板 Block（demo-pipeline-board）',
        body: [
          { type: 'button', label: '刷新管道看板', actionType: 'reload', target: 'pipelineBoard', size: 'sm', className: 'pipeline-reload-btn' },
          {
            type: 'demo-pipeline-board',
            id: 'pipelineBoard',
            name: 'pipelineBoard',
            label: '销售管道看板',
            props: {
              sourceUrl: PIPELINE_SOURCE_URL,
              moveUrl: PIPELINE_MOVE_URL,
            },
          },
        ],
      },
    ],
    { className: 'pro-page-blocks-lab' },
  )
}
