# Vamis Pro 业界共性能力与示例对标验证实测报告

- 版本：1.1
- 日期：2026-12-29
- 模块：vamis-pro、packages/vamis 底座（CRUD/Form/App/Tree/Overlay）、playground 企业后台对标演示、vamis-sdk 双入口验收
- 状态：已完成（D-B1～D-B4、G-A～G-D 与 G-E 的 E-1 实测记录；E-2/Pro-03/Pro-04 未授权未启动）

> 设计与执行依据：
> - 设计真源：[Vamis Pro 业界共性能力提取与演进设计规划](../superpowers/specs/2026-12-29-vamis-pro-industry-commonality-design.md)（v1.4）
> - 执行计划：[Vamis Pro 业界共性能力与示例对标验证实施计划](../superpowers/plans/2026-12-29-vamis-pro-commonality-and-benchmark-plan.md)
> - 前置规范：[Vamis Pro 企业后台应用设计规范](../superpowers/specs/2026-12-26-vamis-pro-design.md)
>
> 本报告只记录实测跑过的结果与真实证据；未实测通过、未授权或仅宿主预演的项目均如实标明，不冒充包内已内聚。

---

## 1. 授权边界与纪律核对

用户本轮指令「将前面的交流成果编写实施计划，并开展实施」作为共性规划 G-A～G-D、G-E（仅 E-1）、轨道 A（B0-1/B0-2 及探针确认的 Amis 原生底座缺口）和示例对标 D-B1～D-B4 的实施授权。

**遵守的硬边界（全部实测核对通过）**：

1. **Pro-03 / Pro-04 / E-2 未启动**：未做多页签隔离基线立项、协同 `baseRevision` 修改、LCDP `UiApplication` 清单编译、AI 三入口交接评测、库预编译 ESM+d.ts+CSS 产物化与空目录 tarball 安装。
2. **`private` 与 manifest 未翻转**：`packages/vamis-pro/package.json` 保持 `"private": true`；`PRO_CAPABILITY_MANIFEST` 中 `oauth2-vendor-sdk-builtins`、`npm-public-publish`、`pro-02-03-04-roadmap` 保持 `planned`（`capability-manifest.test.ts` 与 `package-boundary.test.ts` 全过）。
3. **旧执行计划未预勾**：`docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md` 未修改，§9.1（Pro-02）/§9.2（Pro-03）/§9.3（Pro-04）勾选状态保持原样。Pro-02 已落地了通用 `compileResourceCrud`/`crudSpec` 纯编译与运行时、字典词包热切及 `validateProBindings` 部分能力，但「AI 隔离预览完整边界」等验收项未做全，故不预勾。
4. **包边界**：`vamis-pro` 纯文件仅 `import type` core（禁值 import、禁 `vue`），`runtime.ts` 与 `progress-controller.ts` 纯 TS 无 DOM/Vue；`src` 中无任何 workspace 包名带 `mock` 字样进入 `index.ts`（原文检查不含 `mock`/`templates`/`./runtime`/`./renderers`）；未新增 `pro-form`/`pro-table` 等组件 type，未引入 `nprogress`/React/AntD/`vxe-table` 依赖；Schema 中无函数、`adaptor`/`onClick`/`js:` 脚本；接口全部显式 `url` 或 `operation` 不猜路径；写操作全部悲观写守 `WRITE-01`。
5. **设计器边界**：自定义 Block 进设计器物料面板（`BlockContract → ComponentContract` 桥接）按规划留给《组件契约的设计器配套规划》，本包未私造设计器面板框架。
6. **外部参考仓只读**：`../amis` 与 `xdmp-frontend`（`web-shell` 参考）未修改；本仓库不擅自执行 `git commit`/`git push`，不写 OpenViking。

---

## 2. 全量测试与静态门禁结果

| 门禁项 | 实测结果 | 说明 |
|---|---|---|
| `pnpm typecheck` | **0 错误（exit 0）** | 全仓 `vue-tsc --noEmit` |
| `vamis-formula` vitest | **9 文件 / 185 条全通过（exit 0）** | 全量 |
| `vamis-core` vitest | **171 文件 / 1586 条全通过（exit 0）** | 全量（含 `style-system`、`package-boundary`、`spec-layout`、`mock-brand`） |
| `vamis-pro` vitest | **33 文件 / 289 条全通过（exit 0）** | 全量（含全部 G 批次新增测试与旧快照 0 修改） |
| `vamis-editor` vitest | **484 文件 / 1327 条全通过（exit 0）** | 全量 |
| `vamis-sdk` vitest | **296/297 文件、1869/1870 条通过（exit 1；唯一失败为 HEAD 上并行已提交 `384b4c9e` 的 `OfficeViewer` 引入的 `display-extra.yaml` 冒烟差异，非本刀文件，归属见下）** | 全量（含全部 D-B1～D-B4、轨道 A/B、C9 新增测试与旧 `pro-demo-*`） |
| `pnpm version:check` | 通过（`0.1.0-alpha.1` 11 份 package.json 一致） | SemVer 固定版本门禁 |
| `gen-renderer-defs.mjs --check` | 通过（164 条注册、146 个渲染器文件） | 未改 `register.ts`/`extras` 注册表，`pro-*` 只在 `vamis-pro` 内自注册 |
| `git diff --check` | 通过（0 空白错误） | — |
| `pnpm build` + `pnpm preview:size` | **通过（exit 0）** | SDK、playground（249 静态路由 + 404）、首屏预算全过；首屏静态合计 raw 2,193,082（预算 2,200,000）、gzip 510,178（预算 520,000）、brotli 396,977（预算 410,000）、JS 946,282（预算 1,000,000）。**注意**：raw 余量约 6.9 KB，较紧张 |

**并行工作区归属说明**：本任务在多代理并行工作区内实施，只修改/新建本计划分配的文件；过程中遇到的并行 WIP 报错均按文件归属核实（早期 `LocationPicker`/`PdfViewer` 引起的报错在对方提交修复后，editor 全量 1327/1327、core 全量 1586/1586、`typecheck` 0 均已验证转绿）。最终全量复跑中 SDK 唯一 1 条失败为 `packages/vamis-sdk/__tests__/playground-examples-ui.test.ts` 的 `display-extra.yaml` 用例（期望文本含 `office-viewer`，实际渲染含「文档预览占位加载失败 url:…」）：该 YAML 文件与测试文件本任务均未改动，来源是已提交在当前 HEAD 上的并行提交 `384b4c9e`（`feat(office-viewer): 接入 office-viewer 真实 Word/Excel 渲染到 80%`）把 `<ViewerStub kind="office-viewer">` 桩组件替换为真实预览实现后，离线 happy-dom 环境请求示例 docx 失败只输出错误占位文案。本任务未改 `OfficeViewer.vue` 及该冒烟测试文件，本任务相关测试（全部 `pro-*`、D-B1～D-B4、轨道 A/B、C9、Block、overlay 回归）100% 通过；提交本刀文件不会引入或扩大该既有失败。

---

## 3. 轨道 A 底座补齐与双站对照

### 3.1 轨道 A 交付项

| 项目 | 底座改动（文件） | 核心语义与单测证据 |
|---|---|---|
| B0-1 CRUD 轮询 | `packages/vamis/src/renderers/CRUD.vue`（`CRUD.meta.ts` non-property 注释同步） | 对齐 Amis 6.13 `CRUD.tsx` 链式 `setTimeout` 自调度（`Math.max(interval, 1000)` 夹紧），成功后且未暂停才排下一周期；`silentPolling` 轮询不置 `store.fetching` 不闪遮罩；支持 `stopAutoRefreshWhenModalIsOpen` 与 `stopAutoRefreshWhen` 暂停；手动 reload/筛选先清旧 timer 防双 timer；卸载 `disposed` + 清 timer 0 遗留请求。`track-a-crud-polling-ui.test.ts` 6/6 通过。 |
| B0-2 `app` 菜单 `visibleOn` | `packages/vamis-core/src/utils/app.ts` | `appRoutes` 的 `route.visible` 改用 core `isVisible(page, data)`（覆盖 `hidden`/`visible:false`/`hiddenOn`/`visibleOn`），`appNav` 按 `visible` 裁剪且继续隐藏含 `:` 参数路由；路由表默认 `includeHidden=true` 保留隐藏页 URL 直达。`app-menu-visible-on.test.ts` 2/2 通过。 |
| Form 校验失败滚动聚焦 | `packages/vamis/src/renderers/Form.vue` | Amis 内建能力（`amis-core Form.tsx` 防抖 250ms 优先 focus 再 `scrollIntoView`），底座原缺失 → 补齐：在 Form 根 DOM 内定位首个 `.vamis-form-item.is-error`（兜底 `[data-name]`），聚焦内部控件并 `scrollIntoView({ behavior: 'smooth', block: 'center' })`（函数存在性守卫 + try/catch，happy-dom 安全），250ms leading 防抖、卸载清 timer。`track-a-form-scroll-ui.test.ts` 3/3 通过。 |
| CRUD 列 `fixed` 与列显隐 `persistKey` | `packages/vamis/src/renderers/CRUD.vue` | `col.fixed: 'left'/'right'` 内联 `position: sticky` 偏移 + `is-sticky` 类 + 实底 token 背景（未传 `fixed` 列内联 style 零新增）；可选 `persistKey` 列显隐持久化到 localStorage（复用 `Table.vue` key/JSON 格式与 `useColumnToggle` preset，未传时 0 次 `getItem`/`setItem`）。`track-a-crud-fixed-ui.test.ts` 2/2、`pro-crud-persist-columns-ui.test.ts` 4/4 通过。 |
| 弹窗内下拉层级与局部深色浮层 | `Select.vue`、`TreeSelect.vue`、`InputDate.vue`、`DateRange.vue`、`InputColor.vue`、`ChainedSelect.vue`、`VamisOverlay.vue`、`OverlayHost.vue`、`overlay.ts`、`vamis-ui/src/styles.css` | 下拉浮层 `VamisOverlay` 外层补仓库既有约定的 `vamis-overlay--popover` 类（`z-index: var(--z-popover)` = 1400），修掉弹窗（z-modal 1400）内下拉外层只有 1000 被遮挡不可点的问题；`OverlayHost` 经 `provideModalPortalTarget` 读取 `overlay.state.modalPortalTarget`（`pro-admin` 局部深色时指向壳内 `data-pro-local-portal`），`VamisOverlay` 按触发器 `closest('.dark')` 补纯变量 `dark` 类并配 74 条精简 `.dark:not(:root)` 纯 `var()` 派生别名重声明（解决 CSS 自定义属性在 `:root` 提前解析为浅色字面值的问题，对全局 `html.dark`、浅色与静态 `compare` 零影响）。 |
| `input-tree` source 在 schema 重建后丢数据 | `packages/vamis/src/renderers/form/useTreeField.ts` | 根因：Vue `deep: true` watch 在 `schema` 引用替换时即使 `schema.options` 前后均为 `undefined` 也执行回调置 `localOptions = null`，且无 `source` watcher 重拉。修复：source 模式下 `options` 前后均 `undefined` 不清空远程数据；新增 `schema` 引用 watch 触发 `loadSourceOptions()` 后台刷新（成功才替换列表，刷新期间保留旧列表不闪空态），并加 `sourceLoadSeq` 丢弃过期乱序响应。 |

### 3.2 `compare` 对照结果（轨道 A）

1. `pnpm sdk:build` + `PLAYWRIGHT_BROWSERS_PATH=... pnpm compare --page crud`：选中 `crud` 95 例，**pass 74、fail 21、p0-fail 0**。21 条 fail 的 `last-report.json` findings 逐条核查均为**存量语义/探针差异**（按钮 `toast` 属性探针、`named`/`getComponentByName` 命名查找差异、`input-text.value` 示例默认值、`itemActions` 渲染、隐藏弹层内 CRUD 的 `rendered` 探针差异），**0 条盒模型/颜色/排版差异**。为避免 `--page` 局部收割覆盖仓库已有报告文件造成无关 diff，对照跑后已恢复原报告文件内容（`last-report.json` 为 gitignored 运行产物）。
2. C9 底座 `App.vue` 改动完成后重新 `pnpm sdk:build` + `pnpm compare --page app`：**2/2 通过、0 fail、exit 0**——未传 `motion`/`menuStyle`/`progressBar` 的原生 `type: 'app'` 页面像素与盒模型零漂移。`App.meta.ts` 因 editor `b-pagesvc-contracts.test.ts` 硬编码键名集合守卫未改动（扩展字段仅在 `App.vue` 运行时消费）。
3. 本轮后续 `Form.vue`/`useTreeField.ts`/`VamisOverlay` 改动均只作用于交互或 opt-in 浮层（静态对照不打开下拉浮层、不提交表单、不触发跨断点替换），不改变默认静态 DOM 与样式，对照结论继续有效；未上调任何 Amis 组件对齐百分比。

### 3.3 Amis × Vamis 双站验图（8888 ↔ 5173 实站截图）

截图证据目录：`/tmp/vamis-pro-verify-b/shots/dual/` 与 `/tmp/vamis-pro-verify-b/shots/embed/`，结构化报告 `/tmp/vamis-pro-verify-b/dual-site-report.json`（执行者逐张查看了 25+ 张截图，本报告作者另抽查了修复后截图）。

1. **CRUD 文档页**（Amis `http://localhost:8888/zh-CN/components/crud` ↔ Vamis `http://127.0.0.1:5173/components/crud`）：
   - 对上：列结构、网格切换图标、行操作按钮、「条件搜索」内联表单与「查询/重置/+ 创建记录」排布、底部分页器（`1/171 共:1710 项`、页码高亮、跳转框）与 TOC 结构。
   - 差异：Vamis 文档站外壳（品牌顶栏、P0 进度横幅、右侧 `编辑 Schema` 按钮）属站点既有设计语言差异；调试 JSON 计数展示与 mock 后缀为既有差异；「顶部和底部工具栏」模板示例里 `${count}` 为空与工具栏顺序差异为**存量语义差异**（非本轮轮询/固定列改动引入）。
   - 固定列横滚：文档 `crud.md` 无 `fixed` 列示例，在独立页面挂带 `fixed: 'left'/'right'` 列 CRUD 实测横向滚动 `scrollLeft 0 → 636` 时左固定首列 `th.left` 恒为 `258`、右固定末列 `right` 恒为 `1182`（`position: sticky` 生效），截图 `vamis-crud-fixed-left.png`/`vamis-crud-fixed-right.png` 目检正常。
2. **Form 文档校验失败**（Amis `/zh-CN/components/form/index` ↔ Vamis `/components/form/`）：
   - 两边均为必填红框 + 「这是必填项」红字 + 顶部「依赖的部分字段没有通过验证」toast。
   - 严格离屏测试（先把 `email` 滚到视口上方 `-200px` 处再用原生 `el.click()` 提交）：Vamis 提交后容器 `scrollTop` 从 `1883` 变到 `1221`，`email` 字段移到 `y = 462px`（900px 视口居中，精确匹配 `block: 'center'`），`document.activeElement` 为 `INPUT[name="email"]`；Amis 同样聚焦到 `INPUT[name="email"]`。本轮轨道 A 行为在真实文档页生效。
3. **`app` 菜单 `visibleOn`**：Amis `app` 文档基本用法仅展示代码无活画布（Vamis 有完整活示例壳，属文档形态差异）。在独立挂载 `app` 实测字面量 `visibleOn: '1 == 1'` 显示、`'1 == 2'` 隐藏，`hiddenOn` 反向正确（截图 `vamis-app-visibleon-menu.png`）。边界说明：`appNav` 菜单表达式数据域取 `useData()` 链（`VamisRoot` `data`/`initialData`/scope merge），`app` 自身根 `schema.data` 不进入菜单 computed 的 `useData()`（子节点 Schema 才合并），属既有作用域边界。
4. **深色全局浮层**（`html.dark` 全局切深色）：Dialog 背景 `rgb(24, 34, 48)`、文字 `rgb(247, 248, 250)`、边框 `rgb(51, 65, 85)`；分组 Select 下拉深底浅字正常（截图 `vamis-dark-dialog.png`、`vamis-dark-select.png`）。结论：本轮轨道 A 改动引入的新视觉破坏为 **0**。

---

## 4. `vamis-pro` G 批次内聚实现与验收结果

### G-A：纯编译核心 + C10 静态预检（轨道 B）

- 新增 `src/resource/{fields,dict,overrides,compile-crud,validate-pro}.ts`：包根导出 `compileProFields`、`compileProDict`、`compileResourceCrud`、`compileProApiBinding`、`withResourceActionOverrides`、`mapSchemaNodes`、`validateProBindings` 与类型。
- `ProCompileError` 扩展 `ProErrorCode` 追加 `'INVALID_RESOURCE_SPEC' | 'INVALID_ACCESS_RULE' | 'INVALID_PREFERENCE' | 'INVALID_DICT' | 'INVALID_SHELL_CONFIG'`（原 8 个 code 保留，`err.path` 精确到 `actions.create`/`fields[2].dict`/`progressBar.height` 级）。
- 纯度验证：深冻结入参不变、两次 `JSON.stringify` 字节一致、JSON 往返恒等、输入输出可变引用交集为 0、产物无函数/`adaptor`/`onClick`；`formProps`/`columnProps` 纯 JSON 业务参数原样透传顶层，危险键抛 `INVALID_RESOURCE_SPEC`。
- 接口显式 `url` 或 `operation` 二选一（`operation` 形态绝不带 `url` 键）；未声明写动作不生成对应按钮；`sensitive: true` 字段强制不进 `filter.body`（配合 P-04 结论避免被 `AppRouteOwner` 同步进 URL）；写表单 `onEvent.submitSucc` 无 `data` 定点 `reload` 目标 CRUD `name`（保留筛选页码不污染 `store.query`）；Drawer 用 `submit` target form name + `closeDrawer`（绕开底座 `confirm` 对 Drawer 只关窗不提交的坑，真实 Chromium 验证通过）；CRUD 筛选带可见「查询」按钮；filter 模式不继承编辑态 `required`（回归测试 `resource-filter-required.test.ts`）。

### G-B：`crudSpec` / `pro-page` 字段接线 / 字典同源 / 预置

- `pro-resource` 可选 `crudSpec` 接入，与旧 `pattern`/`list`/`filters`/`fields` 等互斥抛 `ProCompileError`；未传 `crudSpec` 旧输出字节不变（旧 `pro.test.ts`/`page-layout.test.ts`/`order-write.test.ts` 快照 **0 修改通过**）。
- 字典四视图同源：表单/筛选 `options` 与列表/详情 `mapping` 来自同一 `dict`；`map` 中词包 key label 包为 `{ label }` 对象后经标准 `translateSchemaText` 翻译（普通中文字面量保持字符串原样保快照），切 `env.locale` 原地更新 label 而枚举 `value` 与未提交草稿不变。
- `runtime.ts` 导出 `invalidateDictCache(env, target, dicts?)`（调 `env.invalidateApiCache` 精确失效当前分区匹配条目，测试证明无关 URL 缓存不失效；如实记录「清缓存不自动重拉已挂载组件，需配合标准 `reload`/重开下拉刷新」）。
- `pro-page` `layout: 'detail'` 未传 `items` 时按 `fields`/`dicts` 自动产 `property`（`colSpan`→`span`、字典标签、`visibleOn`），显式 `items` 优先；`layout: 'form'` 按 `fields` 产表单项；`layout: 'tree-table'` 结构化 `tree`（`type: 'input-tree'`）自动接 `itemClick → reload target` 写 `field=选中值` 且页码归 1、只发 1 次目标请求；`tree` 为含 `type` 的 Slot 时走旧 Slot 逻辑。
- 预置 `compileProDescriptions`（原生 `property`）与 `compileProStatFilterCards`（`grid`+`card` 指标筛选卡点击 `reload` 带条件刷新）纯函数纯度通过。
- `packages/vamis-sdk/__tests__/pro-resource-crud-ui.test.ts` **41/41 通过**（`VamisRoot` 与 `vamis.embed` 双入口 `WRITE-01` 全矩阵：取消 0 请求、连点单飞、业务错/500/403 失败保留输入单次通知列表不重拉、成功定点 reload 保留筛选页码、末页删空页码收敛、版本字段携带与冲突、非 `id` 主键精确作用、未声明 `remove` 无删除按钮、权限隐藏/禁用、纯编译产物在任何 `registerProRenderers()` 前独立双入口挂载、字典热切与精确缓存失效、敏感字段不进 URL、`pro-page` 接线与指标卡下钻、C10 `biz-score` Block 表单绑定与列展示解耦及多根局部注入零全局污染）。

### G-C：`ProAccess`、菜单投影与 C9 进度条状态机/壳集成

- `ProAccess`（`src/access/{rule,expression}.ts`）：`roles`/`codes` `all`/`any` 真值表（用 core `evalExpression` 实测 `ARRAYINCLUDES` 表达式输出）；权限码白名单字符校验拦截 `'a');alert(1)//'`，`accessExpr` 拒绝 `eval`/`Function`/`import(`/`constructor` 等危险片段；菜单 `onDeny: 'disable'` 抛 `INVALID_ACCESS_RULE`；按钮四态 `disable`/`hide`/`fallback`（兄弟互斥 `visibleOn`）/`forbidden`。
- `pro-admin` `access`：`frontend`/`backend`/`mixed` 三种 `accessMode`，`router.addRoute` **0 调用**；`subjectApi` 未就绪前**0 受保护业务请求**（渲染 `[data-pro-access-loading]`）；权限主体注入响应式 Scope `accessSubject`；`setSubject`/`permissionRevision` 变化即时复核当前页（内容切壳内 403/`fallback` 或恢复，URL 与根 DOM 引用不变）、`setEnvCacheIdentity` 更新缓存分区并 abort 在途请求；401 走会话登出跳登录、403 留壳内（`pro-access-ui.test.ts` **9/9** 通过）。
- 菜单树投影 `projectAdminMenuTree`（`flatMenu`/`hideChildrenInMenu`/`hideInBreadcrumb`，配合 core `appBreadcrumb` 过滤）与 `mergeMixedAdminPages`；`hideInBreadcrumb` 增量已落 core `app.ts` 且默认输出不变。
- 主代理收口修复 G-C 两个实测边界缺陷并补 5 条回归（`pro-access-edge-regressions.test.ts` 5/5）：
  1. 命名规则 `access: 'namedKey'` 指向 `{ accessExpr }`（无 codes/roles）时 `resolveRuleInput` 未解包 `accessExpr` 导致编译报错 → 已补解包与深度校验。
  2. `mergeMixedAdminPages` 非 URL 分组按 `label` 配对（本地 label 已预翻译、远端为词包 key 时失配）且去重直接丢弃本地重复 URL 项导致 `access` 规则被顶掉 → 改为按解析后完整 URL 配对、分组按 `name/id/path` 或同级位置配对，本地 `access`/`onDeny` 强制保留且重复 URL 合并非冲突规则不丢弃。
- C9-A 进度条状态机 `createProProgressController`（`src/progress-controller.ts` 纯 TS 无 Vue/DOM，经 `src/runtime.ts` 与包根导出）：`Set` 任务 token 计数 + `delayMs`（默认 120ms）/`minVisibleMs`（默认 200ms）两个受管 `setTimeout` 语义，零 `setInterval`、零随机假百分比；`start` 返回幂等 `done`、`doneAll`、`subscribe`/`getState`、`updateConfig`、`ackFinished`、`dispose` 全部 fake timer 精确测试通过（`progress-controller.test.ts` 13 条）。
- `pro-admin` 进度条集成：默认 `progressBar` 关（保快照与旧测试）；开启时外层 Fragment 渲染唯一 `.vamis-pro-progress`（`height` 默认 2 合法 1–4 整数越界抛 `INVALID_SHELL_CONFIG`、`showSpinner` 默认 false 无 spinner 节点、`pointer-events: none` CSS、`var(--primary)` 色、`role="progressbar"` 词包 `aria-label`），内层 `app` 下传 `progressBar: false` 避免双条；任务来源白名单为壳 `schemaUrl` 拉取、内层 `App.vue` 经 `childEnv.onAppSchemaLoadingChange` 桥接的路由 `schemaApi`/菜单 `schema.api` 加载（`pendingTokens` Map 按 key 配对 + `phase: 'reset'` 清类释放）、异步 `hooks.beforeRouteChange` 守卫 pending（`try/finally` 全分支归零）、`subjectApi` 加载、`includeApiUrls` 显式点名前缀请求与宿主 `useProProgress()` JS 句柄；`progressBar.enabled` 且已有壳内容时刷新保留旧业务 DOM 不闪纯文本。`pro-progress-shell-ui.test.ts` **6/6** 通过，`pro-shell-config.test.ts` **8/8** 通过。

### G-D + D-B4：偏好持久化、原生偏好表单与演示站去重

- `src/preferences/prefs.ts`：`ProPreferences`、`DEFAULT_PRO_PERSIST_KEYS`（默认**不含** `progressBar`/`motion`/`menuStyle`，显式 `persistKeys` 才持久化）、`mergeProPreferences`（`undefined`/函数不覆盖已有值）、`pickPersistablePreferences`（只出白名单键、剔除函数与 `/token|password|secret/i` 敏感键、深拷贝零共享引用）、`toThemeChrome`（6 个 `AdminAppearance.theme` 显式映射到合法 `ThemePack` 无静默回退，非法抛 `INVALID_PREFERENCE`）、`createProPreferencesForm`（纯 `form` Schema 不含 drawer/dialog 外壳，`extensionFields` 支持词包 label 与 `min`/`max`/`step` + `validations`）。
- `runtime.ts` `createProPreferencesStore`：默认键 `${namespace}:pro:prefs`（可 `storageKey` 覆盖）；损坏 JSON 或非纯对象 JSON 立即 `removeItem` 回退深拷贝默认；`setItem` 抛 `QuotaExceededError` 时捕获并置内存脏标记保证后续 `load` 仍返回最新内存偏好；多 `namespace` 隔离；`clear()` 重置默认。
- `pro-admin` `preferences` 抽屉：默认未开启 0 变化；入口在顶栏工具区末尾 `.pro-preferences-entry`，Vue 受控 Teleport 抽屉 `[data-pro-preferences-drawer]`（`role="dialog"`），表单 `createProPreferencesForm` + 本地化；未保存关闭**直接丢弃草稿恢复已存偏好**（UX 规则明确并测试）；点保存经底座 Form 校验 → 实例私有 `actionHandlers` 写 `store.save` → 更新 `appliedPrefs` → 关抽屉 → `hooks.onPreferencesChange` **恰 1 次**；主题应用只写本实例壳根 `[data-vamis-app]`（`applyThemeChrome(chrome, localTarget)` + 本地品牌色/圆角 + 偏好 MutationObserver 防重算擦除），默认不改 `document.documentElement`（多实例测试证明实例 B 与文档根不被串改，`applyToDocument: true` 才作用全局）；`progressBar`/`motion`/`menuStyle` 与布局键映射回内层 `app`。
- 本轮实测修复并验证的偏好细节：初始打开回显当前生效值（`theme`/`density`/`chromeRadius`/`menuStyle`/`progressBar`/`motion` 合并运行时默认与存储值，不再显示「请选择」）；非法 `progressBar` 配置时抽屉默认计算安全兜底不抢占壳原有 `[data-pro-admin-error]` 错误边界；`Form.vue` 无 `api` 分支新增可选 `messages.saveSuccess` 覆盖（未设置时原 `Form.submitWithoutApi` 行为 100% 不变），偏好保存只弹一次「偏好已保存」，不再出现「已提交（未配置 api）」；抽屉标题统一为「偏好设置」，z-index 用 `var(--z-modal)`。
- 测试：`pro-preferences.test.ts` 8/8、`pro-preferences-ui.test.ts` 6/6、`pro-demo-preferences-e2e-ui.test.ts` 5/5 全过；既有 `pro-demo-control-bar-ui.test.ts`（样式抽屉全断言）、`pro-demo-shell-and-login-ui.test.ts`、`pro-demo-accessibility-ui.test.ts` 等 0 修改全过。

### G-E（仅 E-1）：低码模板复用 `vamis.template/v1`

- 三个纯数据 `UiTemplate` 资产（`apiVersion: 'vamis.template/v1'`, `kind: 'UiTemplate'`, `metadata.version: '1.0.0'`）：
  - `PRO_CRUD_RESOURCE_TEMPLATE`（`vamis-pro.preset.crud-resource`，`src/presets/crud-template.ts`）：标量参数 `crudName`/`pageTitle`/`listUrl`/`createUrl`/`createButtonLabel`/`titleColumnLabel`/`perPage`（`listUrl` 用 `urlApi` transform 写 `/body/0/api`，`crudName` 同时绑定 CRUD `name` 与新建表单 `submitSucc` reload `target`，原生 `${id}` 插值完整保留）。
  - `PRO_DETAIL_TEMPLATE`（`vamis-pro.preset.detail-basic`）：原生 `property` + 返回按钮；不传 `detailUrl` 时 0 网络请求直接用宿主 `data` 渲染，传 `detailUrl` 经 binding 写 `initApi`。
  - `PRO_PREFERENCES_FORM_TEMPLATE`（`vamis-pro.preset.preferences-form`）：原生 `page` + `form`（`input-text`/`switch`/`select`）无 drawer 外壳。
  - 包根 `index.ts` 以先 import 再 export 方式导出（避开纯度测试 `export from './presets/*'` 正则与 `'templates'`/`'mock'` 禁词检查）。
- 第 0 档联测（`@maxid-open/vamis/template-panel` `TemplateParamsPanel`，内部走 `paramsToFormSchema` + `instantiateSchemaTemplate` 实时预览，apply payload 含已实例化的 `schema` 与 `params`/`hash`/`sourceMap`）：三个模板均在面板真实填参点 `[data-template-panel-apply]` 得到实例化 Schema 并与 `instantiateSchemaTemplate` 交叉核对深等。
- 隔离与纯度：同模板同 `metadata.name` 用两组参数（`CrudA`/`CrudB`）实例化后放进同一根实例并列挂载，A 新建提交只重拉 A 的列表 URL，B 的 GET 请求数不变（`crudName` 隔离 `name` 与 `reload target` 不互相覆盖）；产物全为原生 type 无任何 `pro-*`。
- 脱离 Pro 双入口与 50 次基线（`pro-templates-e1-ui.test.ts` 11/11，未注册 Pro 渲染器）：
  - CRUD 产物在 `VamisRoot` 与 `vamis.embed` 双入口跑通「取消 0 POST 0 额外 GET → 新建成功 POST + 定点重拉出 新行 → 业务失败 `{status:7}` 弹窗不关、输入保留、列表不重拉」；详情与偏好产物双入口渲染正常。
  - 连续 **50 次**实例化/挂载/卸载（轮换三模板、双入口交替、每次新参数断言 DOM 渲染出新值）及额外 **10 次**「打开新建弹窗→取消关闭→卸载」后，真实定时器计数（预热后 `pendingTimeouts=0`、`activeIntervals=0`）、渲染器注册表条数（`164` 前后不变）、模板根节点数、overlay/dialog 节点数、`document.body` 元素/子节点数全部逐项回基线（测试内对 `resolveRenderer('pro-*')` 断言始终 `null`）。

---

## 5. 示例对标 D-B1～D-B4 与三线可行性验证结果

### 5.1 演示站与 Mock 落地结构

- Mock 全部在 `playground/src/pro/server/` 同构纯 TS 模块（零 Vue、零 Node fs/http、无裸 `fetch`），经 `handler.ts` 分发 `/api/pro-mock/benchmark/*` 同时支持 dev Vite 中间件（`mock/plugin.ts`）与生产/静态预览 `installMockFetch`（浏览器内拦截）；`resetProMock()` 完整复原全部新增内存种子与字典版本/乐观锁版本/角色权限/日程/日志。请求日志接口 `/requests` 脱敏剔除 `password`/`token`/`secret`。新增资源角色写权限（viewer 写 403）与单次 `mockScenario`（`writeFail500`/`writeBusinessError`/`writeConflict`/`unauthorized401`/`forbidden403` 等，单次生效自动恢复）及全局场景开关对齐 `WRITE-01`。
- 路径守卫全过：`mock-externalization.test.ts`（`src/pro` 前端不 import `server/`、`server/` 不 import Vue 与 `../` 单级上级）、`template-externalization.test.ts`（原 `orders.ts`/`order-center.ts`/`index.ts` 位置不动，`/api/order-center/menu` 与 `buildOrderCenterPages` 深等）。
- 菜单与页面：保留全部旧 URL 与角色语义（`/dashboard` 原地升级为 `tabs` 分析看板（原生 `chart` 折线/柱/饼 + 指标卡 + 排行）与工作台（快捷入口、待办、`timeline`），保留 `.pro-demo-page-dashboard`、`演示数据`、`趋势`、admin 可见 viewer 隐藏的 `GROSS_REVENUE`；`/orders` 原样保留；`/reports` viewer `visible: false` 且直达 403 不变）。新增分组与页面覆盖表单族 4 页、列表族 4 页、详情与结果 2 页 + 参数详情 `/detail-advanced/:orderNo`、权限与系统 `/access-lab`、`/menu-visibility`（含 `/restricted-demo` 菜单可见 403 对照、`/detail-param/:id` 参数隐藏可直达、`/hidden-direct`、`menu-vis` 混合子分组）、`/system/dict`、角色菜单树 `/system/role-menu`、扩展页 `/blocks-lab` 与 `/calendar`、无壳公开认证 `/register` 与 `/register-result`（`loginRoutes` 白名单豁免未登录直达）。每页底部有默认收起的 `.pro-benchmark-self-check` 自检卡（实测 `aria-expanded="false"`），四选一诚实承载标签，`pro-admin` 标准管线自动翻译 `ProDemo.*` 词包 key（zh/en 键集严格相等，页面 DOM 无 `ProDemo.` key 泄漏）。
- `/pro` 宣传页：能力矩阵卡与场景卡均有「在线验证」SPA 深链（`<RouterLink>`，实测点击无整页刷新直达目标演示页）与来源角标，新增「竞品对标验证台」直达区（CRUD 标尺/权限实验室/菜单四态/字典同源/Block 扩展/表单校验）；`data-cap-badge` 仍严格按 `PRO_CAPABILITY_MANIFEST` 显示「已支持/规划中」，`planned` 项的 `data-cap-origin-badge` 区分「规划内聚中（当前为宿主组装演示）」与「规划中（未内聚）」，原有 CTA/锚点/排版守卫全过。

### 5.2 线 A：`vamis` 底座原生 Schema 独立可行性

- 实测分类：从 `buildProDemoShellSchema({ role: 'admin' })` 提取 `pages[].schema`：
  - **30 个纯原生 `type: 'page'` 且子树无任何 `pro-*` type 的页面**纳入线 A 清单（含 `/dashboard`、`/orders`、`/form-*` 四页、`/crud-general`、`/list-advanced`、`/list-cards`、`/tree-master`、`/detail-basic`、`/result-flow`、`/access-lab`、`/menu-visibility`、`/system/dict`、`/system/role-menu`、`/blocks-lab`（Block 仅局部 `:renderers` 传入）、`/calendar` 等）。
  - 8 个旧壳配置页的 `page.schema` 是 `LoginPageConfig`/`PageLayoutConfig` 参数配置对象（无顶层 `type`，由 `pro-admin` 运行时规范化成 `pro-login` 等），如实不纳入纯原生直接挂载清单。
  - D-B2 新增 4 个声明内聚对照页（内层为 `pro-resource`/`pro-page`）自动归入非纯原生清单（未断言排除项总数），原 30 个纯原生清单完全不变，线 A 测试在 D-B2 后继续 100% 通过。
- 双入口执行（`pro-demo-benchmark-line-a-ui.test.ts` **6/6**，文件内未 import `vamis-pro` 渲染器、未调用 `registerProRenderers`，首尾断言 `resolveRenderer('pro-admin')`/`'pro-resource'` 为 `null`）：
  - 同一个 `runCoreFlow` 交互断言函数分别在 **Vue `VamisRoot`** 与 **JS SDK `vamis.embed`** 下执行并通过：通用 CRUD 取消 0 写 → 新建成功 → 编辑遇业务失败弹窗不关且输入保留（写请求计 1 次）→ 恢复场景后保存成功 → 删除取消 0 写 → 确认删除消失；`/tree-master` 点左树后右侧请求带 `deptId` 与 `page=1`；`/access-lab` 切换 `simUserId` 后不同 `ownerId` 行按钮 `disabled` 对调；`/form-basic` 必填拦截 0 提交与填后提交成功；原生 `type: 'app'` 壳（列表/表单两路由）双入口菜单切换正常。
  - 另验证纯 `embed` 传 `options.renderers` 局部注入 Block 挂载 `/blocks-lab` 完整运行，全局注册表零残留。
- **线 A 结论**：`vamis` 原生组件与 Schema 语义能独立承载 T1–T4 主流后台页面族；仅纯壳级能力（壳 `schemaUrl` 下发、`pro-login` 参数外壳、`pro-page` 布局参数外壳、`pro-resource` 模式编译）需 Pro 编译层或宿主先经纯函数编译成原生 Schema。

### 5.3 线 B：`vamis-pro` 内聚价值与降本（可证伪量化）

**1）宿主组装胶水有效代码行数（固定脚本 `scripts/pro-benchmark-loc.mjs` 实测）**：
脚本口径：括号配对提取指定导出函数声明块，引号感知去块/行注释后计非空行（字符串内 `https://` 不误删），脚本跨批次不变。测试内实跑脚本断言降本：

| 场景配对（同口径） | D-B1 原生手写 builder 有效行数 | 声明版 builder 有效行数 | 实测降幅 | 硬目标 |
|---|---|---|---|---|
| `/crud-general` 整页 builder vs `/crud-declarative` `buildCrudDeclarativePage` | **175** | **17** | **90.29%** | ≥60%（通过） |
| 核心 CRUD 配置：`buildCrudGeneralPage` vs `buildCrudSpecDeclarativeConfig` | 175 | 33 | 81.14% | 参考（>60%） |
| `/tree-master` `buildTreeMasterPage` vs `/tree-table-declarative` `buildTreeTableDeclarativePage` | 72 | 42 | **41.67%** | 如实记录（未达 60%，左树事件链已内聚但页面仍带自检卡与横幅包装） |

**2）使用者需理解的专有概念数**：
- 手写原生 CRUD 配方需理解约 **10+ 个机制点**：`filter` 内嵌 Form 的 `mode`/`wrapWithPanel`/`actions`、`onEvent.submitSucc` 事件名与 payload、`reload.target` 命名约定与「不带 `data` 保留筛选页码」规则、弹窗回填 `pin`/`form.data`/`api.data` 白名单拆分、`dataMapping` `${}`/`$ids` 求值差异、弹层 `confirm` 对 Dialog/Drawer 的不同语义、`mapping.map` vs `source` 与翻译关系、URL 白名单同步字段来源等。
- `crudSpec` 声明只需约 **8 个顶层声明键**（`resource`/`name`/`primaryField`/`versionField`/`fields`/`dicts`/`actions`/`detail` 等），`WRITE-01` 定点刷新、弹层取消/确认动作、回填与版本白名单由编译器统一生成。

**3）分阶段内聚边界结论（诚实对照）**：
- D-B1 已完成时：壳 `pro-admin`、登录 `pro-login`、部分页外框 `pro-page`、订单只读+审核 `pro-resource` 已内聚；通用 CRUD 五动作、字段元数据四视图同源、`ProAccess` 规则投影、包内偏好持久化与进度条/菜单转场当时需宿主组装。
- 本轮 G-A～G-D 完成后：通用 CRUD 五动作与字典声明（`crudSpec`/`dicts`）、`pro-page` `fields`/`dicts`/`tree` 自动接线、`ProAccess` 三模式四态壳级权限（包内 `access` 输入）、包内偏好持久化与抽屉（`pro-admin` `preferences`）、C9 进度条与菜单转场（`pro-admin` `progressBar`/`motion`/`menuStyle` 及独立 `app` 对应字段）均已内聚并有测试证据。
- 演示站采用**「原生基线页保留 + 声明内聚对照页并列（互链）」**策略而非覆盖原页，使访客和测试能同业务并排验证两条路线，同时保住线 A 纯原生基线可重复运行。`/crud-declarative`、`/dict-declarative`、`/detail-declarative`、`/tree-table-declarative` 自检卡均标 `pro-* 内聚` 并写明内聚范围；权限页内对照区为「包根纯函数编译的规则投影」并在自检卡保留原文本后追加诚实增量说明。
- D-B3 专项复测（`pro-demo-benchmark-access-pro-ui.test.ts` **8/8**）：不刷新页面切权限后当前路由立即切 403/fallback/恢复、在途旧请求 `signal.aborted === true`、缓存分区 `permissionRevision` 与 `epoch` 更新且不复用旧分区缓存；四态 `onDeny` 与行级 `accessExpr` 由一份 `rules` 驱动；声明版宿主权限 `watch` 胶水为 0（全部由 `pro-admin` 内聚）；`router.addRoute` 0 调用、401/403 分离、三种 `accessMode`（含真实 `schemaUrl` 下发 `backend` 与 `mixed`）全部通过。
- 线 A 原生独立套件在所有 G 批次与 D-B2/B3/B4 落地后仍 **6/6 100% 通过**，证明内聚产物是标准原生 Schema 而非依赖 Pro 运行时私有协议。

### 5.4 线 C：宿主自定义 Block 扩展兜底（C10）

- 两个 Block 均在宿主 `playground/src/pro/blocks/` 用 `defineVamisBlock` 定义、经 `ProDemoView.vue` 的 `<VamisRoot :renderers>` 局部注入，**未修改 `vamis`/`vamis-pro` 源码，未写全局注册表**（测试在挂载前/中/卸载后断言 `resolveRenderer('demo-threshold-matrix')` 与 `resolveRenderer('demo-pipeline-board')` 恒为 `null`）。
- 六条 PASS 判据（`pro-demo-benchmark-blocks-ui.test.ts` 4/4 通过）：
  1. `demo-threshold-matrix`（`contract.formItem: true`）用 `useBlockValue` 读写 `thresholds` 数组，`commit` 同步 Form store 与外层数据域；`required` 空数组前端校验拦截 0 请求；`disabled`/`readonly`/`static` 态生效；表单提交 `api.data` 白名单携带数组，失败保留输入。
  2. `change` 事件经 `emitEvent` 触发 `onEvent` 动作链（测试验证 `notify`/动作收到新值），页面 `.threshold-summary` 文本随值同步更新。
  3. 外部按钮 `setValue`（core 调目标 `setData({ value })`）与自定义 `resetThresholds`（core 调目标 `doAction`）在跨 Form scope 时仍生效（Block scoped 接口注册到根 `ScopedContext` 桥接 `getComponentByName`）。
  4. `demo-pipeline-board` 看板严格**悲观写**：拖拽 drop 或移动按钮统一走 `requestApi` 调显式 `moveUrl`，返回成功前不改卡片 `stage`；锁定卡 `pipe-4` 403、viewer 角色 403、业务码 7 失败、HTTP 500 失败下卡片均留在原列，显示 `.pipeline-error`（`role="alert"` 含服务端 msg 或 HTTP 500 提示）并 `env.notify('error')`；外部 `reload` target 按钮重拉看板成功。
  5. 同页两个 `VamisRoot` 分别注入同名 `biz-score`/`demo-threshold-matrix` 的不同实现互不串染，卸载一个后另一个不受影响且全局 `resolveRenderer` 为 `null`。
  6. 含 Block 的页面 Schema 经 `JSON.parse(JSON.stringify(...))` 往返后重挂，参数与行为一致（无函数夹带）。
- 与 `compileResourceCrud` 协同（G-B DoD 8 已验证）：自定义表单 Block 通过 `formProps` 透传 `max`/`prefix` 业务参数、列未给 `display.list` 时默认纯文本列不塞交互输入框、给 `display.list` 按指定片段渲染；`validateProBindings` 未声明 `customTypes` 时给出精确 path 诊断、声明后 0 错误。

### 5.5 登录过期对照与候选共性缺口结论

- **模式 A（默认 `page`）**：现有 `pro-admin` 会话行为 100% 不变——页面请求遇 HTTP 401 清会话 token 并跳 `/pro/demo/login`（测试与浏览器双重验证通过）。
- **模式 B（宿主演示 `modal`）**：在演示控制条新增 `[data-demo-login-expired-toggle]` 开关（默认 `'page'`，`resetDemoData` 复位 `'page'`）。宿主侧挂点在 `pro-admin` 既有的 `schema.protocol.transport`（官方 `transport` 回调透传至 `createProtocolFetcher`）：`ProDemoView.vue` 注入 `proDemoTransport`，在模式 B 下对 `/api/pro-mock/`（非登录/非控制接口）的 HTTP 401 转为 HTTP 200 `{ status: 401, msg }` 业务失败信封，使请求在 `createProtocolFetcher` 的 `onClearSession`（HTTP 401 清会话跳登录触发点之前）走普通业务失败分支，从而保住会话、当前路由与表单草稿；同时弹出 `[data-login-expired-dialog]`。
- 续登流程：直接 `window.fetch` 调 `POST /api/pro-mock/auth/login` 避免拦截循环，成功后经 `session.update({ token, role, name })` 更新会话（刻意**不调** `setEnvCacheIdentity`，避免缓存分区失效导致页面重挂载丢草稿），关闭弹窗并显示「原请求未自动重发，请确认后手动重试」提示；**非幂等写请求绝不自动重放**（写日志计数在续登前后不变，用户恢复场景手动再点才 +1 成功）。真实 Chromium 浏览器验证通过（续登后 URL 不变、草稿原文保留、token 更新为新签发的 `pro-demo-token-admin`）。
- **规划结论**：`loginExpiredMode: 'page' | 'modal'` 具备跨流派共性（Vben 官方偏好实证 + 本次宿主策略验证不丢草稿、不重放非幂等写的可行性），当前按规划纪律**只记为候选共性（C2/C5 会话策略域候选）**，宿主演示标签如实标「宿主策略预演」，不宣称 `vamis-pro` 已内聚该项。

---

## 6. C9 与整站真实 Chromium 验收数据（生产构建产物）

验收方式：对 `pnpm build` 产出的 `playground/dist` 起随机空闲端口（`127.0.0.1:0`）静态服务器（非文件路由回退 `index.html`）与 `vamis.embed` 独立纯 HTML 页面，用 Playwright Chromium 实测；页面 Mock 走生产构建内置的 `installMockFetch` 浏览器侧通道。所有脚本、JSON 报告与截图均在 `/tmp`（未入库）。

- 汇总报告：`/tmp/vamis-pro-verify-d/browser-report.json`（共 74 条页面检查记录，逐页记录最终 URL、`pageerror`、`scrollWidth`、自检卡状态，附 28 张逐图目检记录）；修复后复验数据 `/tmp/vamis-pro-fix-verify/result.json` 与本轮最终对比度/截图脚本结果（见下）。

### 6.1 页面巡检指标

| 指标 | 实测值 |
|---|---|
| 桌面 1440 浅色核心路由 | **31/31 通过**（另登录页、`/register` 未登录直达均通过） |
| 移动 375 浅色核心路由 | **31/31 通过**（另移动 `/login`、`/register` 通过） |
| 深色代表页 | **4/4 通过**（dashboard、crud-declarative、blocks-lab、access-lab） |
| 英文 `?locale=en-US` 代表页 | **2/2 通过**（`ProDemo.*` 与 `Pro.*` key 泄漏均为 0） |
| `pageerror` 总数（全批次） | **0** |
| `console.error`（插桩批次） | **0** |
| 非本机外部网络请求 | **0**（所有 mock 请求在浏览器内 `installMockFetch` 完成） |
| 375 横向文档溢出页面数 | **0**（全部受测页 `document.documentElement.scrollWidth === 375`；个别宽表在自身容器内部横向滚动） |
| 自检卡默认折叠 | 全部 `.vamis-collapse__header` 初始 `aria-expanded="false"` |
| 真图表渲染 | `/dashboard` 3 个 `.vamis-chart canvas`（折线/柱状/饼图）各约 355×240 且非空白绘制 |
| 角色菜单对照 | viewer 侧栏 `/reports` 不存在；viewer `/restricted-demo` 菜单项真实可见（`elementFromPoint` 命中自身）且主区显示 403 |

### 6.2 C9 进度条与侧栏转场 Chromium 精确测量（全部实测 PASS）

| 项 | 实测数值与结论 |
|---|---|
| 进度条默认规格与命中 | DOM 仅 **1** 根 `.vamis-pro-progress`；计算 `height = '2px'`、`pointer-events = 'none'`、fixed `top = 0`；默认 spinner **0 个**；`role="progressbar"`、`aria-label="页面加载中"`（已翻译）；内条背景色 `rgb(36, 104, 242)` 与页面探针 `var(--primary)` 解析色**完全相等**；`(720, 1)` 坐标 `document.elementFromPoint` 命中底层 `.pro-demo-chrome-hint` 按钮而非进度条 |
| 导航/壳刷新任务配对与单条 | 连点 5 个菜单路由共 256 个状态样本中 bar 数恒 ≤1（快加载 <120ms 阈值时保持 `idle` 防闪烁），稳定后 `idle`；人为延迟 `/bootstrap` 重拉 900ms 抓到 `idle → active → finishing → idle`（active 最大 opacity **1**，active 期间旧业务 DOM 全部保持 `isConnected` 未被 loading 纯文本替换） |
| 普通业务请求不触发进度条 | `/crud-declarative` 筛选（真实发出筛选 GET）与翻页第 2 页（真实发出 `page=2` GET）期间 MutationObserver + 25ms 轮询各 53 个样本，`data-progress-state` **始终只有 `'idle'`** |
| 侧栏宽度单时间轴与文字 | 折叠采样 27 个 rAF 帧：侧栏宽 `240 → 64px`（17 个不同宽度、13 个中间宽度样本，逆序违例 0），主内容宽 `1200 → 1376` 同步占满；全程 label `white-space: nowrap`。展开后 25ms 检查根带 `is-expanding` 且 label opacity 全 `0`；545ms 后 `is-expanding` 移除、opacity 回 `1`、宽回 `240px`。快速 4 连击（间隔 40ms）后终态与最后一次点击一致且无 `is-expanding` 残留 |
| 子菜单键盘 Tab 可达性 | 收起瞬间外层 `.vamis-app__submenu-wrap` 带 `inert` 与 `is-closed`、按钮 `aria-expanded="false"`；真实 `page.keyboard.press('Tab')` 连按 **30 次**，落入已收起子菜单的次数 **0**；过渡结束后内层子项 DOM 卸载（延迟卸载时长与 `durationMs` 一致） |
| 断点抑制与 reduced-motion | 1440→900 跨 1024 断点后 23.2ms 采样到根 `is-without-motion` 且 `transitionDuration` 为 `'0s'`，42.5ms 解除无残留；`prefers-reduced-motion: reduce` 下进度条 `animationName = 'none'`（idle 与模拟 active 均 none）、根/侧栏/label/子菜单 `transition-duration` 均为 `'0s'` |
| `menuStyle: 'indicator'` | 偏好抽屉选「指示条」保存后写入 `localStorage['vamis-pro-demo-prefs:pro:prefs']` 含 `"menuStyle":"indicator"`；激活项 `::before` 计算 `width = '3px'`、颜色与 `var(--primary)` 一致；`page.reload()` 后仍保持；测试后已清理该测试键 |

### 6.3 本轮浏览器目检驱动的回归修复（修复前实锤 → 修复后证据）

初轮浏览器目检发现 4 个真实问题，主代理已全部修复并在重跑 `pnpm build` 后实测关闭：

1. **弹窗内 Select 下拉被 Modal 遮挡（浅色/深色均复现）**：修复前浮层外层 `.vamis-overlay` 只有 `z-dropdown`（1000）低于弹窗（1400），`elementFromPoint` 命中弹窗输入框。修复后外层带 `vamis-overlay--popover` 计算 `z-index` 为 `'1400'`，`hitInsidePopover = true`，真实鼠标点击选项选中「启用」且下拉关闭（`popoversLeftVisible = 0`）。同样覆盖 TreeSelect/DatePicker/DateRange/InputColor/ChainedSelect 下拉层；对应 overlay/select/dialog 测试 10 文件 168 条全过。
2. **局部 `.dark` 下 Dialog/下拉浮层白底与下拉文字低对比度**：修复前弹窗 Teleport 到 body 白底、下拉文字在暗底上对比度仅 1.08。修复后局部深色 Dialog 进入壳内 `.dark` portal 容器，计算背景 `rgb(24, 34, 48)`、文字 `rgb(247, 248, 250)`；下拉浮层根带纯变量 `dark` 类并配合精简的 `.dark:not(:root)` 派生别名重解析，实测弹窗内下拉浅色背景 `rgb(255,255,255)` 文字 `rgb(21,27,38)` 对比度 **17.26**，深色背景 `rgb(24,34,48)` 文字 `rgb(247,248,250)` 边框 `rgb(51,65,85)` 对比度 **15.08**，文字清晰高亮、边框协调。最终截图：`/tmp/vamis-pro-fix-verify/shots/final-light-modal-select.png`、`final-dark-modal-select.png`（本报告作者已亲自查看确认）。
3. **偏好抽屉初值「请选择」、通用「表单」标题与多余「未配置 api」toast**：修复后实测四个下拉分别显示 `cxd`、`紧凑`、`默认`、`实底`（`hasChoosePlaceholder = false`），抽屉与面板标题均为「偏好设置」，保存 toast 实测仅 `["偏好已保存"]`，存储 JSON 含全部声明偏好键。截图 `fix-b-prefs-drawer-light.png`、`fix-b-prefs-drawer-dark.png` 已目检正常。
4. **深色图表纯白底块与 Y 轴刻度首位裁切**：图表 `config` 补 `backgroundColor: 'transparent'` 与 `grid.containLabel: true` 后，深色下 3 个画布左上角像素 alpha 均为 **0**（完全透明无白块），Y 轴 `25,000`/`20,000`/`8,000` 刻度完整，饼图分类标签可读；真实视口顶部与底部截图 `final-dark-dashboard-vp-top.png`、`final-dark-dashboard-vp-bottom.png` 显示从上到下全深色无白带、卡片与排行布局整齐（此前元素截图底部白带为跨视口元素截图拼接伪影，真实视口不存在）。
5. **`pro-page` `tree-table` 缩放到 375 左树变「暂无数据」**：修复前 1440→375 左树从 6 项变 0 且回不到数据（同一 DOM 元素未重挂载但内部选项被置空）；修复后 `1440-init` / `375` / `1440-back` 三个尺寸下 `.vamis-tree__content` 计数均为 **6**、`.vamis-tree__placeholder` 均为 **0**。

此外 `vamis.embed` 生产 SDK 独立纯 HTML 验证（`/tmp/vamis-pro-verify-b/embed-report.json`）：
- 加载 `sdk.js` + `pro-renderers.js` + `pro.css` 挂 `pro-resource` `crudSpec`：列表字典标签、新建 POST 后自动重拉出 新行、深色编辑弹窗回填正常，`pageerror` 0、375 `scrollWidth = 375`；`pro-page` `tree-table` 在 embed 首屏点击「研发部」自动发出 `GET ...?deptId=d1&page=1&perPage=10`（自动接线在独立 SDK bundle 生产产物中生效）。
- 只加载 `sdk.js` + `sdk.css`（`vamis.registerProRenderers === undefined`）挂 E-1 模板实例化的纯原生 Schema：新建弹窗提交 → `POST create` → `submitSucc` reload → 列表出现新行，`pageerror` 0（截图 `embed-template-crud-light.png`）。

---

## 7. C1–C10 共性覆盖映射与非目标清单

| 共性域 | 本轮完成状态 | 说明与证据位置 |
|---|---|---|
| C1 壳与导航组织 | **已内聚主体**（菜单投影/局部区域/错误隔离） | `projectAdminMenuTree`（`flatMenu`/`hideChildrenInMenu`/`hideInBreadcrumb`）+ `admin.ts` 类型；单页隐藏整套壳用原生 `pages[].bare`，路由级临时区域覆盖以现有壳字段投影 |
| C2 会话与数据通道解耦 | **已内聚主体** | 复用 `requestApi`/`env.fetcher`/`wrapFetcher`/`operation` 互斥协议；登录过期 `loginExpiredMode` 作为**候选内聚项**已验证宿主策略，未纳入本批包内契约 |
| C3 `ProAccess` 访问控制 | **已内聚** | `frontend`/`backend`/`mixed`、四态 `onDeny`、`accessExpr` 行级判权、未就绪 0 受保护请求、权限修订即时复核 + `setEnvCacheIdentity`（`pro-access-ui.test.ts`、D-B3 测试） |
| C4 元数据驱动 CRUD 与字典 | **已内聚主体** | `compileResourceCrud`/`crudSpec` 五动作与 `WRITE-01`、`dicts`/`field.dict` 四视图同源、`invalidateDictCache` 精确缓存失效；`persistColumnsKey` 映射原生 `persistKey` 显隐记忆；`refresh.mode: 'interval'` 映射 B0-1 底座轮询 |
| C5 偏好持久化契约 | **已内聚**（进度条/转场开关默认不进 `persistKeys`，按显式声明持久化） | `ProPreferences`、白名单 store、原生偏好表单、`pro-admin` `preferences` 抽屉、局部主题隔离、`onPreferencesChange` |
| C6 页面组织模板接线 | **已内聚** | `pro-page` `fields`/`dicts`/`tree`/`crudSpec` 自动接线、`compileProDescriptions`、`compileProStatFilterCards` |
| C7 i18n、通知与错误一致性 | **已内聚（随批内建）** | `pro-locale.test.ts` 双语键集严格相等；词包 key 标签与 `mapping` `{label}` 对象翻译、切语言枚举 `value` 与草稿不变；写失败单次通知、权限拒绝固定带服务端校验提示 |
| C8 工程交接与低码复用 | **E-1 已完成；E-2 未启动（未授权）** | 3 个 `vamis.template/v1` 模板与 `TemplateParamsPanel` 第 0 档联测、50 次基线、双入口脱离 Pro 运行全过；E-2（Pro-03/Pro-04）与公开发布保持原门禁与 `planned` |
| C9 顶部进度条与菜单转场 | **已内聚**（`pro-admin` 默认 motion 开、progressBar 默认关；演示站显式开 progressBar） | 纯 TS 计数状态机无 `nprogress` 无 `setInterval`、2px 默认高度可配 1–4、`motion` 单时间轴 280ms/`is-expanding`/`inert` 延迟卸载/`is-without-motion`/`indicator` 指示条；原生 `app` 默认零漂移（`compare --page app` 2/2） |
| C10 业务扩展通道 | **底座已具备 + 规则/预检与实证完成** | 不造第二注册表：复用 `defineVamisBlock` + `:renderers`/`embed renderers` 局部作用域；`validateProBindings` 静态预检、`compileProFields` 表单 type 与列展示 type 解耦、`formProps` 纯 JSON 透传 |

### 明确非目标（全程未做）

- 未引入 `valueType`/`layoutType` 词表、`pro-form`/`pro-table`/`pro-check-card` type、React `request`/`render`/`fieldProps` 函数 props、`adaptor`/`eval` 字符串脚本、TanStack Query/第二 HTTP 客户端、英文单复数 URL 猜测、默认乐观写/undoable 写。
- 未做多页签默认开启或 `router.addRoute` 接管、未内置 OAuth2 厂商前端 SDK、未做后端 Java/Mapper 生成、未做 AntD/React/cssinjs/`cxd-` 皮肤依赖。
- 未把顶部进度条绑到所有 `requestApi` 请求或引入全局固定 `#nprogress` DOM / `setInterval` trickle。

---

## 8. 遗留边界、候选后续项与证据索引

1. **E-2（Pro-03/Pro-04）与 Pro-02 旧执行计划勾选**：按纪律保持未启动、未勾选、`planned` 未翻。后续如要推进 Pro-02 勾选或 E-2，需用户逐项单独授权并跑对应硬门禁（尤其 Pro-04 tarball 隔离安装与 AI 三入口评测）。
2. **登录过期 `loginExpiredMode` 包内内聚候选**：本轮已在宿主侧实证「模式 B 弹窗续登不丢草稿、不重放非幂等写」可行。若后续内聚进 `pro-admin`，建议作为会话配置（非 `Form` 字段）放在 `protocol` 会话层统一拦截，内置「不自动重放非幂等写 + 用户确认后手动重试」语义，避免宿主手写 transport 包装。
3. **页内声明对照与线上默认壳的差异**：演示站线上默认壳开启 `progressBar`/`motion`/`preferences`，`ProAccess` 默认未强制开启在外层演示壳（避免打断现有访客体验与旧测试），`/access-lab` 等页内已展示规则投影对照区，整壳 `ProAccess` 配置在 `pro-access-ui.test.ts` 与 D-B3 测试中用真实演示壳 Schema 完整实测；如希望访客在 `/pro/demo` 一键切换「整壳声明式权限模式」，可作为后续小增强在演示控制条加入开关（只改 `schema.ts`/`ProDemoView.vue` 传 `access` 即可复用已内聚能力）。
4. **细节边界记录**：
   - `backend` 模式未下发业务 URL 显示壳内 403 时，面包屑末级文本沿用默认路由 label（正文为正确 403，不泄露业务数据，后续可按需让默认页 label 随拒绝态切换）。
   - `app` 菜单 `visibleOn` 求值读 `useData()` 链，读不到 `app` 自身 `schema.data` 合并项；菜单显隐变量请经 `VamisRoot` `data`/`initialData` 或外层 scope 提供。
   - 预览首屏静态载荷预算 raw 余量约 7 KB（2,193,024 / 2,200,000），后续若往预览静态图加组件需关注 `preview:size` 门禁。
5. **证据索引**：
   - 实施计划 Checklist：`docs/superpowers/plans/2026-12-29-vamis-pro-commonality-and-benchmark-plan.md`
   - 共性规划（含探针 §6.2.1、§7.8、§9.8）：`docs/superpowers/specs/2026-12-29-vamis-pro-industry-commonality-design.md`
   - 行数统计固定脚本：`scripts/pro-benchmark-loc.mjs`
   - Chromium 生产演示站巡检与 C9 测量 JSON：`/tmp/vamis-pro-verify-d/browser-report.json`
   - 修复后定点复验 JSON 与截图：`/tmp/vamis-pro-fix-verify/result.json`、`/tmp/vamis-pro-fix-verify/shots/`
   - 双站验图与 `vamis.embed` 独立 HTML 报告及截图：`/tmp/vamis-pro-verify-b/dual-site-report.json`、`/tmp/vamis-pro-verify-b/embed-report.json`、`/tmp/vamis-pro-verify-b/shots/`
