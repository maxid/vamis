# Vamis 组件缺口治理分批实施计划（先规则后实施）

- 版本：1.0
- 日期：2026-12-30
- 模块：`packages/vamis`（`users-select`/`icon-picker`/`crud`/`table`/`flex`）、`packages/vamis-core`（校验/映射纯函数与 flex 样式纯函数）、`packages/vamis-ui`（新增皮肤 token）、`packages/vamis-pro`（字段/CRUD 纯函数编译与预检）、`packages/vamis-editor`（按授权路径接图标字段控件适配器）
- 状态：**计划待评审，未授权编码实施**（所有实施批次均为未勾选的 `planned` 项；本轮只新增规则与计划文档、同步 `spec-layout` 白名单与 `CONTEXT.md` 文档指针，不改运行时行为、不上调进度百分比、不动 `PRO_CAPABILITY_MANIFEST`）
- 规则规格（Spec）：[Vamis 组件缺口治理规则规格](../specs/2026-12-30-vamis-component-gap-remediation-rules.md)（下称「规则规格」，CR-01～CR-24）
- 实施基线：分支 `dev`，核查 HEAD `a177de43`；Amis 对照仓 `../amis`（6.13.0）
- 上位关联：[通用扩展点与架构完善设计规范](../specs/2026-12-28-vamis-extension-architecture-design.md)、[组件契约的设计器配套规划](../specs/2026-12-29-vamis-designer-contract-support-plan.md)、[Vamis Pro 业界共性能力提取与演进设计规划](../specs/2026-12-29-vamis-pro-industry-commonality-design.md)、[组件 P0 TODO](../specs/2026-10-20-vamis-component-todo.md)

> **编号约定（避免与既有计划撞号）**：设计器配套的 **D0–D3**、Pro 共性规划的 **G-A～G-E** 与 **D-B1～D-B4**、CCP 的 **CC-01～CC-07** 均已在各自文档中占用编号。本计划使用独立的 **`M0`～`M4`** 作为阶段编号、**`M2-s0`** 等作为阶段内切片编号；引用外部阶段时一律带文档名前缀。

---

## 1. 本轮已执行范围与后续实施授权边界

### 1.1 本轮已完成（仅文档与目录守卫白名单，无行为代码改动）

- 新建全局规则规格 `docs/superpowers/specs/2026-12-30-vamis-component-gap-remediation-rules.md`。
- 新建本实施计划 `docs/superpowers/plans/2026-12-30-vamis-component-gap-remediation-plan.md`。
- 按 `.cursor/rules/component.mdc` 将上述跨组件全局规则规格文件名加入 `packages/vamis-core/__tests__/spec-layout.test.ts` 的 `GLOBAL_SPECS`（保持字典序），并运行该测试验证。
- 在 `CONTEXT.md` 按收工档 1 增加一句交付说明与一条「待评审/未授权编码」的后续计划指针（不改任何组件进度数字与状态表）。
- 未执行 `git commit` / `git push`（按 `AGENTS.md` 在回复末尾提供建议 commit message）。

### 1.2 后续实施授权规则

1. 本计划中的 `M0`～`M4` **均可单独授权，也可组合授权**；用户未明确授权的批次一律不启动、保持全部 Checklist 未勾选。
2. **冻结边界（任何批次默认均不动）**：
   - `PRO_CAPABILITY_MANIFEST`（`packages/vamis-pro/src/capabilities.ts`）中所有 `planned` / `private: true` 项保持原状——特别是 **Pro-03**（多页签隔离、`UiApplication` 清单、`baseRevision` 协同）、**Pro-04**（npm 预编译产物与 AI 三入口交接评测）及 **E-2 / Pro-02 未授权勾选项**。
   - 本计划**不包含**「多页签工作区 + `<KeepAlive>` 缓存」（规则规格 §0 勘误第 3 条）。若后续用户想单独做纯视图多页签，须另起独立提案与授权，并明确与 Pro-03 的边界。
3. 若用户同时批准 `M1` 的设计器图标字段控件，须先拍板规则规格 §5 的 **Q5（路径甲：与 D0/D1 协同走控件适配器注册表；路径乙：仅做运行时 `icon-picker` 本体，不动其他组件面板 `icon` 字段）**。未拍板 Q5 前默认执行路径乙的安全边界（不把临时 `if (name==='icon')` 写进旧面板组装器）。

---

## 2. 阶段总览、轨道归属与依赖关系

### 2.1 阶段总览表

| 阶段 | 内容摘要 | 轨道归属（规则 CR-20） | 复杂度与串行要求 | 依赖前置 | 是否含新运行时 `type` |
| --- | --- | --- | --- | --- | --- |
| **M0** | **假数据止血与 `vamis-pro` AI 输入契约收敛**：① `users-select` 去硬编码假人并支持真实 `options`/`source`；② `SAFE_COLUMN_TYPE_MAP` 白名单扩充与禁止静默退纯文本；③ `presentation` 类型/校验/编译一致与输入 JSON Pointer 回指；④ `validateProBindings` 去手写镜像表与遍历盲区；⑤ URL `${id}` / `subTitle` 方言收敛、文档未实现示例清除与实跑守卫、`ProCrudSpec` 严格 JSON Schema 导出 | `users-select` 为**轨道 B**（TODO 附录 25% 行）；`vamis-pro` 编译内核为**轨道 B** 纯函数 | `users-select` M 级独立控件 1 切片；纯函数部分按文件域切 4 个独立小切片串行收口 | 无（不依赖设计器 D0/D1；纯函数包根保持零 `.vue`） | 否（沿用既有 `users-select` 与 `pro-*` type） |
| **M1** | **`icon-picker` / `icon-select` 正式重做**：前置探针核 Amis 两者差异 → 基于 `resolveVamisIcon`/`resolveIcon` 与 `VAMIS_ICONS` 实现正式图标选择内核 → 按 Q2 拍板拆 canonical 或别名；按 Q5 拍板接设计器图标字段控件 | **轨道 B**（TODO 附录 25% 行 + 设计器字段控件机制）；Q2 若判定其中某项应按 Amis 原生对齐则对应子项另注 | L 级交互控件，**1 个切片串行**（先内核后包装） | 无硬前置；若选 Q5 路径甲则**必须前置 D0 基线 + D1 控件适配器注册表可用** | 否（除非 Q2 探针后决定把 `icon-select` 从 alias 拆为独立 `type`，需同步注册与计数口径） |
| **M2** | **`CRUD` 与 `Table` 表格内核收敛**：`M2-s0` 只读三方探针与增量设计规格 → `M2-s1` 纯抽取共享表格内核（零行为变化）→ `M2-s2` `CRUD.vue` 切到共享内核并保留全部 CRUD 外层能力 → `M2-s3` 按探针核定的字段逐项补齐 | **轨道 A 为主**（Amis 原生字段）；探针确认 Amis `CRUD` 不支持仅 Vamis 扩展的字段显式标**轨道 B** | **XL 特重，严格 1 个切片串行**，切片间必须先过当前切片门禁再切下一切片 | 建议排在 `M0` 之后（避免与 `M0` 同改 CRUD 契约/测试上下文冲突；与 `M1`/`M3` 触及文件不同可由主控串行调度） | 否（公开 `type` 集合不变；仅内部抽取共享子组件，不注册新 `type`） |
| **M3** | **基础原语扩展**：① `flex` 增加声明式 `gap`/`wrap` 属性映射（默认不输出）；② 新增 `splitter`（轨道 B 容器原语）；③ 新增 `watermark`（轨道 B 水印容器） | `flex` 新字段为**轨道 B 扩展字段**（宿主组件保轨道 A 零回归）；`splitter`/`watermark` 为**轨道 B 自有新 `type`** | `flex` 属性映射 S 级 1 小刀；`splitter` 与 `watermark` 各为 M 级独立组件，可 2 个串行（各自独立增量 spec） | 无硬前置；须先拍板规则规格 Q1（命名 `splitter`/`watermark` 与分类 `layout`/`display`） | **是**（新增 `splitter`、`watermark`，需同步扩展 type 计数） |
| **M4** | **模板与预置补齐（不新造平行 `type`）**：空状态、结果页、指标统计卡、排版片段封装为 `vamis.template/v1` 模板与 `vamis-pro` 包根纯函数 preset（沿用 `compileProDescriptions`/`compileProStatFilterCards` 模式）；`Skeleton` 仅在拍板 Q3 变更后立项 | **轨道 B**（纯函数 preset + `vamis.template/v1` 模板契约，E3 已有机制） | 每个模板/预置 S–M 级，2–3 个串行；纯函数 preset 与 UI 无关 | 复用已交付的 M4 模板引擎（`core/src/template.ts`）与第 0 档参数表单；不新增运行时 `pro-*` type | 否（除非拍板 Q3 改为新增 `skeleton` type，则单独按 M3 新 type 流程补一条） |

### 2.2 依赖顺序图

```text
（独立可授权）        （独立可授权，Q5甲需D0/D1）     （XL 严格串行）             （需拍板 Q1）
M0 止血与AI契约收敛    M1 icon-picker/icon-select    M2 CRUD↔Table 内核收敛      M3 flex/splitter/watermark
   │                       │                              │                            │
   └──── 触及文件不重叠，但同一分支内建议按 M0 → M2 → M3 顺序串行推进，避免 CRUD/fields 交叉 ────┤
                                                                                            ▼
                                                                               M4 模板与纯函数 preset（可选）

冻结（未授权不动）：Pro-03（多页签/协同） · Pro-04（npm 预编译交接） · E-2 / Pro-02 未勾项 · 纯视图 KeepAlive 多页签
```

---

## 3. 分批任务拆解、文件落点与验收 Checklist

> **Checklist 纪律**：以下所有复选框均为未勾选状态，实施时只有附上**对应命令输出、测试文件与断言名、或 `/tmp/vamis-<batch>-verify/` 下的截图/计算样式证据路径**后才允许勾选。计划中提到的未来组件增量 spec 尚未创建，统一以反引号纯文本标注「实施时新建」。

### 3.1 阶段 M0：假数据止血与 `vamis-pro` AI 输入契约收敛

- **前置条件**：用户授权启动 `M0`。规则规格 CR-03、CR-05、CR-07、CR-09、CR-15～CR-19。
- **主要文件落点**（已存在的写路径；新增文件标注「实施时新建」）：
  - 修改：`packages/vamis/src/renderers/form/UsersSelect.vue`
  - 修改（如需共享选项加载逻辑，复用现有模块）：`packages/vamis/src/optionsControl.ts` 或 `packages/vamis/src/renderers/form/` 下现有数据源辅助模块（优先复用 `Select.vue`/`Transfer` 已验证的 `source` 预加载与 URL 插值重拉机制，不另写第二套 fetch）
  - 新增测试（实施时新建）：`packages/vamis/__tests__/users-select-data-source.test.ts`（或放入仓库既有 renderer 测试目录，以相邻测试落点惯例为准）
  - 修改：`packages/vamis-pro/src/resource/fields.ts`、`compile-crud.ts`、`validate-pro.ts`、`dict.ts`、`packages/vamis-pro/src/patterns/resource-management.ts`、`packages/vamis-pro/src/layouts/page.ts`、`packages/vamis-pro/src/renderers/schema-meta.ts`、`packages/vamis-pro/src/error.ts`（仅当新增细分错误码时）、`packages/vamis-pro/src/locales/zh-CN.ts` 与 `en-US.ts`
  - 修改：`packages/vamis-pro/src/index.ts`（导出新 JSON Schema 常量/纯函数，保持纯 `.ts` 无 `.vue` 依赖）与 `packages/vamis-pro/package.json` 对应 `exports`（若需独立纯函数子路径，先评估是否直接挂包根即可）
  - 修改文档示例真源：仓库内包含 `when:` / `onSuccess:` 未实现示例的文档（`rg "when:" docs website packages` 定位实际文件，如 AI 创作设计文档示例需明确标注「未实现草案」或改为当前实测可运行写法；AI 消费文档与 `website` 指南示例必须 100% 可运行）及对应文档实跑测试文件
- **执行切片与 Checklist**：

  - **M0-a：`users-select` 去假数据与真实数据源闭环（轨道 B）**
    - [ ] 删除 `UsersSelect.vue` 中默认 `[{label:'张三',value:'u1'},{label:'李四',value:'u2'},{label:'王五',value:'u3'}]` 硬编码兜底；未配置 `options` 且无有效 `source`/`api` 时不发网络请求、不伪造可选项、不覆盖字段值（单测断言 `value` 保持初始 `undefined`/`null`、DOM 为空态或明确「未配置数据源」提示）
    - [ ] 支持 `options` 静态选项与 `source`（`api` 对象 / URL 字符串 / 变量表达式）经统一 `requestApi`/`env.fetcher` 拉取，支持 URL 模板变量插值与数据域变化重拉（复用现有 `optionsControl`/`Select` 同源机制，无组件内裸 `fetch`）
    - [ ] 选定值写回 Form `name` 域且类型与选项 `value` 完全一致（数值不回传字符串）；支持 `multiple`、`clearable`、`disabled`、`readOnly`/`readOnlyOn`、Form 必填校验联动与 `static` 只读显示（复用 `FormItem` 既有通道）
    - [ ] 默认表单空态在文档页/测试中用 Vamis 品牌通用夹具数据演示（演示数据只进 `playground`/测试，不进包默认兜底）
    - [ ] 更新 TODO 附录 `users-select` 行进度（若仍未做完整多栏人员面板，按实际完成度诚实标 40–70% 区间并写明剩余差异；完成主路径仍须说明属于轨道 B 附录项，**不改 155 项汇总行**）

  - **M0-b：字段类型强校验、`SAFE_COLUMN_TYPE_MAP` 扩充与禁止静默降级**
    - [ ] 编译入口校验 `field.type` 必须为已注册表单/展示可识别 `type`（或显式允许的列 `type`）：拼错 `'input-selekt'` 立即抛 `ProCompileError`（稳定错误码），诊断路径精确等于 `/fields/<i>/type`（RFC 6901 指针）
    - [ ] 审计并扩充 `SAFE_COLUMN_TYPE_MAP`（在现有 7 键与字典 `mapping` 基础上，评估扩充如 `input-time`/`time`、`input-password` 静态显示等映射项——**每个映射目标 `type` 必须是已注册可独立作列展示的只读类型**，用 `hasRenderer` 断言逐一验证；`input-text`/`textarea` 纯文本列默认行为先对照 Amis `CRUD` 默认列规则写入规格）
    - [ ] 非简单文本且不在 `SAFE_COLUMN_TYPE_MAP`、无 `options`/`dict` 字典、又无 `display.list` / `columnProps.type` 的字段（如裸 `switch`、复合 `combo` 等）：**禁止静默返回无 `type` 的纯文本列**，改为抛出精确到 `/fields/<i>/type`（或 `/fields/<i>`）的编译错误，错误信息明确提示「请显式提供 `display.list` 或 `columnProps.type`」（若评审决定某类型安全映射为 `static`，先加白名单再映射，同样不静默）
    - [ ] 验证优先级链不变：`display.list` > `columnProps.type` > 字典 `mapping` > `SAFE_COLUMN_TYPE_MAP` > 受控默认；全部兼容现有合法 `crudSpec` 快照测试，若有旧测试依赖了「静默纯文本降级」行为，逐条审查后更新为显式声明或断言报错，不掩盖

  - **M0-c：`presentation` 三方一致、`validateProBindings` 去镜像表与坐标回指**
    - [ ] 统一 `presentation` 的 TS 类型、`validateActionShape` 校验与运行编译器：生成类型与校验只放行当前编译器实际支持的形态（当前为 `'dialog' | 'drawer'`，`ProOverlayPresentation` 保持一致）；若未来支持 `'page'`/`'inline'` 属新功能，须另列批次实现后再进类型联合。负向测试断言传 `'inline'`/`'page'` 在输入校验阶段即抛 `/actions/update/presentation` 精确路径错误（而非运行深处才报 `UNSUPPORTED_PATTERN`）
    - [ ] 重写 `validateProBindings` 的组件类型检查：移除硬编码全量 `VAMIS_REGISTERED_TYPES` 字符串数组，改用 `vamis-core` 的 `hasRenderer` / `resolveRenderer` 真实注册表查询（对宿主局部 `:renderers` 扩展 type，支持传入 `extraTypes`/作用域渲染器集合白名单参数，默认包含全局注册表）
    - [ ] 修复 `validateProBindings` 遍历盲区：不再仅遍历固定 `CHILD_SCHEMA_KEYS`，改为基于 core 已有 Schema 子节点遍历工具 / `mapSchemaNodes` 的完整结构解析或契约槽位解析，确保 `pro-admin.pages[].schema` 内与 `pro-page.query` 内的未知组件 100% 被检出，而合法嵌套组件零误报；对外保留原有函数签名与返回类型兼容（扩展可选参数不破坏既有调用）
    - [ ] 错误坐标回指：将展开后 `validateSchema` / `validateProBindings` 报出的产物节点路径（如 `$.columns[1]...`）通过编译期记录的「输入字段/动作 → 输出节点」来源映射翻译回输入 JSON Pointer（如 `/fields/1/...`）；对无法映射到输入字段的编译器内部生成节点，归因到最近的输入 Spec 键路径（如 `/actions`），绝不返回输入里不存在的裸 `$.filter.body` 顶层路径

  - **M0-d：方言收敛、文档去未实现示例与严格 JSON Schema 导出**
    - [ ] URL 占位统一 `ResourceApproveBinding` 使用 `${id}`（兼容读取可按需识别旧 `{id}` 并给出迁移警告，但 AI 生成 JSON Schema 的 `pattern` 只接受 `${id}`，错误码区分「URL 占位语法错误」与真正的 `UNBOUND_OPERATION`）
    - [ ] `pro-page` `PageLayoutConfig` 支持 Amis 标准键 `subTitle`（与现有 `description` 二选一兼容，同传时定义明确优先级或报清晰互斥错），生成 JSON Schema 与文档示例统一推荐 `subTitle`；不得因标准通用键缺失报错误导 AI
    - [ ] 全仓扫描并清理 AI 消费文档/示例中的未实现 `actions[].when` / `onSuccess` 对象式语法示例：若属历史设计提案未实现章节，必须在示例旁显著标注「未实现草案，禁止生成」并从 RAG/AI 输入示例集剔除；面向使用者的指南与 `website` 示例全部改为当前实测可运行的原生表达式/动作写法
    - [ ] 新增或扩展文档代码块实跑测试（参照 `pro-guide-code-blocks.test.ts`）：把 `ProCrudSpec`/页面配置示例直接传给当前编译器断言编译成功、产物为纯 JSON 可 `JSON.stringify`、且 `validateProBindings` 返回 0 错误
    - [ ] 为 `ProCrudSpec` / `ProResourceField` / 动作绑定导出严格 JSON Schema（Draft 2020-12）常量（纯 `.ts` 导出）：受控对象层含 `properties`/`enum`/`required`/`additionalProperties: false`，`url` 模板含 `${...}` 说明或格式约束；`formProps`/`columnProps`/`display`/`map` 等透传容器保持 `type: 'object'` 开放额外键（CR-17），并在运行时保留 `assertSafeData` 安全校验
    - [ ] `schema-meta.ts` 中 `pro-resource` 的 `crudSpec` 描述关联到上述严格 JSON Schema（或在 `./renderers` 纯契约出口提供结构化 `jsonSchema` 字段供工具/IDE 消费），不破坏现有编辑器 `title`/`description` 元信息读取

- **M0 批次 DoD 门禁**：
  - [ ] `packages/vamis-pro` 与 `packages/vamis` 相关 vitest 全过（含上述全部负向、路径指针、方言与 JSON Schema 元校验测试）
  - [ ] `pnpm typecheck` 退出码 0；`pnpm test` 全量通过（含 `package-boundary` 纯函数出口守卫、i18n guard、Mock 品牌守卫）
  - [ ] `git status` 确认 `packages/vamis-pro/src/capabilities.ts` 中 `PRO_CAPABILITY_MANIFEST` 的 `status`/`private` 零改动；若修改了 `schema-meta` 或契约元数据触发 `contract:plan` 审计，按 CR-02 运行 `pnpm contract:plan` 与 `pnpm contract:plan:check` 核对无意外漂移
  - [ ] 若 `users-select` 示例在 SDK 探针可见且属于批次告一段落，按档 3 评估是否需 `sdk:build`（`users-select` 为轨道 B 附录项，不以 Amis compare 打回，改为 `VamisRoot` 与 `vamis.embed` 双入口实测记录）

---

### 3.2 阶段 M1：`icon-picker` / `icon-select` 正式重做与图标字段配套

- **前置条件**：用户授权启动 `M1`，并拍板规则规格 §5 的 **Q2**（`icon-select` 拆分方式）与 **Q5**（设计器 `icon` 字段控件走路径甲 D1 协同还是路径乙只做运行时本体）。规则规格 CR-02、CR-04、CR-06、CR-13、CR-14、CR-20。
- **前置探针（0 代码行为修改，产出增量规格后实施）**：
  - [ ] 精读 `../amis/packages/amis/src/renderers/Form/IconPicker.tsx`（405 行）与 `IconSelect.tsx`（以及对应 `.scss` 与 `docs/zh-CN/components/form/icon-picker` / `icon-select` 文档），产出「`icon-picker` vs `icon-select`」属性/值格式/交互容器/事件逐项差异表（重点核实：Amis 值是否恒为 `<i class="...">` class 字符串如 `fa fa-...` / `iconfont icon-...`、多 vendor 页签 `vendorIndex`、`inputValue` 搜索、`trimContents`、`clearable`、弹层/下拉容器尺寸）
  - [ ] 核对 Vamis `resolveIcon`（`vamis-core`）与 `resolveVamisIcon`（`packages/vamis/src/icon-registry.ts`）对上述值的解析分支与 `Icon.vue`/`IconMark.vue` 的渲染结果，确定**统一值格式规范**：若 `Icon.vue` 通过 `iconVendor(schema, 'fa')` 处理 vendor 前缀，则 `icon-picker` 写回值与 `vendor` 字段如何组合必须写成明确契约（例如写回完整 class 字符串 `fa fa-home` 时 `Icon` 默认 vendor `fa` 是否重复加前缀——**必须先写 10 行验证测试实测 `resolveVamisIcon('fa fa-home')` 与 `resolveVamisIcon('home')` 的真实输出再定值格式**，不得凭猜测定规则）
  - [ ] 形成组件增量规格（路径按分类落 `layout` 或 `form`：建议 `form`，因为 `icon-picker` 在 Amis 是表单输入控件；实施时新建 `docs/superpowers/specs/component/form/<日期>-icon-picker-remediation.md`），内含 CR-21 三方对照表与本批轨道 B 豁免登记说明
- **主要文件落点**（实施时按增量 spec 确认）：
  - 重写/修改：`packages/vamis/src/renderers/form/IconPicker.vue`（共享图标选择内核子组件建议放 `packages/vamis/src/renderers/form/icon-picker/` 子目录或同目录 `.ts`/`.vue` 内聚文件，遵循 `packages.mdc` 皮肤归 `vamis-ui`）
  - 修改（若 Q2 拍板拆分独立 `type`）：`packages/vamis/src/extras/form.ts` 中 `icon-picker` / `icon-select` 注册及 `alias` → 改后执行 `pnpm registry:gen`
  - 新增：`packages/vamis/src/renderers/form/IconPicker.meta.ts`、`IconPicker.locale.ts`（符合 CR-02 命名惯例；如两组件各自 canonical 则各自一套，共享片段复用）
  - 修改：`packages/vamis-ui` 对应图标选择器默认皮肤 token 与样式表（挂在 token 标尺上，不在 `.vue` 写 `<style>`）
  - 修改：`packages/vamis/src/contracts.ts`（若需导出 `icon-picker` 纯契约给 editor `contracts` 桶）
  - 设计器字段控件（仅 Q5 路径甲或授权范围内）：在 `packages/vamis-editor/src/` 控件适配器注册表对应文件（D1 基座落地后按其注册表位置；若路径乙仅补 `icon-picker` 自身面板契约，则不改其他组件 `panelBody`）及 `packages/vamis-editor` 公共控件 locale `Editor.*` 键
  - 文档与设计文档：`docs/design/component/form/icon-picker.md`（新建，实施时按 `docs/design/component/` 现有模板编写并链接增量 spec）、TODO 附录 `icon-picker / icon-select` 行、`docs/superpowers/specs/2026-10-20-amis-sync-status.md`（仅当增减 type/alias 时改覆盖数字）
- **Checklist**：
  - [ ] 移除 `const ICONS = ['★', '♥', '⚙', '⚑', '●', '■', '▲', '➤']` 默认值与纯文本 `{{ icon }}` 按钮渲染；改用 `resolveVamisIcon`/`resolveIcon`（或同一解析函数）渲染真实图标，图标来源基于已打进 `sdk.css` 的 Font Awesome 字形、`VAMIS_ICONS` 注册表与作者自定义 `options`/`icons`（**不发起外部字体 CDN 请求**，保证内网与离线 `sdk.css` 环境可用）
  - [ ] `value` 写回经实测验证能被 `type: 'icon'`、`Action.icon`、`Nav` 菜单项 icon 直接正确渲染的格式；`trimContents`（trim 空白）、`clearable` 清空回写（`undefined`/`''` 与 Form 默认规则对齐）、受控 `value` 外部变更同步、无 `name` 时内部 `innerValue` 兜底（与 Amis 表单控件惯例一致）全部有单测
  - [ ] 支持搜索过滤（防抖或即时计算，空结果展示词包空态）、分页或虚拟/分段渲染避免一次性挂载数千图标节点导致弹层卡顿、`vendor` 多图标集页签（若 `vendor` 配置多个来源）
  - [ ] 交互与键盘无障碍：触发器只读输入框展示当前选中图标预览 + class 文本，浮层支持方向键移动、Enter 选中、Esc 关闭、点击外部关闭；Form 校验 `required` 失败态、`disabled`/`disabledOn`、`readOnly`/`readOnlyOn`、`static` 只读展示（走统一 static 渲染，不画按钮组）全通过
  - [ ] 皮肤与响应式：默认皮肤使用 `vamis-ui` token（`var()`，无 hex/px 字号硬编码），支持 `[data-density]`；375px 移动视口按 Vamis `PopUp`/浮层规范适配（对照仓库 `reuse-overlay.mdc` 浮层层级与移动端规范）；支持 `env.translate` 中英切换与宿主 `extendLocale` 覆盖
  - [ ] 契约与设计器（按 Q5 授权范围）：本组件自身 CCP 契约（属性/事件/样式区域/动作）完整声明且面板无只读降级过关；若执行 Q5 路径甲，额外在控件适配器注册表注册图标字段适配器，使 `action`/`nav`/`icon` 三个不同组件契约中的 `icon` 属性在设计器面板自动呈现统一图标选择控件（各面板文件不出现 `if (name === 'icon')` 硬编码分支），并通过 A/B 与 B→A→B 升级保真测试及撤销/重做测试
  - [ ] `icon-select` 处理符合 Q2 拍板：若拆独立实现，有独立的真实交互差异（如内联下拉选择而非面板平铺）与自身契约/测试；若作别名，注册表 `alias` 与 `icon-picker` 一致且无第二份重复契约维护

- **M1 批次 DoD 门禁**：
  - [ ] 运行时渲染器单测、契约测试、i18n 测试、`pnpm typecheck` 0、根 `pnpm test` 全过（含注册表与 `package-boundary` 守卫）
  - [ ] 若改了 `register.ts`/`extras/*.ts`：已运行 `pnpm registry:gen`，按需懒加载注册表测试通过；若增减 type/alias 已更新「同步状态」并经 `pnpm status -- --amis ../amis` 核对
  - [ ] `pnpm contract:plan` + `pnpm contract:plan:check`（契约迁移/新增涉及 CCP 清单时）通过，未把非侧栏项塞进 155 主表进度
  - [ ] 真实浏览器（Chromium）验证：选择图标 → 同页 `type: 'icon'` 与按钮同步显示 → 表单提交值正确 → 清空/禁用/校验失败态；拍 Vamis 桌面/移动/深色截图逐张查看（轨道 B，不强制与 Amis 跑不存在的侧栏 compare 页；若作为对照参考跑了 Amis 组件行为仅作参考记录）

---

### 3.3 阶段 M2：`CRUD` 与 `Table` 表格内核收敛（XL 特重，严格串行）

- **前置条件**：用户授权启动 `M2`，且先批准 **M2-s0** 只读探针与增量设计规格，规格评审通过后再授权进入 `M2-s1`～`s3`。规则规格 CR-07、CR-08、CR-13、CR-20～CR-23。建议 Q4 采用推荐方案（抽共享表格内核，保持公开锚点）。
- **背景事实锚点（已核源码，作为探针起点而非免探针结论）**：
  - `packages/vamis/src/renderers/CRUD.vue`（约 92 KB）使用 `@maxid-open/vamis-ui` 的 `<Table>/<TableHeader>/<TableRow>/<TableHead>/<TableBody>/<TableCell>` 自建表格渲染；CRUD 外层已实现 `filterTogglable`、`columnsTogglable` 与 `persistKey`（`localStorage` 存 `{ unToggledColumns, columnOrder }`）、`keepItemSelectionOnPageChange`、`quickEdit`、`expand`、`exportTableExcel`，以及 G-A/B0-1 已交付的 `interval`/`silentPolling`/`stopAutoRefreshWhenModalIsOpen` 轮询能力。
  - `packages/vamis/src/renderers/Table.vue`（约 86 KB）另有 `ColumnToggler` 弹窗组件、`TableHeadFilter`/`TableHeadSearch`、`resizable` 列宽调整、`rowSpan`/`colSpan` 合并、`affixRow` 汇总行、`lazyRenderAfter` 虚拟行、`itemActions`（当前为 hover 浮层实现）。
- **切片 M2-s0：只读三方探针与收敛设计增量规格（不改生产代码）**
  - [ ] **Amis `CRUD` 透传链探针**：精读 `../amis/packages/amis/src/renderers/CRUD.tsx` 渲染内部 `Table` 的完整 props 组装代码（输出实际传给内部表格的 props 白名单/透传对象清单），确定哪些字段是 Amis `crud` 原生支持、哪些必须写到 `crud` 的内部 `table`/`table` 嵌套或本就不支持
  - [ ] **`itemActions` 语义实证**：核实 Amis `CRUD.tsx` 中 `itemActions`（`itemBtns` 分支）与 `operation` 列、`selectedItems` 的真实交互语义（是常显操作列按钮、顶部/工具栏联动按钮还是 hover 浮层？显示条件是什么？盒模型位置在哪？），并与 Vamis `Table.vue` 现有 hover `itemActions` 实现对比，明确判定 Vamis `Table.vue` 的 `itemActions` 是否本身存在语义偏差需要另行纠正（若是，记录为独立缺陷，不在收敛中盲目扩散错误语义）
  - [ ] **`Table.vue` 与 `Table2.vue` / `CRUD2.vue` 边界厘清**：核实 `crud2`/`table2` 现状（`CRUD2.vue` 仅约 8 KB 包装关系）以及 `B-TABLE`/`B-CRUD` 已完成的 CCP 契约（`styles` 契约 selector、属性 `edit` 类型、事件）对 DOM 结构的硬约束清单
  - [ ] 输出**增量设计规格**（跨组件重构放全局或按主组件分类，建议路径按规则 CR-24 归位，实施时新建 `docs/superpowers/specs/component/functional/<日期>-crud-table-kernel-convergence.md`；若跨多个分类放根目录须同步加入 `GLOBAL_SPECS` 白名单并说明跨组件理由），至少包含：目标组件分层图、共享内核 props/事件/插槽接口、`CRUD` 外层保留能力清单、公开根 class 与 CCP `styles` selector 不变保证（或逐项迁移表）、`localStorage` `persistKey` 向后兼容格式说明、分切片 RED/回归测试矩阵、明确的非目标（不改 `crud` 对外 schema 结构、不动 `table2`/`crud2` 除契约要求外的行为、不改 `vamis-pro` 编译产物对外键名）
- **切片 M2-s1：抽取共享表格内核（纯重构，零行为变化）**
  - [ ] 将 `Table.vue` 中可共享的行/单元格/列宽/合并/虚拟滚动/表头与列设置渲染抽为内部共享子组件或 composable（落点 `packages/vamis/src/renderers/table/` 或内部组件文件；**不调用 `registerRenderer` 注册新公开 `type`**，除非明确作为内部不对外公开节点处理）
  - [ ] `Table.vue` 改为组合该内核并保持外部 DOM 根 class、CCP selector 与公开行为完全一致；全量 `table` 单测、`typecheck`、契约测试通过，且**在不改示例的前提下** `pnpm sdk:build` + `pnpm compare --page table` 结果与抽取前基线一致（不新增差异）
- **切片 M2-s2：`CRUD.vue` 表格主体切到共享内核，保留外层全部既有能力**
  - [ ] `CRUD.vue` 表格区域改由共享内核渲染；保留外层 CRUD 特有的查询表单、`filterTogglable`、`bulkActions`、`keepItemSelectionOnPageChange`（跨页选中键逻辑原样保留）、`persistKey` 存储读写兼容（旧格式 `{unToggledColumns, columnOrder}` 可读，既有隐藏列与列顺序不丢）、轮询三件套（`interval`/`silentPolling`/`stopAutoRefreshWhenModalIsOpen`）、`quickEdit` 保存与回滚、`exportTableExcel` 导出结果一致
  - [ ] 确认 `crud` 的 `styles` 契约所有 selector 在新 DOM 上依然命中且 Chromium 计算值（行高、padding、背景、边框、hover 色）与切换前基线一致（若确有个别内部包裹层变化，按 CR-08 附契约迁移 diff 并同步升级测试）
  - [ ] `vamis-pro` 的 `compileResourceCrud` 编译出的 CRUD 页面回归测试全过（`pro` 包 CRUD 测试 + 标准 CRUD 示例浏览器交互回归：筛选、翻页、勾选跨页保留、新建/编辑/删除弹窗、批量删除、乐观锁提交）
  - [ ] 本切片告一段落执行批次门禁：`pnpm sdk:build` + `pnpm compare --page crud`（桌面 + `--mobile`），双站对比无新增 P0/盒模型偏差（与 M2-s1 前的基线报告对比，证明收敛本身无视觉回归）
- **切片 M2-s3：按探针结论逐项补齐 `crud` 原生支持但此前缺失的表格能力（每个能力 1 个小切片串行）**
  - [ ] 按 M2-s0 三方表确认属于 **Amis `crud` 原生支持**的字段（逐项单独成刀，每项都先 RED 后 GREEN）：预期候选包括但不限于 `itemActions`（严格按 Amis 实证后的真实 `itemBtns` 语义实现，**不照搬错误 hover 假设**）、`resizable` 列宽调整、`rowSpan`/`colSpan` 合并、`affixRow` 合计/汇总行、`lazyRenderAfter` 虚拟行、`TableHeadFilter`/`TableHeadSearch` 表头筛选/搜索、或 `ColumnToggler` 完整列设置弹窗——**具体做哪几项完全以 M2-s0 探针表为准，探针确认 Amis `crud` 不透传/不支持的字段不冒充轨道 A 原生属性**（若产品仍需要作为 Vamis 扩展字段提供，另标轨道 B 字段并在契约描述与文档明确写出扩展身份）
  - [ ] 对 `crud` 上确有 hover 行操作需求的场景，核实 Amis `itemActions` 与 `operation` 列的关系后给出统一、不冲突的交互定义（例如常显操作列 vs 显式配置 `itemActionsDisplay: 'hover'` 之类的显式字段仅限扩展字段，不在默认行为偷换语义）
  - [ ] 每补齐一项，同步该字段在 `crud` 的 CCP 属性契约（`crud` 对应 `.meta.ts` 与共享片段归属）、样式契约、中文/英文描述词包与文档章节，使设计器该属性可直接编辑（CR-04）；冲 80%/100% 或整页核完时按 `update-progress.mdc` 调进度

- **M2 阶段总收口门禁**：
  - [ ] `pnpm typecheck` 0、根 `pnpm test` 全过、`pnpm contract:plan:check` 通过（涉及契约字段变更先跑 `pnpm contract:plan` 按规则保留 Checklist 与验收记录）
  - [ ] `crud`、`table`（及回归波及的 `table2`/`crud2`/`input-table`）批次 `compare` 桌面与移动报告存档在 `/tmp/vamis-m2-verify/`，与开工前基线对比无退化
  - [ ] `CRUD` 与 `Table` 不再各自维护列宽拖拽/合并/合计/虚拟滚动两套独立实现（代码审查确认共享内核单一实现）；`localStorage` 旧 `persistKey` 配置无损继承

---

### 3.4 阶段 M3：基础原语扩展（`flex` `gap`/`wrap` + `splitter` + `watermark`）

- **前置条件**：用户授权启动 `M3` 的全部或子集，并拍板规则规格 **Q1**（新 `type` 名 `splitter`/`watermark` 及分类 `layout`/`display`）。规则规格 CR-01、CR-02、CR-11～CR-14、CR-20、CR-22、CR-24。
- **子项 M3-1：`flex` 声明式 `gap` / `wrap`（扩展字段，轨道 B 字段级豁免）**
  - [ ] 在 `packages/vamis-core/src/utils/flex.ts` 的 `flexLayoutStyle` 中支持：仅当 `schema.gap != null && schema.gap !== ''` 时输出 `gap`（数字按 Vamis 长度单位惯例归一，字符串原样输出），仅当 `schema.wrap` 为合法 CSS `flexWrap` 值（`nowrap`/`wrap`/`wrap-reverse` 或 boolean 兼容设计在 spec 中明确）时输出 `flexWrap`；**未传时返回对象不包含这两个键**（`toEqual` 单测断言 `gap` 键不存在而非 `'0px'`）
  - [ ] 探针确认 `flexResolvedSchema` 的 `mobile` 浅合并行为是否自动覆盖 `gap`/`wrap`（当前实现为 `{ ...rec, ...mobile }` 浅合并，若自然支持则补 `mobile: { gap, wrap }` 在 375px 媒体匹配下生效的单测，不支持再按 spec 说明处理）
  - [ ] 检查 `SchemaRenderer` 的 `style` 合并顺序（外层 `schema.style` 与组件 `:style="layoutStyle"` 的优先级）：确保作者写 `style` 或 `gap` 属性时不出现意外覆盖冲突，写入增量说明
  - [ ] 增量规格按目录规则落 `docs/superpowers/specs/component/layout/`（实施时新建），同步 `flex` CCP 属性契约（若把 `gap`/`wrap` 纳入面板可编辑属性）与中英词包；跑 `flex` 既有测试与批次 `pnpm sdk:build` + `pnpm compare --page flex`（含 `space-x-*` helper 用例确认零间距翻倍），并补 1 组双站/浏览器盒模型验图证明显式 `gap` 与默认无 `gap` 各自正确
- **子项 M3-2：新增 `splitter`（轨道 B 自有容器原语，分类 `layout`）**
  - [ ] 组件增量规格（实施时新建于 `docs/superpowers/specs/component/layout/`）：定义面板描述结构（建议 `panels: Array<{ body, size?, minSize?, maxSize?, collapsible? }>` 或 `body` 多子节点 + 配置项——在 spec 中二选一定稿，明确嵌套作用域如何传递到子节点而不破坏 Form 数据域）、`direction: 'horizontal' | 'vertical'`（与 `orientation` 命名向 Amis/主流词表对齐后定一个生成推荐词）、`size` 百分比/像素存储格式（受控 `onChange` 或 `name` 是否入 Form：默认纯布局容器**不作为 Form 值控件**，仅在显式绑 `name` 或事件时输出尺寸数组，规则写清防误用）、键盘与无障碍规范
  - [ ] 实现渲染器与 `vamis-ui` 皮肤：Pointer Events 拖拽（`setPointerCapture`、拖拽中禁文本选择、松手与组件卸载/异常时完整清理监听）、分隔条 `role="separator"` + `aria-orientation` + `aria-valuenow` 及方向键微调（Shift 大步进）、最小/最大尺寸约束（百分比按容器实测宽换算，容器尺寸为 0 时安全保护）、`collapsible` 折叠按钮与恢复、移动端触控不劫持页面纵向滚动（水平分隔条拖动手势方向锁或把手区域 `touch-action` 精确设置）
  - [ ] 组装容器纪律：根为 `div`（非 landmark 标签），子面板包装层也是 `div`，默认 `width:100%; min-width:0` 自适应槽位，嵌套在 Form 内不生成 `<form>`；面板内子 Schema 用 `SchemaRenderer` 正常渲染，`service`/`form`/`table` 子树数据链与销毁清理正常
  - [ ] 契约、注册与文档全套齐备：`register.ts` 或 `extras/` 注册 `type: 'splitter'` → `pnpm registry:gen` → `Splitter.vue`（无 `<style>`）+ `Splitter.meta.ts`（属性/样式/事件契约，`panels` 等结构属性按契约 `slots`/结构描述规则声明）+ `Splitter.locale.ts` → `vamis-ui` token 样式 → `docs/design/component/layout/splitter.md` → `specs/component/layout/` 增量 spec → 文档站/活示例页（若文档站生成页有生成器约束，按 `website` `SKIP_TYPES` 机制防被生成器覆盖或走生成器数据源） → 同步 `同步状态` 扩展 type 计数
  - [ ] 轨道 B 验收：纯函数尺寸约束计算单测 + 拖拽/键盘/折叠组件交互测试 + 无障碍属性测试 + 桌面/375 移动/深色/紧凑舒适密度/中英双语测试 + **`VamisRoot` 与 `vamis.embed` 双入口挂载渲染同一 Schema 结构一致**
- **子项 M3-3：新增 `watermark`（轨道 B 自有水印容器，分类 `display`）**
  - [ ] 组件增量规格（实施时新建于 `docs/superpowers/specs/component/display/`）：定义属性词表（如 `content` 文本或 `image` URL（二选一优先级）、`rotate`、`gapX`/`gapY` 或 `gap` 元组、`fontSize`/`color`/`opacity`（token 友好型）、`width`/`height` 单元尺寸、`zIndex`、子容器 `body`），明确与 Amis/外部无同名冲突（走轨道 B 豁免登记）
  - [ ] 实现渲染器：容器 `position: relative`（子内容正常文档流渲染不受压），水印覆盖层 `position: absolute; inset: 0; pointer-events: none;`；用离屏 Canvas 按配置绘制旋转文字/图片后转 `dataURL` 作 `background-image` 平铺，**颜色默认从 CSS 变量/组件 token 读取计算值**（如 `--watermark-color`，不在模板或 CSS 选择器硬编码 hex；`opacity` 等通过色值 alpha 或样式变量实现且符合 `style.mdc` 规则）
  - [ ] 文本支持数据域模板插值（`filterTpl`），数据变化或深色主题切换时按需重绘（监听主题 class/变量或 `ResizeObserver` 仅在尺寸变化时重绘，避免每帧 canvas 重绘造成性能开销）；组件卸载时断开 `ResizeObserver`/监听
  - [ ] SSR / 非 DOM 环境（`typeof document === 'undefined'` 或 canvas `getContext('2d')` 不可用）安全降级为不画水印层但**正常渲染子内容**不抛错；图片水印加载失败时降级为纯文本或留空不阻塞页面
  - [ ] 文档明确说明：`Teleport` 到 `body` 的全局 Modal/Toast 因 portal 层级在水印覆盖层之上属预期设计；提供 `zIndex` 让作者覆盖局部弹层场景；`pointer-events: none` 保证水印下层按钮、输入框、表格行点击完全不受影响
  - [ ] 契约、注册、皮肤、设计文档、增量 spec、`同步状态` 扩展 type 计数同 `splitter` 全套齐备；轨道 B 双入口测试、点击穿透 E2E（水印盖在按钮上仍能点击触发动作）、浅/深/自定义品牌主题截图与 SSR 降级单测全过

- **M3 批次 DoD 门禁**：
  - [ ] `pnpm registry:gen` 后注册一致；`pnpm status -- --amis ../amis` 与 `同步状态` 扩展计数一致（Amis 基准遗漏仍为 0，扩展 `type` 增加 2）
  - [ ] `pnpm typecheck` 0、根 `pnpm test`（含 `package-boundary`、i18n、Mock 品牌、spec-layout）全过、`pnpm build` 与 `pnpm preview:size` 预算门禁通过（新增渲染器若影响移动预览静态载荷须检查懒加载分块，不推高首屏预算）
  - [ ] 若组件进了 `website` 生成页范围，按 CONTEXT 提示注意 `website` `build` 会先跑 `gen-component-pages.mjs` 回写生成页，用既有 `SKIP_TYPES` 机制或单独生成流程避免把无关 87 页漂移带入 diff；若跑全量 VitePress 验证使用 `NODE_OPTIONS=--max-old-space-size=8192` 防默认 4GB 堆 OOM

---

### 3.5 阶段 M4（可选，须单独授权）：模板与纯函数预置补齐（不新造平行 `type`）

- **前置条件**：`M3` 中基础容器可用（非硬阻塞，可部分先行），用户授权启动 `M4`。规则规格 CR-10、CR-15、CR-19 及共性规划 §5.1（不新增模仿竞品的运行时 `pro-*` type）。
- **Checklist**：
  - [ ] 用 E3 已交付的 `vamis.template/v1` 模板机制（`apiVersion: vamis.template/v1`，参数纯 JSON Schema 校验、槽位 `set`/`merge`/`appendItems`）编写可复用模板：空状态块（图标/插画 + 标题 + 说明 + 主/次操作按钮）、结果页块（成功/失败/警告/处理中四态 + 详情描述列表 + 返回/重试动作）、指标概览卡（标题 + 数值/前后缀 + 趋势 `sparkline` + 环比涨跌色语义 token）、标题/段落排版片段
  - [ ] 模板参数默认走纯函数实例化（`instantiateSchemaTemplate`）与第 0 档模板参数表单（`@maxid-open/vamis/template-panel`，闭包守卫确认不拉全量 `vamis-editor`）；手改防覆盖规则遵守 D4（手改后默认不覆盖，只给显式 Diff 与「从模板重置」）
  - [ ] 若封装进 `vamis-pro` 预置函数，只写成包根导出的**纯函数**（返回普通原生 Vamis Schema，参照 `compileProDescriptions`/`compileProStatFilterCards`），**不注册任何新的运行时 `pro-*` type**；`formProps` 等透传遵守 `assertSafeData`；包根无 `.vue` 依赖
  - [ ] 模板实例化产物为纯 JSON 且可直接被 `VamisRoot` 与 `vamis.embed` 渲染；实例化参数表单在深浅主题与 375px 下验收截图
  - [ ] `Skeleton` 仅当用户推翻 Q3 默认推荐、明确授权独立 `skeleton` type 时，另按 `M3` 新 type 全流程补轨道 B 规格与门禁（未授权前不在本批顺手新增）

---

## 4. 每批次通用收工门禁（收口人复制到该批验收记录逐项核对）

| 档位 | 必检项与命令 | 通过判据 |
| --- | --- | --- |
| 档 1（每刀） | `pnpm typecheck` | 退出码 **0**，0 个 TS 错误（非 0 禁止声称完成） |
| 档 1（每刀） | `CONTEXT.md` 更新 | 只改「最近交付」一句与「后续计划」一条，同一句未复制进多段；无进度百分比虚报 |
| 档 1（动可见 UI） | 浏览器双站/目标验收截图（Chromium） | 轨道 A 先 Amis 后 Vamis 同交互截图；轨道 B 拍目标行为、375 移动与深色/密度截图；每张截图已打开查看确认，文件存 `/tmp/vamis-<batch>-verify/`（不入库） |
| 档 2（内核/契约/注册） | 根 `pnpm test` | 全量通过（含 `package-boundary.test.ts`、`spec-layout.test.ts`、i18n guard、Mock 品牌守卫、`registry` 一致性测试） |
| 档 2（改注册表） | `pnpm registry:gen` + `pnpm status -- --amis ../amis` | 生成文件 diff 与注册一致；`同步状态` 覆盖数字与实测一致（Amis 遗漏仍为 0） |
| 档 2（改 CCP 契约） | `pnpm contract:plan` 与 `pnpm contract:plan:check` | 无未预期契约漂移、Checklist 与状态一致；不删历史验收记录；轨道 B 附录项不混入 155 行主表 |
| 档 2（百分比/计数变化时） | `组件 P0 TODO` / `同步状态` / `复杂度表` / `docs/design/component` | 仅在该项真实变化时更新，原因写实不灌流水账；新/改组件设计文档与增量 spec 互相链接 |
| 档 2（Pro 相关批次） | `PRO_CAPABILITY_MANIFEST` 与 `schema-meta` 检查 | 未授权项（Pro-03/04、E-2 等）`status`/`private` 零改动；若调整其他能力说明，同步对应 manifest 守卫测试 |
| 档 2（纯函数/包导出变化） | 纯函数与包边界测试 | 新增导出可从包根（或声明的纯函数子出口）在 Node/Vite SSR 纯 `.ts` 环境直接 import 执行，无需浏览器 DOM 且不加载 `.vue` |
| 档 3（批次对照条件触发时） | `pnpm sdk:build` + `pnpm compare --page <type>`（必要时 `--mobile`） | 仅轨道 A 达触发条件执行；与开工前基线报告 diff 对比无新增 P0 与盒模型退化；交互路径不拿静态 compare 充数 |
| 批次收口 | `pnpm version:check`；涉包产物/构建影响时 `pnpm build`（含 `preview:size`） | 版本一致；构建与移动预览体积预算全过 |
| 批次收口 | 计划与本规格状态回写 + OpenViking 归档 | 实测通过的 Checklist 才打勾；阶段实测证据记录回填本计划对应阶段；重要结论与交付报告同步存入 OpenViking `viking://user/maxid/resources/vamis/` |
| 全程纪律 | `git status` / `git diff --stat` | 未改动任务范围外文件；未执行 `git commit`/`push`（除非用户当轮明确要求）；回复末尾给出符合格式的中文 commit message |

---

## 5. 风险登记与缓解措施

| 编号 | 风险描述 | 影响等级 | 缓解措施与兜底策略 |
| --- | --- | --- | --- |
| R1 | **CRUD 收敛破坏已迁移 CCP `styles` selector 或皮肤锚点**：`B-CRUD` 已完成契约审计，若内部 DOM 换了 class/层级，契约样式、主题 CSS 会静默失效 | **高** | M2-s0 先冻结 CCP `styles` selector 清单为探针基线；M2-s1 纯抽取不动行为先验证 `table`；M2-s2 切换时跑全量样式契约测试与 Chromium 计算值 diff，凡偏离立即修正选择器兼容而非直接改旧测试期望值；提供显式锚点透传 props |
| R2 | **`itemActions` 同名异义扩散**：Vamis `Table.vue` 的 hover 浮层与 Amis `CRUD` 的 `itemBtns` 语义可能不同 | **高** | M2-s0 强制先出 Amis `itemActions` 语义探针报告与截图证据；若确认 Vamis `Table.vue` 原实现本身偏离 Amis，另立缺陷子切片单独修正并补 RED，绝不在收敛重构里把错误行为静默扩散到 `CRUD` 后又标「完成」 |
| R3 | **CRUD 外层能力在重构中丢失或 `persistKey` 不兼容**：跨页选中、查询折叠、列显隐持久化、静默轮询（`silentPolling`）丢失会让存量页面出回归 | **高** | M2-s2 设「外层能力保留矩阵」逐项写回归测试；构造含 `{unToggledColumns, columnOrder}` 的旧格式 localStorage 预置数据跑挂载兼容测试；`compare --page crud` 桌面/移动前后对比 |
| R4 | **严格校验上线后误伤存量合法 `formProps` 透传与旧测试夹具**：`input-selekt` 收紧连带把合法自定义宿主局部 `:renderers` 组件判为未知 | **中高** | CR-17 明确 `formProps`/`columnProps`/`display` 保持开放透传 + `assertSafeData`；`hasRenderer` 之外允许校验器接收 `extraTypes`（局部渲染器白名单）参数；上线前全量跑 `pnpm test` 与 `website`/playground 示例编译冒烟，凡旧测试失败先判断是旧测试依赖了错误行为还是校验误伤并分类处理 |
| R5 | **`validateSchema` 统一收口与设计器 D0/D1 进度耦合**：CR-03 要求复用 core `validateSchema`，而 D0 规划中「`validateSchema` 兼容组件契约」本身尚未授权实施 | **中** | 本计划**不阻塞于 D0**：`vamis-pro` 先消费 core `validateSchema` **当前已有的能力**（组件 type 注册检查与通用结构检查），把 `vamis-pro` 的遍历盲区、手写 type 数组与坐标映射修好；待 D0 未来授权落地后，`validateSchema` 自动获得契约级属性校验增益，`vamis-pro` 无需重写引擎 |
| R6 | **图标值格式与 `vendor` 重复前缀导致选完不显示**：例如写回 `'fa fa-home'` 但 `resolveIcon` 又拼一层 `'fa fa-'` 前缀 | **中** | M1 前置探针包含 `resolveVamisIcon` 实际输出断言测试（测 `'fa fa-home'`、`'fa-home'`、`'home'` 三种输入）；写回格式与默认 `vendor` 策略在增量 spec 写死后再写 UI；验收必测「选中项喂 `type: 'icon'` 和 `Action` 均真实出图」 |
| R7 | **新 type 推高 SDK / 移动预览静态首屏载荷**：`splitter`/`watermark` 若被全量同步打进懒加载首屏包，触发 `preview:size` 门禁 | **中低** | 两个新组件默认进 `register.ts` 但确认 `register-lazy.ts` 按需分块（`pnpm registry:gen` 自动生成 loader）；默认皮肤 CSS 精简走 token；M3 DoD 必跑 `pnpm build` 看 `preview:size` 实际数据，若超预算按仓库既有拆包策略调整文档懒入口而非放宽门禁 |
| R8 | **执行者把口头勘误前的旧报告当需求来源**：旧报告提过 `valueType` 枚举、多页签 KeepAlive 提前做、把附录 25% 当隐瞒等过时结论 | **中** | 规则规格 §0 把 4 条勘误放在文档最前；本计划 §1.2 明文冻结 Pro-03/04 与 KeepAlive 多页签；每个阶段任务卡开工前必须引用本规则与计划的具体阶段编号，不允许直接拿外部调研报告原文开写代码 |
