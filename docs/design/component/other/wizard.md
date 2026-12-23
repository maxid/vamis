# Wizard 向导 · `wizard` 设计

> 状态：**进行中 80%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/wizard) · Amis：`/zh-CN/components/wizard`
> 盘点日期：2026-11-18；2026-12-24 补 initApi/api 提交与自定义 actions 接线，按 Amis 6.13.0 双站复核。

## 0. 一页结论

Wizard 按 Amis 6.13.0 `Wizard.tsx` 补齐真实能力：独立 Scope 数据域、`initApi`（initFetch/initFetchOn、响应 step 跳步、inited 事件）、step `api` 分步提交、最终 `api` 提交、自定义 `actions` 的 next/prev/goto-step/step-submit/submit/reset/reload/setValue 接线、事件（inited/stepChange/change/stepSubmitSucc/stepSubmitFail/finished/submitSucc/submitFail）与 scoped 动作 / 组件动作。

## 1. 边界与优先级（先读）

1. **数据域**：Wizard `scope: 'self'` 独立 Scope；当前步骤 Form 数据经 `wizardGate.notifyValues` 回流 Wizard Scope（对齐 Amis Form `onChange`）；`getData/setData` 暴露给 scoped 动作。
2. **切换顺序**：向前切 / next 先 `validateAsync` 当前步（失败 notify 并阻止）；步骤条点击仅 `jumpable` 通过（`jumpable` > `jumpableOn` > `index+1 < currentStep`）；prev 按钮在 `prevCanJump` 为假时 disabled（Amis 行为）。
3. **当前步索引**：内部 0-based，`stepChange.step` 与 `createObject(data,{currentStep})` 是 1-based；`initApi` 响应数字/纯数字字符串 `step` 覆盖 `startStep`。
4. **表单壳**：每步用 `form`（wrapWithPanel false、actions []）承载；step 其余字段（mode/horizontal/initApi/initFetch）透传 Form；api 由 Wizard 接管。
5. **按钮**：step `actions` 为数组（含空数组）优先；空数组不画按钮；默认上一步/下一步/完成，当前步有 `api` 用「保存并下一步」；`actionClassName` 追加。
6. **事件 / 动作**：`finished` 可 preventDefault 阻止提交；`stepChange` 可阻止切步；`change` 可阻止回流；自定义 actions 未写目标时自动接当前 Wizard（next/prev/goto-step/step-submit/submit/reset/reload/setValue）。
7. **包边界**：无 `<style>`、无直接 fetch；请求走 `requestApi`；提交默认 POST。

### 边界用例

- 1 步 / 多步 / `startStep` / 最后一步 / 空 steps
- 向前/向后跳、`jumpableOn`、校验失败、prev disabled
- 每步 form body 为空 / 多字段 / 多步骤数据保留
- 自定义 actions（next/prev/goto-step/submit/reset/reload/setValue）
- initApi step 跳步 / initFetch false / initFetchOn
- step api 成功/失败 / 最终 api 成功/失败 / 422 errors
- vertical / horizontal；移动端步骤条；深色

## 2. 复杂度

- 等级：**XL 特重**（Amis `Wizard.tsx` 1369 行；Vamis Wizard.vue 约 650 行 + wizardGate.ts）
- 依赖：`form`、`action`、`button`、`SchemaRenderer`、`wizardGate`、`requestApi`

## 3. Amis 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `steps` | 步骤数组（title/body/actions/api/initApi/mode/jumpableOn） | 已接 |
| `mode` | horizontal / vertical | 已接 |
| `startStep` / `initFetch` / `initFetchOn` | 初始步 | 已接（数字也接受，Amis 只认字符串） |
| `prevText` / `nextText` / `action*Label` / `actionClassName` | 按钮 | 已接 |
| `api` / step `api` | 最终 / 分步提交 | 已接 |
| `initApi` | 初始化数据 + step | 已接 |
| `redirect` / `reload` / `target` | 完成后动作 | 已接（target 用 scoped.reload） |
| `reload` / `setValue` / `submit` / `step-submit` / `next` / `prev` / `goto-step` | scoped 动作 | 已接 |
| 事件 `inited/stepChange/change/stepSubmitSucc/stepSubmitFail/finished/submitSucc/submitFail` | 事件 | 已接（`finished` / `stepChange` / `change` 可阻止） |

## 4. Vamis 架构

- [`Wizard.vue`](../../../../packages/vamis/src/renderers/Wizard.vue)：步骤条、当前 step、form 壳、initApi、step/final submit、事件与组件动作。
- [`wizardGate.ts`](../../../../packages/vamis/src/wizardGate.ts)：当前步校验 + Form 控制面（validate/validateAsync/getData/setErrors/setData/reset/clear）+ values 回流。
- [`wizard.ts`](../../../../packages/vamis-core/src/utils/wizard.ts)：steps/startIndex/mode/labels/jumpable 纯函数。
- [`Form.vue`](../../../../packages/vamis/src/renderers/Form.vue)：注册 wizardGate controller，store.data 变化 notifyValues。
- `register.ts`: `registerRenderer({ type: 'wizard', component: Wizard, scope: 'self' })`。

## 5. 样式与边界

- 步骤条/完成态/按钮走 token；无 `<style>`；步骤条视觉为 Vamis token 设计，不是 Amis cxd Wizard 皮肤（差异表已记）。
- 加载初始化期间显示 `env.translate('loading')`，不挂 step Form（对齐 Amis currentStep=-1 时不渲染 form）。

## 6. 当前状态与缺口

- 已接：上述全部属性 / 事件 / 动作；文档补基本 initApi、api 提交与事件活示例、属性/事件/动作表。
- 未接/差异：`step.initApi` 通过透传给 Form 由其自身 initApi 执行（与 Amis 源码一致）；target 用 scoped.reload 近似 send；`themeCss`/`wrapperCustomStyle` 归全局；步骤条 cxd 皮肤未搬。
- 双站真实浏览器核验见 `docs/superpowers/specs/component/other/2026-12-24-feedback-misc-verify.md`。

## 7. 验收清单

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis Wizard / wizardGate 已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（Wizard 相关）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page wizard`（本轮以真实双站浏览器实测替代，见验证规格）
- [x] 深色 / 375px 窄屏

## 8. 后续

`themeCss` / `wrapperCustomStyle` 归全局皮肤任务；步骤条 Vamis token 皮肤与 Amis cxd 的差异已记录。

---

返回 [组件设计索引](../README.md)
