/** 详情、结果流与权限显隐对标纯 Schema 配方。 */

import {
  compileAccessExpr,
  compileNodeAccessInSchema,
  projectAdminMenuTree,
} from '@maxid-open/vamis-pro'
import {
  BENCHMARK_COMPETITOR_URLS as URLS,
  SELF_CHECK_MODES as MODES,
  buildBenchmarkPage,
  buildBenchmarkSelfCheckCard,
  buildJumpButton,
  buildFieldSelect,
  type SchemaRec,
} from './benchmark-shared'

export function buildDetailBasicPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.detailBasic.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 基础详情页（preview.pro.ant.design/profile/basic）',
        competitorUrl: URLS.antProDetail,
        mode: MODES.native,
        verified: 'service 拉取单据详情数据域、property mode=table 多列与 span 跨列、mapping map 状态字典、steps 流程进度、table 明细行与合计 tpl、页头返回列表按钮路由跳转。',
        gaps: '详情页打印样式模板与电子签章未内聚为详情专用模板（C-DETAIL 候选）。',
      }),
      {
        type: 'service',
        name: 'DetailBasicService',
        api: { method: 'get', url: "/api/pro-mock/benchmark/orders-detail?orderNo=${query.orderNo || 'PO-2026-0001'}" },
        body: [
          {
            type: 'container',
            wrapperBody: false,
            className: 'detail-header-actions vamis-pro-toolbar',
            body: [
              buildJumpButton('返回订单列表', '/orders', { className: 'detail-back-orders-btn' }),
              { type: 'button', label: '审核详情', actionType: 'dialog', size: 'sm', dialog: { title: '单据审核摘要', body: [{ type: 'tpl', tpl: '单据 ${orderNo} 当前状态：${statusLabel}' }] } },
              { type: 'button', label: '打印单据', actionType: 'toast', msg: '打印预览已生成（演示提示，不唤起系统打印）', size: 'sm' },
            ],
          },
          { type: 'property', mode: 'table', column: 3, title: '单据基础信息', items: [
            { label: '单据编号', content: '${orderNo}' },
            { label: '客户名称', content: '${customer}', span: 2 },
            { label: '负责人', content: '${owner}' },
            { label: '单据金额', content: '${amount} 元' },
            { label: '状态', content: [{ type: 'mapping', name: 'status', map: { pending: '待审核', processing: '履约中', finished: '已完成' } }] },
            { label: '备注说明', content: '${remark}', span: 3 },
          ] },
          { type: 'steps', className: 'detail-basic-steps', steps: [
            { title: '提交申请', description: '单据创建' },
            { title: '业务处理中', description: '履约执行' },
            { title: '完成归档', description: '流程结束' },
          ], value: '${statusStep}' },
          { type: 'property', mode: 'table', column: 1, title: '履约明细行', items: [
            { label: '明细清单', content: [{ type: 'table', data: '${lines}', columns: [
              { name: 'lineNo', label: '行号' },
              { name: 'name', label: '物料名称' },
              { name: 'qty', label: '数量' },
              { name: 'price', label: '单价' },
              { name: 'total', label: '小计' },
            ] }] },
            { label: '汇总金额', content: '合计金额 ${lineSummary} 元' },
          ] },
        ],
      },
    ],
    { className: 'pro-page-detail-basic' },
  )
}

export function buildDetailAdvancedPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.detailAdvanced.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 高级详情页（preview.pro.ant.design/profile/advanced）',
        competitorUrl: URLS.antProDetail,
        mode: MODES.native,
        verified: '参数路由 /detail-advanced/:orderNo 深链直达（params.orderNo 由 App extra-data 注入）；Tabs 默认 mountOnEnter 懒挂载使未激活 Tab 的 service 不发请求；切到「操作日志」才拉 audit-logs 渲染 timeline（time/title/detail），切到「关联明细」挂载 CRUD。',
        gaps: '详情页跨 Tab 批量审核操作未内聚；关联明细由 CRUD 分页展示。',
      }),
      { type: 'tpl', className: 'detail-order-param', tpl: '当前路由参数单号：${params.orderNo}' },
      {
        type: 'service',
        name: 'DetailAdvancedHeaderService',
        api: '/api/pro-mock/benchmark/orders-detail?orderNo=${params.orderNo}',
        body: [
          { type: 'tpl', className: 'detail-summary-order-no', tpl: '单据摘要：${orderNo}（客户：${customer}，状态：${statusLabel}）' },
          {
            type: 'tabs',
            className: 'detail-advanced-tabs',
            mountOnEnter: true,
            tabs: [
              {
                title: '基本信息',
                body: [
                  { type: 'property', mode: 'table', column: 2, items: [
                    { label: '单据编号', content: '${orderNo}' },
                    { label: '单据标题', content: '${title}' },
                    { label: '客户名称', content: '${customer}' },
                    { label: '负责人', content: '${owner}' },
                    { label: '单据金额', content: '${amount} 元' },
                    { label: '创建时间', content: '${createdAt}' },
                  ] },
                ],
              },
              {
                title: '操作日志',
                body: [
                  {
                    type: 'service',
                    name: 'DetailAuditLogsService',
                    className: 'detail-audit-service',
                    api: '/api/pro-mock/benchmark/audit-logs?orderNo=${params.orderNo}',
                    body: [
                      { type: 'timeline', className: 'detail-audit-timeline', source: '${logs}' },
                    ],
                  },
                ],
              },
              {
                title: '关联明细',
                body: [
                  {
                    type: 'crud',
                    name: 'DetailRelatedCrud',
                    className: 'detail-related-crud',
                    api: '/api/pro-mock/benchmark/related-items',
                    perPage: 5,
                    columns: [
                      { name: 'code', label: '资产编码' },
                      { name: 'title', label: '资产名称' },
                      { name: 'amount', label: '金额' },
                      { name: 'deptId', label: '部门' },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    { className: 'pro-page-detail-advanced' },
  )
}

export function buildResultFlowPage(): SchemaRec {
  return buildBenchmarkPage(
    'ProDemo.resultFlow.title',
    [
      buildBenchmarkSelfCheckCard({
        competitorName: 'Ant Design Pro 结果页成功/失败（preview.pro.ant.design/result/success）',
        competitorUrl: URLS.antProResult,
        mode: MODES.recipe,
        verified: '同一 Form 提交导入接口返回 resultType=success/fail 结果数据合并进表单数据域；成功面板展示任务号 taskNo 与 property 摘要及「查看列表」「继续导入」；失败面板展示失败原因列表且原输入保留，改参数重试成功出现新任务号。',
        gaps: '结果页视觉模板（大图标 + 编号 + 步骤建议）尚为宿主组合，未内聚为 pro-result 组件（C-RESULT 缺口）。',
      }),
      {
        type: 'form',
        name: 'benchmarkImportForm',
        className: 'benchmark-import-form',
        wrapWithPanel: false,
        mode: 'normal',
        resetAfterSubmit: false,
        data: { fileName: 'assets-2026.csv', rowCount: 120, importResult: 'success' },
        api: {
          method: 'post',
          url: '/api/pro-mock/benchmark/import',
          dataType: 'json',
          data: { fileName: '${fileName}', rowCount: '${rowCount}', importResult: '${importResult}' },
        },
        body: [
          { type: 'input-text', name: 'fileName', label: '导入文件名', required: true },
          { type: 'input-number', name: 'rowCount', label: '导入行数' },
          buildFieldSelect('importResult', '模拟导入结果', [
            { label: '模拟成功结果', value: 'success' },
            { label: '模拟部分失败结果', value: 'fail' },
          ]),
          { type: 'submit', label: '提交导入', level: 'primary', className: 'import-submit-btn' },
          {
            type: 'container',
            className: 'import-success-result',
            visibleOn: "resultType === 'success'",
            body: [
              { type: 'alert', level: 'success', body: '导入任务执行成功，全部记录已入库。' },
              { type: 'tpl', className: 'import-task-no', tpl: '导入任务号：${taskNo}' },
              { type: 'property', mode: 'table', column: 2, items: [
                { label: '导入文件', content: '${fileName}' },
                { label: '处理结果', content: '${successSummary}' },
              ] },
              { type: 'button', label: '查看资产列表', actionType: 'url', url: '/crud-general', level: 'primary', size: 'sm' },
              { type: 'button', label: '继续导入', actionType: 'setValue', args: { resultType: '', taskNo: '' }, size: 'sm' },
            ],
          },
          {
            type: 'container',
            className: 'import-fail-result',
            visibleOn: "resultType === 'fail'",
            body: [
              { type: 'alert', level: 'error', body: '导入任务存在失败行（演示失败结果页）' },
              { type: 'tpl', className: 'import-error-summary', tpl: '失败原因：${errorSummary}' },
              { type: 'tpl', className: 'import-fail-file', tpl: '保留的文件名输入：${fileName}' },
              { type: 'tpl', body: '请修改模拟结果或文件名后再次点击上方「提交导入」重试（草稿未丢失）。' },
            ],
          },
        ],
      },
    ],
    { className: 'pro-page-result-flow' },
  )
}

function buildSimAccessSubjectSyncEvent(): SchemaRec {
  return {
    onEvent: {
      change: {
        actions: [
          {
            actionType: 'setValue',
            args: {
              simAccessSubject: {
                userId: '${simUserId}',
                roles: '${SPLIT(simRole, ",")}',
                codes: "${COMPACT(SPLIT(simCodeOrderEdit === 'yes' ? 'order:edit' : '', ','))}",
              },
            },
          },
        ],
      },
    },
  }
}

export function buildAccessLabPage(): SchemaRec {
  const proRules = {
    adminRole: { roles: { any: ['admin'] } },
    orderEditCode: { codes: { all: ['order:edit'] } },
  }
  const declarativeRaw: SchemaRec = {
    type: 'container',
    wrapperBody: false,
    className: 'pro-access-declarative-lab contents',
    body: [
      { type: 'fieldset', title: 'ProDemo.accessPro.labTitle', body: [
      { type: 'alert', level: 'info', body: 'ProDemo.accessPro.labIntro' },
      {
        type: 'grid',
        columns: [
          {
            body: [
              { type: 'alert', level: 'info', body: '声明版① 角色判权（roles.any: admin）' },
              {
                type: 'button',
                label: '声明版-仅 admin 可见',
                className: 'acl-pro-role-visible-btn',
                level: 'primary',
                size: 'sm',
                access: 'adminRole',
                accessOnDeny: 'hide',
              },
              {
                type: 'button',
                label: '声明版-角色禁用',
                className: 'acl-pro-role-disable-btn',
                size: 'sm',
                access: 'adminRole',
                accessOnDeny: 'disable',
              },
            ],
          },
          {
            body: [
              { type: 'alert', level: 'info', body: '声明版② 权限码判权（codes.all: order:edit）' },
              {
                type: 'button',
                label: '声明版-权限码编辑',
                className: 'acl-pro-code-edit-btn',
                level: 'primary',
                size: 'sm',
                access: 'orderEditCode',
                accessOnDeny: 'disable',
              },
              {
                type: 'button',
                label: '声明版-权限码隐藏按钮',
                className: 'acl-pro-code-hide-btn',
                size: 'sm',
                access: { codes: { all: ['order:edit'] } },
                accessOnDeny: 'hide',
              },
            ],
          },
        ],
      },
      {
        type: 'fieldset',
        title: '声明版③ 行级 accessExpr 判权（ownerId == simAccessSubject.userId）',
        body: [
          {
            type: 'table',
            className: 'acl-pro-row-table',
            data: [
              { id: 'acl-pro-r1', docNo: 'SIM-P1', ownerId: 'u-001', amount: 880 },
              { id: 'acl-pro-r2', docNo: 'SIM-P2', ownerId: 'u-999', amount: 1600 },
            ],
            columns: [
              { name: 'docNo', label: '单据号' },
              { name: 'ownerId', label: '归属人' },
              {
                type: 'operation',
                label: '行操作',
                buttons: [
                  {
                    type: 'button',
                    label: '声明版-编辑行',
                    size: 'sm',
                    level: 'link',
                    actionType: 'toast',
                    msg: '声明版打开行编辑',
                    className: 'acl-pro-row-edit-btn',
                    accessExpr: 'ownerId == simAccessSubject.userId',
                    accessOnDeny: 'disable',
                  },
                ],
              },
              { name: 'proHint', type: 'tpl', label: '声明版判权说明', tpl: "${ownerId == simAccessSubject.userId ? '声明版：本人单据可编辑' : '声明版：非本人单据只读'}" },
            ],
          },
        ],
      },
      {
        type: 'property',
        mode: 'table',
        column: 1,
        className: 'acl-pro-compiled-proof',
        items: [
          { label: '角色规则编译表达式', content: compileAccessExpr('adminRole', 'simAccessSubject', { rules: proRules }) },
          { label: '当前共享主体 userId / roles', content: '${simAccessSubject.userId} / ${simAccessSubject.roles}' },
        ],
      },
      ] },
    ],
  }
  const declarativeSection = compileNodeAccessInSchema(declarativeRaw, {
    rules: proRules,
    subjectVar: 'simAccessSubject',
    defaultOnDeny: 'hide',
  })
  const selfCheck = buildBenchmarkSelfCheckCard({
    competitorName: 'RuoYi 按钮级权限与角色指令（doc.ruoyi.vip 权限章节）',
    competitorUrl: URLS.ruoyiDoc,
    mode: MODES.recipe,
    verified: '身份模拟器不包 Form：非表单表单项直写页面数据域（page.data 初值），兄弟节点实时响应；三列分别演示角色显隐/禁用、权限码判权、表格行作用域 ownerId 与外层 simUserId 比较（行级优先读行字段、外层字段沿数据链解析），切换 simUserId 两行按钮状态互换。【D-B3 增量补充】本页底部新增 ProAccess 声明式对照区（.pro-access-declarative-lab）：角色/权限码/accessExpr 只写一份 ProAccess 规则，由 vamis-pro 包根纯函数 compileNodeAccessInSchema / compileAccessExpr 编译投影为原生 visibleOn/disabledOn（subjectVar=simAccessSubject），声明区编译与规则投影由 vamis-pro 包根纯函数与 pro-admin 壳契约驱动，并与原手写模拟器共享同一数据域变量。',
    gaps: '页内模拟器仍以原生数据域表达式为运行时载体（保证 Line A 纯原生 Schema 独立可跑）；整壳级菜单/当前路由/按钮三处判权、在途请求中止与权限缓存分区已由 pro-admin access 内聚接管（见 D-B3 整壳复测证据），不再依赖宿主权限 watch 胶水。',
  })
  return buildBenchmarkPage(
    'ProDemo.accessLab.title',
    [
      {
        type: 'fieldset',
        title: '身份模拟器（非 Form 包裹，直写页面数据域）',
        body: [
          {
            type: 'group',
            body: [
              { ...buildFieldSelect('simRole', '模拟全局角色', [
                { label: 'admin（管理员）', value: 'admin' },
                { label: 'manager（主管）', value: 'manager' },
                { label: 'viewer（访客）', value: 'viewer' },
              ], { columnRatio: 4 }), ...buildSimAccessSubjectSyncEvent() },
              { ...buildFieldSelect('simCodeOrderEdit', '模拟权限码 order:edit', [
                { label: '具备权限码（yes）', value: 'yes' },
                { label: '无权限码（no）', value: 'no' },
              ], { columnRatio: 4 }), ...buildSimAccessSubjectSyncEvent() },
              { type: 'input-text', name: 'simUserId', label: '模拟当前用户 ID', columnRatio: 4, ...buildSimAccessSubjectSyncEvent() },
            ],
          },
        ],
      },
      {
        type: 'grid',
        gap: 'md',
        columns: [
          {
            body: [{
              type: 'panel',
              title: '① 全局角色判权',
              body: [
                { type: 'button', label: '仅 admin 可见按钮', level: 'primary', size: 'sm', visibleOn: "simRole === 'admin'", className: 'acl-admin-only-btn' },
                { type: 'button', label: '角色控制禁用按钮', size: 'sm', disabledOn: "simRole !== 'admin'", className: 'acl-role-disabled-btn' },
              ],
            }],
          },
          {
            body: [{
              type: 'panel',
              title: '② 权限码判权（order:edit）',
              body: [
                {
                  type: 'container',
                  wrapperBody: false,
                  className: 'flex items-center gap-2 flex-wrap',
                  body: [
                    { type: 'button', label: '权限码控制编辑按钮', level: 'primary', size: 'sm', disabledOn: "simCodeOrderEdit !== 'yes'", className: 'acl-code-edit-btn' },
                    { type: 'tpl', tpl: "权限码状态：${simCodeOrderEdit === 'yes' ? '已授权 order:edit' : '未授权 order:edit'}", className: 'acl-code-state' },
                  ],
                },
              ],
            }],
          },
          {
            body: [{
              type: 'panel',
              title: '③ 行级 ownerId 判权',
              body: [
                {
                  type: 'table',
                  className: 'acl-row-table',
                  data: [
                    { id: 'acl-r1', docNo: 'DOC-MINE', ownerId: 'u-001', amount: 1200 },
                    { id: 'acl-r2', docNo: 'DOC-OTHER', ownerId: 'u-999', amount: 2600 },
                  ],
                  columns: [
                    { name: 'docNo', label: '单据号' },
                    { name: 'ownerId', label: '归属人' },
                    {
                      type: 'operation',
                      label: '行操作',
                      buttons: [
                        {
                          type: 'button',
                          label: '编辑单据',
                          size: 'sm',
                          level: 'link',
                          actionType: 'toast',
                          msg: '打开单据编辑',
                          disabledOn: 'ownerId != simUserId',
                          className: 'acl-row-edit-btn',
                        },
                      ],
                    },
                    { name: 'aclHint', type: 'tpl', label: '判权说明', tpl: "${ownerId == simUserId ? '本人单据可编辑' : '他人单据只读'}", width: 130 },
                  ],
                },
              ],
            }],
          },
        ],
      },
      declarativeSection,
      selfCheck,
    ],
    {
      className: 'pro-page-access-lab',
      data: {
        simRole: 'admin',
        simCodeOrderEdit: 'yes',
        simUserId: 'u-001',
        simAccessSubject: { userId: 'u-001', roles: ['admin'], codes: ['order:edit'] },
      },
    },
  )
}

export function buildRestrictedDemoPage(role: 'admin' | 'viewer'): SchemaRec {
  const allowed = role === 'admin'
  return buildBenchmarkPage(
    'ProDemo.restricted.title',
    [
      { type: 'alert', level: allowed ? 'success' : 'error', body: allowed ? '当前角色为 admin，允许访问该受限业务页面（菜单可见、内容按角色切换）。' : '403 无权访问该受限页面：菜单项对 viewer 仍可见，进入后展示 403 拦截内容。' },
      {
        type: 'panel',
        title: false,
        body: [
          { type: 'tpl', className: 'restricted-page-code mb-3', tpl: allowed ? 'RESTRICTED_OK role=admin' : '403 Forbidden（menu-visible-403 演示）' },
          buildJumpButton('返回菜单显隐说明', '/menu-visibility', { size: 'sm' }),
        ],
      },
    ],
    { className: `pro-demo-restricted-403 ${allowed ? 'is-admin-allowed' : 'is-forbidden-403'}`.trim() },
  )
}

function buildProjectionSampleMenus(hideChildrenInMenu: boolean): Array<Record<string, unknown>> {
  return [
    {
      label: '扁平化示例目录',
      flatMenu: true,
      url: '/menu-proj-flat-group',
      children: [
        { label: '扁平提升子项甲', url: '/menu-vis-open' },
        { label: '扁平提升子项乙', url: '/detail-param/demo-42', hideInBreadcrumb: true },
      ],
    },
    {
      label: '子级隐藏演示目录',
      url: '/menu-proj-group',
      hideChildrenInMenu,
      children: [
        { label: '目录子项-隐藏路由甲', url: '/menu-vis-hidden' },
        { label: '目录子项-直达路由乙', url: '/hidden-direct' },
      ],
    },
  ]
}

function simplifyProjectedMenus(items: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return items.map((item) => ({
    label: String(item.label ?? ''),
    url: typeof item.url === 'string' ? item.url : undefined,
    ...(item.visible !== undefined ? { visible: item.visible } : {}),
    ...(item.hideInBreadcrumb !== undefined ? { hideInBreadcrumb: item.hideInBreadcrumb } : {}),
    ...(Array.isArray(item.children) ? { children: simplifyProjectedMenus(item.children as Array<Record<string, unknown>>) } : {}),
  }))
}

function flattenMenuRows(
  items: Array<Record<string, unknown>>,
  depth = 1,
  parentPath = '',
): Array<Record<string, unknown>> {
  const rows: Array<Record<string, unknown>> = []
  for (const item of items) {
    const label = String(item.label ?? '')
    const pathLabel = parentPath ? `${parentPath} / ${label}` : label
    rows.push({
      pathLabel,
      levelText: depth === 1 ? '一级' : '二级',
      visibleText: item.visible === false ? '菜单隐藏（visible:false）' : '菜单可见',
      breadcrumbText: item.hideInBreadcrumb === true ? '面包屑隐藏标记保留' : '面包屑正常',
      url: String(item.url ?? ''),
    })
    if (Array.isArray(item.children)) {
      rows.push(...flattenMenuRows(item.children as Array<Record<string, unknown>>, depth + 1, pathLabel))
    }
  }
  return rows
}

function buildProjectionStateBlock(stateKey: 'A' | 'B', visibleOn: string, projected: Array<Record<string, unknown>>): SchemaRec {
  const simplified = simplifyProjectedMenus(projected)
  return {
    type: 'container',
    className: `menu-pro-projection-state-${stateKey.toLowerCase()}`,
    visibleOn,
    body: [
      { type: 'tpl', className: `menu-pro-state-title-${stateKey.toLowerCase()}`, tpl: `投影结果状态 ${stateKey}：hideChildrenInMenu = ${stateKey === 'A' ? 'true' : 'false'}` },
      {
        type: 'table',
        className: `menu-pro-projected-table-${stateKey.toLowerCase()}`,
        data: flattenMenuRows(projected),
        columns: [
          { name: 'pathLabel', label: '投影后菜单层级路径' },
          { name: 'levelText', label: '层级' },
          { name: 'visibleText', label: '菜单可见状态' },
          { name: 'breadcrumbText', label: '面包屑标记' },
          { name: 'url', label: '路由 URL（不受菜单隐藏影响）' },
        ],
      },
      {
        type: 'property',
        mode: 'table',
        column: 1,
        className: `menu-pro-json-summary-${stateKey.toLowerCase()}`,
        items: [
          { label: `投影树纯 JSON 摘要（状态 ${stateKey}）`, content: JSON.stringify(simplified) },
        ],
      },
    ],
  }
}

export function buildMenuVisibilityPage(): SchemaRec {
  const linkBtn = (label: string, url: string, cls: string) => buildJumpButton(label, url, { size: 'sm', className: cls })
  const rawMenusA = buildProjectionSampleMenus(true)
  const projectedA = projectAdminMenuTree(rawMenusA)
  const projectedB = projectAdminMenuTree(buildProjectionSampleMenus(false))
  const projectionSection: SchemaRec = {
    type: 'container',
    className: 'pro-menu-projection-lab',
    body: [
      { type: 'fieldset', title: 'ProDemo.accessPro.menuTitle', body: [
        { type: 'alert', level: 'info', body: 'ProDemo.accessPro.menuIntro' },
        {
          type: 'fieldset',
          title: '原始菜单声明结构摘要（hideChildrenInMenu = true 输入）',
          body: [
            {
              type: 'table',
              className: 'menu-pro-raw-table',
              data: flattenMenuRows(rawMenusA),
              columns: [
                { name: 'pathLabel', label: '原始声明层级路径' },
                { name: 'levelText', label: '层级' },
                { name: 'url', label: '路由 URL' },
              ],
            },
            {
              type: 'property',
              mode: 'table',
              column: 1,
              items: [
                { label: '原始菜单纯 JSON 摘要', content: JSON.stringify(simplifyProjectedMenus(rawMenusA)) },
              ],
            },
          ],
        },
        {
          type: 'container',
          bodyClassName: 'menu-pro-projection-actions',
          body: [
            {
              type: 'button',
              label: '声明投影-显示子级（状态B）',
              className: 'menu-pro-toggle-hide-btn menu-pro-show-children-btn',
              level: 'primary',
              size: 'sm',
              actionType: 'setValue',
              args: { menuProjHideChildren: false },
            },
            {
              type: 'button',
              label: '声明投影-隐藏子级（状态A）',
              className: 'menu-pro-hide-children-btn',
              size: 'sm',
              actionType: 'setValue',
              args: { menuProjHideChildren: true },
            },
            buildJumpButton('声明投影-直达隐藏子路由 URL', '/menu-vis-hidden', { size: 'sm', className: 'menu-pro-direct-hidden-btn' }),
          ],
        },
        buildProjectionStateBlock('A', 'menuProjHideChildren', projectedA),
        buildProjectionStateBlock('B', '!menuProjHideChildren', projectedB),
      ] },
    ],
  }
  const selfCheck = buildBenchmarkSelfCheckCard({
    competitorName: 'Vben Admin 菜单显隐与权限策略（https://doc.vben.pro 菜单与权限章节）',
    competitorUrl: URLS.vbenDoc,
    mode: MODES.recipe,
    verified: 'A 正常可见可访问（/crud-general）；B 菜单可见但进入显示 403（/restricted-demo，viewer 下菜单项仍在）；C 参数路由自动不进菜单（/detail-param/:id）与 visible:false 直达（/hidden-direct）；D 可见父分组下混合可见/隐藏子项。【D-B3 增量补充】本页底部新增 ProAccess 菜单树投影对照区（.pro-menu-projection-lab），调用 vamis-pro 包根纯函数 projectAdminMenuTree 预算投影树（flatMenu / hideChildrenInMenu / hideInBreadcrumb），与原四态矩阵共享演示壳菜单与直达 URL 语义；整壳四态 onDeny 投影由 pro-admin access 契约驱动并另行整壳复测。',
    gaps: '/reports 采用 T2 策略 A/C 混合（viewer 时 visible=false 菜单隐藏），与 B 的菜单可见策略不同——保留 /reports 原语义不动以兼容既有测试。（D-B3 补充：整壳 ProAccess onDeny=hide/forbidden/fallback 四态与 onRouteUnlisted 已由 pro-admin access 内聚支持。）',
  })
  return buildBenchmarkPage(
    'ProDemo.menuVisibility.title',
    [
      { type: 'alert', level: 'info', body: '菜单显隐四态对照矩阵：A 可见可访问 / B 菜单可见但进入 403 / C 菜单不可见但 URL 直达可访问 / D 父级可见而部分子级隐藏。' },
      {
        type: 'table',
        className: 'menu-visibility-matrix',
        data: [
          { code: 'A', policy: '正常菜单项', url: '/crud-general', sample: '可见且可访问' },
          { code: 'B', policy: 'menu-visible-403', url: '/restricted-demo', sample: '菜单可见，非 admin 进入显示 403' },
          { code: 'C1', policy: '参数路由自动隐藏', url: '/detail-param/:id', sample: '菜单不出现，URL 直达可访问' },
          { code: 'C2', policy: 'visible: false 隐藏', url: '/hidden-direct', sample: '菜单不出现，URL 直达可访问' },
          { code: 'D', policy: '父分组可见子项部分隐藏', url: '/menu-vis-hidden', sample: '父分组仍在菜单，隐藏子项直达可访问' },
        ],
        columns: [
          { name: 'code', label: '策略编号' },
          { name: 'policy', label: '菜单策略' },
          { name: 'url', label: '路由地址' },
          { name: 'sample', label: '表现' },
        ],
      },
      {
        type: 'container',
        bodyClassName: 'menu-vis-links',
        body: [
          linkBtn('A：进入通用 CRUD', '/crud-general', 'menu-vis-go-a'),
          linkBtn('B：进入受限页面', '/restricted-demo', 'menu-vis-go-b'),
          linkBtn('C：进入参数路由详情', '/detail-param/demo-42', 'menu-vis-go-c'),
          linkBtn('C：进入隐藏直达页', '/hidden-direct', 'menu-vis-go-hidden'),
          linkBtn('查看 /reports 策略差异', '/reports', 'menu-vis-go-reports'),
        ],
      },
      projectionSection,
      selfCheck,
    ],
    { className: 'pro-page-menu-visibility', data: { menuProjHideChildren: true } },
  )
}

export function buildSimpleDirectPage(kind: 'hidden' | 'param' | 'open' | 'vis-hidden'): SchemaRec {
  const map = {
    hidden: { title: '隐藏直达页（visible:false）', cls: 'hidden-direct-body', text: '隐藏直达页已渲染：菜单中无入口，但显式 URL 可直接访问。' },
    param: { title: '参数路由详情（自动不进菜单）', cls: 'param-route-body', text: '参数路由命中：id = ${params.id}' },
    open: { title: '显隐矩阵可见子页', cls: 'menu-vis-open-body', text: '本页面是可见父分组下正常展示的子菜单页面（visible: true）。' },
    'vis-hidden': { title: '显隐矩阵隐藏子页', cls: 'menu-vis-hidden-body', text: '本页面在菜单中隐藏（visible:false），但 URL 直达正常渲染。' },
  } as const
  const item = map[kind]
  return buildBenchmarkPage(
    item.title,
    [
      { type: 'alert', level: 'info', body: item.text },
      { type: 'panel', title: false, body: [{ type: 'tpl', className: `${item.cls}-text`, tpl: item.text }] },
    ],
    { className: item.cls },
  )
}
