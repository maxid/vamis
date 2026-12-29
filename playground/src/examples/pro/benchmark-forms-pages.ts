/** 表单场景对标纯 Schema 配方：/form-basic、/form-step、/form-advanced、/form-validation。 */

import {
  BENCHMARK_COMPETITOR_URLS as URLS,
  SELF_CHECK_MODES as MODES,
  buildBenchmarkPage,
  buildBenchmarkSelfCheckCard,
  type SchemaRec,
} from './benchmark-shared'

export function buildFormBasicPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.formBasic.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 基础表单（preview.pro.ant.design/form/basic-form）',
        competitorUrl: URLS.antProForms,
        mode: MODES.native,
        verified: '分栏栅格 grid 与 group 横排、fieldset 分组、input-group 组合输入、input-date-range 日期范围、select 静态选项、tree-select 远程部门树数据源、显式 api 提交与失败保留输入。',
        gaps: '跨字段公式编辑器与高级校验管道未内聚为 pro-* 模板，归 C-B1 表单模板内聚候选缺口。',
      }),
      {
        type: 'form',
        name: 'benchmarkBasicForm',
        className: 'benchmark-basic-form',
        wrapWithPanel: false,
        mode: 'normal',
        data: { kind: 'standard', category: 'compute', channel: 'web' },
        api: { method: 'post', url: '/api/pro-mock/benchmark/form-submit', dataType: 'json' },
        body: [
          {
            type: 'fieldset',
            title: 'ProDemo.formBasic.baseGroup',
            body: [
              {
                type: 'grid',
                columns: [
                  { body: [{ type: 'input-text', name: 'projectName', label: 'ProDemo.field.projectName', required: true, minLength: 2 }] },
                  { body: [{ type: 'input-text', name: 'projectCode', label: 'ProDemo.field.projectCode', placeholder: '选填，留空由服务端生成' }] },
                ],
              },
              {
                type: 'group',
                label: 'ProDemo.formBasic.ownerGroup',
                body: [
                  { type: 'input-text', name: 'ownerName', label: 'ProDemo.field.ownerName', columnRatio: 6 },
                  { type: 'select', name: 'kind', label: 'ProDemo.field.bizKind', columnRatio: 6, options: [
                    { label: '标准业务', value: 'standard' },
                    { label: '内部业务', value: 'internal' },
                  ] },
                ],
              },
            ],
          },
          {
            type: 'fieldset',
            title: 'ProDemo.formBasic.extendGroup',
            body: [
              {
                type: 'input-group',
                label: 'ProDemo.field.domainGroup',
                body: [
                  { type: 'input-text', name: 'subDomain', label: false, placeholder: 'tenant' },
                  { type: 'select', name: 'suffix', label: false, options: [
                    { label: '.vamis.cloud', value: 'cloud' },
                    { label: '.vamis.net', value: 'net' },
                  ] },
                ],
              },
              { type: 'input-date-range', name: 'dateRange', label: 'ProDemo.field.dateRange', format: 'YYYY-MM-DD', valueFormat: 'YYYY-MM-DD' },
              { type: 'select', name: 'category', label: 'ProDemo.field.category', options: [
                { label: '计算设备', value: 'compute' },
                { label: '网络设备', value: 'network' },
                { label: '存储设备', value: 'storage' },
              ] },
              { type: 'tree-select', name: 'deptId', label: 'ProDemo.field.dept', source: '/api/pro-mock/benchmark/depts', labelField: 'label', valueField: 'value' },
              { type: 'input-text', name: 'remark', label: 'ProDemo.field.remark', placeholder: '失败场景下输入内容原样保留' },
              { type: 'submit', label: 'ProDemo.action.submitSave', level: 'primary', className: 'form-basic-submit' },
            ],
          },
        ],
      },
    ],
    { className: 'pro-page-form-basic' },
  )
}

export function buildFormStepPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.formStep.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 分步表单（preview.pro.ant.design/form/step-form）',
        competitorUrl: URLS.antProSteps,
        mode: MODES.native,
        verified: '原生 wizard 三步分步、当前步 required 校验拦截、跨步数据域合并且保持、第三步 property/tpl 摘要回填前两步值、wizard.api 最终提交生成业务单号。',
        gaps: '分步草稿跨页持久化与服务器断点续填未内聚，列入后续表单模式内聚缺口。',
      }),
      {
        type: 'wizard',
        name: 'benchmarkStepWizard',
        className: 'benchmark-step-wizard',
        wrapWithPanel: false,
        actionNextLabel: '下一步',
        actionFinishLabel: '提交创建',
        api: { method: 'post', url: '/api/pro-mock/benchmark/wizard-submit', dataType: 'json' },
        steps: [
          {
            title: '基础信息',
            body: [
              { type: 'input-text', name: 'applyTitle', label: '申请主题', required: true },
              { type: 'input-text', name: 'applicant', label: '申请人', required: true },
              { type: 'input-number', name: 'budget', label: '预算金额' },
            ],
          },
          {
            title: '明细规则',
            body: [
              { type: 'input-text', name: 'ruleName', label: '规则名称', required: true },
              { type: 'select', name: 'ruleLevel', label: '规则等级', options: [
                { label: '普通', value: 'normal' },
                { label: '紧急', value: 'urgent' },
              ] },
            ],
          },
          {
            title: '确认信息',
            body: [
              { type: 'tpl', className: 'step-summary-tpl', tpl: '确认申请：${applyTitle} / 申请人 ${applicant} / 规则 ${ruleName}（${ruleLevel}）' },
              { type: 'property', mode: 'table', column: 1, items: [
                { label: '申请主题', content: '${applyTitle}' },
                { label: '申请人', content: '${applicant}' },
                { label: '预算金额', content: '${budget}' },
                { label: '规则名称', content: '${ruleName}' },
              ] },
              {
                type: 'container',
                className: 'benchmark-wizard-result',
                visibleOn: 'orderNo',
                body: [
                  { type: 'alert', level: 'success', body: '分步单据已提交成功（演示数据）' },
                  { type: 'tpl', className: 'wizard-order-no', tpl: '生成单号：${orderNo}' },
                  { type: 'button', actionType: 'url', url: '/detail-advanced/${orderNo}', label: '查看单据详情', level: 'primary' },
                ],
              },
            ],
          },
        ],
      },
    ],
    { className: 'pro-page-form-step' },
  )
}

export function buildFormAdvancedPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.formAdvanced.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 高级表单（preview.pro.ant.design/form/advanced-form）',
        competitorUrl: URLS.antProAdvanced,
        mode: MODES.native,
        verified: '主从明细 input-table 行增删与列内输入、kind 驱动 visibleOn/requiredOn/disabledOn 条件联动、staticPreview 开关驱动 staticOn 查看态切换、WRITE-01 业务失败保留全部主从输入、恢复后成功提交。',
        gaps: '富文本重型编辑器与分栏单据头尾固定条未内聚进本配方（富文本由独立渲染器与专项测试承载）。',
      }),
      {
        type: 'form',
        name: 'benchmarkAdvancedForm',
        className: 'benchmark-advanced-form',
        wrapWithPanel: false,
        mode: 'normal',
        data: {
          kind: 'standard',
          staticPreview: false,
          urgentFlag: false,
          lines: [{ itemName: '边缘计算节点基础件', qty: 2, price: 100 }],
        },
        api: { method: 'post', url: '/api/pro-mock/benchmark/form-submit', dataType: 'json' },
        body: [
          { type: 'switch', name: 'staticPreview', label: '查看态对比（开启后字段只读）' },
          {
            type: 'fieldset',
            title: '主单信息',
            body: [
              { type: 'input-text', name: 'bizTitle', label: '单据标题', required: true, staticOn: 'staticPreview === true' },
              { type: 'textarea', name: 'specSummary', label: '规格摘要', staticOn: 'staticPreview === true' },
              { type: 'select', name: 'kind', label: '单据类型', options: [
                { label: '标准单据', value: 'standard' },
                { label: '企业加急', value: 'enterprise' },
              ] },
              {
                type: 'input-text',
                name: 'urgentReason',
                label: '加急原因',
                className: 'urgent-reason-field',
                visibleOn: "kind === 'enterprise'",
                requiredOn: "kind === 'enterprise'",
              },
              { type: 'input-text', name: 'reviewNote', label: '加急审核备注', disabledOn: "kind !== 'enterprise'" },
              { type: 'textarea', name: 'remark', label: '单据备注' },
            ],
          },
          {
            type: 'input-table',
            name: 'lines',
            label: '明细行',
            needConfirm: false,
            addable: true,
            removable: true,
            addBtnLabel: '添加明细行',
            columns: [
              { type: 'input-text', name: 'itemName', label: '物料名称', required: true },
              { type: 'input-number', name: 'qty', label: '数量' },
              { type: 'input-number', name: 'price', label: '单价' },
            ],
          },
          { type: 'submit', label: '保存主从单据', level: 'primary', className: 'form-advanced-submit' },
        ],
      },
    ],
    { className: 'pro-page-form-advanced' },
  )
}

export function buildFormValidationPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.formValidation.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'RuoYi 表单校验与复杂表单（doc.ruoyi.vip 表单章节）',
        competitorUrl: URLS.ruoyiDoc,
        mode: MODES.native,
        verified: '长表单分组占位、底部必填项留空拦截且 0 提交请求、input-date valueFormat 格式化提交、input-tag joinValues=false 字符串数组提交。',
        gaps: '纯 JSON Schema 不支持函数型 pipeIn/pipeOut（底座函数转换仅宿主代码可用），本页以 valueFormat 与显式 api.data 映射替代；长表单聚焦滚动定位由底座 C 项补齐。',
      }),
      {
        type: 'form',
        name: 'benchmarkValidationForm',
        className: 'benchmark-validation-form',
        wrapWithPanel: false,
        mode: 'normal',
        data: {
          bizDate: '2026-12-29',
          tags: ['vamis', 'pro'],
          codePrefix: 'BENCH',
        },
        api: {
          method: 'post',
          url: '/api/pro-mock/benchmark/form-submit',
          dataType: 'json',
          data: {
            bottomRequired: '${bottomRequired}',
            tags: '${tags}',
            bizDate: '${bizDate}',
            codeText: '${codePrefix}-${bottomRequired}',
            filler: '${filler0}',
          },
        },
        body: [
          {
            type: 'fieldset',
            title: '分组一：基础占位字段',
            body: [
              { type: 'input-text', name: 'filler0', label: '占位字段一' },
              { type: 'input-date', name: 'bizDate', label: '业务日期（valueFormat 格式化）', format: 'YYYY-MM-DD', valueFormat: 'YYYY-MM-DD' },
              { type: 'input-tag', name: 'tags', label: '标签数组（joinValues=false）', joinValues: false, extractValue: true },
            ],
          },
          ...[1, 2, 3].map((n) => ({
            type: 'fieldset',
            title: `分组 ${n + 1}：长表单间隔区`,
            body: [
              { type: 'input-text', name: `filler${n}`, label: `占位字段 ${n + 1}（将底部字段推远）` },
              { type: 'input-text', name: `codePrefix${n}`, label: `编码段 ${n + 1}` },
            ],
          })),
          {
            type: 'input-text',
            name: 'bottomRequired',
            label: '底部必错字段',
            className: 'bottom-required-field',
            required: true,
            validationErrors: { isRequired: '底部必填项不能为空', required: '底部必填项不能为空' },
          },
          { type: 'submit', label: '校验并提交', level: 'primary', className: 'form-validation-submit' },
        ],
      },
    ],
    { className: 'pro-page-form-validation' },
  )
}
