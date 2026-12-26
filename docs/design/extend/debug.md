# 调试设计

> 状态：**已完成 100%** · Amis 核对：`docs/zh-CN/extend/debug.md`、`amis-core/src/utils/debug.tsx`、`amis-ui/scss/components/_debug.scss` · 对应站点：`/docs/extend/debug` · 源码：[website/src/extend/debug.md](../../../website/src/extend/debug.md)

## 0. 设计结论

调试由**开发开关**统一控制：env / window / URL 任一开启即挂载**右侧可视化 Debug 面板**并收集日志；`env.onDiagnostic` 始终把结构化诊断交给宿主。面板只读、全局单例、默认关闭；生产不创建面板 DOM / 全局监听，也不给渲染器写 `data-debug-id`。

## 1. 边界与优先级

1. **开关**：env `enableVamisDebug` / `window.enableVamisDebug` / URL `?vamisDebug=1` 任一为真即开启，无覆盖优先级；`env.debug: true` 为兼容简写；生产默认关闭。
2. **可视化面板**：固定右侧 `420px` 深色面板（可拖宽 ≥200px、可切到左侧、可关闭）；`Log(n)` / `Inspect` 两页；最多 200 条日志；整个 `document` 共享一个面板，多个调试 `VamisRoot` 用引用计数挂载，最后一个根卸载才移除。关闭调试的根不挂载、不注册节点。
3. **日志分组**：API 请求 / 响应 / 失败、动作开始（参数 / 公开数据）与结束事件、表达式 parse / runtime 错误、未知 type / 错误 `$ref` / 渲染器异常；沿用 `reportDiagnostic` + `runAction` 既有入口；`reportDiagnostic` 与 `runAction` 自身的调试 `console.debug` 默认都打印脱敏副本（`env.rawDiagnosticDetail === true` 恢复原文）。
4. **数据链检查器**：点击组件选中离它最近的 `SchemaRenderer` 节点，显示 `Component: <name/type>` 与 `Data Level-0…N`。每层由节点自身公开子域 / `extraData` 与父级、根域逐层组成；不读取或模拟 MobX / MST 内部 store。
5. **表达式输入**：选中后出现底部输入框；`${...}` 走 `tryFilterTpl`（raw），裸表达式走 `tryEvalFormula`；只看脱敏后的有效数据，不执行 `new Function` / `with`，不传原始数据；结果或错误记入 Log。
6. **脱敏（含诊断出口默认脱敏与动态键注册，已落地）**：日志入缓冲前、检查器渲染前、表达式求值前统一走 `debug-sanitize.ts`：`__*` 内部字段移除；密码 / token / secret / Authorization / cookie / session / apiKey 等键（含驼峰与 header 边界）、内置通用 PII 键（`mobile`/`phone`/`phoneNumber`/`idCard`/`idNumber`/`bankCard` 及下划线/连字符变体，以及「手机号 / 身份证 / 证件号 / 银行卡」中文词）、动态注册键、URL query 敏感参数、userinfo、`Bearer` 与文本 `password=` 统一 `[已脱敏]`（URL query 值替换为 `***`）；函数 / DOM / 宿主对象 / 循环引用 / 非普通对象只留摘要（`Error` 摘要为 `{ name, message }`）；深度、条目、字符串长度有上限。
   - **动态键注册**：`registerSensitiveDebugKeys(keys: readonly string[]): () => void`（已从 core 根入口导出）把业务自定义敏感字段名规范化（驼峰转下划线、连字符/点转下划线、小写）加入引用计数表，`isSensitiveDebugKey` 先查动态精确集合再查内置 PII 集合与既有正则；返回幂等注销函数，同名键重复注册按引用计数互不误删，URL query 参数名匹配同一判断自动受益。
   - **`env.onDiagnostic` 与诊断 `console.debug` 默认脱敏**：`reportDiagnostic` 默认传给 `env.onDiagnostic` 的对象保持 `type`/`message`/`path`/`detail`/`error` 字段形状，但 `message`/`path` 经 `sanitizeDebugText`、`detail`/`error` 经 `sanitizeDebugValue` 处理（`detail`/`error` 原本为 `undefined` 时不新增非 `undefined` 键；不修改传入的 `diagnostic` 原对象），debug 模式 `console.debug('detail'|'error', ...)` 与分组标题同样输出脱敏内容。宿主显式设置 **`env.rawDiagnosticDetail === true`** 时，`env.onDiagnostic` 与诊断 `console.debug` 恢复未脱敏原文（原始 `detail`/`error` 引用原样传递，仅供受控内网审计）。
   - **动作执行器内联调试日志同口径**：`run.ts` 在 `debug` 开启时直接打印的 `[type] action args, data` 与 `[type] action end event` 也默认经 `sanitizeDebugValue` 处理（敏感键值为 `[已脱敏]`，去除 `__*` 字段与函数引用、压缩非普通对象并消除循环引用，输出可安全序列化的副本），同样以 `env.rawDiagnosticDetail === true` 为恢复原文的唯一开关（`pushDebugLog` 面板缓冲原本已内置脱敏，行为不变）。
7. **品牌**：`enableVamisDebug` / `window.enableVamisDebug` / `vamisDebug=1`；面板类名 `.vamis-debug*`；不出现 Amis 产品名作为宿主入口。
8. **schema.debug**：只显示表单数据域，不等于全局调试；仍走轻量 JSON 树与 `debugConfig`，不开启动作日志、不挂面板。

## 2. 内容契约

- `website/src/extend/debug.md`：三种开关 + SDK、`onDiagnostic` 字段表、可视化面板操作、数据来源、脱敏边界、与 Amis 差异表、活示例（`initApi` / 表单提交产生 API 日志；数据链含被脱敏的 `token`）。
- 面板 UI 对齐 Amis：开关 `24×48`、展开 `420px`、标签 `Log(n)` / `Inspect`、`Clear Log`、`Component:` / `Data Level-N`、底部表达式输入；`h3`、标签、日志行、JSON 树字体与间距按双站计算样式核对（详见验证规格）。
- 与 Amis 的有意差异：Amis 额外记录 event dispatch 日志、读取 props.data 原型链并原样展示敏感数据、表达式输入可执行任意 JS，Vamis 不复制这三项；数据链层数随显式 Scope / `extraData` 模型变化。

## 3. 实现

- core：
  - `debug-sanitize.ts`：脱敏与安全序列化、`registerSensitiveDebugKeys` 动态敏感键注册（引用计数 + 注销函数）、内置 PII 键识别。
  - `debug.ts`：`debugState`（reactive）、日志缓冲（200 条上限）、节点注册表、检查器数据层类型、`pushDebugLog` / `clearDebugLogs` / `resetDebugState`。
  - `debug-host.ts`：document 单例面板挂载 / 引用计数 / 测试清理。
  - `DebugPanel.vue`：面板、Tabs、resize / 左右移动、拾取 hover / active 框、数据链、表达式输入；不写 `<style>`。
  - `DebugJson.vue`：面板内轻量 monokai JSON 树（根折叠 / 展开、截断字符串、空对象摘要）。
  - `diagnostic.ts`：向 `env.onDiagnostic` 投递诊断（默认脱敏副本，`env.rawDiagnosticDetail === true` 原文），debug 开启时写入面板日志并输出默认脱敏的控制台分组/`console.debug`；`isVamisDebugEnabled` 保持原入口。
  - `actions/run.ts`：动作开始 / 结束事件写入面板日志；控制台分组保持原样。
  - `VamisRoot.vue`：按 `isVamisDebugEnabled(env)` 计算 debugActive，引用计数挂载面板，提供根数据链。
  - `SchemaRenderer.vue`：debug 开启时给节点写 `data-debug-id`、注册名称与数据链；关闭时只调用空操作注销，不写属性。
- ui：`packages/vamis-ui/src/styles.css` 新增 `.vamis-debug*` token 与样式（固定深色调试面板；开关镜像取 `--card` / `--text-color` / `--primary` / `--radius`；375px 下字体 16px/24px 对齐 Amis 移动主题）。
- 回归：core `__tests__/debug.test.ts`（8 条：脱敏、URL / 文本、循环 / 非普通对象、未激活不收集、诊断日志脱敏、200 条上限 / 清空、节点注销）、`__tests__/countdown-and-sanitize-ext.test.ts`（8 条：`countDown` 插值与纯数字兼容、PII 默认键、动态键引用计数/注销/query 脱敏、`onDiagnostic`/`console.debug` 默认脱敏与 `rawDiagnosticDetail` 开关、原对象不可变）；SDK `__tests__/debug-panel-ui.test.ts`（7 条：默认关闭、单面板 / 开关 / Tab、window 与 URL 开关、数据链与脱敏、API / 动作日志、表达式安全、左右移动 / resize）、`__tests__/countdown-diagnostic-default-ui.test.ts`（2 条：按钮 `countDown` 模板读数据域端到端、根导出 `registerSensitiveDebugKeys` 与 `embed` 诊断默认脱敏/原文开关端到端）。

## 4. 双站验证摘要

详见 [验证规格](../../superpowers/specs/2026-12-23-debug-panel-d8-verify.md)：

- 真实浏览器：Amis 文档站 `http://127.0.0.1:8888/zh-CN/docs/extend/debug`（动态 `amis.render` 同 schema）vs Vamis 文档站 `http://127.0.0.1:5173/docs/extend/debug`（`vamis.embed` 同 schema），桌面 `1440×900` + `375×812`、浅 / 深共 8 组，保存 48 张截图与 `report.json` / `summary.json`。
- 面板壳计算样式：桌面浅色 collapsed **0** 差异、expanded 仅 `Log(3)` / `Log(0)` 文本宽度差（按内容解释）；检查器空态 **0** 实质差异；选中 input-text 后仅 `0.0156px` 子像素文本宽（`jsonMeta`）与 Vamis 脱敏内容差异。
- 主题：深色面板固定色不受主题影响；折叠态开关背景 Amis `rgb(7,13,20)`（dark `--body-bg`）vs Vamis `rgb(24,34,48)`（dark `--card`），属既有全局深色 token 差异并记入差异表；其余深色 0 差异。375px 字体已对齐（Amis 移动 cxd 16/24 → Vamis 媒体查询 16/24）。
- 安全：8 个会话中 Vamis 面板 `hasMasked=true`、`leaksRawToken=false`、`leaksPassword=false`；Amis 对照原样暴露 `top-secret`（Amis 源码无脱敏，Vamis 安全增强）。

## 5. 验收清单（已核对）

- [x] 三种开关 / 单面板 / 默认关闭已定位并测试
- [x] 日志 / 诊断 / 动作接入面板并脱敏
- [x] 数据链检查器（父域到根域）与组件点击
- [x] 表达式输入安全求值（无任意 JS）
- [x] 双站桌面 / 375px、浅 / 深视觉与计算样式核对
- [x] 活示例与差异表写入站点文档
- [x] `pnpm typecheck` 0，相关测试通过
- [x] 验证规格记录差异与 Amis 源码依据
