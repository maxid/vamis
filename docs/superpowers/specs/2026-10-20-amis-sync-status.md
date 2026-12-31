# Vamis × amis 同步状态

- 同步时间：2026-12-25（覆盖、155 行语义汇总、仓库健康与 worktree 复核；其余快照日期见各行）
- Vamis 基线：`5ebc159a`（`main`，2026-12-25；领先 `origin/main` `f5204eb9` 2 个提交、未推送；同步前主工作区干净，本轮状态文档改动未提交）；链接 worktree `../vamis-component-contract` 在 `experiment/component-contract` @ `5faca834`（领先 `main` 1 个提交、工作区干净、无上游）已提交 Button 事件契约单一真源切片（待评审；该 worktree 复核根 `pnpm test` 2939/2939、`pnpm typecheck` 0，`pnpm build` 自测通过；未合入、不计入主仓进度）
- amis 基线：`43a33ee06`（本地 `master`，2026-03-18，6.13.0）；`origin/master` 仍为 `b07b9e53a`（2026-12-07，领先 3 个提交；2026-12-25 `ls-remote` 复核；未合并到本地工作树）。3 个提交已逐项评估：公式 `9d75c38` 已回移，CityArea `bfc107a` / Drawer spacer `b07b9e5` 暂不纳入（理由见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md)）
- amis 版本：6.13.0（`packages/amis/package.json`）
- amis 本地路径：`../amis`（相对本仓库根；仓不在旁时用 `--amis <相对路径>`）
- 覆盖数字可复现：`pnpm status -- --amis ../amis`（详见文末）

## 结论

1. **上游 amis 3 个领先提交已复核（2026-12-25）**：本地 `master` 仍为 `43a33ee06`（2026-03-18，6.13.0）；`origin/master` 仍为 `b07b9e53a`（2026-12-07，领先 3 个提交），本轮 `git ls-remote` 无新增。2026-12-23 已逐项评估：**公式 CEIL / UPPERMONEY 浮点乘法修复 `9d75c38` 纳入并已回移**；**CityArea 移动端直辖区县值 `bfc107a` 暂不纳入**（InputCity 已接全国省市区数据，仍无 CityArea 移动端区县选择器）；**Drawer body 顶距 spacer `b07b9e5` 暂不纳入**（Vamis Drawer 未接 `themeCss` / `drawerBodyClassName`）。详见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md)。未合并 `../amis` 工作树。
2. **type 名称覆盖 189 / 189（100.0%）**：Vamis 注册 type 165 + 独有别名 75 = 240；遗漏 0，Vamis 扩展 51（2026-12-30 新增轨道 B 生产级扩展 `watermark` 水印容器，按 `scripts/amis-parity.mjs` 复算）。2026-12-20 补齐 4 项：`cascader-select` 复用 `NestedSelect` 按变体注册；`card-item-field` / `cell-field` 并入 `cell` 别名；`navigation` 并入 `nav` 别名。2026-12-24 Schema 内嵌渲染器主 type 改为 `vamis`，`amis` 改为兼容别名。本轮 `pnpm status -- --amis ../amis` 复算结果不变。
3. **语义进度（2026-12-25）**：侧栏 155 项已完成 **17**（`container`、`hidden`、`toast`、`dialog`、`spinner`、`select`、`tree-select`、`input-tree`、`transfer`、`input-number`、`static`、`mapping`、`link`、`service`、`page`、`action`、`tabs`）/ 进行中 138 / 未开始 0；按 155 行主表重算均值 **85.5%**（各分类均：布局 87%、功能 92%、数据输入 84%、数据展示 84%、反馈 95%、其他 84%；≥80% **137**、≥50% **150**）。本轮只校正派生汇总，未调整任何组件行值；2026-11-16 打回虚高 80%+ 的口径继续生效。D1–D5 P0 已落地；D6 P0 已接；D7 RendererApi 注入与组件动作已接；D8 诊断、渲染错误边界与可视化 Debug 面板 / 数据链检查器已接。链接 worktree 的 Button 事件契约切片待评审、未合入，不纳入上述进度。
4. **主要缺口仍是深度不是数量**：CRUD 高级行为、低覆盖重型输入、真实地图 / 富文本 / Office 预览，以及可视化编辑器的动画、DSBuilder、公式构建器等子系统未对齐。按文档侧栏拆开的语义进度见 [组件 P0 TODO](./2026-10-20-vamis-component-todo.md)（已注册 ≠ 语义完成）。任务级进度与下一步见仓库根 [CONTEXT.md](../../../CONTEXT.md)。

## 1. 上游对齐

| 项 | 值 |
|----|----|
| amis 本地 master | `43a33ee06`，2026-03-18 |
| amis origin/master | `b07b9e53a`，2026-12-07（2026-12-25 `ls-remote` 复核；领先本地 3 个提交，未合并；已逐项评估：公式 `9d75c38` 回移，CityArea / Drawer 暂不纳入） |
| amis 包版本 | 6.13.0 |
| Vamis HEAD | `5ebc159a`，2026-12-25，`main` 领先 `origin/main`（`f5204eb9`）2 个提交、未推送；同步前主工作区干净，本轮状态文档改动未提交 |
| 工作区增量 | 本地未推送的 `1d8833f6`（状态同步与优先级脚本派生）与 `5ebc159a`（编辑器插件事件 / 动作元数据协议首批五类组件迁移）已提交到 `main`；链接 worktree `../vamis-component-contract` 的 `experiment/component-contract` 已提交 `5faca834`（`feat(vamis): 建立 Button 事件契约单一真源`），待评审、未合入；本轮状态同步只改文档，未改运行时，未修改 `../amis` |
| Vamis 公式引擎 | 仓内 `@maxid-open/vamis-formula`，从 amis-formula 6.13.0 源码搬运；P0 与 Amis 扩展过滤器已接；2026-12-23 回移 `origin/master` `9d75c38`（CEIL / UPPERMONEY 浮点修复） |

结论：Vamis 本地 amis 对照基线仍为 `43a33ee06`（6.13.0）；上游 `origin/master` 的 3 个新提交已逐项评估（见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md)），其中公式修复 `9d75c38` 已回移、其余 2 项写明前置与未实现范围；本轮上游哈希无新增，未合并上游。

## 2. 仓库健康

| 检查 | 命令 | 结果 |
|------|------|------|
| 单元测试 | `pnpm test` | 源码用例：formula 185 + core 1376 + editor 354 + SDK 1021 = **2936**，全部通过（2026-12-25 本轮复核） |
| 构建 | `pnpm build` | 通过（2026-12-25 本轮复核；SDK + playground 生产构建、243 条静态路由与预览载荷预算均通过） |
| 类型检查 | `pnpm typecheck` | **0 错误**（2026-12-25 本轮复核；CI 门禁） |
| 工作区 | `git status` | HEAD `5ebc159a`，`main` 领先 `origin/main` 2 个提交（未推送）；同步前主工作区干净，本轮状态文档改动未提交；链接 worktree 干净，`experiment/component-contract` 领先 `main` 1 个提交（`5faca834`，见 2.1） |
| 对照 | 报告 + 本机目录 | 本机生成目录 **2276**（2026-12-22）；组件批次结果见 CONTEXT 与对照报告。本轮只做状态同步，未重跑 `pnpm compare` |

结论：本轮 `test` **2936/2936**、`typecheck` 0、`build` 与预览载荷预算全部通过；同步前主工作区干净、2 个本地提交待推送，本轮状态文档改动未提交。链接 worktree 的 Button 事件契约切片已提交在实验分支（`5faca834`）、待评审未合入，不计入本轮测试与进度。对照目录沿用 **2276**，未把状态同步当作新增对照验收；`pnpm typecheck` 必须保持 0，PR / Pages 工作流按此门禁。

### 2.1 Worktree 状态（2026-12-25 23:16 快照）

| worktree | 分支 / HEAD | 状态 |
|----------|-------------|------|
| `vamis`（主） | `main` @ `5ebc159a` | 复核前工作区干净，本轮状态文档改动未提交；领先 `origin/main`（`f5204eb9`）2 个提交（`1d8833f6` 状态同步、`5ebc159a` 编辑器插件事件 / 动作元数据协议），尚未推送 |
| `../vamis-component-contract`（链接） | `experiment/component-contract` @ `5faca834` | 领先 `main` 1 个提交（`feat(vamis): 建立 Button 事件契约单一真源`），工作区干净、无上游；Button 事件契约单一真源切片已完成待评审（本机复核 editor **356/356**、根 `pnpm test` **2939/2939**（formula 185 + core 1376 + editor 356 + SDK 1022）、`pnpm typecheck` **0**；该 worktree 自测 `pnpm build` 通过）；未合入、未推送、未计入主仓测试与进度 |

实验分支切片已提交为 `5faca834`（15 个文件，+237/-27），不作为主仓交付：新增 `@maxid-open/vamis/contracts` 子路径（纯重导出，esbuild tree-shake 实测约 686B）与 `packages/vamis/src/renderers/Action.meta.ts`，导出 `ACTION_EVENTS` / `ACTION_EVENT` / `ActionEventName` / `ActionEventContext`；运行时 `Action.vue` 用契约标识与类型驱动 `click` / `mouseenter` / `mouseleave` 的 `runOnEvent`，编辑器内建 `button` / `action` 插件 `events` 与 `eventsForType` 的 `button` / `action` / `submit` 回退均从同一契约派生；另补 SDK `button-events-contract-ui.test.ts`、editor 测试与 tsconfig / Vite 别名接线。严格 TDD 3 个垂直切片新增 3 条测试；本刀仅 Button 事件切片，属性 / 样式与其他组件契约尚未迁移，主 worktree 不含这些改动。

## 3. amis type 覆盖

统计口径（`scripts/amis-parity.mjs`）：

- amis：扫描 `packages/amis/src` 与 `packages/amis-core/src`，取 `@Renderer` / `@FormItem` / `@OptionsControl` / `@Control` 装饰器或函数调用里的 `type` 与 `alias`；`test` 正则注册（`static`、`diff-editor`）折算为 type。
- Vamis：扫描 `packages/vamis/src/register.ts` 与 `extras/*.ts` 的 `registerRenderer({ type, alias })`。
- 只比较 type **字符串**，不衡量属性、事件、数据行为等实现深度。

| 指标 | 数值 |
|------|------|
| amis type 名 | 176 |
| amis 独有别名 | 13（另有 2 个别名与 type 同名） |
| amis 去重合计 | **189** |
| Vamis 注册 type | 165（`register.ts` + `extras/*`，含 2026-12-30 新增 `watermark`） |
| Vamis 别名 | 75 |
| Vamis 合计 | **240** |
| 交集 | **189** |
| 覆盖率 | **189 / 189 = 100.0%** |
| 遗漏 | 0 |
| Vamis 扩展 | 51 |

### 3.1 遗漏明细（0）

2026-12-20 已清零。注册落点：

| type | amis 出处 | Vamis 注册 |
|------|-----------|------------|
| `cascader-select` | `Form/NestedSelect.tsx:1118` | `packages/vamis/src/register.ts`：独立变体 type，复用 `NestedSelect`（`isFormItem: true`） |
| `card-item-field` | `Card.tsx:859` | `packages/vamis/src/extras/rest.ts`：`cell` 别名 |
| `cell-field` | `Table2/TableCell.tsx:8` | `packages/vamis/src/extras/rest.ts`：`cell` 别名 |
| `navigation` | `minimal.ts:748`，别名 → `nav` | `packages/vamis/src/register.ts`：`nav` 别名 |

静态 schema 补全 / 文档映射同步加入 `schema-type-catalog.ts` / `schema-type-docs.ts`；`navigation` 加入 `SchemaRenderer` 的 `SELF_CLICK_TYPES` 防宿主 click 双派；`cascader-select` 加入表单项与 `schema-path` 叶子清单。

### 3.2 Vamis 扩展（51）

语言族别名（`json-editor` 等）并入 `editor`（含 `js-editor` / `ts-editor`）。另有兼容别名：`columns-toggler`、`static-json`、`static-table`、`static-tpl`、`table-cell`、`tooltip`、`fieldSet`；轨道 B 自有生产级扩展组件如 `watermark`（2026-12-30 新增，水印容器，不混入 Amis 侧栏 155 统计）。

这些是 Vamis 为常用写法补的别名、自有扩展组件或额外 type，不属于与 amis 的差异。

## 4. 实现深度（人工评估）

### 4.1 已经能用的主链路

- **表单**：64 个 `isFormItem` 控件；`initApi`、`validate` / `rules`、`submit` / `reset`、`onEvent.submit`，以及 Combo 行域、InputTable 行级 API 和异步自定义校验。
- **条件显隐**：`visibleOn` / `hiddenOn` / `disabledOn` 在 core（`formula.ts` + `SchemaRenderer.vue`）统一处理。
- **数据**：`crud` 支持 `api`、分页、`filter`、排序、多选 / `bulkActions`、`headerToolbar`、弹窗编辑；配套 `table` / `table2`、`operation`、`column-toggler`、`cell`。
- **动作**：`ajax`、`toast`、`setValue`、`reload`、`dialog`、`drawer`、`closeDialog` / `closeDrawer` / `cancel`、`submit`；支持 `onEvent`。
- **公式**：仓内 `@maxid-open/vamis-formula`；模板 `${}` 走 parser；P0 过滤器与 Amis 扩展过滤器（序列化、日期、字符串、URL、数组、结构转换、算术、时长 / 字节、Base64、条件、`map` / `filter` 等）已接。
- **布局 / 展示**：`page` / `container` / `tabs`（100%）、`flex`、`grid`、`wizard`、`panel`、`collapse`、`nav`、`cards`、`chart` 等；Table / Table2 分别为 95% / 86%。

### 4.2 深度分级

| 级别 | 说明 | 典型组件 |
|------|------|----------|
| L1 可交互 | 接 api、事件、校验，能承担真实页面 | `form`、`crud`、`table` / `table2`、`tabs`、`dialog` / `drawer`、`service`、`action`、`formula`、`wizard` |
| L2 最小可用 | 能渲染、能绑定表单值，缺高级配置或真实数据源 | `location-picker`（40%，真实地图未接）、`condition-builder`（60%）、`input-formula`（65%）、`json-schema`（60%）/ `json-schema-editor`（55%）、`nested-select`（75%） |
| L3 占位 / 降级 | 明确提示未接入或仅精简替代 | 暂无（`input-rich-text` 已接真实 TinyMCE/Froala 到 80%） |

其他已知未实现：CRUD 的 `autoGenerateFilter`、列头 `searchable` / `filterable` 弹层、列拖拽排序；`PageDef` 仅在声明 `spec.schema` / `spec.type` 时透传，固定壳（LIST / TREE_LIST 等）仍为占位提示。CRUD 的 `quickEdit`、`loadDataOnce`、`syncLocation`、表达式与 `env.trusted` 下的 JS 函数 `matchFunc`、`quickSaveApi` / `quickSaveItemApi` 与工具栏关键字已接。

## 5. 作者态、IR 与工具链

- **作者态**：YAML 1.2 Core 与 JSON 并列；`On` / `yes` / `012` 在 YAML 里当字符串；JSON → IR → YAML 往返可用。
- **IR**：`UiPage`、`FormDef`、`TableDef` 可编译为 widget 树；未知 kind / 未知 type 显示占位，不崩。
- **公式**：`@maxid-open/vamis-formula` 已替代 npm `amis-formula`；`filterTpl` 走 parser，`${name|raw}` / `${name|html}` 可用；P0 与 Amis 扩展过滤器已接。
- **Playground**：`/` 文档、`/components` 组件、`/examples` 示例（当前 15 个 YAML + 1 个 JSON 样例文件；YAML 由 SDK 冒烟测试通过 `import.meta.glob` 自动发现）；`/editor` 仍在。
- **JS SDK**：`vamis.embed` 与 `registerTheme` 已接；`getComponentByName` / `getComponentById` / `doAction` 已接；`locale` / `registerLocale` / `replaceText` / schema 语言覆盖已接，继续补更多组件动作覆盖。
- **编辑器**：工作区、专用面板与主路径设计态对标可用（80% 进行中）；TODO 75 项已收口，完整动画、DSBuilder、公式构建器、插件市场 / 协作等未接。
- **测试**：formula / core / editor / SDK 有单测；core 已覆盖多类渲染器行为，SDK 另有 embed、对照目录与 `playground-examples-ui.test.ts`（挂载 `playground/src/examples/*.yaml` 全部样例，逐例断言无「未知类型」占位 + 标题 / 关键文案；`vamis-form.json`、交互与真实 Canvas / iframe 不在范围）。

## 6. 下一阶段建议（按性价比）

> 运行时语义与实现顺序见 [语义设计](2026-10-20-vamis-runtime-semantics-design.md)；本节只列同步动作。

1. **补齐 4 个遗漏（2026-12-20 已完成）**：`navigation` → `nav` 别名；`cascader-select` 复用 `NestedSelect` 变体；`card-item-field` / `cell-field` → `cell` 别名。type 名称覆盖 **189 / 189（100.0%）**；后续转向实现深度与语义对齐。
2. **提交门禁**：`pnpm typecheck` 已清零；CI（`.github/workflows/ci.yml`）跑 `pnpm test` + `pnpm typecheck`，Pages 构建同样先过 typecheck。后续研发必须保持 0。
3. **补深度而不是补数量**：
   - CRUD：`autoGenerateFilter`、列头 searchable/filterable 弹层、列拖拽排序；`loadDataOnce` / `quickEdit` / `syncLocation` / `matchFunc`（含 `env.trusted` JS 函数）/ `quickSaveApi` / `quickSaveItemApi` / 工具栏关键字已接；
   - 表单：Combo 行域 / 子项 `api` / 异步自定义规则、InputTable 行内校验 / 行级 API / `quickEdit`、`pipeIn` / `pipeOut` 值适配（`useFieldValue(schema)` + `registerValuePipe`）已接；继续补 CRUD / 表单高级行为和剩余校验深度；
   - 预览：pdf / office 真实渲染仍可继续占位（非目标）。
4. **样例冒烟测试（2026-12-24 已完成）**：`@maxid-open/vamis-sdk` 的 `playground-examples-ui.test.ts` 按 `samples.ts` 同样的 `import.meta.glob` 动态发现 `playground/src/examples/*.yaml`（落地时实际 15 个，不写死数量），逐例挂载并断言无「未知类型」占位 + 标题 / 关键文案；移除 `form-page.yaml` / `validation-page.yaml` 的演示用 `unknown-chart` 节点；未覆盖 `vamis-form.json`、交互、真实 Canvas / iframe 加载与双站视觉，详见 [验证规格](component/other/2026-12-24-playground-yaml-smoke-verify.md)。
5. **上游 watch（2026-12-25 复核）**：amis `origin/master` 仍为 `b07b9e53a`（2026-12-07），领先本地 `43a33ee06` 3 个提交；已逐项评估：公式 `9d75c38` 已回移；CityArea `bfc107a` 待补 CityArea 移动端区县选择器；Drawer spacer `b07b9e5` 待 Drawer `themeCss` / `drawerBodyClassName` 管道接入。无未评估提交；未合并 `../amis` 工作树。详见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md)。

## 7. 怎么复查

```bash
# 覆盖矩阵（需要本机 amis 仓库）
pnpm status -- --amis ../amis
pnpm status -- --amis ../amis --json

# 上游是否有新提交（只读）
git -C ../amis ls-remote origin master
git -C ../amis log --oneline -1 master
# 沙箱不能写 ../amis/.git/FETCH_HEAD 时：在临时 bare 仓 shallow fetch 指定提交读 diff
# git init --bare /tmp/amis-upstream.git
# git -C /tmp/amis-upstream.git fetch --no-tags --depth=8 https://github.com/baidu/amis b07b9e53a69eacb5dc179b17f28fe8b7e86092c5

# 仓库健康
pnpm test
pnpm build
pnpm typecheck

# worktree（只读）
git worktree list --porcelain
git -C ../vamis-component-contract status --short --branch
```

覆盖数字变化时，同步更新本文第 3 节的表格与结论。
