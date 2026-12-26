# FormItem 表单项 · `formitem`（契约）设计

> 状态：**进行中 95%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/form/formitem) · Amis：`/zh-CN/components/form/formitem`
> 盘点日期：2026-11-18。本文是研发设计文档；formitem 是 kernel 契约，不是独立业务 type。

## 0. 一页结论

FormItem 是**表单项外壳契约**：label/description/required/校验/静态/布局/错误/remark，所有表单控件复用它。它不渲染控件本身；改 FormItem 影响整个表单体系。

## 1. 边界与优先级（先读）

1. **路径值**：name 支持 `a.b[0]`；通过 form/useFieldValue 读写；不要直接 props.data。
2. **校验**：required/validations/validateApi 错误写 `form.errors[name]`；FormItem 根节点加 `is-error`，控件边框统一用 destructive，label/star/错误文案显示。Dialog 的 `Dialog-error` 复用同一验证等级。
3. **静态**：static/staticOn/staticSchema；选择器静态走 selectorStatic；不要各控件自写。
4. **布局**：horizontal/inline/row/normal；labelWidth/labelAlign/horizontal 比例；窄屏 ≤767 切 28% 同行。
5. **描述/remark**：description HTML/Schema；labelRemark 走 Remark。
6. **包边界**：无 `<style>`、无 fetch；form token。

### 边界用例

- 空 label/required/description/error
- 路径 name/嵌套 form/静态/禁用
- 水平/inline/row/窄屏/labelWidth
- remark/description HTML/深色

### 优先级

1. 路径值/校验；2. 静态/布局；3. label/desc/remark；4. 样式。

## 2. 复杂度

- 等级：**XL 特重**（Amis 2438 行；Vamis 196 行 + formContext）；依赖 form/options/remark。
- 风险：影响所有控件，回归面最大。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| name/label/description | 基础 | 已接 |
| required/validations | 校验 | 已接 |
| static/staticOn/staticSchema | 静态 | 已接 |
| horizontal/inline/row/labelWidth | 布局 | 已接 |
| remark/popOver/copyable | 附属 | 已接 |
| Combo / Table 路径级 `errors` | 校验 | 已接（`FormStore.setFormItemErrors` 语义，行内 / `Form-restError` 兜底） |
| `autoFill.showSuggestion` 族 / `autoFill.silent` | 数据录入 | 已接（popOver / dialog / drawer + Picker/CRUD 复用） |
| `staticClassName` / `staticLabelClassName` / `staticInputClassName` | 静态类名 | 已接（静态态替换对应类名） |
| themeCss | 目标 | 未接 |

## 4. 架构

- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：layout/label/error/static/remark。
- [`AutoFillSuggestion.vue`](../../../../packages/vamis/src/renderers/form/AutoFillSuggestion.vue) / [`AutoFillSuggestionPanel.vue`](../../../../packages/vamis/src/renderers/form/AutoFillSuggestionPanel.vue)：参照录入弹层（dialog / drawer / popOver）与 Picker 选择面板。
- [`formContext.ts`](../../../../packages/vamis/src/formContext.ts)：useForm/useFieldValue。
- [`formAutoFill.ts`](../../../../packages/vamis/src/formAutoFill.ts)：Form / NestedFormScope / FormItem 共用的 autoFill API、映射与事件设施。
- [`form-item.ts`](../../../../packages/vamis-core/src/utils/form-item.ts)：required/static/layout/autoFillConfig。
- [`form-path-errors.ts`](../../../../packages/vamis-core/src/utils/form-path-errors.ts)：路径级错误剥离、行分发与 Amis `getItemsByPath` 可解析性。

## 5. 样式

- label/star/description/error token；无 `<style>`；窄屏/深色单独核。

## 6. 缺口

`themeCss` / `wrapperCustomStyle`（全局管道任务）；其余深色 / 375px 差异均为全局主题 token、helper 色板、Form/Panel chrome、Table 列宽或 Json 渲染器的既有差异（见 2026-12-22 双站核验规格）。

## 7. 验收

- 路径/校验/静态/布局/remark/error/窄屏；未接不误标。

### 验收清单（文档核对：10 / 11）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] 相关测试通过（core 新增路径 / autoFill 回归 + SDK UI 10 条）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page formitem` 桌面 / 移动（本卡用双站浏览器注入实测替代，见验证规格）
- [x] 深色 / 375px 窄屏核对

## 8. 后续

FormItem 改动必须跑全表单对照；不要为单控件加特例。

## 扩展值表单项契约：`slider-verify`（滑块行为验证，已落地）

- **定位与注册**：`type: 'slider-verify'`，`isFormItem: true`，中文标题「滑块行为验证」（`SCHEMA_TYPE_DOCS` 与 `TYPE_CATALOGS['slider-verify']` 已登记，懒加载/全量注册双通道可用；`extras/form.ts` 注册并经 `pnpm registry:gen` 同步 `renderer-defs.ts`/`renderer-loaders.ts`）。它只是一个**存储验证票据值的普通表单项**，与登录/密码/任何后端协议无关。
- **请求与值契约**（全部 HTTP 走 `requestApi(env)`，绝不裸网络请求）：
  - `challengeApi`（默认 `get`，`autoAppend: false`）拉取挑战素材，业务 `data` 保存在组件内供参数映射引用；请求失败/非 `ok` 在状态区显示文本。
  - `verifyApi`（默认 `post`，`autoAppend: false`）提交验证。提交参数 `data` 由「作者在 `verifyApi.data` 声明的映射」与「`challengeParamMapping` 结果」合并（`challengeParamMapping` 经 core 纯函数 `buildSliderChallengeMapping` 求值：映射域合并公开数据域副本、`challengeApi` 业务 `data` 顶层字段、`challenge` 整体引用及当前偏移 `offsetX`；未声明 mapping 时默认 `{ offsetX }`）。
  - 验证成功（`result.ok && !result.skipped`）后按 `valueField` 点路径从业务 `result.data` 提取值（纯函数 `extractSliderVerifyValue`）；取到非空值后经 `useFieldValue().setValue(name, value)`（不传延迟 reason，立即落 Form store）写入表单，`required` 校验、`validate` 与提交 `api.data` 映射均按普通表单项工作。未声明 `valueField` 时：仅当业务 `data` 为非空字符串才取整串；否则**不猜测字段**，发 `type: 'renderer'` 配置诊断（`reportDiagnostic`）并按验证未通过处理。声明了 `valueField` 但取不到非空值同样发 `renderer` 诊断并按失败处理。
- **失败、`resetOnFail` 与代次防串扰**：业务失败（`!result.ok`）、请求异常或值提取失败均清空表单值、写非空文本失败原因，并按 `resetOnFail !== false`（默认 `true`）重置偏移为 `0` 并重新拉取挑战（`resetOnFail: false` 时不自动重拉挑战，保留当前失败状态供重试）。挑战刷新在失败后保留失败提示文本不立即被「待验证」冲掉；组件维护独立的 `verifySeq` / `challengeSeq` 代次与卸载 `disposed` 标志，**迟到旧响应（含 `skipped`）不会覆盖重置后的新状态**。
- **scoped `reload` 与表单项 API**：注册 `scopedApi`（`name`/`id` 同时匹配 `getComponentByName`/`getComponentById`），实现 `reload(extra)`（清空当前值、偏移归零、作废在途验证并重新拉取挑战）、`getData`/`setData`/`doAction`。通用动作 `{ actionType: 'reload', target: '<id或name>' }` 经 `scoped.reload` 直接触发。
- **键盘可达、禁用与非纯颜色状态**：手柄 `role="slider"`、`tabindex`（硬禁用时 `-1`）、`aria-label`/`aria-valuemin`/`aria-valuemax`/`aria-valuenow`/`aria-disabled` 齐全；方向键左右（上下同向）按 `step`（默认 `4` 像素）移动，`Home`/`End` 跳首尾，`Enter` 提交验证；另提供显式「验证」按钮，鼠标拖拽松手也提交验证（规则明确）。`locked`（`disabled`/`readOnly`/静态态/`success`/`verifying`）时禁用手势与键盘并给 `aria-disabled`。状态区固定 `role="status"` + `aria-live="polite"` 文本（待验证/挑战加载中/验证中/验证通过/具体失败或配置原因）与 `data-status` 属性，**不只靠颜色表达成功失败**。
- **皮肤与第三方边界**：组件无 `<style>` 块，默认皮肤集中在 `packages/vamis-ui/src/styles.css` 的 `.vamis-slider-verify*` 规则（全部 `var(--token)` 颜色、字号取 `--fontSizeBase`、无硬编码 hex、不生成图标 SVG 文件），过 `style-system.test.ts` 与 `package-boundary.test.ts`。**厂商第三方 SDK（行为验证服务商脚本等）不在 Vamis 包内内置**：宿主需自行封装符合 `value` + `change` 契约的小型组件并经 `registerRenderer({ type: '...', component, isFormItem: true })` 注册接入。
- **证据**：core `slider-verify-utils.test.ts`（纯函数与目录/皮肤守护 4 项）与 SDK `slider-verify-ui.test.ts`（6 项真实 Form 挂载：键盘+Enter 提取 `valueField` 并过 `required`/提交映射、`valueField` 缺省字符串/非字符串分流与配置诊断、`resetOnFail` 开/关对比、按钮 reload 动作与 `getComponentById().reload`、迟到旧验证响应代次丢弃、`disabled` 键盘拦截与 ARIA 属性）。

---

返回 [组件设计索引](../README.md)
