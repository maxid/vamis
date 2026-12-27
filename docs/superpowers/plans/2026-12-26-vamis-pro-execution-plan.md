# Vamis Pro 执行计划与验收清单

- 日期：2026-12-26
- 状态：**Pro-01、§9.4～§9.6 已完成；§9.7 已按实测验收，仅「先写失败测试再实现」过程项未勾。** §9.1～§9.3 未授权未启动。
- 定位：**执行进度与逐项 checklist 真源**。长期规范与架构契约看[企业后台应用规范](../specs/2026-12-26-vamis-pro-design.md)与 `docs/design/` 下组件/类型文档；「执行到哪一刀、哪些验收项已勾、测试与证据是什么」以本文为准。设计文档中的勾选只表示对应契约能力点已落地，不在设计文档里堆叠执行流水账。
- 范围：Pro-01 与已明确批准的 §9.4～§9.7。Pro-02～Pro-04 仅列路线与前置门槛，**须另行确认后才可启动**。
- 关联真源：[Pro 规范](../specs/2026-12-26-vamis-pro-design.md)、[AI 前端生成规范](../specs/2026-12-26-vamis-ai-frontend-authoring-design.md)、[组件契约单一真源](../specs/2026-12-25-vamis-component-contract-single-source.md)、[App 设计](../../design/component/functional/app.md)、[API 类型设计](../../design/types/api.md)、[CRUD 设计](../../design/component/display/crud.md)。
- 进度口径：本计划不上调任何组件的 Amis 对齐百分比（组件百分比仍以[组件 P0 TODO](../specs/2026-10-20-vamis-component-todo.md)为准）。commit hash 可通过 `git log` 按下方「提交主题」列查询；本刀提交内不自引用自身 hash。

---

## 1. 执行原则与并行安全约定（当前用户拍板口径）

1. **直接在主工作区 `dev` 线性本地提交**：在主工作区 `/Users/maxid/Develop/IdeaProjects/github/vamis` 的 `dev` 分支推进，**不用 worktree、不另拉分支、不 merge/rebase、不切换分支、不 push**。若分支非 `dev` 则停止并报告。
2. **严格保护并行未提交工作**：
   - 每刀开场记录 `git status --short` 脏文件集合 `DIRTY_BEFORE`；只允许对**开场时干净（不在 `DIRTY_BEFORE` 中）**的文件整文件 `git add`。
   - 若本刀必需核心文件在开场已被其他 agent 改脏，不整文件提交它、不覆盖/还原它；优先选不冲突的工作面推进，连续被占无法推进时写 `STOPPED:` 自停。
   - `CONTEXT.md` 只通过 `git show HEAD:CONTEXT.md` + `git hash-object -w` + `git update-index --cacheinfo` 暂存**基于最新 HEAD 的本刀变更**，绝不整文件 `git add CONTEXT.md`。
   - 禁止 `git add -A` / `git add .` / `git stash` / `git reset --hard` / `git checkout --` / `git clean`；commit 前后校验暂存与提交文件集合恰好等于预期集合。
3. **只跑本机任务**：禁止 Cloud Agent、云端子代理、push 及任何远端写操作；不派生子代理团队；不杀进程、不抢占 `5173`/`8888` 端口（Vite / Playwright 一律用随机空闲端口，截图放 `/tmp` 不进 git）。
4. **每刀质量门禁**：
   - 先写失败测试再实现；本刀新增验收测试与相关模块既有测试必须 100% 通过；收工跑 `core`、`pro`、`sdk` 全量（涉及 editor 契约时再跑 editor）。
   - 测试命令统一用 `pnpm --filter @maxid-open/vamis-xxx exec vitest run --maxWorkers=4`（**严禁写成 `pnpm ... test -- --maxWorkers=4`**，多加 `--` 会使 worker 参数失效拉满 CPU 造成假超时）；纯 `Test timed out` 用 `--maxWorkers=2` 单跑复核。
   - `pnpm typecheck`：基线为 0 时收工必须 **0**；若出现并行 agent 未提交 WIP 引起的非本刀错误，必须证明错误文件不在本刀暂存集合且本刀文件 0 错误，如实记录数字与归属（不谎称 `typecheck 0`），未确认归属的本刀相关失败绝不提交。
   - `node scripts/gen-renderer-defs.mjs --check`、`pnpm version:check` 必过（改注册表先 `pnpm registry:gen`）。
5. **每刀回写顺序**：先写代码过门禁 → 在同一 commit 里更新本文 checklist（只勾有证据的项）与必要的契约设计文档状态 → 本地 commit → 追加 4 行记录到 `/tmp/vamis-pro-auto-progress.md`（含实测 commit hash，供外部监听任务汇报）。
6. 当前自动推进运行形态（仅作会话参考，实时状态以 `CronList` 查询 `[AUTO-VAMIS-PRO-DEV]` / `[AUTO-VAMIS-PRO-MONITOR]` 为准）：每 5 分钟监听汇报并检查开发是否空闲，空闲即排入下一分钟一次性开发切片，实现背靠背推进；Pro-01 全部完成或连续无进展死循环保护触发时自动停止。

---

## 2. 阶段与切片总览（执行进度速查）

| 编号 | 切片名称 | 状态 | 硬前置 | 提交主题（`git log` 可查） | 主要证据与位置 |
|---|---|---|---|---|---|
| Pro-01a | 导航与离开保护（core / App / CRUD / Tabs / Form） | **已完成** | Pro-00（已具备） | `feat(pro): 落地 Pro-01a 路由守卫与多页导航底座`（`8506928b`） | `app-location.test.ts`、`app-pro-navigation-ui.test.ts`；`app.md` NAV-01～03 与嵌入隔离已勾 |
| S1 | `API-01` 请求协议与错误分类（`createProtocolFetcher` + CRUD 错误态） | **已完成** | Pro-01a | `feat(pro): 落地 API-01 企业请求协议 fetcher 适配与列表错误态`（`0970d408`） | `api-protocol.test.ts`（14 项）、`api-protocol-ui.test.ts`（8 项）；`api.md` 前 2 项已勾 |
| S2 | `ACL-01` 缓存身份分区与失效（`cache-scope` + `requestApi` + App 重置） | **已完成** | S1 同阶段顺序（非技术强依赖，按串行完成） | `feat(pro): 落地 ACL-01 缓存身份分区与失效隔离`（`e024bde7`） | `cache-isolation.test.ts`（7 项）、`acl-01-cache-ui.test.ts`（4 项）；`app.md` `ACL-01`、`api.md` 缓存项已勾 |
| S3 | 隔离数据与只读订单中心参考应用（`01b` 外壳体验与证据收口） | **已完成** | Pro-01a（已满足） | `feat(pro): 落地 Pro-01b 隔离数据订单中心参考应用与外壳` | `packages/vamis-pro/test-fixtures/order-center-export.zh-CN.json`、`order-center-requests.snapshot.json`、`pro-order-center-ui.test.ts`、`order-center.test.ts`；Chromium 19/19 通过（截图在 `/tmp`，未入库） |
| S4 | 编辑与审核写操作（`01c`，`Order.approve` 与 `WRITE-01`） | **已完成** | S1、S2、S3 全部完成 | `feat(pro): 落地 Pro-01c Order.approve 写审核与 WRITE-01` | `order-write.test.ts`（8 项）、`pro-order-center-write-ui.test.ts`（18 项双入口）；Chromium 20/20；`crud.md` WRITE-01 与 `api.md` 第 4 条已勾 |
| Pro-01 出口 | Pro-01 参考应用阶段总收口 | **已完成** | S4 已完成 | `test(pro): 收口 Pro-01 脱离生成包纯运行端重挂验收` | `pro-order-center-runtime-only.test.ts`（5 项：仅 `VamisRoot` / 仅 `vamis.embed` 零 Pro 包依赖）；Chromium 10/10（构建图 0 模块来自 Pro 包） |
| Pro-02 / 03 / 04 | 模式复用、多页与编辑、AI 与发布评估 | **未立项（自动范围外）** | 见 §9 | — | §9 前置门槛（保持未勾） |
| Pro-Docs | 文档站 PRO 宣传页与 PRO 全站示例（Mock 由文档站提供、不进 vamis-pro） | **已完成** | 顺序前置 §9.5、§9.6 完成（均已满足） | `feat(playground): 收口双模式 Chromium 验收与宣传页自适应` | §9.4 全 19/19 完成（§9.4.1～§9.4.5 全 5/5）；真实 Chromium（Playwright）双模式（① Vite dev 中间件 ② 生产构建到 `/tmp` + 纯静态 http 服务由 `installMockFetch` 处理）各跑通 12 组全旅程步骤，外部网络请求 0、console.error 0、pageerror 0；宣传页 1440/375 浅/深色中英文 6 组截图，对比度 17.26/15.08、375 `scrollWidth=375` 无溢出、Tab 到达 CTA、内部滚动容器到底可见；报告 `/tmp/vamis-pro-chromium-report.json`（ok:true），截图在 `/tmp/vamis-pro-shots-1798312808376/` |
| Flow-Crypto-Core | 通用动作流编排、通用请求拦截与纯密码算法积木（与登录/密码业务无关） | **已完成** | 用户已评审批准（§11 八项按推荐定稿） | `docs(core): 收口第 1 组通用原语与算法积木计划与文档状态`（19/19 项全勾） | §9.5 全部 19 项实测通过；末轮四包测试合计 2649/2649，`package-boundary`/`style-system`/`mock-brand` 全过，`gen-renderer-defs --check`/`version:check` 通过 |
| Auth-Templates | `vamis-pro` 模板层收敛与多步骤认证/登录预置模板（消费通用原语） | **已完成** | 前置 §9.5 已完成（19/19） | `feat(pro): 定稿能力清单并完成 §9.6 收口` | §9.6 全部 **12/12** 完成：§9.6.1 源码收敛 4/4（Mock 在 `playground/src/mock/pro`、订单示例在 `playground/src/examples/pro`、测试走 `test-fixtures`）；§9.6.2 5/5（9 个根导出预置纯函数：`auth-login`/`auth-multistep`/`profile-status` 纯函数测试与双入口 UI 测试，加 `preset-purity-contract.test.ts` 53 项与 `preset-runtime-only-ui.test.ts` 11 项总契约）；§9.6.3 3/3（`auth-protocol-integration.test.ts` 13 项双异构多 API 集成、`password-protection-integration.test.ts` 9 项 RSA/SM2 保护与脱敏含 core `action-debug-sanitize` 2 项、`capability-manifest.test.ts` 4 项清单单一真源与规范表同步锁）；末轮四包合计 2799/2799 全过、`typecheck` 0→0 |
| Admin-App | 企业应用收口：单一入口、铺满外壳、常用布局、分路登录、HTTP 代理、SDK 操作与企业样式设计器 | **实施中** | §9.4～§9.6、规范 §8 | §10 | 新工程走对象签名；兼容入口和普通 App 的原有默认行为不变 |

---

## 3. Pro-01a 已完成验收记录（追溯）

提交主题：`feat(pro): 落地 Pro-01a 路由守卫与多页导航底座`。

- [x] `NAV-01`：hash 内查询与外层 `?lang=en` 分离、`params`/`query` 分域下发、白名单 `page`/`perPage`/声明筛选同步、首次还原只请求一次、返回恢复第 2 页；内层 CRUD 不写外层 `syncLocation`、内层 Tabs 不写 `#key`。
- [x] `NAV-02`：菜单、面包屑、同窗外链与浏览器后退的取消/确认提交顺序；确认在途去重；`popstate` + `hashchange` 去重；取消按 `history.go` 回退不新增历史条目；真实 Chromium 前进/后退验证通过；强制登出/撤权 `runWithRouteGuardBypass` 跳过草稿确认。
- [x] `NAV-03`：参数级 Schema 缓存与实例键、`serial` 丢弃迟到响应/错误、`refreshSchema`/`reloadSchema` 与 `App.reload` 分离、祖先面包屑 `:param` 回填、页面级 `definitions` 就近覆盖与根回退（前置 `$ref` 不串页）。
- [x] 嵌入路由隔离：`env.location` / `env.watchRouteChange` / `env.updateLocation` 宿主模式不读写全局 hash；双实例内存路由互不干扰。
- [x] 回归保持：无 hash 首页回退、隐藏页可路由、`redirect`/`rewrite`、`isDefaultPage` 仅作 404、`_replace=1`（`app-routing-ui.test.ts` 7/7 保持通过）。

---

## 4. S1 已完成验收记录（`API-01`）

提交主题：`feat(pro): 落地 API-01 企业请求协议 fetcher 适配与列表错误态`。新增 `packages/vamis-core/src/utils/api-protocol.ts` 的 `createProtocolFetcher`（宿主 `env.fetcher` 注入，`defaultFetcher` 默认兼容语义不变）。

- [x] 配置安全门：`code-msg-data` 未显式声明 `successCode` 时工厂同步抛错；数字 `200` 与字符串 `'200'` 严格区分类型，交叉类型判失败。
- [x] 正常列表与合法空列表：仅 `items` 为数组且 `total` 为非负整数（非负数/小数/字符串/`NaN` 或 `null`）判成功；其余返回 `invalid_list` 失败而非空列表。
- [x] 未映射业务码与协议：默认协议下 `{code:200}` 或缺 `status`、字符串 `'0'`、`{status:7}` 均判失败（非 0 且非 200 的 `status` 信封）；`{code:500}` 判 `ok: false` 并保留 `businessCode`。
- [x] HTTP 优先与内容解析：`500` HTML 先查状态不泄露 HTML 内容到 `msg`；`200` 但 `text/html` 判 `unexpected_html`；空体判 `empty_body`；坏 JSON 判 `invalid_json`。
- [x] `204` 门控：仅 `allowNoContent` 为真且非列表时通过；列表传 `204` 仍拒绝。
- [x] 401 单飞续期与重放：两个并发 `401` 只触发 1 次 `refreshSession`；续期成功后仅 `GET`/`HEAD` 各重试至多 1 次，写操作即使配置允许也永不重放；续期失败 `onClearSession` 与 `onRedirectLogin` 各 1 次且不自动重放；`403` 不触发续期并回调 `onForbidden` 1 次。
- [x] 网络与超时不重放：写操作网络失败 `errorCategory: 'network'` 只发 1 次；超时单独分类 `timeout`。
- [x] CRUD 空态与单次通知：失败显示 `[data-crud-load-error][role="alert"]`，不显示“暂无数据”，`env.notify('error', ...)` 恰好 1 次；失败信封 `data` 含 `errorCategory`、`requestId`、`httpStatus`/`businessCode`。
- [x] 文档同步与门禁：core 1407/1407、pro 6/6、sdk 1063/1063，`typecheck` 0→0，`api.md` 前两项勾选，站点 `website/src/types/api.md` 新增企业协议适配小节。

---

## 5. S2 已完成验收记录（`ACL-01`）

提交主题：`feat(pro): 落地 ACL-01 缓存身份分区与失效隔离`。新增 `packages/vamis-core/src/utils/cache-scope.ts`，改造 `requestApi` 数字缓存与在途请求生命周期、`App.vue` 两阶段身份重置。

- [x] 分区键组成与安全：键包含应用实例标识与非敏感 `userId`/`tenantId`/`permissionRevision`；即使 `cacheScope` 对象上额外放了 `token` 字段也不进入分区键（`getCachePartitionKey` 断言不含凭据字符串）。
- [x] 切换用户 / 租户 / 权限修订隔离：开启数字 `cache: 60000` 时，切换其中任一维度后请求相同 method+url+data 均缓存未命中、重新调用 `env.fetcher` 并返回新身份数据，不复用前一身份结果。
- [x] 应用实例隔离与 TTL 兼容：不同 `env` 实例不共享数字缓存；同一 `env` 内 TTL 窗口内正常复用缓存（`api.test.ts` 既有用例保持通过）。
- [x] 登出/撤权后旧缓存命中为零：`invalidateEnvCache` 清空数字缓存并递增 `epoch` 后，再次请求相同 URL 强制回源，旧缓存命中为 0。
- [x] 只缓存有效结果：业务失败（`status` 非 0）、`skipped` 结果以及请求期间发生身份失效的结果一律不写入数字缓存。
- [x] 不可取消在途请求迟到丢弃：切换身份后才返回的旧 `200` 响应返回 `skipped: true`、不写回 `data`、不触发错误 toast、不产生迟到诊断；切换身份后才 reject 的旧请求以 `{ skipped: true }` 正常 resolve 而不抛出、不发错误诊断。
- [x] 可取消传输真实中止：`createProtocolFetcher` 收到 `requestApi` 传入的 `signal`（`protocolFetcher.length === 3`）并在 `invalidateEnvCache` 时触发内部 `AbortController` 中止传输，传输 `signal.aborted === true`，最终 `requestApi` 返回 `skipped`。
- [x] App 页面/Schema/草稿清理：切用户后旧页面 DOM 脱离文档（旧 input `isConnected === false`）、当前活 DOM 不含旧草稿值；两阶段重置先让旧表单卸载 `lazy.flush` 落回旧域，再清根数据域并挂新页；切换时未等完 250ms trailing 写出的草稿也不污染新表单。
- [x] App 远端菜单清理与撤页跳转：切用户后丢弃旧 `remotePages` 并重新拉取菜单；新菜单不含当前路径时自动切到首个有权普通页，不残留旧菜单 label 或旧页面正文。
- [x] App 在途远程 Schema 隔离：u1 慢远程 Schema 未返回时切到 u2，u2 Schema 正常渲染后 u1 迟到响应不覆盖页面（`schemaStore` 清空后旧请求回写检查 `!current` 丢弃）。
- [x] 生成器拒绝数字 `cache` 误用：`vamis-pro` `compileResourcePage` 对模式输入中的 `cache` 字段抛 `UNSUPPORTED_PATTERN`（`checkKeys` 白名单）；核心数字缓存同时已完成分区与失效双保险。
- [x] 文档与门禁同步：`app.md` 企业后台组合验收 `ACL-01` 项、`api.md` 数字缓存隔离项均已勾；站点 `website/src/types/api.md` 缓存小节同步分区与失效口径。实测 core 1414/1414、pro 6/6、sdk 1067/1067（合计 2487/2487）；本刀文件 TS 0（外部并行 WIP `component-contract.ts` 2 个 TS7006 未计入提交，已在执行记录说明）。

---

## 6. S3 已完成验收记录（`01b` 隔离订单中心参考应用）

> 提交主题：`feat(pro): 落地 Pro-01b 隔离数据订单中心参考应用与外壳`。已实现 `createOrderCenterApp`（纯生成多页 Schema）、`createOrderCenterMock`（纯内存确定性 Mock 网关，自身零 fetch/零定时器），App 通用侧栏折叠与移动抽屉在 `App.vue` + `vamis-ui/styles.css` 落地。

### 6.1 隔离数据与资源夹具（不连接生产）

- [x] 固定 Mock 数据集至少覆盖**两页订单**（例如 `perPage: 2` 且 ≥3 条或 ≥2 页可翻页数据），订单含稳定 `id`、`orderNo`、`amount`（明确单位/币种展示约束按 Pro 规范 §5.2）、`status` 原值（`pending` / `approved` 等原值）及两个以上业务字段。
- [x] 固定**至少两个不同权限身份**夹具（例如 `viewer` 与 `admin`：权限集、可见菜单/可访问页面不同，`viewer` 无 `order.approve` 权限，为 S4 预留同一夹具）。
- [x] Mock 网关支持**可控响应延时**（指定请求延迟 N ms 才返回）与**可控错误注入**（正常、空结果、403、401、500 HTML、错误业务码），全程不访问任何真实生产接口、不外发网络请求（未绑定 URL 直接拦截拒绝）。
- [x] 请求记录器：Mock 网关记录每次请求的方法、URL 白名单参数与身份标签，可导出为 JSON 快照供验收断言与回放比对；夹具本身不含真实 token / 密钥。

### 6.2 模板、布局与包边界

- [x] 多页后台通过现有 `app.pages` / `createAdminApp` 组织（工作台、订单列表、订单详情或当前行抽屉详情、403/404 状态页），**不新增 `pro-layout`/`pro-app` 渲染器、不覆盖 `app`、不引入第二个路由器或第二个数据仓库**。
- [x] `packages/vamis-pro` 继续只做生成期纯函数（`package-boundary.test.ts` 保持通过）：源码仅从 core 导入类型，无 Vue SFC、无 CSS 导入、无 `fetch`、无全局注册副作用；参考宿主 / 可启动示范页面放在合适的宿主位置（playground 路由示例或 SDK 测试宿主/独立示例文件），**不在 `vamis-pro/src` 放运行时组件**。
- [x] 嵌入已有导航的场景只消费 `compileResourcePage` 单页或 `pages[i].schema`，不重复渲染侧栏；独立运行交付 `app.pages` 由 App 统一管理 `#/...`（同一窗口不挂第二个写全局 hash 的路由器）。
- [x] 未验证的 CRUD/Table 增强（列拖拽、`autoGenerateFilter` 等）不作为依赖；模板只使用已验证的筛选与布局能力。

### 6.3 双入口运行与外壳交互（Playwright 真实浏览器 + 定向测试）

- [x] 同一份序列化 JSON 产物分别经 **Vue `VamisRoot`** 与 **JS SDK `vamis.embed`** 挂载跑通：工作台 → 订单列表（筛选、分页第 2 页）→ 订单详情（点击第 2 行打开对应订单而非首行）→ 返回列表恢复筛选与页码；两条路径下核心流程请求参数与展示一致。
- [x] 独立外壳桌面侧栏可折叠（折叠后菜单图标/提示与主内容宽度正常、选中态正确），桌面 1440px 下内容与导航滚动不互相遮挡。
- [x] 窄屏 375px 下侧栏改为可收起抽屉导航：打开抽屉 → 键盘/Esc 或点选菜单关闭 → **焦点回到触发按钮**；不重复弹出第二套导航；长英文文案不溢出遮挡操作。
- [x] 键盘可达性：侧栏菜单、筛选输入、查询/重置、行详情按钮、抽屉关闭均可用 Tab 到达并有可见焦点，主要按钮可键盘触发。
- [x] 加载、空结果（仅合法空数组）、请求失败（`500` HTML / 错误业务码）、无权（`403` / 无权访问页）与 404 五种状态**可区分**（不是统一显示空表）；未绑定写操作绝不出现假「成功」提示。
- [x] 权限与菜单联动：`viewer` 直接访问受限详情或隐藏参数路由时不展示旧敏感内容（走 403/无权态或被守卫拦截），菜单只投影有权可见项；切换身份复用 S2 `setEnvCacheIdentity` 后不残留前一身份页面、Schema 或草稿（引用 `acl-01-cache-ui.test.ts` 并补参考应用下的端到端用例）。

### 6.4 双语、深浅色与视口证据留存

- [x] 双语运行：分别用 `zh-CN` 与 `en-US` 生成模板并同步设置宿主运行时 `env.locale`，验证组件内置提示与业务词条各自走对应通道、字段名/路由/接口参数/枚举提交原值不随语言改变；生成结果切换 `locale` 时无随机 ID/时间戳导致的不稳定差异（确定性序列化测试）。
- [x] 浅色与 `.dark` 深色主题分别检查列表、筛选区、抽屉、403/404 与错误条，文字与按钮对比可读、无白底刺眼或不可见文字。
- [x] 1440px 与 375px 两个视口分别对 Vue 与 SDK 入口保存关键页面截图到 `/tmp`（不进 git），记录视口、入口、语言、主题与检查结果清单。
- [x] 交付一份**可复现的导出 JSON**（生成产物 `JSON.stringify` 后 `JSON.parse` 重挂仍通过核心流程，不依赖内存函数或共享可变默认配置）与对应的**请求记录 JSON 快照**（可放测试夹具目录并 git 跟踪，截图本身仍只放 `/tmp`）。
- [x] Amis 对照诚实口径：若 `5173`/`8888` 被并行进程占用无法启动标准 Amis 6.13 文档站对照，在本 checklist 备注实际原因并保持 Amis 像素对照项**未勾或单独说明未核**，绝不拿 Playwright 通过冒充 Amis 双站已核（[组件 P0 TODO 口径](../specs/2026-10-20-vamis-component-todo.md)）。

> **Amis 双站像素对照（单列未核说明，不计入通过）**：本机 `5173` 被并行 Vamis 进程占用、`8888` 为 `amis-r` 服务，为遵守并行避让未启动/抢占标准 Amis 6.13 文档站。上述验收全部基于 Vamis 运行时定向测试与生产包真实 Chromium 检查，**不冒充 Amis 双站像素已核**。


### 6.5 S3 出口门禁与文档同步

- [x] S3 定向自动化测试与真实 Chromium 用例全过；`core`、`pro`、`sdk` 全量测试通过；`typecheck` 符合 §1.4 门禁；`package-boundary.test.ts`、`style-system.test.ts`、`mock-brand.test.ts`、`version:check` 全过。
- [x] §6.1～§6.4 必勾项全部 `[x]`（Amis 像素对照若因端口未核单列说明，不冒充通过），在本节记录 commit 标题与实测测试数字、截图/导出文件路径。
- [x] 同步 Pro 规范 §7.1 `01b` 状态为已完成，并在 `app.md` 或参考应用对应文档补一句参考应用入口与运行方式（设计文档只写契约与用法，不重复贴 checklist）。

---


> **S3 实测证据汇总（2026-12-26）**：
> - 自动化门禁：core 1414/1414、pro 14/14、sdk 1077/1077（合计 **2505/2505**，含新增 S3 纯测试 8 项、SDK 参考应用测试 6 项）；`package-boundary` / `style-system` / `mock-brand` / `gen-renderer-defs --check` / `version:check` 全过；`typecheck` **0**（开场基线 2 个并行 WIP `component-contract.ts` 错误，收工降为 0）。
> - 真实 Chromium（Vite 生产构建 + 随机端口静态服务、外部非本地请求全部拦截）：**19/19** 通过，外部网络请求 **0**、未捕获异常/console error **0**；双入口（SDK 与 Vue `VamisRoot`）全链路请求参数与快照在 happy-dom 下逐项相等；桌面侧栏 208px↔64px 折叠与图标/`title` 提示；375px 抽屉开合/Esc 与点选焦点回归/长英文无横向溢出；深色背景 `rgb(15, 21, 30)` 下列表、抽屉、403、错误条对比可读；viewer→admin→viewer 菜单/403/撤权不残留。视觉抽查截图确认抽屉显示第 2 行 `V-004` 且列表页码第 2 页保留。
> - 入库夹具：`packages/vamis-pro/test-fixtures/order-center-export.zh-CN.json`、`packages/vamis-pro/test-fixtures/order-center-requests.snapshot.json`（由确定性测试校验可复现回放）；截图只放 `/tmp`（如 `/tmp/pro-s3-sdk-1440-zh-drawer.png`、`/tmp/pro-s3-vue-375-mobile-drawer-open.png`、`/tmp/pro-s3-vue-1440-dark-detail-drawer.png`、`/tmp/pro-s3-sdk-375-light-zh.png` 等，完整清单见 `/tmp/pro-s3-browser-report.json`）。
> - 已知小边界：`createProtocolFetcher` 内置协议错误文案（如 HTTP 错误提示语）当前默认中文（组件内置提示如 `Filter`/`Search` 与业务词条已正确按 `env.locale` 走通道）；S4 再开放写操作。

---

## 7. S4 编辑与审核写操作（`01c`，前置：S1、S2、S3 全部完成）

> 前置检查：只有 §2 中 S1、S2、S3 均为「已完成」且对应测试在当轮基线通过时，才允许开始本组；否则必须拒绝推进。

### 7.1 资源契约与模式输入（拒绝未声明写操作）

- [x] 资源契约显式声明 `Order.approve`：`resource`、主键字段（如 `id`）、HTTP 方法（`POST` 等宿主批准方法）、站内路径模板与路径参数绑定（`/orders/{id}/approve` 类白名单站内路径，不含主机名/query 串/脚本）、权限标识 `order.approve`、确认策略（确认文案/级别）及成功刷新目标。
- [x] 宿主 `ResourceBinding` 只接受已批准的资源与操作绑定；请求/模式输入若声明了 `approve` 但未绑定该操作、缺权限声明或路径不合法，编译期抛稳定 `ProCompileError`（如 `UNBOUND_OPERATION` / `UNBOUND_RESOURCE` / 权限未绑定错误码），**绝不静默忽略、不生成可点击的假成功按钮、不回落默认接口**。
- [x] 扩展模式输入的 `actions` 白名单（当前 v1 遇到 `'actions' in input` 直接抛 `UNBOUND_OPERATION`，升级时按规范明确版本与允许键），保持确定性纯函数输出与深拷贝独立配置（相同版本+资源修订+配置输出语义一致 JSON）。

### 7.2 字段、筛选与状态转换边界

- [x] `status` 列表筛选用 `select`（`options` 来自枚举声明，label 走业务词包展示文本），查询与提交参数始终为原值（`pending` / `approved`），未知枚举显示原值且不自动选中首项。
- [x] 仅 `status=pending` 且当前身份具备 `order.approve` 权限时显示审核入口（`visibleOn` 仅作展示投影，不作后端授权替代；文案明确后端须重新鉴权）。
- [x] `approve` 只能经显式声明的操作按钮+确认弹层触发；`quickEdit` / 普通表单字段编辑不能改 `status` 绕过状态转换（操作列与可编辑列分离）。
- [x] 确认弹层内如含审核原因等输入，提交只包含声明的可写白名单字段与当前行主键（行主键来自当前行 `row`，绝不取页面同名 `id`）。

### 7.3 `WRITE-01` 行为与并发安全验收

- [x] 用两条不同主键的 `pending` 订单验证「只操作目标行」（如只审核 `B-02`，`A-01` 状态与请求不受影响，且页面级另设不同 `id` 时仍用行主键请求正确 URL）。
- [x] 取消确认时写请求数为 **0**，列表数据与状态不变。
- [x] 确认后提交期间按钮进入 loading/禁用防重，快速连点只发出 **1 次** `POST` 写请求。
- [x] 成功路径：只刷新所属列表（不清菜单、不整页刷新），**保留当前筛选条件**；若审核后当前页变空且页码大于 1，自动回退一页并保持筛选。
- [x] 失败路径（业务码失败 / HTTP 500 / `403`）：保留行原状态与上下文输入（含审核原因等表单值），错误提示可理解且只展示一次，不当作成功刷新清空输入。
- [x] 超时或网络中断（结果未知）：**不自动重放写请求**（通过 `createProtocolFetcher` 网络/超时分支已禁重放的基础上，补端到端断言传输次数为 1）；需要时先查状态再人工重试。
- [x] 并发修改冲突（如携带版本 `version` 或返回冲突码 `409`/约定业务码）：保留本地输入并提示重新加载最新状态，不覆盖他人已变更结果。
- [x] `api.md` 第 4 条（写操作幂等与并发、可写字段白名单只读字段不进写 body）经核对逐项满足后勾选；不满足的子句保持未勾并写明缺口。

### 7.4 S4 门禁与文档同步

- [x] `WRITE-01` 全部用例在真实渲染（SDK + `VamisRoot`）与核心纯编译测试中通过；`core`、`pro`、`sdk` 全量通过，`typecheck` 符合 §1.4，`version:check` / `gen-renderer-defs --check` 通过。
- [x] 勾选 `docs/design/component/display/crud.md` 中的 `Pro WRITE-01 / 字段映射门禁` 项；同步 Pro 规范 §5「待实施」标注、§7 Pro-01 条目与 `packages/vamis-pro/README.md`（去除「当前不支持写操作」的过时总述，改为列出唯一已支持写操作及其边界）。

> **S4 实测证据汇总（2026-12-26）**：
> - 自动化门禁：core **1414/1414**、pro **22/22**（含新增 `order-write.test.ts` 8 项）、sdk **1095/1095**（含新增 `pro-order-center-write-ui.test.ts` 18 项，`it.each(['sdk','vue'])` 双入口），本刀提交口径合计 **2531/2531**；当前工作区并行 agent 未跟踪测试 `formitem-runtime-locale.test.ts`（2 项）一并运行时实测 sdk **1097/1097**（工作区合计 2533/2533）全过。`gen-renderer-defs --check`、`version:check`（含 core 内 `package-boundary`/`style-system`/`mock-brand`）全过。
> - `typecheck`：开场基线 **0**；收工本刀文件 **0** 错误。全仓剩余错误全部位于并行 agent 未跟踪 WIP 测试文件 `packages/vamis-editor/src/formitem-contract.test.ts`、`g4-control-editor-writeback.test.ts`、`options-consumers-reuse.test.ts`（并行写入中数量动态变化，本刀门禁实测一次为 26 个），均不在本刀暂存集合内（按 §1.4 如实记录归属，未改未提交他人文件）。
> - 真实 Chromium（Vite 生产构建 `/tmp` 临时产物 + 随机端口静态服务 + 外部非本地请求全拦截）：**20/20 通过**，外部网络请求 **0**、`pageerror`/`console.error` **0**；8 张截图在 `/tmp`（`pro-s4-approve-dialog-1440-zh.png`、`pro-s4-submitting-disabled.png`、`pro-s4-after-approve-fallback.png`、`pro-s4-failure-preserved-input.png`、`pro-s4-timeout-kept-input.png`、`pro-s4-conflict-kept-input.png`、`pro-s4-mobile-375-approve-dialog.png`、`pro-s4-dark-approve-dialog.png`），报告 `/tmp/pro-s4-browser-report.json`。
> - 最小通用层修正（复核后版本）：仅保留 `Form` 提交同步单飞 `submitInFlight` 守卫；审核表单不依赖 `Form.reload` 参数传递，改在 `onEvent.submitSucc` 中发不带 `data` 的标准 `reload` 动作（`extra` 为 `undefined`，天然保留 `store.query` 与当前页码）；`CRUD` 远程重拉仅当返回为空且 `store.page` 超出按 `total` 计算的最大页码 `lastPage` 时单次收敛到 `lastPage`（最多补拉一次）。`createProtocolFetcher` 已补 `messages` 文案覆盖选项（默认中文不变）。
> - **组件改动合理性复核（2026-12-26）**：审查自动切片对通用组件的改动，**还原**了 S4 的 `CRUD.sanitizeQuery` 筛选/列白名单过滤（原实现会让带筛选的 CRUD 丢弃外部 `reload({...})` 的非列名查询参数，破坏主子联动等通用语义）与 `Form` `reloadFormValues()`（原实现裁剪 `Form.reload`/`target` 的 `store.data`，丢失 `form.data` 映射字段）——现已恢复通用传参契约，并在 `crud-api-ui.test.ts` 新增回归用例同时覆盖这两条；`CRUD` 原 `while` 逐页回退循环已收敛为按 `lastPage` 最多补拉一次。S3 给默认 `App` 无条件渲染的折叠头栏/移动「打开菜单」栏与强加的 `'circle'` 菜单假图标也已**还原**：外壳折叠/移动抽屉改为默认关闭的 `collapsibleSidebar` 显式开关（默认 false 时 DOM 与 Tailwind 布局类回到 S3 前原样），新外壳 CSS 去除硬编码 rgba/尺寸全部改用 token。复核后门禁：core **1414/1414** + pro **22/22** + sdk **1103/1103**（基于最新含并行已提交契约的 HEAD，新增 1 项回归用例）= **2539/2539**；`typecheck` **0→0**，`gen-renderer-defs --check`、`version:check`、`package-boundary`/`style-system`/`mock-brand` 全过；真实 Chromium **21/21**（新增默认无外壳 DOM/假图标断言，外部网络 0、异常 0，报告 `/tmp/pro-review-browser-report.json`）。
> - 入库写模板静态导出夹具：`packages/vamis-pro/test-fixtures/order-center-write-export.zh-CN.json`（由确定性测试断言等于 `createOrderCenterApp({ listUrl: '/api/orders', locale: 'zh-CN', role: 'admin', perPage: 2, enableApprove: true })`），供 §8 脱离生成包独立重挂直接加载。Amis 双站像素对照沿用 §6 未核说明（本刀为 Pro 契约与写行为验收，不冒充 Amis 像素已核）。

---

## 8. Pro-01 阶段收口 Checklist（全部满足后停止自动推进）

- [x] §2 总览中 Pro-01a、S1、S2、S3、S4 状态均为「已完成」且 §3～§7 对应切片必勾项全勾。
- [x] 移除模型服务配置与生成期包 `@maxid-open/vamis-pro` 后，将序列化订单中心 JSON 在仅 `VamisRoot` 与仅 `vamis.embed` 环境重跑核心只读+审核流程通过（Pro §7 Pro-04 中「脱离生成端运行」前置子集；公开 npm 安装验收仍归 Pro-04）。
- [x] 最终门禁全过并线性提交到本地 `dev`；进度日志 `/tmp/vamis-pro-auto-progress.md` 最后一行写 `STOPPED: Pro-01 全部完成`；常驻开发任务通过 `CronList` 精确匹配 `[AUTO-VAMIS-PRO-DEV]` 删除（不误删监听与一次性标记），监听任务随后汇报并最终关闭自身。

> **Pro-01 出口实测证据（2026-12-26，提交主题 `test(pro): 收口 Pro-01 脱离生成包纯运行端重挂验收`）**：
> - 纯运行端自动化：新增 [`pro-order-center-runtime-only.test.ts`](../../../packages/vamis-sdk/__tests__/pro-order-center-runtime-only.test.ts)（5 项全过）——仅静态导入落盘 JSON 夹具 `order-center-export.zh-CN.json` 与 `order-center-write-export.zh-CN.json`（经 `JSON.stringify`/`JSON.parse` 纯序列化往返）与宿主自建纯内存订单 fetcher（`createProtocolFetcher`），测试源码自检不含生成包依赖或生成函数标识；在仅 `VamisRoot` 与仅 `vamis.embed` 下分别跑通只读流程（工作台→筛选分页→第 2 行详情抽屉→关闭恢复筛选与页码、两入口请求序列完全一致、0 写按钮 0 POST）与审核写流程（有权限行主键审核成功+白名单 body、viewer 无权限投影 0 按钮、伪造投影被宿主后端 403 拒绝且不改数据）。
> - 真实 Chromium 零生成包构建验证（`/tmp/pro-s8-runtime-only-verify.mjs` 生产构建）：Vite `resolveId` 插件显式禁止任何含 `vamis-pro` 的模块解析，静态 JSON 文本在 Node 侧读入嵌入；构建图 **5488** 个模块中来自 Pro 包的模块 **0** 个、产物 `entry.js` 不含生成器/Mock 代码；浏览器 **10/10 通过**（外部网络 **0**、`pageerror`/`console.error` **0**，SDK 与 Vue 只读请求序列相等、双入口审核写成功、viewer 403 保留输入、375px 无横向溢出），报告 `/tmp/pro-s8-runtime-only-report.json`，5 张截图在 `/tmp`（如 `pro-s8-sdk-readonly-drawer-v004-p2.png`、`pro-s8-sdk-write-approved.png` 等）。
> - 最终门禁：core **1414/1414** + pro **22/22** + sdk 本刀口径 **1100/1100** = **2536/2536**（工作区含并行 agent 未跟踪 WIP 测试实测 sdk **1102/1102**、合计 **2538/2538** 全过）；`typecheck` 开场基线 **0**、收工 **0**；`gen-renderer-defs --check` 与 `version:check` 通过。Amis 双站像素对照沿用 §6 未核说明，不冒充通过。

---

## 9. 后续阶段前置门槛（不在当前自动任务范围内，须用户另行确认）

### 9.1 Pro-02 模式复用（对齐 AI-02）

- [ ] 第二个不同业务资源接入同一 `resource-management` 模式，模式代码内**不出现 `if (resource === 'Order')` 类资源分支**，各有独立字段/词包/接口绑定与回归用例。
- [ ] 资源契约模型（字段类型/读写范围/枚举/单位/权限/操作）、业务词包编译与运行时切换门禁（`i18n.md`：稳定键映射节点 locale 覆盖，切换语言不改字段名/提交枚举原值、不重置表单）落地。
- [ ] 作用域静态校验与隔离预览执行边界（`api.md` 第 5 条 AI 隔离预览：未绑定 URL 由宿主边界直接拒绝且真实网络为 0；禁用字符串 adaptor / `onClick` / `js:` 脚本）落地后再开放 AI 输入。

### 9.2 Pro-03 多页与编辑（对齐 AI-03 / AI-04）

- [ ] LCDP 对齐后的应用清单编译（`UiApplication` 未进 `lcdp.ir/v1` 前不得直接送运行时以占位页冒充成功）；路由引用/循环依赖/跨页参数静态检查与 `$ref` 作者态 JSON Pointer 定位（`definitions.md` 第 3 条静态检查项）。
- [ ] AI-01 契约四入口同源：`input-text → form → page → crud` 事件契约顺序按契约执行计划推进（不改生成表），消除 CRUD `quickEditSuccess` 补全漂移并产出稳定错误码；组件 A/B 版本夹具验收。
- [ ] 协同修改：`baseRevision` 操作集、Schema 外稳定节点身份索引、人工非重叠修改保留与重叠冲突选择、一次撤销恢复 Schema+词包+绑定（`editor.md` / AI-04），在此之前只输出候选与 Diff 不自动回写。
- [ ] 多页签独立门槛：Scope/注册表/Pinia 节点/监听器/轮询隔离，50 次开关循环 + 批量取消关闭 + LRU 超限淘汰 + 撤权 + 卸载基线数量回基线测试全过；未过前多页签保活默认关闭。

### 9.3 Pro-04 AI 与发布评估（公开分发门槛）

- [ ] 模板、Editor、AI 三入口同一业务需求可交接，接入前校验结构与权限策略；评测集硬约束达标（未声明组件/字段为 0、未授权请求为 0）。
- [ ] 库构建产物化：生成端 ESM + `.d.ts`（纯生成不加载 Vue/CSS），Vue 运行端编译后入口 + 类型 + **完整预编译 CSS**（消费者免 Tailwind `@source` 扫描）。
- [ ] 仓库外空目录安装实际打包产物、禁用 workspace 别名与源码扫描验收通过（`VamisRoot` 与仅 `sdk.js`+`sdk.css` 双路径、桌面/窄屏/图标字体/主题、Vue 单实例、资源 404、无意外 Monaco/ECharts 首屏依赖）。未过前继续私有使用，不承诺公开 npm 安装。


### 9.4 文档站交付：PRO 宣传页与 PRO 全站示例（后续已排期任务，Mock 归文档站）

> 来源：用户明确要求「文档站也要增加 PRO 的宣传页以及 PRO 全站示例（配套 mock，该 mock 不在 `vamis-pro`，而是文档站提供），作为后续任务」。本节为**后续待启动任务**：用户已于 2026-12-26 批准将本组纳入持续自动推进（顺序排在 §9.5、§9.6 两组完成之后执行）；推进时仍不改变 Pro-01 已完成结论。

- **承载与路由**（依据当前文档站实际结构）：文档站运行壳为 `playground`（`playground/src/router.ts` `createWebHistory`），Markdown 正文在 `website/src/**.md` 由 `DocView` 渲染，侧栏来自 `website/nav.mjs`，顶部导航在 `playground/src/App.vue`。
- **宣传页定位**：面向外部访客介绍 Vamis Pro 是什么、与 `vamis`/`vamis-core`/`vamis-ui` 的关系与差异化价值，并引导到全站示例、接入文档与编辑器。
- **全站示例定位**：完整可操作的多页企业后台演示，而非单页组件堆砌；Mock 与演示数据全部归宿主文档站，验证「预置 Schema + 后端接口集成 + 运行端脱离生成包」的真实形态。

#### 9.4.1 入口、路由与导航接入——已完成（3/3）
- [x] `playground/src/router.ts` 增加 `/pro`（宣传页）与 `/pro/demo`（含子路径深链，如 `/pro/demo/dashboard`、`/pro/demo/orders`）路由；顶部 `playground/src/App.vue` 增加「Pro」导航入口并支持 `/pro` 前缀高亮（`navClass`/`docsNavClass` 规则同步核对）。
- [x] 说明型指南正文放 `website/src/pro/`（如接入指南、配置说明），`website/nav.mjs` 增加 `proNav` 并在 `playground/src/docs/sidebar.ts` 正确分组挂载；若 `/pro` 采用专属营销布局（`ProLandingView.vue` 风格 Hero/卡片/CTA），需保证与文档侧栏互不遮挡、从 `/pro` 可一键跳到指南与 `/pro/demo`。
- [x] 全站示例挂载在 `ProDemoView.vue`（新增宿主视图）：内部 `app` 路由通过 Pro-01a 已支持的宿主位置接口（`env.location`/`watchRouteChange`/`updateLocation`）接入 playground 的 `vue-router` 子路径（或内存路由不污染地址栏，二选一并写明口径；优先支持深链刷新恢复的 `/pro/demo/...` 子路由），**绝不写全局 `#/...` 抢文档站地址栏、不引入第二个窗口 hash 路由器**。

#### 9.4.2 PRO 宣传页内容（`/pro`）——已完成（5/5）
- [x] Hero 与行动按钮：一句话价值定位（预置企业后台 Schema 骨架与页面模板、路由加载业务 Schema、标准 Vamis 运行时）、「打开全站示例」「接入指南」「查看源码/设计规范」CTA。
- [x] 核心能力矩阵与架构边界图：预置 Schema 模板、多页 `app` 路由与按需 `schemaApi`、`API-01` 企业协议接入、`ACL-01` 身份缓存隔离、权限投影与审核写、运行端仅 `VamisRoot`/`vamis.embed` 零生成包依赖（可用 mermaid 或静态说明块，遵循文档站规范）。
- [x] 快速接入代码示例：给出真实的 `createProtocolFetcher`（含 `headers`/`refreshSession`/`messages`）与 `app`/`schemaApi` 配置片段，保证复制到当前版本可编译运行，不贴未实现 API 当现成功能。
- [x] **宣传诚实口径**：明确 `@maxid-open/vamis-pro` 当前为 `private` 内部工作区包、**尚未公开发布 npm**（公开 npm 安装属 Pro-04 验收项）；社交登录、OAuth2/OIDC 等 SSO、手机号登录、2FA 两阶段认证、滑动验证码按**届时实际完成状态**标注「已支持」或「路线规划中」，未落地前不得写成已交付；不上调任何组件 Amis 对齐百分比、不冒充 Amis 双站像素已核。
- [x] 宣传页在桌面 1440px 与移动 375px、浅色/深色主题、中文/英文环境下排版与对比度可读、按钮可键盘到达。

#### 9.4.3 PRO 全站示例（`/pro/demo`）——已完成（4/4）
- [x] 完整后台页面覆盖：工作台（指标卡/趋势占位须注明演示数据）、订单中心（分页、`orderNo`/`status` 筛选、行详情抽屉、`Order.approve` 审核写全流程）、管理报表（按角色控制菜单与访问）、个人中心 Profile（资料查看/编辑/修改密码表单交互）、403 / 404 / 500 异常页以及加载/合法空/请求失败状态区分。
- [x] 登录与登出闭环：示例提供带独立外观的登录页入口（利用 `App` 无壳页能力或独立演示视图路由实现登录页不带后台侧栏，待通用 `bare` 能力落地或示例宿主路由外层实现，选定后写明方式），跑通「登录 → 进入后台 → 退出清会话回登录页」；社交/SSO/手机号/2FA/滑块面板随对应扩展完成后接入本示例或另设登录方式切换演示区。
- [x] 角色与故障注入交互：页面提供明显的演示控制条（当前角色 `admin`/`viewer` 切换、接口延时与故障注入开关、重置演示数据按钮）；切角色调用 S2 `setEnvCacheIdentity`/`invalidateEnvCache` 走完整身份缓存与菜单清理（含 `canViewAdminReport`/`canApproveOrder` 投影同步更新），不残留前一角色页面或菜单。
- [x] 外壳与可访问性：演示壳显式开启 `collapsibleSidebar: true` 验证桌面折叠与 375px 移动抽屉焦点回归；键盘可达、深色对比可读、长英文不横向溢出。

#### 9.4.4 文档站提供配套 Mock（硬约束：不进 `vamis-pro`）——已完成（4/4）
- [x] Mock 代码全部位于文档站工程 `playground/src/mock/pro/`（如 `orders.ts`、`auth.ts`、`menu.ts`、`handler.ts`），`@maxid-open/vamis-pro` 的 `src` 与导出中**不包含该 Mock，也不反向 import `playground`**。
- [x] **接入文档站现有双通道 Mock 分发**：在 `playground/src/mock/handler.ts` 对专用前缀 `/api/pro-mock/` 做前置路由分发到 `handleProMock({ method, pathname, query, body })`——使开发环境 Vite 中间件（`mock/plugin.ts`）与生产静态托管浏览器补丁（`main.ts` 中 `installMockFetch`）**同时命中**，保证 GitHub Pages 纯静态部署零后端可跑。
- [x] Mock 隔离与确定性：`/api/pro-mock/*` 未命中已注册端点时直接返回 404/405，**不 fallthrough 到 `extras.ts` 或默认 mock 兜底**；不影响现有 `/api/mock2/*` 等组件示例请求；支持至少两页订单与两个角色权限差异、`setDelay`/延时查询参数、业务失败/500 HTML/401/403/版本冲突场景；请求日志脱敏不记凭据，不出现 `fex`/`amis.example` 等非 Vamis 自称。
- [x] 若 `vamis-pro/src/mock/order-center.ts` 与示例型 `templates/order-center.ts` 的清理迁移与本任务同批推进：先迁移 Mock 到文档站/测试夹具并更新引用测试，`vamis-pro` 只保留通用模板层（或预置模板 JSON 资源），保证 `package-boundary.test.ts` 与现有 Pro 测试全过。

#### 9.4.5 验收与门禁——已完成（3/3）
- [x] 自动化测试（组件/路由集成测试）与 `pnpm typecheck`（遵循既有基线规则）、`package-boundary`/`style-system`/`mock-brand` 通过；不改动组件生成计划表与契约生成文件。
- [x] 真实 Chromium（Playwright）分别在 **① Vite dev（mock 中间件）** 与 **② 生产构建 + 静态/Preview 服务（`installMockFetch`，无后端）** 两种模式下各跑一遍核心旅程：宣传页 CTA → 登录演示 → 工作台 → 订单筛选/翻页/详情/审核写 → 管理报表（admin 可见数据 / viewer 403）→ 角色切换权限即时收敛 → Profile → 登出回登录页；全程外部网络请求为 **0**、`pageerror`/`console.error` 为 **0**，1440px 与 375px、浅/深色截图证据存 `/tmp` 或文档站验收附件（截图不入 git 源码目录）。
- [x] 同步 Pro 规范、站点文档（若宣传页另有 `website/src` 正文）与 `CONTEXT.md` 进度回写；未通过的子项保持 `[ ]`。

### 9.5 通用动作流与数据变换能力建设（含纯密码算法积木）——已完成（19/19）

> 状态：**用户已于 2026-12-26 评审通过并授权持久自动任务推进**（设计 §11 八项已按推荐拍板）。本组为自动推进**第 1 组**；全部完成并勾选后才进入第 2 组（§9.6）。部分推进时可逐小项勾选已实测通过的 `- [ ]`，未实测项保持 `[ ]`。**本组 19/19 子项已于 2026-12-26 全部实测勾选完成，下一组按顺序进入 §9.6。**

#### 9.5.1 通用动作原语（`vamis-core` 动作层）
- [x] 统一 `outputVar` 写入收口 helper 并支持所有动作节点声明 `outputVar`（含新动作默认输出）；既有 5 类动作（`validate`/`ajax`/`dialog`/`drawer`/`validateFormItem`）的默认变量名与值结构**完全兼容不变**（对照设计 §2 及现有全部 `outputVar` 测试）。
- [x] 建立单次调用内部执行结局 `'ok' | 'skipped' | 'failed'` 机制（不改动 `runAction` 对外 `Promise<boolean>` 返回签名），正确区分「`expression` 条件不满足跳过」与「执行失败」，解决误用布尔值把跳过当中断的问题（设计 §3.2）。
- [x] 新增通用 `actionType: 'sequence'`（`children` 数组、`stopOnError` 默认 true、`expression`/`outputVar` 支持）：`skipped` 继续、`ok` 继续、`failed` 默认立即终止后续节点且静默失败（如 `ajax` `silent`）也能被识别为失败短路；序列失败统一只通知一次（或按 `onError` 子链处理），不打印多余 `console.error`、不叠多个 toast；向上下文写入标准 `errorInfo`（`message`/`status`/`httpStatus`/`businessCode`/`errorCategory`/`data`）（设计 §3.2～§3.5）。
- [x] `switch` 与 `sequence` 组合无回归：「`switch` 分支项写 `{ actionType: 'sequence', expression, children }`」只执行首个匹配分支的多步链，未被选中的 `sequence` 因 `expression` 跳过不误触发 `switch` 提前 `break`；`sequence` 内嵌 `parallel` 并发组测试通过（设计 §3.4）。
- [x] 新增通用 `actionType: 'invoke'` 与 `registerActionHandler`/`unregisterActionHandler` + 实例级 `env.actionHandlers`（实例级优先）：`input` 经 `dataMapping` 解析后调用命名函数、结果统一按定稿结构 `{ ok, value, msg, errorInfo }`写入 `outputVar`；未注册 handler 记为 `'failed'` 且不泄露 input 原文；源码无 `eval`/`new Function`（设计 §5）。
- [x] `Form` 的 `onEvent.submitFail` 增量下发 `result`/`responseData`/`responseStatus`/`responseMsg`/`errorInfo`（保留原 `error` 字段、`Promise<boolean>` 与 `redirect`/关窗语义不变），使失败分支可用表达式按业务码分流（设计 §4）。

#### 9.5.2 通用请求/响应拦截器与辅助契约
- [x] 实例级 `env` 请求/响应拦截器（含返回注销函数的添加方法）与 Amis 同名全局 `addApiRequestAdaptor`/`removeApiRequestAdaptor`/`addApiResponseAdaptor`/`removeApiResponseAdaptor` 落地；执行顺序文档与测试锁定（实例级优先，实施前核对 Amis 6.13 同名回调签名）（设计 §6.1～§6.2）。
- [x] 请求拦截器在现有 `requestAdaptor` 之后、`reportDiagnostic` 之前按序执行并作用于**请求数据拷贝**：拦截器改写后统一重建规范化 URL/query（GET 场景下同名参数不重复拼接、密文值正确覆盖到最终 `api.url`）；绝不回写 `ctx.data` / Form `store.data`（重试自动用最新原文重新执行）（设计 §6.3）。
- [x] 响应拦截器按设计 §11 拍板的 stage 位置（原始报文 vs 解析后数据）接入 `fetchAndFinalize` 且失败/迟到 `skipped` 时不误改写；拦截器抛错走统一请求失败处理且不重复弹提示。
- [x] 按钮 `countDown` 支持字符串模板插值（`filterTpl` 后转有限正数，非正回 0，`Action.vue` 传入当前 `data`），纯数字行为不变（设计 §7.1）。
- [x] `debug-sanitize.ts` 新增 `registerSensitiveDebugKeys(keys): () => void`（返回注销函数）并纳入默认通用 PII 键（手机号/证件号/银行卡等）；`env.onDiagnostic` 与 `console.debug` 默认是否切为脱敏副本按定稿默认脱敏 + `env.rawDiagnosticDetail === true` 开关实现（若拍板默认脱敏，提供 `env.rawDiagnosticDetail === true` 显式开关并同步更新 `debug.md` 原契约说明）（设计 §7.2）。

- [x] 通用 `App` 支持 `pages[].bare`（或等价参数命名，默认 `false`）无壳路由属性：默认 `false` 时 App DOM/布局保持原样；命中 `bare: true` 路由时 App 只渲染该页 Schema、不渲染后台侧栏/顶栏/面包屑壳，路由位置与守卫仍由 App 单一持有（支持登录页、回调页等无壳场景）；补渲染与路由测试，同步 `app` 目录描述与 `app.md`（设计 §11 补充定稿）。

#### 9.5.3 纯密码算法积木与通用性硬验收门禁
- [x] 按设计 §11 拍板建立独立纯函数包 `@maxid-open/vamis-crypto`（`packages/vamis-crypto`）：零 Vue、零 `vamis-core` 运行时依赖；同步在 `package-boundary.test.ts` 登记允许依赖白名单，不进 `vamis-core` `dependencies` 与根入口导出（设计 §8.1）。
- [x] 实现纯函数算法积木（无任何 URL/字段/业务参数、不发网络、不读写 storage、不缓存密钥）：`sm2Encrypt`/`sm2Decrypt`（`cipherMode: 'C1C3C2'|'C1C2C3'`、`04` 前缀与 hex/base64 编码可配）、`sm3Digest`/`sm3Hmac`、`sm4Encrypt`/`sm4Decrypt`（CBC/ECB、PKCS7、key/IV 编码与输出编码可配）、安全随机数生成；按需附 WebCrypto 原生 RSA-OAEP/AES-GCM 封装（设计 §8.2）。
- [x] 标准向量与兼容性测试全过：GM/T SM3/SM4 公开标准测试向量精确匹配；SM2 在 C1C3C2 与 C1C2C3 下分别往返解密成功、错误模式配置互解失败（模拟不同 Java 对端默认参数）；同明文两次加密密文不同但均可解密（设计 §8.3）。
- [x] 通用 `slider-verify` 值表单项（`isFormItem: true`）落地：`challengeApi`/`verifyApi` 均走 `requestApi`（不裸 fetch），`valueField` 点路径提取 value（未声明且非字符串响应时不瞎猜并报配置诊断）、`challengeParamMapping` 映射提交参数、scoped `reload` 重置拉新挑战、键盘可达与非纯颜色状态提示；皮肤全 token 无 `<style>`；第三方 SDK 仅由宿主自定义组件注册接入，Vamis 包不内置厂商脚本（设计 §7.3）。
- [x] **§9.1 双异构业务黑盒替换测试通过**：场景 A（多步骤外部身份核验流：自定义成功码与票据字段、条件分支短信/直接两段换证、失败步后续 API 0 调用断言、白名单目标跳转）与场景 B（完全不同领域的多步骤业务单据审批链：高风险复核确认、锁单 token 串到下一步、非加密类业务计算 handler 签名）在同一未修改的通用内核源码上全部跑通，切换两场景内核源码 0 修改（设计 §9.1）。
- [x] **§9.2 源码静态与依赖守护测试通过**：通用动作引擎与 `utils/api.ts` 不含业务案例专属词；`vamis-core/package.json` 不含国密依赖；`invoke`/`sequence` 源码不含 `new Function`/`eval(`（设计 §9.2）。
- [x] 全量门禁通过：core / pro / sdk 全量测试与新增包测试 100% 通过，`typecheck` 符合基线门禁，`gen-renderer-defs --check`、`version:check`、`package-boundary`/`style-system`/`mock-brand` 通过；`docs/design/` 与 `website/src` 相关文档按已落地证据更新现状（不上调 Amis 百分比、不提前写成已支持）。

### 9.6 `vamis-pro` 模板层收敛与多步骤认证/登录预置模板（消费通用原语）——已完成（12/12）

> 状态：**已完成（12/12）**。第 1 组 §9.5（19/19）与本组 §9.6（12/12）均已全部勾选，满足第 3 组 §9.4 硬前置，现已放行 §9.4 自动推进（§9.4 宣传页须直接消费 `PRO_CAPABILITY_MANIFEST` 渲染标签并在文档站示例交付时同步更新 `docs-pro-landing-demo` 状态）。

#### 9.6.1 `vamis-pro` 源码收敛（具体订单业务与 Mock 外移）——已完成（4/4）
- [x] `packages/vamis-pro/src/mock/order-center.ts` 移出 `src`：Mock 职责迁到文档站 `playground/src/mock/pro/`（与 §9.4 双通道分发协同）与测试专用夹具模块；`src/index.ts` **不再导出任何 Mock**。
- [x] 具体订单业务预设 `src/templates/order-center.ts` 与简易 `templates/orders.ts` 移出 `src`（示例配方 JSON 归文档站示例/夹具；确定性导出测试改用示例侧参数生成，符合 §11.1 定稿），`index.ts` 只保留通用布局、模式与预置模板组装导出。
- [x] 更新 `vamis-pro` 与 `vamis-sdk` 中引用上述旧导出的测试（`pro.test.ts`、`order-center.test.ts`、`order-write.test.ts`、`pro-order-ui.test.ts`、`pro-order-center-ui.test.ts`、`pro-order-center-write-ui.test.ts`、`acl-01-cache-ui.test.ts` 等）的 import 来源到新的示例/夹具位置，测试覆盖范围与断言强度不削弱。
- [x] `package-boundary.test.ts` 全过（`vamis-pro/src` 仍纯类型依赖 core、无 Vue/CSS/网络副作用），已入库 JSON 夹具与「脱离 Pro 包纯运行端重挂只读+审核」测试（`pro-order-center-runtime-only.test.ts`）保持全绿。

#### 9.6.2 通用预置 Schema 模板与纯函数参数填充器——已完成（5/5）
- [x] 多套统一外观登录骨架模板（居中卡片 / 左右分栏 / 全屏背景）：外观差异只在外层布局容器与样式 class，内部共用同一「认证方式面板区」子树参数（支持传入单面板 Schema 或模板内置面板组合参数），深浅色与 token 主题一致可读。
- [x] 通用账号密码与短信登录面板参数化模板：接口 URL、`api.data` 字段名映射、字段 label 词包、协议勾选开关、短信发码按钮 URL 与动态 `countDown` 变量名全部来自参数；模板常量不含 `/passport`、`ckey`、`enable` 等特定后端接口或字段名。
- [x] 通用多步骤状态面板骨架模板：以外层容器内存 `data` 状态键名（键名本身也可参数化）+ 子面板插槽/`visibleOn` 条件组合，作为承载 2FA 二次验证、首次改初始密码、补充确认等步骤的通用载体；同时提供可选的「改密成功登出重登」动作序列参数化片段（登出 URL 与登录跳转 URL 由参数传入）。
- [x] 社交/SSO 跳转按钮片段模板：接收 `{ label, icon?, url }` 数组参数生成标准按钮/`url` 跳转动作节点列表（无硬编码厂商域名、无 iframe 嵌套外部授权页）；Profile 资料/修改密码模板与 403/404/500/结果模板齐备。
- [x] 所有模板导出为纯函数组装接口（纯计算、相同参数输出语义一致 JSON、深拷贝不共享可变引用、无函数/脚本/随机 ID）；模板可 `JSON.stringify` → `JSON.parse` 后脱离 `@maxid-open/vamis-pro` 在 `VamisRoot` 与 `vamis.embed` 直接挂载运行。

#### 9.6.3 模板级集成验收（以消费方示例验证通用性）
- [x] 用至少两套协议字段/成功码/步骤数均不同的模拟后端（含一套参考 `frontend-passport` 多 API 风格与一套异构风格，配置与 Mock 分别放在测试/文档站侧）驱动同一批参数化模板，双入口（`VamisRoot`/`vamis.embed`）跑通：预检 → 分支短信或直接进入 → 首次改密 → 改密后登出重登 / 2FA 面板切换 / 多端确认分支（按模板参数开启的子集逐项验证）。
- [x] 密码敏感保护集成验收：分别接入 RSA 与国密 SM2 纯算法 handler（或请求拦截器方式），验证请求发出为后端可解密的密文、重试与修改输入后总是加密最新原文不重复二次加密、调试日志/诊断回调无明文泄露（按 §9.5 拍板的脱敏口径）。
- [x] 新预置模板与文档站 §9.4 `/pro` 宣传页、`/pro/demo` 全站示例衔接时，宣传文案严格按已落地清单标注「已支持/规划中」；最终门禁全过并在同一提交内回写本 plan 对应 checklist、`CONTEXT.md` 与 Pro 规范 §5.3 状态。

### 9.7 企业应用收口（规范 §8，2026-12-27）

> 实施顺序及验收边界（不含通用增删改、多页签、OpenAPI 生成）：
>
> 1. `vamis-pro/src/layouts`：先用冻结输入与非法配置锁定两种签名、跨组路由去重、内嵌单页、默认 404、原生 `type` 优先。只引入 core 类型，不新增运行时注册。
> 2. `App.vue` + `vamis-ui`：`viewport` 显式开启；侧栏显示全树、顶部横向导航、混合仅显示当前分支。验证无壳页、窄屏焦点、长菜单独立滚动及原 App 回归。
> 3. `core` 请求管线：复用现有拦截器与取消机制，真实 CRUD GET 分页/筛选和表单 POST 分别验证；未绑定、双绑定均不得发 HTTP。只允许显式绑定的审核写。
> 4. 宿主启动：生成配置与会话适配分离。直达深链先判身份，登录方式切换保留站内目标；验证刷新、错误凭据、并发 401、403 不登出、退出失败清理、身份切换撤销旧请求。
> 5. `/pro/demo` 与起步指南共用入口。设计器编辑白名单配置（表单控件与 JSON 导入），错误不覆盖旧值；预览当前演示路由，登录页与后台壳都能打开。验证重开、刷新持久和离开时宿主主题恢复。宿主必须把可用高度传到 `vamis-root` / `vamis-node`，百分比 `--app-viewport-height` 才能铺满。桌面和手机检查实际壳尺寸、登录与业务页；生产构建验证样式入口与静态 Mock。
>
> 演示业务页可以继续提交已有原生 Schema（有 `type` 时 `mode` / `layout` 不改写）。无 `type` 的页面才走布局编译。布局外框的挂载验收以编译结果序列化后脱离 Pro 包为准，不要求把订单中心等现成页全部改写成 `layout`。
>
> 6. 生产构建加载 `playground/vite.config.ts` 时走 Node ESM。Mock 菜单不得静态导入会拉取 Pro 源码的示例模块；订单菜单用与 `buildOrderCenterPages` 对齐的 JSON 夹具，由测试锁定。
> 7. 「模型字段」在本批只要求页面声明要展示的列名，并由 `operation` 取数。字段定义复用到列表、表单、详情，属于 Pro-02，不在本批把列名改成模型推导。
> 8. 会话由宿主调用 `createAppSession`，不写进 Schema。演示站可以持有这份调用，但不能再自己实现一套守卫、回跳和 401 处理。

#### 9.7.1 单一入口与页面 mode
- [x] `createAdminApp` 改为接收一份配置对象（`brandName`、`mode`、`layout`、`logo`、`collapsibleSidebar`、`pages`），不再以工厂函数签名作为对外主 API。
- [x] 页面用 `schema.mode` 选择配套参数：应用 `admin` / `embed`，登录 `password` / `sms` / `sso` / `verify`，资源页 `resource`。未选中的 mode 不要求其字段。页面外框用 `schema.layout`，见 §9.7.3。
- [x] 编译结果仍是普通 `app` Schema；序列化后脱离 Pro 包，可由 `VamisRoot` 与 `vamis.embed` 挂载。
- [x] `createCredentialSmsPanelTemplate`、`createLoginShellTemplate`、`compileResourcePage` 改为内部组装，不再作为接入文档的主示例。

#### 9.7.2 铺满视口的默认外壳
- [x] `mode: admin` 输出 logo、顶栏品牌与用户区、分组侧栏、折叠、面包屑、内容区占满剩余视口。
- [x] 登录页、回调页走 `bare`，不渲染后台壳。
- [x] 演示页改为消费 `createAdminApp` 的输出，不再由文档站宿主手写另一套壳。文档站外框不进入起步工程。

#### 9.7.3 常用布局
- [x] 应用 `layout` 支持 `side`、`top`、`mix`。默认 `side`。`mode: embed` 不输出应用外壳。
- [x] `top` 与 `mix` 由 `App` 渲染器实现；Pro 只按配置生成普通 `app` Schema，不注册 `pro-layout`。
- [x] 页面 `schema.layout` 支持 `page`、`list`、`form`、`detail`、`dashboard`、`split`、`tree-table`、`wizard`、`settings`、`profile`、`login`、`result`、`exception`。
- [x] `layout` 只决定外框和槽位；列、字段、接口或 `operation` 仍由页面 `mode` 提供。未写时后台页默认 `page`，资源页默认 `list`，登录页默认 `login`。
- [x] 现有登录三外观、个人中心、异常页和结果页改为对应 `layout` 的内部组装，不再作为接入文档主示例。
- [x] 编译结果仍是现有 `app` / `page` / `flex` / `grid` / `panel` / `container`，序列化后脱离 Pro 包可挂载。

#### 9.7.4 分路登录与会话
- [x] `/login`、`/login/sms`、`/login/sso`、`/login/verify` 各自独立；`variant` 只决定外观。
- [x] 滑块只挡住当前入口的提交，不与其他登录方式堆在同一张卡片上。
- [x] 登录写会话、未登录不挂受保护页、401 续期失败只回登录一次、退出清会话与身份缓存。这些由应用配置接好，不留在演示宿主里单独实现。

#### 9.7.5 HTTP 代理与 SDK 操作
- [x] HTTP 页面只声明相对路径；接入文档给出与 schema 同前缀的 Vite `server.proxy`，生产网关沿用该前缀。运行时不引入 Vite。
- [x] SDK 页面声明 `operation` 与模型字段，不写 `api` URL。宿主启动时注入 SDK 客户端。
- [x] core 增加按 `operation` 调用宿主方法的分发，返回 `{ status, msg, data }` 并转发 `AbortSignal`。第三方 SDK 不进入 `@maxid-open/vamis-core`。
- [x] 同一次请求不得同时带 `operation` 与 `url`。

#### 9.7.6 企业样式设计器
- [x] 提供企业样式设计器，编辑应用级配置：主题包、品牌色、浅色/深色、密度、壳圆角、`side` / `top` / `mix` 与顶栏侧栏尺寸。表单控件与 JSON 导入写回同一份白名单。
- [x] 设计器预览当前演示路由：已登录看后台壳和业务页，未登录看登录页。§8.6 外框另以编译结果挂载验收。浅色、深色、紧凑、舒适、1440px、375px 都能看到结果。
- [x] 产出写回 `createAdminApp` 配置并进入 `app` Schema。运行时只换 token 与壳配置，不新增第二套组件选择器，不复制 `vamis-ui` 渲染器皮肤。
- [x] 导出的配置可以再次打开设计器修改。序列化 Schema 脱离设计器后仍可运行。
- [x] 组件级 `themeCss` 仍走现有编辑器外观面板，设计器不替代它。

#### 9.7.7 起步工程与文档
- [x] Pro 接入指南给出可复制的起步步骤：依赖、Pinia、`import '@maxid-open/vamis-pro/styles.css'`、`createAdminApp`、`mount`。该样式引入 `@maxid-open/vamis-ui/styles.css`，不在 Pro 包内复制渲染器皮肤。
- [x] HTTP 起步附代理配置；SDK 起步附操作绑定。未实施完成前，文档不得把 §9.7 写成已支持。
- [x] 能力清单中 `admin-app-config-entry`、`admin-viewport-shell`、`common-layout-presets`、`login-route-modes`、`sdk-operation-models`、`http-vite-proxy`、`admin-session-bootstrap`、`enterprise-style-designer` 在对应项验收通过后才改为 `supported`，并同步规范 §5.3.1 表。

#### 9.7.8 验收
- [ ] 先写失败测试再实现。core / pro / sdk 相关测试与 `pnpm typecheck` 为 0。本批收口时相关测试与 typecheck 已复跑为 0，但没有逐刀保留先红后绿的记录，本项不勾。
- [x] 起步工程在仓库内可挂载：HTTP 模式经相对路径打到代理或 Mock；SDK 模式不出现页面级 URL。
- [x] 1440px 下后台壳铺满视口；375px 下侧栏为抽屉。浅色与深色各核一次。
- [x] 登录分路可分别提交；退出后回到对应登录入口。
- [x] 样式设计器改品牌色、深色和密度后，后台壳与登录页立即按新 token 显示，刷新后配置仍在。
- [x] `side` / `top` / `mix` 在 1440px 与 375px 下都能打开；列表、表单、详情、工作台、登录、结果、异常页外框可分别挂载，且不依赖 Pro 包运行。

---
## 10. 执行记录区（每刀收口时追加一行摘要，checklist 本体仍在对应小节勾选）

| 日期 | 切片 | 结果 | 实测门禁 | 证据/备注 |
|---|---|---|---|---|
| 2026-12-26 | Pro-01a | 已完成（`8506928b`） | 当时全量 3134/3134、`typecheck` 0，Chromium NAV-01/02 通过 | 见 §3 与 `app.md` |
| 2026-12-26 | S1 `API-01` | 已完成（`0970d408`） | core 1407 + pro 6 + sdk 1063 = 2476/2476，`typecheck` 0→0 | 见 §4 与 `api.md` |
| 2026-12-26 | S2 `ACL-01` | 已完成（`e024bde7`） | core 1414 + pro 6 + sdk 1067 = 2487/2487；本刀文件 TS 0（外部并行 WIP `component-contract.ts` 2 个 TS7006 未计入） | 见 `cache-isolation.test.ts`、`acl-01-cache-ui.test.ts`；`app.md`/`api.md` 对应项已勾 |
| 2026-12-26 | S3 订单中心参考应用与外壳 | 已完成 | core 1414 + pro 14 + sdk 1077 = 2505/2505，`typecheck` 0（基线 2 外部 WIP 错归零），Chromium 19/19 | 见 §6 与 `order-center.test.ts`、`pro-order-center-ui.test.ts`、两个入库 JSON 夹具 |
| 2026-12-26 | S4 `Order.approve` 写审核与 `WRITE-01` | 已完成 | core 1414 + pro 22 + sdk 1095 = 2531/2531（工作区含并行未跟踪 WIP 测试实测 2533/2533 全过）；本刀文件 TS 0（外部并行未跟踪 editor WIP 测试 TS 错不在本刀集合），Chromium 20/20 | 见 §7 与 `order-write.test.ts`、`pro-order-center-write-ui.test.ts`；`crud.md` `WRITE-01` 与 `api.md` 第 4 条已勾 |
| 2026-12-26 | Pro-01 阶段出口收口（§8） | 已完成 | core 1414 + pro 22 + sdk 1100 = 2536/2536（工作区含并行未跟踪测试实测 sdk 1102、合计 2538 全过），`typecheck` 0→0，纯运行端 Chromium 10/10（构建图 Pro 模块 0） | 见 §8 与 `pro-order-center-runtime-only.test.ts`（零生成包/模型依赖双入口重跑只读+审核） |
| 2026-12-26 | 组件改动合理性复核与还原 | 已完成 | core 1414 + pro 22 + sdk 1103 = 2539/2539，`typecheck` 0→0，Chromium 21/21 | 还原 `CRUD.sanitizeQuery` 白名单过滤与 `Form` reload 参数裁剪（审核改用 `submitSucc` 标准 reload 动作，空页回退收敛单次）；`App` 折叠/抽屉收进 `collapsibleSidebar`（默认关闭）并去假图标/全 token；`createProtocolFetcher` 补 `messages` |
| 2026-12-26 | §9.5 第 1 刀：统一 `outputVar` 收口与内部三态结局 | 部分完成（§9.5 勾 2/19） | core 1423 + pro 22 + sdk 1103 = 2548/2548，`typecheck` 0→0，`gen-renderer-defs --check`/`version:check` 通过 | `runAction` 兼容不变；新增 `runActionWithOutcome` 区分 `ok`/`skipped`/`failed` 与 `cancelled`；所有动作支持 `outputVar` 且既有默认结构不变；`spec-layout.test.ts` 补登记新规范白名单 |
| 2026-12-26 | §9.5 第 2 刀：`sequence` 串行容器、`errorInfo` 与失败单次收口 | 部分完成（§9.5 勾 4/19） | core 1440 + pro 22 + sdk 1103 = 2565/2565，`typecheck` 0→0，`gen-renderer-defs --check`/`version:check` 通过 | `action-sequence.test.ts`（17 项）；`sequence`/`stopOnError`/`notifyOnError`/`onError`/`errorInfo` 落地，`ajax` silent 在序列内短路且非序列行为不变，`switch`+`sequence` 与 `parallel` 组合无回归，`switch` 源码 0 修改；同步事件动作设计与站点文档 |
| 2026-12-26 | §9.5 第 3 刀：`invoke` 动作/命名 handler 注册与 `Form.submitFail` 增量失败上下文 | 部分完成（§9.5 勾 6/19，§9.5.1 全勾） | core 1448 + pro 22 + sdk 1107 = 2577/2577，`typecheck` 0→0，`gen-renderer-defs --check`/`version:check` 通过 | `action-invoke.test.ts`（8 项）+ `invoke-and-submit-fail-ui.test.ts`（4 项）；§11.6 输出信封与失败 errorInfo、`env.actionHandlers` 优先且严禁字符串编译；`submitFail` 补 `result`/`responseData`/`responseStatus`/`responseMsg`/`errorInfo` 且保留 `error`/返回值/`redirect`/关窗不变；同步事件动作与 Form 设计/站点文档 |
| 2026-12-26 | §9.5 第 4 刀：`countDown` 模板插值与 `debug-sanitize` 动态键/默认脱敏 | 部分完成（§9.5 勾 8/19） | core 1456 + pro 22 + sdk 1109 = 2587/2587，`typecheck` 0→0，`gen-renderer-defs --check`/`version:check` 通过 | `actionCountDown(schema, data)` 模板插值且纯数字不变、`Action.vue` 传 `data.value`；`registerSensitiveDebugKeys`（引用计数+注销）与内置 PII 键；`env.onDiagnostic` 与诊断 `console.debug` 默认脱敏、`env.rawDiagnosticDetail === true` 开原文（4 处旧原文测试断言按新契约同步）；`debug.md`/`action.md`/目录说明已同步 |
| 2026-12-26 | §9.5 第 5 刀：通用请求/响应拦截器与规范化 URL 重建 | 部分完成（§9.5 勾 11/19） | core 1465 + pro 22 + sdk 1113 = 2600/2600，`typecheck` 0→0，`gen-renderer-defs --check`/`version:check` 通过 | 核对 Amis 6.13.0 源码签名；`add/removeApiRequestAdaptor`/`add/removeApiResponseAdaptor` 与实例数组/`addRequestInterceptor`/`addResponseInterceptor` 落地；请求顺序（requestAdaptor→实例→全局）与响应顺序（raw 全局/实例→adaptor/normalize/responseData→normalized 全局/实例）测试锁定；GET 键级去重与密文覆盖、拷贝不改 store.data（真实 Form 重试新密文验证）、raw/normalized 双 stage、失败与 stale skipped 不改写、抛错走统一失败路径不叠提示；同步 `api.md`（设计/站点） |
| 2026-12-26 | §9.5 第 6 刀：通用 `App` `pages[].bare` 无壳路由 | 部分完成（§9.5 勾 12/19，§9.5.2 全勾） | core 1467 + pro 22 + sdk 1117 = 2606/2606，`typecheck` 0→0，`gen-renderer-defs --check`/`version:check` 通过 | `appRoutes` 仅在 `bare === true` 时附加键；`App.vue` 命中 `bare` 分支只渲染页 Schema 不渲染侧栏/顶栏/面包屑/页脚，默认与 `bare:false` innerHTML 逐字节一致；hash/`params`/`query` 与脏表单离开守卫仍由 App 单一路由管线持有；同步 `app.md`（设计/站点）与 `schema-type-catalogs.ts` |
| 2026-12-26 | §9.5 第 7 刀：`@maxid-open/vamis-crypto` 包与 SM3/SM4/随机数积木 | 部分完成（§9.5 勾 13/19） | crypto 10 + core 1469 + pro 22 + sdk 1118 = 2619/2619（sdk 含并行未跟踪新增测试 1 项同跑通过），`typecheck` 0→0，`gen-renderer-defs --check`/`version:check`（11 包）通过 | 独立私有纯函数包落地（零 Vue/零 workspace/零 core 依赖，运行时依赖白名单仅 `sm-crypto` 并在 `package-boundary.test.ts` 锁定，不进 core 依赖与根导出；`tsconfig.typecheck.json` 增路径映射）；`sm3Digest`/`sm3Hmac`/`sm4Encrypt`/`sm4Decrypt`/`generateRandomHex`/`generateSm4Key` 与 hex/base64/utf8 编码工具落地，GM/T 标准向量 + Node OpenSSL 对拍全过；`README.md` 写明 §8.4 四项安全边界并记录 `sm-crypto` 官方弃用维护声明；SM2 待第 8 刀 |
| 2026-12-26 | §9.5 第 8 刀：`sm2Encrypt`/`sm2Decrypt` 与跨模式/编码/异端参数对拍 | 部分完成（§9.5 勾 15/19） | crypto 17 + core 1469 + pro 22 + sdk 1118 = 2626/2626，`typecheck` 0→0，`gen-renderer-defs --check`/`version:check` 通过 | SM2 纯函数积木落地（`cipherMode` 默认 C1C3C2/`C1C2C3`、`publicKeyFormat` auto/uncompressed-hex、按位置严格处理 `c1Prefix` 不靠首字节猜测、hex/base64 密文编码、C3 失败显式抛错不返回假空串）；7 项测试覆盖双模式往返与错模式互解抛错、模拟 Hutool(mode=1)/BouncyCastle(mode=0) 对端对拍、8 组模式×前缀×编码矩阵、随机密文非确定性与私钥红线文档；同步 `README.md`（含 §8.4 安全边界）并勾选算法与向量两个总项 |
| 2026-12-26 | §9.5 第 9 刀：通用 `slider-verify` 值表单项 | 部分完成（§9.5 勾 16/19） | crypto 17 + core 1473 + pro 22 + sdk 1125 = 2637/2637（sdk 含并行未跟踪新增测试同跑全过），`typecheck` 本刀文件 0 错（全仓余 1 个为开场已在 `DIRTY_BEFORE` 的并行未跟踪 `collapse-runtime-locale.test.ts` 的 TS2554，不在本刀集合），`gen-renderer-defs --check`/`version:check` 通过 | `slider-verify` 注册（`isFormItem: true`）与中文目录/文档条目、`registry:gen` 同步；`requestApi` 挑战与验证、`valueField` 点路径/字符串回退/非字符串不瞎猜报配置诊断、`challengeParamMapping`、默认 `resetOnFail`、scoped `reload` 与代次丢弃迟到响应、键盘可达与非纯颜色状态文本、全 token 皮肤无 `<style>`；同步 `formitem.md` 与 `website` `form/index.md` |
| 2026-12-26 | §9.5 第 10 刀：双异构业务黑盒与源码/依赖守护测试 | 部分完成（§9.5 勾 18/19） | crypto 17 + core 1484 + pro 22 + sdk 1125 = 2648/2648，`typecheck` 基线 1→收工 1（均为同一外部并行未跟踪 `collapse-runtime-locale.test.ts` TS2554，本刀文件 0 错），`gen-renderer-defs --check`/`version:check` 通过 | `generic-flow-blackbox.test.ts`（8 项）与 `generic-flow-guard.test.ts`（3 项）新增通过；本笔提交对 `packages/vamis-core/src/` **0 修改**（测试内亦断言动作/管线全部源文件 SHA-256 前后一致）；同步 `event-action.md` 第 14 条验收证据说明 |
| 2026-12-26 | §9.5 第 11 刀（第 1 组收口）：全量门禁复核与文档现状盘点 | 已完成（§9.5 勾 19/19） | crypto 17 + core 1484 + pro 22 + sdk 1126 = 2649/2649（100% 通过，sdk 含并行未跟踪新增测试同跑全过）；`package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 通过；`gen-renderer-defs --check`/`version:check` 通过；`typecheck` 本刀文件 0 错误（基线 1 → 收工 2，两处均为开场 `DIRTY_BEFORE` 第 31/32 行并行未跟踪文件 `tabs-contract.test.ts`/`collapse-runtime-locale.test.ts` 的 TS2554，非本刀引入且不在提交集合） | §9.5 19/19 全勾、§2 标已完成；清理 `docs/design/types/README.md` 与 `website/src/types/api.md` 的 `addApiRequestAdaptor` 未接及缓存未分区陈旧表述（保留真实剩余默认 fetcher 边界）；规范头部更新 §9.5 已落地现状；plan 顶部指针推进至第 2 组 §9.6（12 项） |
| 2026-12-26 | §9.6 第 1 刀：订单 Mock 移出 `vamis-pro/src` 与导出（§9.6.1 第 1、4 项） | 部分完成（§9.6 勾 2/12） | crypto 17 + core 1485 + pro 24 + sdk 1126 = 2652/2652（100% 通过；`package-boundary` 13 项与 `pro-order-center-runtime-only` 5 项全绿），`typecheck` 本刀文件 0 错误（基线 2 → 收工 6 全在并行未跟踪 WIP 测试 `tabs-contract`/`collapse-runtime-locale`/`tabs-runtime-locale`，非本刀引入），`gen-renderer-defs --check`/`version:check` 通过 | `src/mock/order-center.ts` 移至 `playground/src/mock/pro/order-center.ts`（仅改首行模板相对 import，逻辑与断言不变）并加桶入口 `index.ts`；新增 `test-fixtures/order-center-mock.ts` 夹具入口；`src/index.ts` 移除全部 Mock 导出；4 个测试 import 更新且断言强度不变；同步 `README`/`app.md` |
| 2026-12-26 | §9.6 第 2 刀：具体订单模板移出 `vamis-pro/src` 与导出（§9.6.1 第 2、3 项，§9.6.1 全完成） | 部分完成（§9.6 勾 4/12） | crypto 17 + core 1485 + pro 26 + sdk 1127 = 2655/2655（100% 全过），`typecheck` **0→0**，`gen-renderer-defs --check`/`version:check`/`package-boundary` 通过 | `templates/order-center.ts`/`orders.ts` 迁至 `playground/src/examples/pro/`（仅改对通用 layout/pattern 的相对 import）并加示例桶入口；新增 `test-fixtures/order-templates.ts` 夹具入口；`src/index.ts` 只剩通用布局/模式/`ProCompileError`（`src/templates` 目录已删）；6 个消费测试 import 更新（含 `pro.test.ts`/`pro-order-ui`/`pro-order-center-*`/`acl-01` 验证通过）断言零削弱；Mock 菜单 import 指向示例目录；同步 `README`/`app.md`/Pro 规范 §2 收敛状态 |
| 2026-12-26 | §9.6 第 3 刀：通用登录骨架与参数化账号密码/短信面板（§9.6.2 第 1、2 项） | 部分完成（§9.6 勾 6/12） | crypto 17 + core 1485 + pro 33 + sdk 1138 = 2673/2673（100% 全过），`typecheck` **0→0**，`gen-renderer-defs --check`（164 注册/146 文件）/`version:check`（11 份 `package.json`）通过，`package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过 | 新增 `packages/vamis-pro/src/presets/auth-login.ts` 并根入口导出：`createLoginShellTemplate`（`center`/`split`/`background` 三外观仅外层容器与 token 布局 class 不同，`authPanelSlot` 子树完全一致，`panel` 与 `panelOptions` 二选一）与 `createCredentialSmsPanelTemplate`（`urls`/`api.data` 目标字段映射/内部字段名/词包/`agreement` 勾选开关/发码 URL 与动态 `countDownVar` 全参数化，外层 `page` Scope 内存 `data` 键 + `setValue` 切换 + `visibleOn` 独立 Form 白名单，协议 `required` + `equals:true`，纯 JSON 深拷贝与 URL 安全校验失败抛 `INVALID_FIELDS`）；新增测试 7 + 11 项（双入口 App `bare` 无壳、隐藏分支 `required` 隔离、响应秒数插值启动倒计时与失败不倒计时、密码/发码字段白名单、内存状态不进 URL/localStorage）；§9.6.2 第 310 行「所有模板」纯函数总契约因 308/309 未交付保持未勾；同步 Pro 规范 §5.3、通用规范 §11.8、README 与 `app.md`（设计/站点） |
| 2026-12-26 | §9.6 第 4 刀：多步骤状态骨架与「改密成功登出重登」片段（§9.6.2 第 3 项） | 部分完成（§9.6 勾 7/12） | crypto 17 + core 1485 + pro 39 + sdk 1145 = 2686/2686（100% 全过；新增 pro 6、sdk 7 项），`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；`typecheck` 基线 **0** → 收工 **1**（唯一 1 个 TS2352 位于并行 agent 本刀期间新建的未跟踪文件 `packages/vamis-editor/src/button-toolbar-contract.test.ts` 第 89 行，本刀文件 0 错误且该文件不在本刀提交集合） | 新增 `src/presets/shared.ts`（共用 URL 安全校验、纯 JSON 校验深拷贝、标识符与单引号转义工具，`auth-login.ts` 同步复用且原测试断言零改动）与 `src/presets/auth-multistep.ts` 三函数并根入口导出：`createMultiStepPanelTemplate`（`stateField`/`hostName`/`initialStep`/`initialData` 参数化，外层 `page` Scope 内存 `data` 键 + 子面板 `container` `visibleOn` 组合附加条件，无随机 ID、`data` 不进 URL/localStorage）、`createStepTransitionAction`（生成 `target: hostName` 的 `setValue` 动作供嵌套表单事件/按钮写回外层 Scope 切步）、`createPasswordChangeLogoutSequence`（`sequence` `stopOnError:true`：登出 `ajax` → `url` 登录跳转，`continueOnLogoutError` 默认 true 时登出 `ignoreError:true` 容错继续且零 error toast，设 false 则短路跳转并单次错误通知）；双入口实测跨表单 `submitSucc` 与按钮切步、附加 `visibleOn` 真假分支、隐藏 required 隔离、登出完成后再跳登录顺序与口令不进登出体/跳转 URL；第 309/310 行与其余未交付项保持未勾；同步 Pro 规范 §5.3、通用规范 §11.8、README 与 `app.md` |
| 2026-12-26 | §9.6 第 5 刀：社交/SSO 按钮片段、Profile/改密与异常/结果模板（§9.6.2 第 4 项） | 部分完成（§9.6 勾 8/12） | crypto 17 + core 1485 + pro 45 + sdk 1154 = 2701/2701（100% 全过；本刀新增 pro 6、sdk 7 项，sdk 另含并行未跟踪测试同跑全过），`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；`typecheck` 基线 **2** → 收工 **3**：本刀文件 **0 错误**，3 个外部错误全部为并行 agent 未跟踪 WIP 测试（开场 `DIRTY_BEFORE` 已有 `packages/vamis-editor/src/breadcrumb-contract.test.ts` TS2352 与 `button-toolbar-contract.test.ts` TS2352，以及并行本刀期间新建未跟踪的 `packages/vamis-sdk/__tests__/anchor-nav-runtime.test.ts` TS2345），均不在本刀提交集合 | 新增 `src/presets/profile-status.ts` 四纯函数并根入口导出：`createSocialSsoButtonFragment`（`{label, icon?, url}` 数组 → `button`/`actionType:url` 节点列表，URL 安全校验、零厂商域名常量、零 iframe）、`createProfilePageTemplate`（资料 `url`/`initUrl`/字段描述/映射白名单/词包 + 改密三字段内部名与目标键映射/必填校验/可选 `onSuccessRelogin` 直接复用登出重登序列片段）、`createExceptionPageTemplate`（`403`/`404`/`500` 默认与可覆写词包、`goBack` 与参数化 `homeUrl` 按钮按需裁剪）、`createResultTemplate`（`success`/`error`/`warning`/`info` 全 token 色类与词包、动作按钮 URL 白名单）；双入口实测 `initApi` 回填与保存目标键、隐藏无关项零泄漏、改密空值本地拦截→成功→登出→跳登录全链顺序、SSO 按钮跳参数 URL 与异常/结果页渲染无未知占位；同步 Pro 规范 §5.3、通用规范 §11.8、README 与 `app.md`（设计/站点）；第 310 行全模板总契约与 §9.6.3 保持未勾 |
| 2026-12-26 | §9.6 第 6 刀：全预置模板纯函数与脱离 Pro 双入口重挂总契约（§9.6.2 第 5 项，§9.6.2 全完成） | 部分完成（§9.6 勾 9/12，§9.6.2 达 5/5） | crypto 17 + core 1485 + pro 98 + sdk 1168 = 2768/2768（100% 全过；本刀新增 pro 53 项纯契约 + sdk 11 项双入口重挂，sdk 另含并行未跟踪测试同跑全过），`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；`typecheck` 基线 **4** → 收工 **4** 且错误行逐字节完全一致（4 个错误全部位于并行 agent 未跟踪 WIP 测试：`packages/vamis-editor/src/breadcrumb-contract.test.ts`/`button-toolbar-contract.test.ts`/`tooltip-wrapper-contract.test.ts` 的 TS2352 与 `packages/vamis-sdk/__tests__/anchor-nav-runtime.test.ts` 的 TS2345，均不在本刀提交集合，本刀文件 **0 错误**） | 本笔提交 **0 个 `src/` 文件修改**（`vamis-pro/src` 工作区状态为空，既有实现未改一行即满足总契约）：`preset-purity-contract.test.ts`（53 项）自动解析 `src/index.ts` 全部来自 `./presets/*` 的值导出并与包根符号核对（精确 9 个，内部 `shared.ts` 辅助函数不外泄），对 26 组代表性参数样本（入参深冻结）验证两次输出 `JSON.stringify` 逐字节相等、JSON 往返键集合严格不变、无 `undefined` 键/函数/非纯对象原型、两次输出对象引用集合交集为 0、输出与入参对象引用交集为 0、深篡改第一次输出不影响第二次、源码无 `new Function`/`eval(`/`Math.random`/`Date.now`，并附浅拷贝金丝雀自证检测器非空；`preset-runtime-only-ui.test.ts`（11 项）测试文件零 Pro 裸包导入，纯函数产出经 `JSON.stringify`→`JSON.parse` 后在 `VamisRoot` 与 `vamis.embed` 直接挂载全部骨架三外观（`panel`/`panelOptions`）、账号短信面板、多步骤+步骤切换按钮跨层切步、改密登出序列事件执行、SSO 按钮跳转、Profile initApi 回填与全部异常/结果页，均 0 未知占位、0 渲染错误边界、0 iframe；plan 顶部指针仍留第 2 组 §9.6（仅剩 §9.6.3 三项），未自停 |
| 2026-12-26 | §9.6 第 7 刀：双异构多 API 后端驱动预置模板集成验收（§9.6.3 第 1 项） | 部分完成（§9.6 勾 10/12，§9.6.3 已勾 1/3） | crypto 17 + core 1485 + pro 98 + sdk 1184 = 2784/2784（100% 全过；本刀新增 sdk 13 项，sdk 另含并行未跟踪测试同跑全过；新增预设源码协议禁词守护），`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；`typecheck` 基线 **4** → 收工 **17**，**本刀文件 0 错误**：17 个错误全部位于并行未跟踪 WIP 测试文件（8 个：`vamis-editor/src/breadcrumb-contract.test.ts`(1)、`button-toolbar-contract.test.ts`(1)、`dropdown-button-contract.test.ts`(2)、`nav-contract.test.ts`(1)、`tooltip-wrapper-contract.test.ts`(1) 共 6 个 TS2352 + 1 个 TS2322，`vamis-sdk/__tests__/anchor-nav-runtime.test.ts`(1 TS2345)、`nav-events-contract.test.ts`(3 TS2554)、`nav-runtime-locale.test.ts`(7 TS2554)），均不在本刀提交集合 | **本笔提交 0 个 `src/` 文件改动**。测试侧构建两套完全不同模拟后端：`A`（参考 `frontend-passport` 风格：`createProtocolFetcher` 配 `code-msg-data` 成功码字符串 `'OK'`、字段 `userAcct`/`userSecret`/`flowKey`、预检→短信或直进→`token/issue` 滚动新 `formKey`→`session/form` 建会话共 5 步 API 链 + 改密/登出/kick）与 `B`（异构：成功码数字 `1000`、信封 `errNo/msgInfo/body`、请求字段 `mobileAccount`/`secretCode`/`challengeId`、字符串枚举 `flowMode` 分支、预检→2FA 或直接→单步 `session-mint` 共少 2 步 API）。两套协议只换参数对象驱动同一批预置函数（`createLoginShellTemplate`/`createCredentialSmsPanelTemplate`/`createMultiStepPanelTemplate`/`createStepTransitionAction`/`createPasswordChangeLogoutSequence`）序列化后双入口实测：A「预检→短信面板（跨交互 `flowKey` 经外层 Scope + `hidden` 字段继承传递、发码 `countDown` 读 `cooldown_left:33` 启动）→`outputVar` 传 `FMK-FK-1001` 建会话→`firstFlag` 首次改密→登出跳登录」完整 7 API 严格顺序；A 直接进入→完成态与 `E_CRED` 预检失败后续 0 API；A 多端确认（确认踢出/取消后续 0 API 不误报失败/`deviceConfirm:false` 子集关闭时 0 确认且步骤面板不生成）；B「`flowMode:OTP`→2FA 面板→`otp-push` 写回新 `challengeId=CH-0002-R` 与 `cooldownSeconds:25` 倒计时→OTP 校验带新键→一步 `session-mint` 完成」；B「DIRECT 跳过 2FA→`session-mint` 返回 `MUST_ROTATE`→过期改密→登出跳 `/v2/sign-in`」；B 数字业务失败码 `errNo:4401` 被协议 fetcher 判失败后续 0 API；预设源码 `?raw` 守护 10 个专属协议词 0 命中；同步 Pro 规范 §5.3、通用规范 §11.8 注记与 README |
| 2026-12-27 | §9.6 第 8 刀：RSA 与 SM2 密码敏感保护模板级集成验收（§9.6.3 第 2 项，顺带补齐动作调试脱敏） | 部分完成（§9.6 勾 11/12，§9.6.3 已勾 2/3） | crypto 17 + core 1487 + pro 98 + sdk 1193 = 2795/2795（100% 全过；本刀新增 core 2 项 + sdk 9 项），`typecheck` **0→0**，`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过 | **发现并先红后绿修复真实脱敏缺口**：`vamis-core/src/actions/run.ts` 两处直接 `console.debug`（`[type] action args, data` 与 `[type] action end event`）原先绕过 `sanitizeDebugValue` 打印未脱敏 `args`/`logData` 与含循环引用的原始 `ctx.event`（既泄露 `password` 明文又导致日志序列化循环报错，而 `pushDebugLog` 内部本已脱敏）；已改为默认 `sanitizeDebugValue` 脱敏副本、`env.rawDiagnosticDetail === true` 恢复原始引用（与 `diagnostic.ts` 一致），新增 core `action-debug-sanitize.test.ts`（2 项：默认无明文且含 `[已脱敏]`/`visible-normal`、显式原文开关生效），同步 `actions-control.test.ts` 1 处旧原文断言为默认脱敏断言 + 补 `rawDiagnosticDetail` 原文断言；新增 SDK `password-protection-integration.test.ts`（9 项，双入口 `it.each`）验证：① B 请求拦截器 + RSA（Web Crypto `extractable:false` 私钥）驱动预置登录模板：失败重试与修改输入后重试均生成新密文且后端私钥解一次精确还原最新原口令、输入框明文不被覆盖、默认 `onDiagnostic` 中 `password` 为 `[已脱敏]` 且 `onDiagnostic`/控制台零明文；② B + 国密 SM2（C1C3C2 base64）同样全过且非目标接口不加密；③ A 实例级 `actionHandlers` 的 `invoke` handler + SM2：外层 `initApi` 预检动态下发公钥与 `flowNonce` 写入 Scope，`invoke` 按 `nonce::secret` 拼接加密（防重放参与计算），改值重试解出最新原文、私钥不进 Schema/localStorage/URL；④ A（`invoke` RSA）与 B 拦截器同实例通过 `skipUrls` 按防冲突原则各司其职，后端解一次分别精确还原各自口令；模板 Schema JSON 不含算法名与私钥。勾选 plan 第 314 行（§9.6 达 **11/12**，仅剩第 315 行），同步 `debug.md`（设计/站点）、Pro 规范 §5.3 与通用规范注记、README |
| 2026-12-27 | §9.6 第 9 刀（第 2 组收口）：定稿「已支持/规划中」能力清单单一真源并回写（§9.6.3 第 3 项，§9.6 全完成 12/12） | 部分完成（第 2 组 §9.6 已完成 12/12；三组整体未完成，指针推进 §9.4 不自停） | crypto 17 + core 1487 + pro 102 + sdk 1193 = 2799/2799（100% 全过；本刀新增 pro 4 项清单契约测试），`typecheck` **0→0**，`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；plan 表格与相对链接校验通过，§9.1～§9.3 与 §9.4 checklist 保持 0 勾选 | 新增 `packages/vamis-pro/src/capabilities.ts`（纯数据深冻结常量 `PRO_CAPABILITY_MANIFEST` 与类型并根入口导出，零外部依赖，23 项 = 19 项 `supported` + 4 项 `planned`，覆盖宣传页所需架构/预置/流程/安全/交付标签）；新增 `capability-manifest.test.ts`（4 项）锁定：ID 唯一深冻结纯 JSON；标 `supported` 的项声明的全部 `presetExports`（11 个根导出函数）真实存在且按样本实调产出可序列化结果；`npm-public-publish` 状态与 `vamis-pro`/`vamis-crypto` `package.json` 的 `private: true` 双向一致、`pro-02-03-04-roadmap` 状态与 §9.1～§9.3 勾选状态双向一致、`docs-pro-landing-demo` 状态与 §9.4 是否全勾双向一致（强制未来交付同步翻牌）；Pro 规范 §5.3 新增 §5.3.1 与 `PRO_CAPABILITY_TABLE_START/END` 标记表格（23 行由同一数据源生成，测试逐行校验 ID/名称/状态文案/说明一致）并定稿 §9.4 必须直接消费该常量渲染标签、在测试与 Chromium 验收逐条断言一致并在示例全交付时把 `docs-pro-landing-demo` 翻为 `supported` 的闭环规则，以此解开第 315 行与 §9.4 硬前置的顺序约束；勾选 plan 第 315 行使 §9.6 达 **12/12** 并把 §9.6 小节与 §2 `Auth-Templates` 标「已完成」，顶部状态指针推进至第 3 组 §9.4（0/19，已放行）且 §2 `Pro-Docs` 标「进行中（已放行第 3 组，0/19 项）」；三组仅完成两组，按自停契约**未自停、未删任何定时任务**；同步通用规范注记与 README |
| 2026-12-27 | §9.4 第 1 刀：/pro 与 /pro/demo 路由深链、顶部 Pro 导航入口与前缀高亮（§9.4.1 第 1 项，进入第 3 组） | 部分完成（§9.4 勾 1/19） | crypto 17 + core 1487 + pro 102 + sdk 1199 = 2805/2805（100% 全过；本刀新增 sdk 6 项），`typecheck` **0→0**，`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；Node 实测 `collectPlaygroundRoutes`（246 路由含 `/pro` 与 `/pro/demo`）与 `writeStaticPages` 写入 `pro/index.html`、`pro/demo/index.html` 成功 | `router.ts` 新增导出类型化 `playgroundRoutes`（保留 `router` 默认单例），注册 `/pro`（`ProLandingView`，name `pro`）与 `/pro/demo`（`ProDemoView`，name `pro-demo`）及 `/pro/demo/:path(.*)*`（name `pro-demo-sub`）深链路由；`App.vue` 在「示例」与「编辑器」间插入 `to="/pro"`、文本 `Pro` 的 `RouterLink` 并用 `navClass('/pro')` 前缀高亮（`docsNavClass` 不含 `/pro` 不误亮「文档」）；`static-pages.ts` 基础静态页集合加入 `'/pro'`、`'/pro/demo'` 使 GitHub Pages 构建生成对应目录 `index.html`（更深层子路径由既有 `404.html` 回退）；新建 `ProLandingView.vue` 与 `ProDemoView.vue` 全 token 类入口骨架视图（诚实标注后续切片补全，不提前声称 §9.4.2/9.4.3 已交付，后者仅按当前深链参数展示子路径）；新增 `pro-entry-routing-ui.test.ts`（含禁用 iframe 加载选项、Pinia 与 `h(AppShell)` 挂载真实 `App.vue` 和 `router`）覆盖解析到非 `DocView` 专属视图、`/pro` 与 3 个深链初始进入仅 Pro 高亮（文档/组件/样式/示例/编辑器均不高亮）且 `data-pro-demo-path` 正确接收深链参数、从 `/components` 点击 `Pro` 链接跳 `/pro` 并切换高亮及原有 `/components`、`/style`、`/` 导航高亮零回归；§9.4.1 第 2、3 项与 §9.4.2～§9.4.5 保持未勾，未自停 |
| 2026-12-27 | §9.4 第 2 刀：website/src/pro 指南正文、proNav 侧栏分组挂载与 /pro 跳转（§9.4.1 第 2 项） | 部分完成（§9.4 勾 2/19） | crypto 17 + core 1487 + pro 102 + sdk 1212 = 2818/2818（100% 全过；本刀新增 pro-guide-sidebar-ui 7 项），`typecheck` **0→0**，`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；plan 表格与相对链接校验通过 | 新增 `website/src/pro/` 4 篇原创说明指南（getting-started/configuration/protocol-integration/auth-templates），所有 ts 示例参数均经测试实调与 typecheck 双重核验；`website/nav.mjs` 导出 `proNav` 并同步 `nav.d.mts` 与 `sidebar()['/pro/']`；`playground/src/docs/sidebar.ts` 导出 `proGroups` 并让 `groupsForPath` 对 `/docs/pro` 前缀返回该分组；`playgroundHref` 精确放行 `/pro` 与 `/pro/demo`（含子路径）避免专属路由被改写成 `/docs/pro/demo`，其余 `/pro/<slug>` 指南统一映射 `/docs/pro/<slug>` 由 `resolveDoc` 命中 `website/src/pro/<slug>.md`；`ProLandingView.vue` 增加「接入指南」「进入全站示例」CTA，测试验证 `/pro` 营销布局不渲染 `aside` 文档侧栏且可一键跳指南；顺手放宽第 1 刀 `pro-entry-routing-ui` 点击导航的冷启动 waitFor 超时防并行误超时（断言不变） |
| 2026-12-27 | §9.4 第 3 刀：ProDemoView 挂载 app 并经宿主位置接口接 vue-router 子路径（§9.4.1 第 3 项，§9.4.1 全完成 3/3） | 部分完成（§9.4 勾 3/19，§9.4.1 已完成 3/3） | crypto 17 + core 1487 + pro 102 + sdk 1217 = 2823/2823（100% 全过；本刀新增 pro-demo-host-location-ui 5 项），`typecheck` **0→0**，`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；plan 表格与相对链接校验通过 | 新增 `playground/src/pro-demo/host-location.ts`（纯函数：`/pro/demo`→内部 `/dashboard`、`/pro/demo/<rest>`→`/<rest>`，`hash` 恒空强制非 hash 模式，`search` 规范 `?query`；`updateLocation` 的 `to` 反向映射回 `/pro/demo/...`）与 `demo-shell-schema.ts`（4 个内嵌占位页 Schema，零 schemaApi 依赖、不提前声称 §9.4.3 业务完成）；重写 `ProDemoView.vue` 用 `@maxid-open/vamis` 的 `VamisRoot` 挂载外壳：因 `VamisRoot` 对 `props.env` 浅展开，`location` 采用共享可变快照对象 + `watch(() => route.fullPath)` 同步后逐个调用 `watchRouteChange` 注册的回调，`updateLocation` 调 `router.push`/`replace` 且目标与当前 `fullPath` 相同时短路；双入口测试实测内部菜单点击改 `/pro/demo/...`、外部 `router.push` 切回内部 App 页、全程 `window.location.hash` 为空且无全局 `#/`；保留 `data-pro-demo`/`data-pro-demo-path` 兼容第 1 刀断言 |
| 2026-12-27 | §9.4 第 4 刀：/api/pro-mock/ 双通道 Mock 分发与隔离确定性（§9.4.4 全部 4 项，§9.4.4 完成 4/4） | 部分完成（§9.4 勾 7/19；§9.4.1 与 §9.4.4 已完成） | crypto 17 + core 1487 + pro 102 + sdk 1225 = 2831/2831（100% 全过；本刀新增 pro-mock-channels 8 项），`typecheck` **0→0**（修复 `isMockFile` 参数窄化为 `unknown` 后既有 `service-network.test.ts` 零改动零回归），`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；plan 表格与相对链接校验通过 | 新增独立 `playground/src/mock/raw-response.ts`（`MockRaw（httpStatus/contentType/body）` + `isMockRaw`/`jsonRaw`，避免循环依赖）并在 `plugin.ts` 中间件与 `install.ts` 生产 `installMockFetch`（含 JSONP script 分支兼容）同时支持真实 HTTP 状态码与 `text/html`，对非 Pro 原有 JSON/File 分支逐字节不变；`handler.ts` 在 `handleMockExtras` 之前对 `/api/pro-mock` 与 `/api/pro-mock/` 前置分发到 `handleProMock({ method, pathname, query, body })`；新增 `playground/src/mock/pro/handler.ts` 与 `auth.ts`：复用已迁来的 `createOrderCenterMock`（6 条订单、默认 perPage=2 至少 3 页）并加 `/menu`、`/orders`、`/admin-report`、`/auth/login`、`/auth/logout`、`/auth/profile`、`/auth/password` 与 `/control/delay`、`/control/scenario`、`/control/reset`、`/control/requests`，提供 `setDelay` 控制端点与 `delayMs`/`setDelay` 查询参数经 `proMockDelayMsFor`/`waitProMockDelay` 在两通道一致延时（上限 10s，不与 `waitSeconds` 重复叠加）；未命中一律 404 MockRaw、已注册路径错误方法 405，绝不 fallthrough 到 `extras.ts`；日志白名单过滤 password/token 等凭据 |
| 2026-12-27 | §9.4 第 5 刀：全站示例完整业务页覆盖与状态区分（§9.4.3 第 1 项） | 部分完成（§9.4 勾 8/19） | crypto 17 + core 1487 + pro 102 + sdk 1232 = 2838/2838（100% 全过；本刀新增 pro-demo-business-pages-ui 7 项），`typecheck` **0→0**，`gen-renderer-defs --check`（164/146）/`version:check`（11 包）与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过；plan 表格与相对链接校验通过 | 重写 `demo-shell-schema.ts`：工作台含指标卡与趋势占位并明确标注演示数据；订单中心复用 `buildOrderCenterPages`（保留编译器原 crud name 以保证弹窗 submitSucc reload 命中，接口指 `/api/pro-mock/orders` 与审核 `/api/pro-mock/orders/{id}/approve`）；管理报表 `url: /reports` 按 `role` 控制 `visible` 菜单显隐，配 `initApi` 拉 `/auth/profile` 合并后端 `canViewAdminReport` 投影决定 403 提示与数据列表渲染；Profile 复用 `createProfilePageTemplate` 接 `/auth/profile`（补充 email/bio 字段）与 `/auth/password`；403/404/500 复用 `createExceptionPageTemplate`（class `vamis-exception-page--*`）；新增 `/states` 三态演示页（`delayMs:1200` 慢速 CRUD、`mockScenario:empty` 合法空 CRUD、`mockScenario:businessError` 失败 CRUD）。`ProDemoView.vue` 从 `route.query.role` 计算角色 Schema 与 `rootData` 初始权限投影，并通过 `env.apiRequestInterceptors` 给所有 `/api/pro-mock/` 请求 URL 自动附加 `role` 参数、`env.jumpTo` 对 `/pro/demo` 前缀走 `router.push`；Mock `pro/handler.ts` 支持请求级 `mockScenario` 临时覆盖（同步处理完恢复原场景不污染后续请求） |
| 2026-12-27 | §9.4 第 6 刀（用户参考图专项）：企业后台完整外壳与登录页/登出闭环主体 | 部分完成（§9.4 仍勾 8/19；第 2 项主体落地、2FA 演示区未挂故保持未勾） | crypto 17 + core 1487 + pro 102 + sdk 1238 = 2844/2844（100% 全过，带真实退出码 0 验证；新增 `pro-demo-shell-and-login-ui.test.ts` 6 项），`typecheck` **0→0**（EXIT=0），`gen-renderer-defs --check`/`version:check` 与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项通过（均退出码 0）；plan 表格校验通过 | 外壳：补 `logo`（data URI SVG）、`brandName`「Vamis Pro 企业控制台」、`collapsibleSidebar: true`（桌面折叠与移动抽屉基础开启，移动焦点细节归第 4 项未勾）、`header` 右侧工具栏（公告弹窗 + `dropdown-button` 用户菜单：用户中心/系统配置/清理缓存（`invalidateEnvCache(ctx.env)`）/退出登录（`invoke` 调 `proDemoLogout`））；菜单改为 2 个分组节点 + 带内联 SVG icon 子项 + 新增 `/settings` 系统配置页。登录：选定 `App` `pages[].bare` 无壳方式（内部 `url: /login`、`bare: true`、`visible: false`，宿主深链 `/pro/demo/login`），`createLoginShellTemplate` split 左侧品牌区插入 LOGO 与内联 SVG 看板插画、右侧 `createCredentialSmsPanelTemplate` 接 `/auth/login` 与新增 `/auth/sms-login`/`/auth/sms/send`（验证码 246810、30s 倒计时）；`ProDemoView.vue` 用 `sessionStorage`（key `vamis-pro-demo-session`，只存 token/role/name 不存密码）保持会话、`apiResponseInterceptors`（normalized 阶段 payload 即 data）捕获登录响应写会话、watch `session.token` 跳回 `redirect` 或 `/dashboard`、未登录守卫 `router.replace` 到 `/pro/demo/login` 且未登录快照锁 `/login` 不闪现后台壳；社交/SSO 片段与 `slider-verify`（Mock 挑战 `/auth/slider/challenge` 与 `/auth/slider/verify`）演示区实测通过。因登录页尚未挂 2FA 面板切换演示区，plan §9.4.3 第 2 项严格保持 `[ ]`（不虚勾）；旧 4 个相关测试仅预置已登录会话与适配分组 `children` 结构，业务断言全保留 |
| 2026-12-27 | §9.4 第 7 刀：补齐登录页 2FA 两步验证演示区并完整勾选登录与登出闭环 | 部分完成（§9.4 勾 9/19，§9.4.3 已勾 2/4） | crypto 17 + core 1487 + pro 102 + sdk 1239 = 2845/2845（100% 全过，真实退出码 0 验证；新增 2FA 登录测试 1 项，`pro-demo-shell-and-login-ui` 7/7 全过），`typecheck` **0→0**（EXIT=0），`gen-renderer-defs --check`/`version:check` 与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项退出码全为 0；plan 表格校验通过 | Mock `auth.ts` 新增 `/auth/2fa/login`（校验 `username` 非空与 `otpCode === '888888'`，返回对应 admin/viewer token/role/name，错误码 4006）；`demo-shell-schema.ts` 登录页扩展区用预置 `createMultiStepPanelTemplate`（`stateField: tfaStep`、`hostName: proDemoTfaHost`）组装两步面板：step1 输入账号经「下一步」`setValue`（`target: proDemoTfaHost`）同时写 `tfaStep: step2` 与 `tfaAccount: ${account}` 到外层 Scope，step2 用 `hidden` 字段继承 `tfaAccount` 提交 `/api/pro-mock/auth/2fa/login`；`ProDemoView.vue` 登录响应捕获拦截器加 `/auth/2fa/login`，2FA 登录成功后同样复用 `sessionStorage` 会话与跳回 `redirect` 逻辑。至此 §9.4.3 第 2 项全部字面要求（`bare` 无壳登录页方式写明、登录→后台→退出清会话回登录闭环、手机号短信/2FA/社交 SSO/滑块面板接入登录页或另设演示区）均有实测证据，勾选第 2 项使 §9.4 达 **9/19** |
| 2026-12-27 | §9.4 第 8 刀：角色与故障注入交互控制条（§9.4.3 第 3 项） | 部分完成（§9.4 勾 10/19，§9.4.3 已勾 3/4） | crypto 17 + core 1487 + pro 102 + sdk 1241 = 2847/2847（100% 全过，真实退出码 0；新增 `pro-demo-control-bar-ui.test.ts` 2 项），`typecheck` **0→0**（EXIT=0），`gen-renderer-defs --check`/`version:check` 与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项退出码全 0；plan 表格校验通过 | `ProDemoView.vue` 增加普通 `<script>` 导出模块级 `proDemoCacheScope` 载体并挂到 `demoEnv.cacheScope`（使 `App` 内 `onEnvCacheInvalidate(env)` 读取同一 `cacheScope` state）；控制条仅在登录态显示（登录页保持纯净外观），含角色 admin/viewer 按钮（调 `setEnvCacheIdentity` 递增 permissionRevision 触发 S2 缓存失效与 App 两阶段卸载/清理、同步 `session.role` 与 `sessionStorage`、URL `role` query 及 viewer 下离开 `/reports` 回 `/dashboard`）、延时 ms 输入与应用按钮（POST `/api/pro-mock/control/delay`）、故障场景选择与注入按钮（POST `/control/scenario` 支持 normal/businessError/fail500/unauthorized401/forbidden403/writeConflict）、重置演示数据按钮（POST `/control/reset` 后 `setEnvCacheIdentity` 触发列表重挂自动恢复）。新增 2 项集成测试实测缓存 epoch 递增、菜单/页面零残留、延时真实生效、注入业务失败驱动列表失败条、重置恢复初始 `pending` 与清除错误条（连续两轮跑测稳定通过） |
| 2026-12-27 | §9.4 第 9 刀：外壳折叠、375px 移动抽屉焦点与可访问性（§9.4.3 第 4 项，§9.4.3 全完成 4/4） | 部分完成（§9.4 勾 11/19；§9.4.1/§9.4.3/§9.4.4 均已完成） | crypto 17 + core 1489 + pro 102 + sdk 1245 = 2853/2853（100% 全过，真实退出码 0；新增 core 2 项 + SDK 4 项），`typecheck` **0→0**（EXIT=0），`gen-renderer-defs --check`/`version:check` 与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项退出码全 0；plan 表格校验通过 | 利用 App 已内置的 `collapsibleSidebar` 桌面折叠与窄屏抽屉机制（样式在 `vamis-ui/src/styles.css` 全 token），在 `/settings` 页补充「长英文与接口路径自适应预览」容器（`.pro-demo-long-en` `break-all max-w-full min-w-0` 展示长 URL 与无空格英文标识）；新增 `pro-demo-accessibility-ui.test.ts`（4 项 DOM 交互：桌面折叠按钮切换 `is-folded`/`aria-expanded`、模拟 `window.innerWidth=375` 下移动抽屉打开聚焦侧栏首项/Esc 关闭与遮罩点击焦点回归触发按钮/菜单选择关闭跳转、全部交互元素原生 button 无 `tabindex=-1` 且 ProDemo DOM 无 `bg-white`/`text-gray-*` 等硬编码色类并在 dark 根类下稳定、长英文 `break-all` 容器存在）；因 `vamis-sdk` vitest 配置 `css: false` 会把 `.css` 模块置空，CSS 源码契约单独放 Node 环境 `packages/vamis-core/__tests__/app-shell-style.test.ts`（2 项：校验 4rem `is-folded` 列宽、1023px 抽屉 `translateX(0)`、`:focus-visible` `var(--primary)` 与样式块零 hex、全 `var(--drawer-bg)` 等 token） |
| 2026-12-27 | §9.4 第 10 刀：PRO 宣传页完整内容（§9.4.2 第 1～4 项） | 部分完成（§9.4 勾 15/19；§9.4.2 已勾 4/5） | crypto 17 + core 1489 + pro 102 + sdk 1250 = 2858/2858（100% 全过，真实退出码 0；新增 `pro-landing-page-ui.test.ts` 5 项），`typecheck` **0→0**（EXIT=0），`gen-renderer-defs --check`/`version:check` 与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项退出码全 0；plan 表格校验通过 | 重写 `ProLandingView.vue` 为专属营销布局（全 token 色类、响应式 `grid-cols-1` 网格、无 `aside` 文档侧栏遮挡）：Hero 价值定位 + 「打开全站示例（`/pro/demo`）」「接入指南（`/docs/pro/getting-started`）」「查看源码/设计规范（GitHub 规范文件）」三 CTA（原生 `<a>` 键盘可达），保留旧 `data-pro-demo-cta`/`data-pro-guide-cta` 兼容旧测试；6 张核心能力矩阵卡与 HTML 静态架构边界块（组装侧 `vamis-pro` → 纯 JSON Schema → 运行侧 `VamisRoot`/`vamis.embed` 零 Pro 依赖）；快速接入区展示 `playground/src/pro-demo/quickstart-snippets.ts` 中真实 `createProtocolFetcher`（`headers`/`refreshSession`/`messages`）与 `app`/`schemaApi` 片段（与导出可执行工厂 `createQuickstartFetcher`/`buildQuickstartAppSchema` 同源，测试实调 401 续期重放通过）；能力清单区直接消费 `PRO_CAPABILITY_MANIFEST`（相对路径引纯常量）渲染 23 项 `已支持`/`规划中` 徽章（测试逐项比对 status 一致），明确 `private` 未发 npm 与 OAuth2 客户端规划中，无公网 `npm install` 误导命令、未上调 Amis 百分比；提供中英切换按钮。第 5 项（1440/375、深浅色、中英文与键盘）已具备响应式/token/双语基础，留待 §9.4.5 Chromium 实证后勾选 |
| 2026-12-27 | §9.7 企业应用收口 | 实测验收；§9.7.8 过程项未勾 | pro 布局/登录/清单、sdk 布局挂载与演示登录、core 会话与 operation 通过；`pnpm typecheck` 0；`pnpm build` 与 preview:size 通过；Chromium 1440 壳高 848/底 900，375 抽屉可开，设计器主题/圆角/密度刷新仍在 | SDK 起步页 `operation` 序列化后由 embed 挂载且不发页面 URL。Mock 菜单改读 JSON 夹具，避免生产构建在 Node ESM 下解析 Pro 源码。模型驱动列名仍归 Pro-02 |
| 2026-12-27 | §9.4 第 11 刀（收口验收）：自动化门禁核对、真实 Chromium 双模式全旅程与宣传页第 5 项、滚动裁切修复与文档回写（§9.4.5 全 3/3，§9.4 达 19/19） | 完成第 3 组（§9.4 全 19/19，§9.4.1～§9.4.5 全部完成） | crypto 17 + core 1489 + pro 102 + sdk 1250 = 2858/2858（100% 全过，真实退出码 0），`typecheck` **0→0**（EXIT=0），`gen-renderer-defs --check`/`version:check` 与 `package-boundary`(13)/`style-system`(32)/`mock-brand`(9) 共 54 项退出码全 0；本任务 §9.4 全部 10 笔提交精确核对未改动 `2026-12-26-vamis-component-contract-execution-plan.md`、`scripts/component-contract-plan.mjs` 或 `contracts.ts` 契约生成文件（工作区相关脏改动均属并行 agent，不入本任务提交）；真实 Chromium 双模式报告 `/tmp/vamis-pro-chromium-report.json`（ok:true）：Vite dev（`mock/plugin.ts`）与生产 `build` 到 `/tmp`（纯静态服务 `installMockFetch`）均跑通宣传页 CTA→无壳登录→工作台→订单筛选/翻页/详情抽屉/审核写→管理报表 admin 数据与 viewer 403/控制条切角色收敛→Profile 改密→退出回登录 12 步，外部网络请求 0、console.error 0、pageerror 0；plan 表格校验通过；顺带将 `sm3-sm4-standard-vectors.test.ts` 中「随机错密钥解密必抛错」概率断言（PKCS7 约 1/256 概率末字节恰合法导致偶发假阴性，本轮实测撞上 1 次）改为固定全零错密钥并连跑 5 次 17/17 确定性通过（只改测试不改算法源码） | 发现并修复真实体验缺陷：文档站 `App.vue` 外层为 `h-full overflow-hidden` 且给路由组件 `min-h-0 flex-1`（DocView 靠内部 article 滚动），导致 `ProLandingView`/`ProDemoView` 长内容被外层裁切不可滚动——两视图根 `<section>` 补 `overflow-y-auto` 内部滚动容器并加测试防回退；顺手修复登录页特性列表双圆点；按双向同步锁要求把 `PRO_CAPABILITY_MANIFEST` 中 `docs-pro-landing-demo` 从 `planned` 翻为 `supported`（同步 §5.3.1 表，能力清单契约测试验证其与 §9.4 全勾一致），宣传页标签自动同步变为「已支持」；同一 commit 内同步 Pro 规范、`website/src/pro/configuration.md` 与 `CONTEXT.md`（cacheinfo）完成第 19 项文档回写，§9.4 勾选 19/19，§9.1～§9.3 保持 0 勾选未动 |
