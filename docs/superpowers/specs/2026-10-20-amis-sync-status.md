# Vamis × amis 同步状态

- 同步时间：2026-12-23（上游 3 提交评估与公式回移；其余快照日期见各行）
- Vamis 基线：`873e1abc`（`main`，本地领先 `origin/main` 22 个提交；本任务本地提交见执行报告 / 评论，未推送）
- amis 基线：`43a33ee06`（本地 `master`，2026-03-18，6.13.0）；`origin/master` 仍为 `b07b9e53a`（2026-12-07，领先 3 个提交；2026-12-23 `ls-remote` 复核；未合并到本地工作树）。3 个提交已逐项评估：公式 `9d75c38` 已回移，CityArea `bfc107a` / Drawer spacer `b07b9e5` 暂不纳入（理由见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md)）
- amis 版本：6.13.0（`packages/amis/package.json`）
- amis 本地路径：`../amis`（相对本仓库根；仓不在旁时用 `--amis <相对路径>`）
- 覆盖数字可复现：`pnpm status -- --amis ../amis`（详见文末）

## 结论

1. **上游 amis 3 个领先提交已逐项评估（2026-12-23）**：本地 `master` 仍为 `43a33ee06`（2026-03-18，6.13.0）；`origin/master` 为 `b07b9e53a`（2026-12-07，领先 3 个提交）。通过 `git ls-remote` 确认哈希；沙箱不能写 `../amis/.git/FETCH_HEAD`，在 `/tmp` 临时 bare 仓 shallow fetch 读取 diff，未改 `../amis` 工作树。评估结论：**公式 CEIL / UPPERMONEY 浮点乘法修复 `9d75c38` 纳入并已回移**（`packages/vamis-formula/src/evalutor.ts` + 同步 / 异步回归）；**CityArea 移动端直辖区县值 `bfc107a` 暂不纳入**（Vamis InputCity 仍 25% 精简占位，无 CityArea / `allowDistrict` / 区县移动选择器）；**Drawer body 顶距 spacer `b07b9e5` 暂不纳入**（Vamis Drawer 未接 `themeCss` / `drawerBodyClassName`，`propertyAliases` 无消费点）。详见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md)。未新增或改名 type；未合并 `../amis` 工作树；未调整组件百分比。
2. **type 名称覆盖 189 / 189（100.0%）**：Vamis 注册 type 163 + 独有别名 75 = 238；遗漏 0，Vamis 扩展 49。2026-12-20 补齐 4 项：`cascader-select` 复用 `NestedSelect` 按变体注册；`card-item-field` / `cell-field` 并入 `cell` 别名；`navigation` 并入 `nav` 别名。2026-12-24 Schema 内嵌渲染器主 type 改为 `vamis`，`amis` 改为兼容别名。
3. **语义进度（2026-12-23）**：侧栏 155 项已完成 **15**（`container`、`hidden`、`toast`、`dialog`、`spinner`、`select`、`tree-select`、`input-tree`、`transfer`、`input-number`、`static`、`mapping`、`link`、`service`、`page`）/ 进行中 140 / 未开始 0；按 155 行行值重算均值 **68%**（各分类均：布局 81%、功能 76%、数据输入 66%、数据展示 63%、反馈 93%、其他 58%；≥80% **74**、≥50% **114**）。`page` 的移动端 `pullRefresh` 已补齐，按实现标准 95%→100% 已完成。2026-11-16 打回虚高 80%+（「主路径 + 缺 themeCss」不得进 80）。D1–D5 P0 已落地；D6 P0（路径值 / `validateApi` / 提交 `errors` / `autoFill` / Combo 子项 api / InputTable 行内校验与行级 API）已接；D7 注册信息与 RendererApi 注入（dispatch / reload / setData / doAction / component）已接，editor / diff-editor / Collapse 组件动作已接；D8 动作 / API / 表达式诊断、渲染错误边界与可视化 Debug 面板 / 数据链检查器（脱敏 + 开发开关）已接。
4. **主要缺口仍是深度不是数量**：CRUD/表单高级行为、API 高级项、真实预览、编辑器插件未对齐。按文档侧栏拆开的语义进度见 [组件 P0 TODO](./2026-10-20-vamis-component-todo.md)（已注册 ≠ 语义完成）。任务级进度与下一步见仓库根 [CONTEXT.md](../../../CONTEXT.md)。

## 1. 上游对齐

| 项 | 值 |
|----|----|
| amis 本地 master | `43a33ee06`，2026-03-18 |
| amis origin/master | `b07b9e53a`，2026-12-07（2026-12-23 `ls-remote` 复核；领先本地 3 个提交，未合并；已逐项评估：公式 `9d75c38` 回移，CityArea / Drawer 暂不纳入） |
| amis 包版本 | 6.13.0 |
| Vamis HEAD | `873e1abc`，2026-12-23，`main` 本地领先 `origin/main` 22 个提交 |
| 工作区增量 | 本任务（本地提交，未推送）：`packages/vamis-formula/src/evalutor.ts`、`__tests__/fomula.test.ts`、`__tests__/async-fomula.test.ts`、[评估文档](2026-12-23-amis-upstream-3-commits-eval.md)、本文、`CONTEXT.md`。公式回移 `9d75c38`（CEIL / UPPERMONEY 浮点尾差 + 补「零」）并补同步 / 异步回归；未提交 / 未合并 `../amis` |
| Vamis 公式引擎 | 仓内 `@vamis/formula`，从 amis-formula 6.13.0 源码搬运；P0 与 Amis 扩展过滤器已接；2026-12-23 回移 `origin/master` `9d75c38`（CEIL / UPPERMONEY 浮点修复） |

结论：Vamis 本地 amis 对照基线仍为 `43a33ee06`（6.13.0）；上游 `origin/master` 的 3 个新提交已逐项评估（见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md)），其中公式修复 `9d75c38` 已回移、其余 2 项写明前置与未实现范围；不能写成“上游无变化”，也不能写成“已合并上游”。

## 2. 仓库健康

| 检查 | 命令 | 结果 |
|------|------|------|
| 单元测试 | `pnpm test` | 源码用例：formula 185 + core 1244 + editor 23 + sdk 739 = **2191**，全绿（2026-12-23 复核；含公式回移断言） |
| 构建 | `pnpm build` | 通过（2026-12-19；SDK + playground 生产构建 exit 0）；VitePress `docs:build` 的 Combo 页既有阻断不在本轮范围 |
| 类型检查 | `pnpm typecheck` | **0 错误**（2026-12-23 复核；CI 门禁） |
| 工作区 | `git status` | `main` 本地领先 `origin/main` 22 个提交；本任务改动已在本地提交（提交哈希见执行报告 / 评论），提交后干净；未推送 |
| 对照 | 报告 + 本机目录 | 本机生成目录 **2264**（文档 158 / 组件 1635 / 样式 471，生成于 2026-12-15）。仓库内最新报告为移动 375×812 专项 **1 例 / 1 过 / 0 败（P0 0）**（报告日期 2026-12-09）。本轮未重跑 `pnpm compare`；公式活示例已做双站浏览器核验（8 次运行，pageErrors 0，见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md) §5） |

结论：本轮评估上游 3 提交并回移公式修复；`test` **2191** 全绿、`typecheck` 0。对照目录为 **2264**，仓库内最新报告是移动专项 1 例全过（2026-12-09）；未重跑 Playwright 全量对照。`pnpm typecheck` 必须保持 0，PR / Pages 工作流按此门禁。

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
| Vamis 注册 type | 163（`register.ts` + `extras/*`） |
| Vamis 别名 | 75 |
| Vamis 合计 | **238** |
| 交集 | **189** |
| 覆盖率 | **189 / 189 = 100.0%** |
| 遗漏 | 0 |
| Vamis 扩展 | 49 |

### 3.1 遗漏明细（0）

2026-12-20 已清零。注册落点：

| type | amis 出处 | Vamis 注册 |
|------|-----------|------------|
| `cascader-select` | `Form/NestedSelect.tsx:1118` | `packages/vamis/src/register.ts`：独立变体 type，复用 `NestedSelect`（`isFormItem: true`） |
| `card-item-field` | `Card.tsx:859` | `packages/vamis/src/extras/rest.ts`：`cell` 别名 |
| `cell-field` | `Table2/TableCell.tsx:8` | `packages/vamis/src/extras/rest.ts`：`cell` 别名 |
| `navigation` | `minimal.ts:748`，别名 → `nav` | `packages/vamis/src/register.ts`：`nav` 别名 |

静态 schema 补全 / 文档映射同步加入 `schema-type-catalog.ts` / `schema-type-docs.ts`；`navigation` 加入 `SchemaRenderer` 的 `SELF_CLICK_TYPES` 防宿主 click 双派；`cascader-select` 加入表单项与 `schema-path` 叶子清单。

### 3.2 Vamis 扩展（48）

语言族别名（`json-editor` 等）并入 `editor`（含 `js-editor` / `ts-editor`）。另有兼容别名：`columns-toggler`、`static-json`、`static-table`、`static-tpl`、`table-cell`、`tooltip`、`fieldSet`。

这些是 Vamis 为常用写法补的别名或额外 type，不属于与 amis 的差异。

## 4. 实现深度（人工评估）

### 4.1 已经能用的主链路

- **表单**：64 个 `isFormItem` 控件；`initApi`、`validate` / `rules`、`submit` / `reset`、`onEvent.submit`。
- **条件显隐**：`visibleOn` / `hiddenOn` / `disabledOn` 在 core（`formula.ts` + `SchemaRenderer.vue`）统一处理。
- **数据**：`crud` 支持 `api`、分页、`filter`、排序、多选 / `bulkActions`、`headerToolbar`、弹窗编辑；配套 `table` / `table2`、`operation`、`column-toggler`、`cell`。
- **动作**：`ajax`、`toast`、`setValue`、`reload`、`dialog`、`drawer`、`closeDialog` / `closeDrawer` / `cancel`、`submit`；支持 `onEvent`。
- **公式**：仓内 `@vamis/formula`；模板 `${}` 走 parser；P0 过滤器与 Amis 扩展过滤器（序列化、日期、字符串、URL、数组、结构转换、算术、时长 / 字节、Base64、条件、`map` / `filter` 等）已接。
- **布局 / 展示**：`page`（initApi overlay 已接，95%）、`container`（100%）、`flex`、`grid`、`tabs`、`wizard`、`panel`、`collapse`、`nav`、`cards`、`chart`（需 `config` / `api`）等。

### 4.2 深度分级

| 级别 | 说明 | 典型组件 |
|------|------|----------|
| L1 可交互 | 接 api、事件、校验，能承担真实页面 | `form`、`crud`、`table`、`tabs`、`dialog` / `drawer`、`service`、`action`、`formula` |
| L2 最小可用 | 能渲染、能绑定表单值，缺高级配置或真实数据源 | `input-city`（内置 3 省示例）、`users-select`（内置 3 个用户）、`input-excel`（只记文件名）、`location-picker`（三个输入框）、`icon-picker`（8 个字符图标）、`wizard`（步骤切换可用，initApi/api 提交未齐）。`editor` / `diff-editor` 已接 Monaco，不再属于此类 |
| L3 占位 / 降级 | 明确提示未接入 | `pdf-viewer`、`office-viewer`（`ViewerStub`「未接入预览」）；`amis`（只嵌内层 schema）；`web-component`（仅 tag + props）；`custom`（html 或 body 直通） |

其他已知未实现：CRUD 的 `autoGenerateFilter`、列头 `searchable` / `filterable` 弹层、列拖拽排序；`PageDef` 仅在声明 `spec.schema` / `spec.type` 时透传，固定壳（LIST / TREE_LIST 等）仍为占位提示。CRUD 的 `quickEdit`、`loadDataOnce`、`syncLocation`、表达式与 `env.trusted` 下的 JS 函数 `matchFunc`、`quickSaveApi` / `quickSaveItemApi` 与工具栏关键字已接。

## 5. 作者态、IR 与工具链

- **作者态**：YAML 1.2 Core 与 JSON 并列；`On` / `yes` / `012` 在 YAML 里当字符串；JSON → IR → YAML 往返可用。
- **IR**：`UiPage`、`FormDef`、`TableDef` 可编译为 widget 树；未知 kind / 未知 type 显示占位，不崩。
- **公式**：`@vamis/formula` 已替代 npm `amis-formula`；`filterTpl` 走 parser，`${name|raw}` / `${name|html}` 可用；P0 与 Amis 扩展过滤器已接。
- **Playground**：`/` 文档、`/components` 组件、`/examples` 示例（当前 15 个 YAML + 1 个 JSON 样例文件；YAML 由 SDK 冒烟测试通过 `import.meta.glob` 自动发现）；`/editor` 仍在。
- **JS SDK**：`vamis.embed` 与 `registerTheme` 已接；`getComponentByName` / `getComponentById` / `doAction` 已接；`locale` / `registerLocale` / `replaceText` / schema 语言覆盖已接，继续补更多组件动作覆盖。
- **编辑器**：树 + 预览 + 属性 + YAML/JSON；无插件市场。
- **测试**：formula / core / editor / sdk 有单测；core 已覆盖多类渲染器行为，SDK 另有 embed、对照目录与 `playground-examples-ui.test.ts`（挂载 `playground/src/examples/*.yaml` 全部样例，逐例断言无「未知类型」占位 + 标题 / 关键文案；`vamis-form.json`、交互与真实 Canvas 不在范围）。

## 6. 下一阶段建议（按性价比）

> 运行时语义与实现顺序见 [语义设计](2026-10-20-vamis-runtime-semantics-design.md)；本节只列同步动作。

1. **补齐 4 个遗漏（2026-12-20 已完成）**：`navigation` → `nav` 别名；`cascader-select` 复用 `NestedSelect` 变体；`card-item-field` / `cell-field` → `cell` 别名。type 名称覆盖 **189 / 189（100.0%）**；后续转向实现深度与语义对齐。
2. **提交门禁**：`pnpm typecheck` 已清零；CI（`.github/workflows/ci.yml`）跑 `pnpm test` + `pnpm typecheck`，Pages 构建同样先过 typecheck。后续研发必须保持 0。
3. **补深度而不是补数量**：
   - CRUD：`autoGenerateFilter`、列头 searchable/filterable 弹层、列拖拽排序；`loadDataOnce` / `quickEdit` / `syncLocation` / `matchFunc`（含 `env.trusted` JS 函数）/ `quickSaveApi` / `quickSaveItemApi` / 工具栏关键字已接；
   - 表单：Combo 行域 / 子项 `api` / 异步自定义规则、InputTable 行内校验 / 行级 API / `quickEdit`、`pipeIn` / `pipeOut` 值适配（`useFieldValue(schema)` + `registerValuePipe`）已接；继续补 CRUD / 表单高级行为和剩余校验深度；
   - 预览：pdf / office 真实渲染仍可继续占位（非目标）。
4. **样例冒烟测试（2026-12-24 已完成）**：`@vamis/sdk` 的 `playground-examples-ui.test.ts` 按 `samples.ts` 同样的 `import.meta.glob` 动态发现 `playground/src/examples/*.yaml`（落地时实际 15 个，不写死数量），逐例挂载并断言无「未知类型」占位 + 标题 / 关键文案；移除 `form-page.yaml` / `validation-page.yaml` 的演示用 `unknown-chart` 节点；未覆盖 `vamis-form.json`、交互、真实 Canvas / iframe 加载与双站视觉，详见 [验证规格](component/other/2026-12-24-playground-yaml-smoke-verify.md)。
5. **上游 watch（2026-12-23 已评估）**：amis `origin/master` 仍为 `b07b9e53a`（2026-12-07），领先本地 `43a33ee06` 3 个提交；已逐项评估：公式 `9d75c38` 已回移；CityArea `bfc107a` 待 InputCity 从 25% 精简占位升级到含区县 / CityArea 移动选择器；Drawer spacer `b07b9e5` 待 Drawer `themeCss` / `drawerBodyClassName` 管道接入。无未评估提交；未合并 `../amis` 工作树。详见 [评估文档](2026-12-23-amis-upstream-3-commits-eval.md)。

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
```

覆盖数字变化时，同步更新本文第 3 节的表格与结论。
