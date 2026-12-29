# Vamis Pro 业界共性能力与示例对标验证实施计划

- 版本：1.2
- 日期：2026-12-29
- 模块：vamis-pro、packages/vamis 底座壳与 CRUD、playground 企业后台示例与 SDK 验收
- 状态：已完成

> 设计真源：[Vamis Pro 业界共性能力提取与演进设计规划](../specs/2026-12-29-vamis-pro-industry-commonality-design.md)（v1.2，下称「共性规划」）。
> 本计划是上述设计规划与 §9 示例对标方案的执行拆解、文件归属与实测证据 Checklist 真源。所有勾选必须有对应测试命令输出、对照报告或浏览器截图证据；未实测通过的一律保持未勾。

---

## 1. 授权范围与硬边界

本轮用户指令「将前面的交流成果编写实施计划，并开展实施」构成对共性规划 G-A～G-D、G-E（仅 E-1）、轨道 A（B0-1/B0-2 与 C9 所需底座扩展字段）、B0 探针 P-01～P-15 及示例对标 D-B1～D-B4 的实施授权。

### 1.1 本次实施范围（做）

1. **B0 探针 P-01～P-15**：源码精读 + 必要挂载验证，结论与证据行号回填共性规划 §6.2。
2. **D-B1（先行或并行于 G-A 纯函数部分）**：在 `playground` 内完成 §9.4 全部「立即可做」对标页面与原地升级、扩展 `/api/pro-mock/` 同构双通道 Mock、每页「可行性自检卡」与 `/pro` 落地页「在线验证」深链及诚实状态角标、线 A/B/C 三线自动化测试、C10 局部 `:renderers` Block 实证（阈值矩阵 + 悲观写销售管道看板）、登录过期「跳登录页 vs 弹窗续登不丢草稿」宿主策略实证；产出首份实测可行性报告与胶水有效代码行数基线。
3. **G-A（轨道 A + 轨道 B 纯编译核心）**：
   - 轨道 A：B0-1 `CRUD.vue` 实现 `interval` / `silentPolling` / `stopAutoRefreshWhenModalIsOpen`（Amis 6.13 语义，最小 1000ms、静默不闪 loading、弹层打开暂停、卸载清理）；B0-2 `vamis-core/src/utils/app.ts` 菜单 `visibleOn` 求值。两者跑 `pnpm sdk:build` + `pnpm compare --page crud` / `--page app` 与对应 Amis/Vamis 双站验图；探针若发现其他 Amis 原生已有而底座缺失的小项（如 Form 校验失败滚动定位若属 Amis 原生语义），按 P-10 回所属包补齐并补对照。
   - 轨道 B：`vamis-pro` 纯函数 `src/resource/{fields,dict,overrides,compile-crud}.ts` 与 `validate-pro.ts`（C10 静态预检纯函数）、`ProErrorCode` 扩展、双语词包、包根导出与纯度/负向测试。
4. **G-B + D-B2**：`pro-resource` `crudSpec`、`pro-page` `fields`/`dicts`/`tree` 接线、`compileProDescriptions` / `compileProStatFilterCards`、`invalidateDictCache`、字典同源与缓存精确失效、C10 自定义 Block 与 `compileResourceCrud` 协同（表单/列 type 解耦、局部作用域隔离）；D-B2 将 `/crud-general` 等切到 `crudSpec` 声明并实测胶水有效行数下降 ≥60%，线 A 原生 Schema 双入口独立运行继续全过。
5. **G-C + D-B3**：`ProAccess`（`frontend`/`backend`/`mixed`、角色/权限码 `all`/`any`、`accessExpr` 行级判权、四态 `onDeny`、未就绪 0 受保护请求、权限修订即时复核当前页 + `setEnvCacheIdentity` 缓存分区与在途 abort、0 `router.addRoute`）、`projectAdminMenuTree`（`flatMenu`/`hideChildrenInMenu`/`hideInBreadcrumb`）；C9-A/B 进度条纯 TS 状态机 `createProProgressController` + `pro-admin` 单一可见进度条集成 + `App.vue`/`AppAsideNav.vue`/`styles.css` 可选 `motion`/`menuStyle`/独立 `app` `progressBar`（未传时原生 `app` 零漂移，`compare --page app` 验证）；D-B3 权限页提供 `ProAccess` 声明版对照。
6. **G-D + D-B4**：`ProPreferences` 纯数据契约、`pickPersistablePreferences`/`mergeProPreferences`/`toThemeChrome`/`createProPreferencesForm`、`runtime.ts` `ProStorageAdapter`/`createProPreferencesStore`（损坏回退、namespace 隔离、QuotaExceeded 内存回退）、`pro-admin` `preferences` 抽屉与预览/保存/关闭确认、`onPreferencesChange`；演示站 `demo-style-designer.ts` 去重改调包内 API；D-B4 演示站开启 `progressBar`（默认 2px）与 `motion` 并持久化可选项。
7. **G-E（仅 E-1）**：`src/presets/templates/` 纯数据 `vamis.template/v1` 预编译模板 + `TemplateParamsPanel` 第 0 档联测 + 50 次实例化/挂载/卸载资源基线 + 产物脱离 `vamis-pro` 双入口运行。

### 1.2 明确不做（未授权或显式非目标）

- **Pro-03 / Pro-04 / E-2 不启动**：LCDP `UiApplication` 清单编译、协同 `baseRevision` 修改、多页签（含多页签隔离基线立项）、AI 三入口交接评测、ESM+d.ts+预编译 CSS 库构建产物化与空目录 tarball 安装、`npm-public-publish` 等 `PRO_CAPABILITY_MANIFEST` `planned` 翻转、`private: true` 修改，一律不动。`oauth2-vendor-sdk-builtins` 保持非目标。
- **旧执行计划 Checklist 纪律**：`docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md` §9.1（Pro-02）、§9.2（Pro-03）、§9.3（Pro-04）未勾项保持未勾；共性规划 §5.3 规定 G-A/G-B 与 Pro-02 有交集的项「届时申请勾选」，本次不预勾。Pro-02 资源契约模型与业务词包热切若在 G-A/G-B 顺带覆盖，只在本计划与共性规划记录实测证据，不改旧执行计划勾选状态。
- **设计器物料面板桥接不越界**：`BlockContract → ComponentContract` 与外部契约注入由《组件契约的设计器配套规划》统一推进，`vamis-pro` 不私造设计器面板框架。
- **不碰外部与竞品仓**：`../amis` 与 `/Users/maxid/Develop/IdeaProjects/platform/xdmp/xdmp-frontend` 只读不改。
- **不引入违禁机制**：不加 `valueType`/`layoutType`/`pro-form`/`pro-table` 词表或 type；不加 `nprogress`/React/AntD/Element Plus/`vxe-table`/TanStack Query 依赖；Schema 中无函数、`adaptor`/`onClick` 脚本、`eval`/`new Function`；不按资源名猜 URL/单复数；写操作全部悲观写守 `WRITE-01`（不自动重放超时写、乐观写或 undoable 写）；不调 `router.addRoute`。
- **Git 与记忆纪律**：本轮未要求提交，**不执行 `git commit` / `git push` / `git reset` / `git checkout --` / `git stash`**；不写 OpenViking。

---

## 2. 并行工作区安全与工程纪律

1. **开场脏文件快照（`DIRTY_BEFORE`，2026-12-29 记录）**：以下文件/目录在本任务开始前已被其他并行任务修改或新建，本任务**绝不整文件覆盖、不还原、不提交**，必须修改其中个别文件时只做最小精确增量并保留其改动：
   - `docs/superpowers/plans/2026-12-26-vamis-component-contract-execution-plan.md`
   - `docs/superpowers/specs/2026-10-24-sdk-compare-report.md`
   - `packages/vamis-core/__tests__/form-item.test.ts`
   - `packages/vamis-core/__tests__/spec-layout.test.ts`
   - `packages/vamis-core/src/formula.ts`
   - `packages/vamis-core/src/utils/form-item.ts`
   - `packages/vamis-sdk/__tests__/heavy-input-batch-ui.test.ts`
   - `packages/vamis-sdk/__tests__/input-formula-contract-runtime.test.ts`
   - `packages/vamis-ui/src/styles.css`（本任务仅允许在 C9 阶段按 `.vamis-app--motion` 作用域**追加**规则，不改动既有规则块）
   - `packages/vamis/src/renderers/form/InputFormula.locale.ts`、`InputFormula.meta.ts`、`InputFormula.vue`、`input-formula/`（目录）
   - `packages/vamis-sdk/__tests__/input-formula-enhancements-ui.test.ts`
   - `docs/superpowers/specs/2026-12-29-vamis-designer-contract-support-plan.md`
   - `CONTEXT.md`（主代理专属按行前缀精准替换本任务两行，禁止整行覆盖他人新增内容）
   - 本任务自有设计文件：`docs/superpowers/specs/2026-12-29-vamis-pro-industry-commonality-design.md`（含 `packages/vamis-core/__tests__/spec-layout.test.ts` 中已登记的本规格白名单行，不动白名单其他行）。
2. **子代理文件互斥分区**：同一时刻并行派发的编码子代理必须拥有**互不相交的文件集合**；共性规格文档、`CONTEXT.md`、实施计划 Checklist 的汇总回写统一由主代理（或串行单点）执行，避免并行写同一 Markdown。子代理只读参考仓、禁止 `git` 写操作、禁止联网安装新依赖。
3. **测试与命令口径**：
   - vitest 统一 `pnpm --filter @maxid-open/vamis-xxx exec vitest run <paths> --maxWorkers=2`（最多 4，严禁 `test -- --maxWorkers`）。遇纯 `Test timed out` 用 `--maxWorkers=1` 或 `2` 复核。
   - `vamis-pro` 边界硬规则：非 `src/runtime.ts`、非 `src/renderers/` 文件**只能 `import type` from `@maxid-open/vamis-core`**（禁值 import、禁 `vue`）；`src/runtime.ts` 与 `src/progress-controller.ts` 纯 TS 无 `vue` 无 DOM；全包 workspace 依赖只允许 `@maxid-open/vamis-core`（`package.json` 现有 `peerDependencies`/`devDependencies` 不新增其他 workspace 包）。
   - 组件不带 `<style>`；CSS 只进 `packages/vamis-pro/styles.css`（Pro 私有类）或 `packages/vamis-ui/src/styles.css` 指定作用域（底座 `app` 类），颜色一律 token / `color-mix`（禁 hex、禁 `cxd-`）。
   - 文档示例只用 ` ```json ` / ` ```yaml ` / ` ```ts ` 围栏，禁 ` ```schema `；代码与文档中禁出现旧框架自称或第三方假主机字面串。
4. **端口与浏览器**：不抢占、不杀 `5173`/`8888` 等已有进程；Playwright / Vite 验证使用独立空闲端口（如 5186+ 动态探测空闲端口），截图证据放 `/tmp/vamis-pro-verify-<批次>/`（不进 git）。

---

## 3. 批次依赖与执行顺序

```text
阶段 P0：B0 探针 P-01~P-15（只读核实 + 挂载验证）
   ├──► 工作流甲（playground + SDK 新测试）：D-B1 示例对标与三线初测
   │         └──（待 G-B）► D-B2 切 crudSpec/dict ─►（待 G-C）► D-B3 切 ProAccess ─►（待 G-D）► D-B4 切包内偏好与动效
   └──► 工作流乙（底座轨道 A + vamis-pro）：G-A（B0-1/B0-2 + 纯编译核心 + validateProBindings）
             └──► G-B（crudSpec / pro-page fields / dict / presets）
                   └──► G-C（ProAccess + 菜单投影 + C9 进度条与 motion）
                         └──► G-D（ProPreferences + 持久化 + demo-style-designer 去重）
                               └──► G-E E-1（vamis.template/v1 模板与第 0 档联测）
最终收口：全量测试 / typecheck 0 / build + preview:size / version:check / registry / 守卫 / Chromium 全站巡检 / 文档与 CONTEXT 回写
```

工作流甲（只改 `playground/**`、`packages/vamis-sdk/__tests__/pro-demo-benchmark*.test.ts`、`scripts/pro-benchmark-loc.mjs`）与工作流乙（只改 `packages/vamis/src/renderers/CRUD.vue`、`packages/vamis-core/src/utils/app.ts` 及对应测试、`packages/vamis-pro/src/resource/**` 等）文件互斥，可并行推进；涉及 `packages/vamis-pro/src/renderers/compile.ts`、`pro-admin.ts`、`pro-resource.ts`、`pro-page.ts`、`index.ts`、`error.ts`、`locales/*` 的 G-B 及以后批次严格串行。

---

## 4. 分批任务拆解与验收 Checklist

### 4.1 阶段 P0：B0 探针（P-01～P-15）

- [x] P-01～P-12 全部给出「结论 + 源码文件行号 / 挂载测试证据」并回填共性规划 §6.2.1（2026-12-29 完成）。
- [x] P-13（`chart` 折线/柱/饼配置与点击事件）、P-14（`calendar` 数据源/视图/事件与 375px）、P-15（`Form` 校验失败滚动定位、`tree` 父子勾选与值字段、`Table` 固定列 `fixed`）全部给出定论并回填 §6.2.1；发现的 Amis 原生底座缺口（Form 校验失败滚动聚焦、CRUD 列 `fixed`）已走轨道 A 补齐并附单测（compare 对照随 G-B CRUD 增量后统一串行跑）。

### 4.2 工作流甲：D-B1 → D-B4 示例对标与三线验证

#### D-B1（现有能力全量对标与三线初测）

- [x] **Mock 网关扩展（`playground/src/pro/server/`）**（首批已完成：资源/字典/角色/日程/看板/注册/请求日志端点，`resetProMock()` 全复原，`mock-externalization` 通过）：新增纯 TS 数据与路由模块并在 `handler.ts` 分发、`resetProMock()` 复原；覆盖通用资源 CRUD（显式 `url`、非 `id` 主键场景、`version` 乐观锁冲突、`ownerId`/`deptId`/字典字段、故障场景 `writeFail500`/`writeBusinessError`/`delayMs` 等，沿用现有 `order-center.ts` 协议信封与错误码风格）、字典类型与字典项（带 `dictVersion` 递增）、角色-菜单权限表、部门树、日程、时间线日志、注册接口、看板阶段移动接口（支持模拟 403/500 失败验证回滚）。保持 `server/` 零 Vue/Node fs 依赖与 `mock-externalization.test.ts` 分层断言通过。
- [x] **纯 Schema 配方模块（放 `playground/src/examples/pro/` 新增文件，供 `server/bootstrap-schema.ts` 组装菜单）**（首批已完成 20 余个页面与自检卡配方组装并 20/20 测试通过；剩余 Block 实现挂载、登录过期弹窗续登与 `/pro` 深链联动在 Wave 2 收口后勾总项）：保留现有全部 URL 与页面语义，新增分组与页面：（20 余个对标页 + 参数/隐藏/认证页与默认收起自检卡已组装；`/dashboard` 升级原生 `chart` 折线/柱/饼并保留原锚点文案与 `GROSS_REVENUE` 角色投影；`pro-demo-benchmark-recipes-ui.test.ts` 20/20 通过，词包 zh/en 键集相等）
  - `/dashboard` 原地升级：`tabs`「分析看板」（`chart` 真折线/柱/饼 + 指标卡 + 排行）与「工作台」（快捷入口、待办、动态 `timeline`），保留 `.pro-demo-page-dashboard`、`演示数据`、`趋势`。
  - 表单族：`/form-basic`、`/form-step`（`wizard` → 结果页）、`/form-advanced`（主从 `input-table`/`combo`、`visibleOn`/`requiredOn`/`staticOn`、富文本、`WRITE-01` 失败保留明细）、`/form-validation`（长表单底部必错字段验证滚动定位、值格式化与数组字段）。
  - 列表族：增强或新增高级列表对照（`filterTogglable`/`columnsTogglable`/`bulkActions`/`export-csv`/URL 同步白名单，视 `pro-resource` 透传探针结论决定原地或新增互链）、`/crud-general`（原生 `crud`+弹层 `form` 五动作 + `WRITE-01` 全语义 + 版本冲突）、`/list-cards`（搜索 + tabs + `cards`/列表视图切换）、`/tree-master`（左部门 `tree` + 右 `crud` 联动重置第 1 页 + 固定列）。
  - 详情与结果：`/detail-basic`、`/detail-advanced/:orderNo`（参数路由菜单隐藏 + 摘要 + `tabs` 懒加载 `property`/`timeline`/关联 `crud`）、`/result-flow`（成功/失败结果引导与失败草稿重试）。
  - 权限与系统：`/access-lab`（角色/权限码/当前用户模拟器 + 行级 `ownerId` `visibleOn`/`disabledOn` 对照）、`/menu-visibility`（四态显隐矩阵 + `/restricted-demo` 菜单可见但 403 + 参数路由隐藏可直达对照）、`/system/dict`（字典项 CRUD 保存后同页与跨页 `select` `source` 与 `crud` `mapping` 标签同步刷新、旧缓存失效）、`/system/role-menu`（角色列表 + 菜单树父子勾选授权保存 + 视角预览）。
  - 扩展与专属视图：`/calendar`（原生 `calendar` + 日程新增悲观写重拉 + 日期/事项详情侧栏）；`/blocks-lab`（C10：`demo-threshold-matrix` 与 `demo-pipeline-board` 两个 `defineVamisBlock` 组件放 `playground/src/pro/` 前端目录，由 `ProDemoView.vue` 通过 `<VamisRoot :renderers>` 局部注入；看板跨列拖拽先调显式 mock 接口成功才改列、失败回滚提示；验证表单绑定、事件联动、外部 `target` 专有动作、双实例隔离、卸载后全局 `resolveRenderer` 为 `null`）。
  - 认证增强：`/register`、`/register-result`（无壳认证页组，密码确认校验、验证码倒计时用数据域受管时间戳表达式无泄漏 interval，提交跳结果页）；`/pro/demo/login` 模式切换链接完善与登录过期对照（`demo-mock-controls` 提供下次请求 401 开关；模式 A 跳登录页，模式 B 宿主 `env.fetcher` 包装拦截 401 弹原生 `dialog` 重新认证，成功后不刷新页面、表单草稿保留、不自动重放非幂等写请求由用户确认手动重试）。
  - 每页底部默认折叠的「本页对标与可行性说明」自检面板（用已注册的 `collapse` 或 `fieldset`），标明对标竞品页面/链接、四选一承载标签（`pro-* 内聚` / `原生 Schema（vamis）` / `自定义 Block（宿主扩展）` / `宿主配方组装（待 C 项内聚）`）、实测交互清单与未内聚缺口；所有新增文案走 `ProDemo.*` 双语词包（zh/en 键集相等），菜单叶子配 `icon`。
- [x] **`/pro` 宣传页联动（`ProLandingView.vue`）**：能力矩阵与场景卡增加「在线验证」深链按钮与来源标签；角标区分「已内聚」「原生能力」「宿主扩展示范」「规划中」，`planned` 项即使已有宿主演示也显示「规划内聚中（当前为宿主组装演示）」；保留 `data-pro-matrix`、`data-cap-id` 等既有测试锚点，`pro-landing-page-ui.test.ts` 全过。（能力矩阵/场景卡「在线验证」SPA 深链、来源角标与对标验证台直达区已落地；`data-cap-badge` 与原 CTA 守卫全过，Chromium 点击 SPA 直达实测通过）
- [x] **三线自动化测试**（新增 `packages/vamis-sdk/__tests__/pro-demo-benchmark*.test.ts`，复用 `pro-demo-business-pages-ui.test.ts` 挂载辅助，必要时拆 2～3 个文件）：（线 A `pro-demo-benchmark-line-a-ui.test.ts` 6/6 双入口脱离 Pro；线 B `pro-demo-benchmark-crudspec-ui.test.ts` 15/15 与 `pro-resource-crud-ui.test.ts` 41/41；线 C `pro-demo-benchmark-blocks-ui.test.ts` 4/4 六条判据全过）
  - 线 A：核心对标页的内层原生 Schema 在不调用 `registerProRenderers` 下以 `VamisRoot` 与 `vamis.embed` 双入口跑同一交互断言函数并全过（含独立原生 `app` 壳路由）。
  - 线 B：D-B1 内聚覆盖清单与宿主组装胶水有效行数基线落盘（固定脚本 `scripts/pro-benchmark-loc.mjs`，去空行与单行注释）。
  - 线 C：Block 六条 PASS 判据全过（表单值/校验/提交白名单、事件联动、`target` 动作、看板悲观写失败回滚、多实例隔离与卸载零残留、JSON 往返重挂一致）。
  - 页面真实交互断言：分步/主从/失败保留/错误滚动定位、通用 CRUD 五动作 `WRITE-01` 矩阵（连点单飞、取消 0 请求、500/业务码失败保留输入单次通知、成功定点 reload 不污染 `store.query`、版本冲突保留输入、非 `id` 主键）、左树右表重置页码、参数路由深链与 Tab 懒加载、行级判权按钮状态、菜单四态、字典保存同源刷新、Block 闭环、注册与弹窗续登草稿不丢。
- [x] **旧回归保护**：现有全部 `pro-demo-*.test.ts`、`pro-order-*.test.ts`、`pro-landing-page-ui.test.ts`、`pro-mock-channels.test.ts`、core `mock-brand.test.ts`、pro `mock-externalization.test.ts`/`template-externalization.test.ts` 全绿（原语义断言只增不减；非核心 CSS 选择器若因换真 `chart` 必须调整则最小修改并说明）。（全部旧 `pro-demo-*`/`pro-order-*`/landing/外置守卫/`mock-brand` 全过；唯一 `display-extra.yaml` 冒烟失败来自 HEAD 并行提交 `384b4c9e` 的 `OfficeViewer`，与本刀无关，归属证据见报告 §2）
- [x] **门禁与视觉**：`pnpm typecheck` 0、`version:check`、i18n/style/mock-brand/spec-layout 守卫通过；Chromium 1440px 与 375px、浅色与深色逐页截图目检，`pageerror` 为 0、375px 无横向破版；实测可行性报告写入 `docs/reports/`。（`typecheck` 0、`version:check`/`registry:check`/`git diff --check`/core `style-system` 与 `spec-layout`/`mock-brand` 全过；生产构建 Chromium 74 条页面记录：桌面 31/31、移动 31/31、深 4/4、英 2/2，`pageerror` 0、外部请求 0、375 溢出 0，截图目检后修复的 5 处问题全部复验关闭）

#### D-B2（前置：G-A + G-B 验收完成）

- [x] `/crud-general` 等通用 CRUD 切 `crudSpec`，字典与业务字段切 `dict` 同源，详情/左树右表提供 `pro-page` `fields`/`tree` 接线对照；自检卡标签改「`pro-resource` `crudSpec` 内聚」（仅已内聚部分）。（采用「原生基线页保留 + 并列声明对照页」：新增 `/crud-declarative`、`/dict-declarative`、`/detail-declarative`、`/tree-table-declarative` 承载 `crudSpec`/`dict`/`pro-page` 内聚并互链，自检卡标 `pro-* 内聚`）
- [x] 胶水有效行数较 D-B1 基线下降 ≥60%（同脚本同口径实测）；`WRITE-01` 双入口矩阵全过；线 A 原生独立挂载继续 100% 通过。（同脚本 `scripts/pro-benchmark-loc.mjs` 实测 175 → 17 行降 **90.29%**（≥60% 通过），核心 `crudSpec` 配置 175 → 33 降 81.14%；左树右表整页 72 → 42 降 41.67% 如实记录）

#### D-B3（前置：G-C 验收完成）

- [x] `/access-lab`、`/menu-visibility`、`/system/role-menu` 提供 `ProAccess` 声明版对照；权限变更不刷新页面即时复核当前路由（403/`fallback`/恢复）且在途旧请求 abort、`permissionRevision` 分区更新；宿主权限 `watch` 胶水清零（声明版区域）；`addRoute` 0 调用、401/403 分离。（三页新增纯原生声明对照区并复用模拟器数据域；整壳 `access` 声明复测 `pro-demo-benchmark-access-pro-ui.test.ts` 8/8 通过：实时复核当前页、在途 abort、分区更新、`addRoute` 0、401/403 分离）

#### D-B4（前置：G-D 验收完成）

- [x] 演示站偏好抽屉改 `createProPreferencesForm` + `createProPreferencesStore`（或包内 `pro-admin` `preferences` 入口），删除 `demo-style-designer.ts` 重复持久化代码；开启 `progressBar`（2px）与 `motion`。（演示站开启包内 `pro-admin` `preferences` 抽屉并用 `createProPreferencesForm` + 包内 store 持久化 `progressBar`/`motion`/`menuStyle`；同时样式设计器持久化改调 `createProPreferencesStore`）
- [x] 偏好保存/刷新恢复/多 `namespace` 隔离/损坏回退全过；菜单遍历进度条不卡死不叠双条、普通 CRUD 翻页不触发；侧栏文字不折行、收起子菜单 Tab 不可达；`/pro` 矩阵标签与 `PRO_CAPABILITY_MANIFEST` 及实测一致（`planned` 仍标规划中）。（多 `namespace` 隔离/损坏回退全过；Chromium 实测保存偏好不触发进度条自闪、侧栏文字 `nowrap` 不折行、收起子菜单 `inert` 且 30 次 Tab 0 误入、重载恢复 indicator；`/pro` 角标与 manifest 一致）

### 4.3 工作流乙：G-A → G-E 共性内聚

#### G-A（轨道 A B0-1/B0-2 + 资源纯编译核心 + C10 静态预检纯函数）

- [x] **B0-1 CRUD 轮询（代码与单测已完成，compare 对照待 G-B CRUD 持久化增量后统一跑）**：读 `../amis/packages/amis/src/renderers/CRUD.tsx` 对应实现确认精确语义（`interval` 最小 1000ms 夹紧、`silentPolling` 静默拉取不清空列表/不闪 loading、`stopAutoRefreshWhenModalIsOpen` 弹层打开暂停）；在 `CRUD.vue` 用统一受管 timer 实现（复用 core 已有轮询工具若有），卸载/停用清零定时器；先写 fake timer 失败测试再实现；同步契约/词包若需；跑 `pnpm sdk:build` + `PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page crud` 与双站验图；不上调组件百分比（除非规则允许且达标，默认不动）。
- [x] **B0-2 `app` 菜单 `visibleOn`（代码与单测已完成，compare 对照待统一跑）**：在 `packages/vamis-core/src/utils/app.ts` 菜单构建处按标准 `evalExpression`/可见性工具对当前数据域求值，保持 `visible === false` 优先与参数路由隐藏规则不变；单测覆盖真/假、与 `visible:false` 叠加、深层 `children`；跑 `pnpm compare --page app` 与双站验图。
- [x] **纯编译核心**：新增 `src/resource/fields.ts`（`ProResourceField`、`compileProFields`、`formProps`/`columnProps` 危险键抛错 `INVALID_RESOURCE_SPEC`、业务纯 JSON 参数透传、列展示保守映射与 `display.list` 优先级）、`dict.ts`（`ProDictSpec` 校验、静态 `options`→`map`/`options`、远程 `source` 片段）、`overrides.ts`（`withResourceActionOverrides`、`mapSchemaNodes` 深拷贝零共享引用）、`compile-crud.ts`（`compileResourceCrud`：`list` 未绑 URL/operation 或启用写动作未绑接口、`dict` 悬空、`interval` 在 B0-1 未就绪时精确到 path 抛 `ProCompileError`；写动作生成 `dialog`/`drawer` + `form` 守 `WRITE-01`，`onEvent.submitSucc` 发不带 `data` 的 `reload` 目标 CRUD `name`；`sensitive` 字段不进 URL 同步；主键 `primaryField` 可配；CRUD 筛选键以 P-03/P-09 核实的真实字段名为准）。
- [x] **`validateProBindings`**：`src/resource/validate-pro.ts` 纯函数静态扫描 `type`（含 `body`/`columns`/`items`/`dialog`/`drawer`/`filter`/`action` 等嵌套容器）对照内置已知集合 ∪ `options.customTypes` ∪ `options.knownTypes`，输出 `{ path, type, message }` 诊断数组；未知自定义 type 在未声明时给出精确 path 诊断（P-12 结论定级）。
- [x] **配套与纯度**：`src/error.ts` 追加 `'INVALID_RESOURCE_SPEC' | 'INVALID_ACCESS_RULE' | 'INVALID_PREFERENCE' | 'INVALID_DICT' | 'INVALID_SHELL_CONFIG'`；`locales/zh-CN.ts`、`en-US.ts` 键集相等新增 `Pro.*` 文案；`src/index.ts` 导出纯函数与类型；`src/resource` 下文件仅 `import type` core；新增 `__tests__/{resource-fields,resource-compile-crud,resource-overrides,validate-pro-bindings}.test.ts`：深冻结入参不变、两次 `JSON.stringify` 字节一致、JSON 往返恒等、输入输出引用交集 0、无函数/`adaptor`/`onClick`、负向 path 精确；`package-boundary.test.ts`、`pro-locale.test.ts`、`pro-schema-meta.test.ts`（meta 变更时同步）全绿；旧 `pro.test.ts`/`page-layout.test.ts` 快照 0 修改通过。

#### G-B（`crudSpec` 接入、字典同源、`pro-page` 接线与预置）

- [x] `src/presets/description.ts`（`compileProDescriptions` → 原生 `property`）、`src/presets/stat-cards.ts`（`compileProStatFilterCards` → `cards`/`card` + `setValue`/`reload` 动作）新增；`src/runtime.ts` 增加 `invalidateDictCache`（只失效匹配字典缓存条目）。
- [x] `src/renderers/compile.ts`、`pro-resource.ts`、`pro-page.ts`、`schema-meta.ts` 接入 `crudSpec`（与旧 `list` 等同传抛 `ProCompileError`；旧输入 0 修改通过）与 `pro-page` `fields`/`dicts`/`tree`（`detail` 未传 `items` 时按 `fields`/`dicts` 生成 `property` 项，传 `items` 优先；`tree-table` 左树选中驱动右 CRUD `field=选中 id`、页码归 1、单次请求）。
- [x] 新增 pro 单测与 SDK `packages/vamis-sdk/__tests__/pro-resource-crud-ui.test.ts`（`VamisRoot` + `vamis.embed` `it.each` 双入口）：`WRITE-01` 创建/编辑/删除/批量删除全矩阵（取消 0 请求、连点单飞且在途禁用、非零业务码/500 HTML/403 弹层不关输入保留单次通知列表不重拉、成功定点 reload 保留筛选页码且末页删空页码收敛最多补拉一次、超时不重放、`versionField` 携带与冲突保留输入、非 `id` 主键精确作用、未声明 `actions.remove` 无删除按钮）；字典四视图同源、切语言 label 变 value 不变草稿不丢、`invalidateDictCache` 精确失效；`sensitive` 不进 URL、未配接口 0 猜测 URL 请求；C10 自定义 Block 协同（`formProps` `max`/`prefix` 透传、表单值与校验生效、`api.data` 白名单携带、未给 `display.list` 时列表为纯文本列不带 Block `type`、给 `display.list` 按片段渲染、两个 `VamisRoot`/`embed` 局部注入同名 `biz-score` 互不串染且卸载后 `resolveRenderer` 为 `null`、`validateProBindings` 诊断正确）；纯编译产物脱离 `vamis-pro` 双入口挂载通过。（41 条双入口全绿）

#### G-C（`ProAccess`、菜单树投影与 C9 进度条/菜单转场）

- [x] `src/access/rule.ts`（`ProAccessRule`/`ProAccessSubject`/`ProAccessOnDeny`、`evaluateAccess` `roles`/`codes` `all`/`any` 真值表、`projectAccessOnNode` 四态映射）、`src/access/expression.ts`（`compileAccessExpr` 权限码白名单字符校验 + `ARRAYINCLUDES` 原生表达式；非法字符如 `a');alert(1)//` 抛 `INVALID_ACCESS_RULE`；`accessExpr` 禁 `eval(`/`new Function`/`import(`/`constructor`）、`src/layouts/admin-menu.ts`（`projectAdminMenuTree` `flatMenu`/`hideChildrenInMenu`/`hideInBreadcrumb` 深拷贝不改路由真源、`onDeny:'disable'` 配在菜单上抛 `ProCompileError`）。
- [x] `pro-admin` `access` 接入：`accessMode: 'frontend' | 'backend' | 'mixed'`（`backend` 菜单完全取自 `schemaUrl` 下发、未下发 URL 直达按 `onRouteUnlisted` 默认 `forbidden`；`mixed` 双重约束且 URL 重复冲突抛错；全程 `router.addRoute` 0 调用）；菜单 `onDeny` 支持 `hide`/`forbidden`/`fallback`（`disable` 抛错），按钮/字段支持 `disable`/`fallback`/`hide`（`disable` 点击 0 写请求、`fallback` 与原按钮互斥恰一可见）；`subjectApi` 未 resolve 前受保护请求 0 次；`access` 主体 `permissionRevision` 变化即时复核当前页切 403/`fallback`、菜单即时更新、`setEnvCacheIdentity` 更新缓存分区并 abort 在途旧权限请求；401 仍登出跳登录、403 保登录态留壳内；i18n 切换提示语言草稿不丢；50 次挂载/卸载基线回基线。（`pro-access-ui.test.ts` 9/9 与 D-B3 整壳复测全过）
- [x] **C9-A 进度条状态机与壳集成**：`src/progress-controller.ts` 纯 TS（无 `vue`/DOM）实现 `createProProgressController`（`Set<token>` 任务计数、`start()` 返回幂等 `done`、`doneAll`、`subscribe`、`updateConfig`、`dispose`；`delayMs` 默认 120 内完成不显示；显示后 `minVisibleMs` 默认 200 最短停留；重叠任务未归零不收束；收束中途新任务取消收束恢复流动；`dispose` 清全部 timer 与订阅），由 `src/runtime.ts` re-export；`pro-admin` 开启 `progressBar`（布尔或配置，`height` 默认 2 合法 1–4 越界抛 `INVALID_SHELL_CONFIG`、`showSpinner` 默认 false、`scope` `'shell' | 'viewport'`）时渲染唯一 `.vamis-pro-progress`（`role="progressbar"`、`aria-label` 词包、`pointer-events: none`、`var(--primary)` 色、纯 CSS `@keyframes` + `scaleX` 收束、`prefers-reduced-motion` 关闭动画、无 `setInterval` 无 hex）；内层 `app` 远程页 `schemaUrl`/`schemaApi` 加载、异步路由守卫 pending 通过运行时句柄通知外层 controller（`pro-admin` 开启时不下传 `progressBar` 给内层 `app`，DOM 恒 ≤1 根进度条；守卫取消/重定向/401/403/reject 全分支归零）；`includeApiUrls` 默认空时 CRUD 翻页/表单提交/ajax 不触发进度条；`progressBar.enabled` 下已加载壳 `schemaUrl` 刷新保留旧业务内容不闪纯文本（默认未开启走原分支，旧测试 0 修改通过）；样式进 `packages/vamis-pro/styles.css`。（`progress-controller.test.ts` 13、`pro-shell-config.test.ts` 8、`pro-progress-shell-ui.test.ts` 6 全过；Chromium C9 测量全过）
- [x] **C9-C 底座 `motion`/`menuStyle` 与独立 `app` `progressBar`**（按 P-11 探针选 grid 列宽或 flex width 唯一主路径）：`App.vue`/`AppAsideNav.vue` 支持可选 `motion`（布尔或对象：`sidebar`/`submenu`/`flyout`/`page`/`durationMs` 默认 280 合法 100–500/`collapseWidth` 默认 64 合法 48–96）、`menuStyle`（`'solid' | 'indicator'`）、`progressBar`（独立 `type: 'app'` 直配时由 `App.vue` 自渲染同规范进度节点）。未传 `motion`/`progressBar`/`menuStyle` 时原生 `app` DOM 与计算样式 100% 不变；开启时加 `.vamis-app--motion` 与 `--pro-motion-duration`、`is-expanding` 受管计时器文字延迟淡入且 `nowrap` 不折行、`.is-without-motion` 首帧与 `matchMedia('(min-width: 1024px)')` 跨断点抑制、子菜单 `grid-template-rows 1fr↔0fr` + 关闭态 `inert` 与 `visibility: hidden` 防 Tab 聚焦（未开 `motion.submenu` 仍走原 `v-if`）、`menuStyle: 'indicator'` 3px `var(--primary)` 指示条（RTL 自适应）、`motion.page` `<Transition mode="out-in">` key 只用规范化路由 path 不含 query；CSS 仅在 `.vamis-app--motion` 等作用域**追加**到 `packages/vamis-ui/src/styles.css`（不动并行 InputFormula 改动），跑 `pnpm sdk:build` + `pnpm compare --page app` 证明未传扩展字段零漂移。（`app-motion-menu-ui.test.ts` 7、`app-progress-bar-ui.test.ts` 5 全过；`compare --page app` 2/2 零漂移；P-11 选 `grid-template-columns` 插值并经 Chromium 27 帧单调采样验证）
- [x] SDK 新增 `__tests__/pro-access-ui.test.ts`（及 C9 用例，可拆 `pro-progress-motion-ui.test.ts`）覆盖上述全部 DoD。（另含 `pro-progress-shell-ui.test.ts` 6 条全绿）

#### G-D（`ProPreferences` 持久化与偏好表单、演示站去重）

- [x] `src/preferences/prefs.ts` 纯函数（复用 `AdminAppearance`/`AdminStyleConfig` 键与 `progressBar`/`motion`/`menuStyle` 可选键）：`ProPreferences`、`mergeProPreferences`、`pickPersistablePreferences`（只出 `persistKeys` 白名单，滤除函数与 `token`/`password` 敏感键）、`toThemeChrome`（`AdminAppearance.theme` 全枚举显式映射表无静默 fallback）、`createProPreferencesForm`（产纯 `form` Schema 不含 drawer/dialog 外壳，支持 `extensionFields` 词包 key label）；`src/runtime.ts` 增 `ProStorageAdapter`/`createProPreferencesStore`（`load` 遇 `{broken json` 或非对象 JSON 清键回退默认深拷贝、`namespace` 隔离、`setItem` 抛 `QuotaExceededError` 内存仍生效页面不报错）；`context.ts` `ProRuntimeHooks` 加 `onPreferencesChange`；`pro-admin` 增 `preferences` 配置入口按钮与抽屉（未保存关闭按明确 UX 确认或丢弃预览恢复原偏好、保存才写 storage 且 `onPreferencesChange` 恰 1 次、`applyThemeChrome` 只作用本实例根节点不串改另一实例）；`pro-admin` 默认 `motion` 开（`motion: false` 关闭）、`progressBar` 默认 false 可开，偏好 `persistKeys` 默认不含 `progressBar`/`motion`/`menuStyle` 除非显式声明。
- [x] `playground/src/pro/demo-style-designer.ts` 改为调用包内 store/form 或对应包内 API，删除本地重复持久化读写函数；既有演示偏好功能不劣化（先读 `pro-demo-control-bar-ui.test.ts` 等测试保证交互与钩子兼容，必要时同步更新演示胶水）。（已改调 `createProPreferencesStore`，文件内无本地 localStorage 读写；原样式抽屉测试 0 修改全过）
- [x] 新增 `packages/vamis-pro/__tests__/pro-preferences.test.ts` 与 `packages/vamis-sdk/__tests__/pro-preferences-ui.test.ts` 覆盖 §7.5 全部 DoD（含进度条/菜单转场 Chromium 实测项）。（8 条 pro 单测、6 条包内 UI、5 条演示 e2e 全过）

#### G-E E-1（低码模板复用 `vamis.template/v1`）

- [x] 先读 core/editor 现有 `vamis.template/v1` 类型与 `TemplateParamsPanel` 实现（E3/E4 已交付），在 `src/presets/templates/` 新增纯数据模板资产（通用 CRUD 资源页骨架、详情页骨架、偏好设置骨架，参数声明完整、`id` 带命名空间、零函数），`src/index.ts` 导出。（已按 `template.ts` 与 `TemplateParamsPanel.vue` 真实契约实现）
- [x] 新增 `packages/vamis-pro/__tests__/pro-templates-e1.test.ts` 与 SDK 联测：模板契约校验通过；经模板实例化与 `TemplateParamsPanel` 第 0 档渲染参数表单 → 填参 → 实例化输出纯原生 Schema；同环境重复实例化相同 `id` 不互相覆盖；产物脱离 `vamis-pro` 在 `VamisRoot` 与 `vamis.embed` 双入口挂载跑通 `WRITE-01` 核心路径；连续 50 次实例化/挂载/卸载后组件实例、定时器、DOM 与全局监听回基线。（6 条单测 + 11 条 SDK 第 0 档联测/50 次基线/双入口测试全过）

---

## 5. 总收口门禁与交付物（全部批次完成后执行）

- [x] `pnpm typecheck` 输出 **0 错误**（若并行任务引入非本任务错误，先用 `git diff` 与文件归属证明本任务文件 0 错误并如实记录，不谎称全仓 0）。
- [x] 分包全量测试实测：formula **185/185**、core **1586/1586**、pro **289/289**、editor **1327/1327（484 文件全过，exit 0）**；SDK 全量复跑 **1869/1870**，唯一失败 `playground-examples-ui.test.ts` `display-extra.yaml` 已证明来自当前 HEAD 上并行已提交 `384b4c9e`（`OfficeViewer` 真渲染替换桩组件后离线期望文案差异），本刀未改其组件与测试文件，本任务相关测试 100% 通过（符合本项「精确记录失败归属并保证本任务相关包全绿」的备选验收口径）。
- [x] `pnpm version:check`、`node scripts/gen-renderer-defs.mjs --check`、`git diff --check` 通过；`package-boundary.test.ts`、`pro-style-source.test.ts` / style-system、`pro-locale.test.ts`、i18n guard、`mock-brand.test.ts`、`spec-layout.test.ts`、`capability-manifest.test.ts`（`private` 与 `planned` 未变）全过。（守卫实测全过：`package-boundary`、`style-system`（core 全量 1586/1586）、`pro-style-source`、`pro-locale`、`mock-brand`、`spec-layout`、`capability-manifest`（`private` 与 `planned` 未变））
- [x] `pnpm build` 与 `pnpm preview:size` 通过（生产构建 + 首屏静态载荷预算门禁；注意构建若改 `playground/dist` 等未跟踪产物按 `.gitignore` 核对不污染 git）。（最终 `pnpm build` exit 0，raw 2,193,082 ≤ 2,200,000 预算通过）
- [x] 轨道 A 对照（`crud`、`app`）已跑 `sdk:build` + `compare` 并保存结果；可见底座变更已拍 Amis/Vamis 双站对照图；轨道 B 与 D-B1～D-B4 已完成真实 Chromium 1440/375 浅/深截图目检，`pageerror` 0。（`crud` 95 例 pass 74 无盒模型新增差异、`app` 2/2 通过；双站验图 CRUD/Form/app 已拍截图并记录；轨道 B/D-B 已完成 Chromium 1440/375 浅深目检，`pageerror` 0）
- [x] 共性规划版本递增回填：§6.2 探针结论、§6.1 轨道 A 实测记录、§7 各批验收记录、§9 D-B1～D-B4 实测结论与三线指标（头总状态按实际完成范围更新，未完成的 G 项如实保留未勾）。（共性规划已升至 **v1.4**：§6.2.1 探针结论、§7.8 各批实测验收、§9.8 D-B1～D-B4 实测记录全部回填）
- [x] 本实施计划 Checklist 按实测勾选并记录证据；`CONTEXT.md` 本任务「最近交付」一句 + 「后续计划」一条按前缀精准更新（不覆盖并行行）。（本计划 Checklist 已按实测勾选；`CONTEXT.md` 本任务「最近交付」与「后续计划」两行已按前缀精准更新并验证仅改这 2 行）
- [x] 最终回复：如实列出已完成项与证据、未完成/未授权项（Pro-03/04、Pro-02 勾选、设计器物料桥接等）、门禁数字与浏览器验证路径，附建议中文 commit message（不执行 `git commit`）。
