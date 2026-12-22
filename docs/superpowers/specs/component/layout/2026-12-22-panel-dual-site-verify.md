# Panel：逐章节双站核与收口

> 日期：2026-12-22 · 任务：`05｜Panel：逐章节双站核并收口（依赖 themeCss）`（`t-mxuknk5s-wc0s0f`）
> 基准：Amis **6.13.0**（`../amis` / `../amis-r` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/panel`）
> Vamis：`http://127.0.0.1:5173/components/panel`
> 前置：全局 `themeCss` / `wrapperCustomStyle` 管道任务 `t-mxukn6u2-hrcc48`（in_review，提交 `d7217708`）

## 1. 契约核对（Amis 文档 + 源码）

对照 `../amis/docs/zh-CN/components/panel.md`、`../amis/packages/amis/src/renderers/Panel.tsx`、`../amis/packages/amis-ui/scss/components/_panel.scss`、`../amis/packages/amis-ui/scss/_components.scss`（`--Panel-*`）、`base/_normalize.scss`（`svg.icon`）与 `packages/amis-core/src/index.tsx`（`mobileUI`）。

| 章节 / 契约 | Amis 6.13.0 行为（源码） | Vamis 落点 |
|---|---|---|
| 基本用法 | `title` / `body`；展开时**始终**渲染 `Panel-body`（无 body schema 也有空盒） | `.vamis-panel-body` 同样始终渲染；空 body 高度 24px 与 Amis 一致 |
| 底部配置按钮 | `actions` 数组按 `action.type \|\| 'button'` 渲染；`Panel-btnToolbar` + `actionsClassName \|\| 'Panel-footer'`；按钮间距 `--Panel-footerButtonMarginLeft` | `panelActions` 归一并补 `type: 'button'`；动作按钮间距 8px 全加，与 Amis 一致 |
| 固定底部 | `affixFooter` truthy → footerWrap 加 `Panel-fixedBottom`（sticky / bottom / z-index / 白底 token） | `panelAffixFooter` truthy；`[data-vamis-panel-footer-wrap][data-affix]` sticky + `--affix-offset-bottom` + `--z-sticky` + `--card` |
| 色档 | `className \|\| 'Panel--default'`；`Panel--primary/success/info/warning/danger`：根边线、`> .Panel-heading` 背景 / 白字（`--white` = `neutral-text-11`）/ badge 反色 | `panelThemeClass` 把色档拷到内层 `[data-vamis-panel]`；`> .vamis-panel-heading` 同语义；标题文字走 `neutral-text-11` |
| 属性表：区域类名 | `headerClassName \|\| 'Panel-heading'`、`bodyClassName \|\| 'Panel-body'`、`footerClassName \|\| 'Panel-footer'`、`actionsClassName \|\| 'Panel-footer'`；作者给类名则替换默认皮肤类 | 默认 `.vamis-panel-heading` / `.vamis-panel-body` / `.vamis-panel-footer`；作者 `*ClassName` 为空才挂默认类 |
| 控制区类名（源码有、文档表未列） | `headerControlClassName` / `headerTitleControlClassName` / `bodyControlClassName` / `actionsControlClassName`；actions 控制类同时落 actions 与 footer | 已接；同挂点 |
| `header` / `title` | `header ? ... : title ? ...`；`header` 优先，title 不渲染；`header` 分支不加 `is-collapsible`；空数组 truthy、`0` / `''` / `false` 不渲染 | `panelHeader` / `panelTitle` truthy 判定；heading 仅 title 分支加 `is-collapsible` |
| `collapsible`（源码有、文档表未列） | 标题栏右侧 `Panel-arrow-wrap` + Icon `down-arrow-bold`（`Panel-arrow` rotate 180 / collapsed rotate 0）；折叠隐藏 body 与 footerWrap | `[data-vamis-panel-arrow-wrap]` + `VamisIcon down-arrow-bold`；`data-collapsed`；SVG inline / baseline / `top: 0.125em` 对齐 `svg.icon` |
| `footer` | `footer && footerDoms.push(...)`：空数组也渲染 footer div | `panelFooterPresent` 真值判定；`footer: []` 生成空 footer 节点 |
| `subFormMode` / `subFormHorizontal` | 传给 body 子项的 `formMode` / `formHorizontal`（`subFormMode \|\| formMode`） | `FormLayoutKey` + `provideForm` 局部覆盖 Panel 子树，独立 Panel / Form 内都生效 |
| `themeCss` / `wrapperCustomStyle` | `CustomStyle` classNames：`baseControlClassName`、`bodyControlClassName`、`headerControlClassName`（权重后缀 `.Panel-heading`）、`titleControlClassName`、`footerControlClassName`；wrapper 挂根 | 共享 CustomStyle 管道（2026-12-20）；权重后缀改挂真实默认类 `.vamis-panel-heading` |
| 移动端 `mobileUI` | `props.mobileUI = env.isMobile()`（`matchMedia(max-width: 768px)`，`useMobileUI !== false`）；Panel 构造时 `mobileUI && collapsible` 初始收起 | schema `mobileUI` > `env.mobileUI`；初始 `collapsed = mobileUI && collapsible` |
| 移动端 Form 面板 | `_panel.scss` `.Panel--form`（无边框 / 阴影、负 margin、标题 16、footer flex 拉伸） | 既有 Form chrome `--panel-*` token（沿用 2026-12-03 核对） |

### 本次修复的真实差异

1. **无 body 不画空盒**：旧 `v-if="showBody"` 与 Amis 的始终渲染 `Panel-body` 不符 → 去掉 `showBody` 门槛，`panelShowBody` 不再参与渲染。
2. **真假值边界**：`panelHeader` / `panelTitle` 原用 `== null` / `=== false` / `=== ''`，改为 Amis JSX truthy（空数组 header / footer 渲染，`0` 不渲染）；新增 `panelFooterPresent`；`panelAffixFooter` 改为 truthy。
3. **默认类替换语义**：旧样式把 padding / 背景 / 边框挂在 `data-vamis-panel-heading/body/footer` 属性上，作者写 `headerClassName` 后仍保留默认皮肤（Amis 会替换）；改为默认类 `.vamis-panel-heading/body/footer`，仅作者未写类时挂上。footer / actions 各自 `defaultXClass`，custom 时不再补默认类。
4. **色档选择器**：旧规则把色档同时写在外层 `.vamis-node.Panel--*` 后代与 `[data-vamis-panel]`；按 `_panel.scss` 只对色档根及 `> .vamis-panel-heading` 着色（Amis footer 在 footerWrap 内，不命中 `> .Panel-footer`）；标题反色走 `neutral-text-11`（Amis `--white` alias）。
5. **折叠箭头**：旧 button + VamisIcon 渲染为按钮盒，尺寸 / 行盒与 Amis 不符（38 vs 35 高）。改为 span wrap + inline SVG，`display:inline; vertical-align:baseline; position:relative; top:0.125em; height:var(--fontSizeBase)`，折叠标题栏 / 标题 / 箭头高度与 Amis 一致（桌面 38 / 21 / 21）。
6. **header + collapsible**：`is-collapsible` 只在 title 分支挂（与 Amis 一致）。
7. **footer 按钮间距**：补 `[data-vamis-panel-footer] > .vamis-node + .vamis-node [data-slot='button']` 8px 左边距（对应 Amis `.Panel-footer .Button + .Button`；actions 区已由 `[data-vamis-panel-actions] [data-slot='button']` 全加）。
8. **独立 Panel 子表单**：新增 `FormLayout` injection（`formContext.ts`），Panel / FieldSet / ColumnFormScope / FormItem / Group 接入；独立 Panel 无祖先 Form 也把 `subFormMode` / `subFormHorizontal` 传给子项；补 `.vamis-panel-body > .vamis-node:last-child > .vamis-form-item { margin-bottom: 0 }`（对齐 Amis `.Form-item:last-child`）。
9. **主题 / 阴影**：补 `--panel-shadow: 0 1px 2px 0 rgba(0,0,0,.05)` 与根 `box-shadow`（Amis `--Panel-shadow`）。
10. **测试快照**：`custom-style-ui.test.ts` 的 header 权重后缀断言更新为 `.vamis-panel-heading`（与实现一致）。

## 2. 实现改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/panel.ts` | truthy 判定；新增 `panelFooterPresent`；`panelAffixFooter` truthy |
| `packages/vamis/src/renderers/Panel.vue` | 始终渲染 body；默认皮肤类替换；仅 title 分支 `is-collapsible`；箭头 span + inline VamisIcon；`mobileUI` 初始收起；`footerPresent`；`FormLayout` 提供 |
| `packages/vamis/src/formContext.ts` | `FormLayout` / `FormLayoutKey` / `provideFormLayout` / `useFormLayout` |
| `packages/vamis/src/renderers/FormItem.vue` | layout / horizontal 读 `useFormLayout()` 优先于 `useForm()` |
| `packages/vamis/src/renderers/ColumnFormScope.vue` | 列级 `mode` / `horizontal` 同时覆盖 Form 与 FormLayout |
| `packages/vamis/src/renderers/form/FieldSet.vue` / `Group.vue` | 局部 `mode` 兼容 FormLayout；Group 子项 mode 回落 |
| `packages/vamis-ui/src/styles.css` | 默认皮肤类 `.vamis-panel-heading/body/footer`；色档选择器；`--panel-shadow`；箭头 inline/baseline/relative top；footer 按钮间距；Panel 末项 FormItem 去底边距 |
| `packages/vamis-core/__tests__/panel.test.ts` | +6 条（truthy / footerPresent / affixFooter） |
| `packages/vamis-sdk/__tests__/panel-ui.test.ts` | +6 条（独立子表单 / body 盒 / 类名替换 / footer 真值 / header+collapsible / mobileUI 初始收起） |
| `packages/vamis-sdk/__tests__/custom-style-ui.test.ts` | header 权重后缀断言改为 `.vamis-panel-heading` |
| `website/src/components/panel.md` | 80% banner；底部按钮 / 固定底部活示例补 dialog 动作对齐 Amis；新增控制区类名、子表单模式、折叠面板、自定义皮肤（themeCss+wrapperCustomStyle）活示例；属性表补 `footerWrapClassName` / `headerTitleControlClassName` / `collapsible` / `themeCss` / `wrapperCustomStyle`；差异节更新 |
| `docs/design/component/layout/panel.md` | 状态 80%；契约 / 样式 / 差异 / 验收同步 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | Panel 80%；汇总 ≥80 72；优先级行、最近核对同步 |
| `CONTEXT.md` | 最近交付 + 后续计划 + 汇总 / 测试数 |
| `docs/superpowers/specs/2026-10-24-sdk-compare-report.md` | `pnpm compare --page panel`（桌面 / 移动 8/8）自动更新 |
| `docs/superpowers/specs/component/layout/2026-12-22-panel-dual-site-verify.md` | 本验证规格 |

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿：**1930** 条（formula 185 + core **1137** + editor 8 + sdk **600**）。本轮 Panel 相关：core `panel.test.ts` 12 条（+6）、SDK `panel-ui.test.ts` 10 条（+6）、SDK `custom-style-ui.test.ts` 12 条；日志 `.gstack/panel-verify-2026-12-22/pnpm-test.log`。
- `pnpm sdk:build` 成功（含 `compare-cases.js` 2265 → **2274** 用例，新增 5 个 Panel 活示例）。
- `pnpm compare --page panel`（桌面 1100×800）：**8/8，fail 0，P0 0**；`pnpm compare --page panel --mobile`：**8/8，fail 0，P0 0**（日志 `.gstack/.../compare-panel*.log`）。自动报告对 `src-components-panel-7` 记录一条 font 探针 finding（themeCss 标题 16px / 行高 24px；真实双站同 schema 注入实测两边 title 18px 等目标值相等，见 §4），`pass:true`、不计失败。
- 真实双站浏览器：见 §4；SDK harness 补充：`.gstack/.../sdk-collapsible.json`（桌面 85/85、折叠 40/40、箭头 y 23.75 两边相等；默认折叠态因 `env.mobileUI` API 差异见 §5）、`sdk-mobileui-parity.json`（600px 视口两边初始均收起：宽 732、body/footer 都不渲染；高 Amis 43 / Vamis 40 来自移动字号 token 差；1200px 桌面 Vamis 预览 env.mobileUI 省略时两者均展开）。

## 4. 真实双站浏览器核对（强制证据）

**工具**：Playwright Chromium headless。
- 站点：Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/panel`（`../amis-r` dev，commit `43a33ee06`）vs Vamis 文档站 `http://127.0.0.1:5173/components/panel`。
- 桌面：viewport 1350×1000。移动：各站自带移动预览——Amis `localStorage amis-viewMode=mobile` 后 `examples/mobile.html` iframe（375×500，内容宽 365×333 面板），Vamis `localStorage vamis-doc-viewport=mobile` 后 `preview-frame.html` iframe（375×812，面板宽 311）；两站移动 iframe 内均打开真实 Panel 页示例。
- 主题：Amis `localStorage amis-theme=dark`（dark 前缀）/ `cxd`（浅色）；Vamis `vamis-theme=dark`（`html.dark`）/ `light`。两种模式 × 浅 / 深 = **4 组**。
- 场景（同页、同 schema、同数据、同状态）：
  - 文档原生示例 0–2：基本用法、底部配置按钮、固定底部（两站同一段文档 schema）。
  - 注入同一 schema 到各站第 1 个示例（Amis「编辑代码」Monaco / Vamis「编辑 Schema → JSON」Monaco，都包为 `{type:'page', body:schema}`）：色档 `Panel--primary` + actions/footer、自定义区域类与控制区类名（`my-head/my-body/my-footer/my-actions/my-wrap` + 4 个控制类）、子表单模式（`form` 内 Panel `subFormMode:horizontal` / `subFormHorizontal:{left:4,right:8}`）、`themeCss` + `wrapperCustomStyle`（注：Amis `formatCustomStyle` 对 `root` 属性原样输出，圆角必须写 kebab `border-radius`，示例与验证均用 `border-radius: 8px`）、`collapsible`（点击箭头折叠 / 再展开）。
- 采集：每个角色（root / heading / title / arrowWrap / arrowIcon / body / footerWrap / actions / footer / buttons / formItems+label）的 bounding box（相对面板根）与 62 项计算样式（盒模型、间距、边框、圆角、阴影、字体、颜色、定位、transform / transition 等）；展开 + 折叠两态。
- 覆盖：4 组 × 2 站 × 8 场景 + 4 组 × 2 站 × 1 折叠点击态 = **72 次运行**；成对比较 **36 对**（desktop light/dark 各 9 对，mobile light/dark 各 9 对）。

**结果（`.gstack/panel-verify-2026-12-22/site-compare.out` / `site-compare-report.json`）**：
- 16/16 场景断言通过（区域类替换 / 控制类挂点 / themeCss 目标相等 / themeCss 实际生效 / footer 清空 / 折叠态等）。
- **UNEXPLAINED = 0**；全部差异已按源码归入 §5 的七类（desktop light 227 条、desktop dark 338、mobile light 324、mobile dark 410；绝大多数是零宽边框的 Tailwind preflight 计算值）。
- 实测一致要点：
  - 基本 / 底部按钮 / 固定底部：桌面 Panel 高 82 / 131 / 131，浅 / 深一致；标题 35 / 35 / 35；按钮高 32；actions 内按钮 8px 左距、footer 内第二按钮 8px（`button[1].rect.x` 差恰为宿主宽度差）。
  - 色档：浅色 `Panel--primary` 根边线 / 标题底色 `rgb(36,104,242)`、标题白字、浅色标题文字 `rgb(48,53,64)` 与 Amis 一致（350 项深色色值走 §5 全局 token）。
  - 区域类 / 控制类：两站 custom 类均替换默认类；heading / body / actions / footer padding 均为 0；`footerWrapClassName` 同时落两站 footerWrap。
  - themeCss / wrapperCustomStyle：浅 / 深 × 桌面 / 移动目标值全等——根背景 `rgb(250,251,252)`、根边线 `rgb(10,120,60)` 2px、圆角 8px、heading 底 `rgb(240,230,220)`、title 色 `rgb(120,40,20)` / 18px、body padding-top 20px、footerWrap 底 `rgb(230,240,250)`。
  - 子表单：Form 内 Panel 水平项，label / value 宽度按 4/12 比例，label padding-top 5.5px；桌面 Panel 高 93 两边一致。
  - 折叠：桌面展开 root 85 / heading 38 / title 21 / arrowWrap 21 / arrow svg y 11.75（两边）；折叠 root 40、body 与 footerWrap 不渲染、箭头回到 `matrix(1,0,0,1)`；深色同上。
  - 375px：各站移动 iframe 内结构与状态一致；移动字号差（§5）以外无新增差异。

**证据路径（`.gstack/` 已 gitignore，不入库）**：`.gstack/panel-verify-2026-12-22/`
- `site-verify.mjs`（采集）、`site-compare.mjs`（分类对比 + 断言）、`site-compare.out`、`site-compare-report.json`、`site-raw.json`
- `metrics/` 8 份逐站逐配置 JSON（`desktop-light-amis.json` 等）
- `shots/` **72** 张截图（桌面 element 截图：`desktop-light-amis-docs-basic.png` 等；移动 iframe 截图：`mobile-light-vamis-inject-theme-css.png` 等；含 `inject-collapsible-collapsed`）
- `pnpm-test.log`、`compare-panel.log`、`compare-panel-mobile.log`、`sdk-collapsible.json`、`sdk-mobileui-parity.json`

## 5. 与 Amis 的差异表（实测，均有源码依据）

| # | 项 | Amis 6.13.0 计算值 / 行为 | Vamis | 源码依据 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | 深色全局面 / 边线 / 文字 token | 根底 `rgb(7,13,20)`、根边线 `rgb(92,96,102)`、heading 底 `rgb(21,28,38)`、heading / title 字 `rgb(242,243,245)`、根 / body 字 `rgb(255,255,255)` | 根底 `rgb(24,34,48)`、根边线 `rgb(70,83,106)`、heading 底 `rgb(51,65,85)`（Vamis dark `--panel-heading-bg: fill-9`）、heading / title 字 `rgb(237,241,247)`、根 / body 字 `rgb(247,248,250)` | Amis `themes/_dark-variables.scss` / `_components.scss` `--Panel-*`；Vamis `themes.css` dark 档 + `styles.css` dark `--panel-heading-bg`（既有全局深色重调） | 不改；全局主题决定，组件只走 token |
| 2 | 深色 `--primary` | dark `rgb(22,119,255)` | `rgb(36,104,242)`（深浅保留同一 brand-5） | Amis dark-variables；Vamis `themes.css`（既有全局策略） | 不改 |
| 3 | 深色 Button 皮肤 | 底 `rgb(7,13,20)`、边线 `rgb(92,96,102)` | 底 `rgb(24,34,48)`、边线 `rgb(70,83,106)` | Button 组件 / 全局 token；非 Panel | 不改 |
| 4 | 375px 全局字号 / 行高 | `16px / 24px`（Amis `@media (max-width:767px) :root --fontSizeBase: lg`）；标题 h3 高 24、arrowWrap 24、arrow svg 16 | `14px / 21px`（`.vamis-root` 固定 14）；标题 21、arrowWrap 21、svg 14（1em） | Amis cxd 响应式 token；Vamis 既有 `themes.css` / `.vamis-root` | 不改；记录；Panel 高度差 3 / 6px、y 偏移均来自此行 |
| 5 | 375px 箭头 `top` / `bottom` | `0.125em` = 2px（svg top 13） | `0.125em` = 1.75px（svg top 11.75） | 同上移动字号 + `base/_normalize.scss svg.icon` | 不改；随字号 token |
| 6 | Button 默认皮肤 | padding 4px 上下、`box-shadow: 0 0 0 0 transparent`、gap normal、transition 0.2s ease-in-out、vertical-align middle | padding 0、box-shadow none、gap 4px、transition 0.15s cubic-bezier、vertical-align baseline | Amis `_button.scss` vs Vamis Button 原语（既有组件差异，非 Panel；高 32、间距 / 位置一致） | 记录；Panel 槽位与间距已对齐 |
| 7 | 零宽边框 / outline 计算样式 | `border-*-style: none`、颜色为当前文字色 / 透明 | Tailwind preflight 给所有元素 `border-style: solid; border-color: var(--border)`；`border-width: 0` 不绘制 | Tailwind preflight；两边 width 均 0（`border*Width: 0px`） | 不改；无可见差异 |
| 8 | 子表单 FormItem 实现 | `display:flex; align-items:normal`；label block / 撑满 32 高；水平 label `Form-itemColumn--4` | `display:flex/grid; align-items:flex-start`；label `flex` 高 26.5（文本位置 / padding-top 5.5 相同）；grid 共享比例；末项 margin 0 已补 | Amis `_form.scss` vs Vamis FormItem 既有布局实现 | 记录；视觉布局一致 |
| 9 | 桌面宿主宽度 | 预览内根宽 **764** | 预览内根宽 **762**（Vamis 预览边框 1px×2） | 两站文档页宿主壳（非组件） | 记录；两站预览容器同 788 |
| 10 | 移动宿主宽度 | Amis `mobile.html` iframe 内容宽 365，Panel 333 | Vamis `preview-frame.html` 375，Page 左右 32，Panel 311 | 两站官方预览壳 padding（@CONTEXT 已记：Page 12 vs 移动 16/32） | 记录；不据此改组件 |
| 11 | 文档站「固定底部」示例 | Amis 文档 `Play.jsx` 的 `renderPreview()` 固定传 `affixHeader:false, affixFooter:false`，覆盖 schema 的 `affixFooter:true` → 实拍 footerWrap `position: static` | Vamis 文档按 schema 生效：`position: sticky; bottom: 0; z-index: 900; background: var(--card)` | `../amis-r/examples/components/Play.jsx` renderPreview 传 props；Amis Panel.tsx 本身 `affixFooter ? 'Panel-fixedBottom'` | 记录为宿主差异；SDK harness 同 schema 两边均 sticky（bottom 0 / z 900 / 浅底白、深底各自 token） |
| 12 | 文档站移动端折叠初始态 | Amis 移动 iframe 先挂载基础 Panel，再经 postMessage 换成 collapsible schema，React 更新不重跑 Panel 构造器 → 实拍保持展开；在全新挂载（600px 视口 SDK）时 `env.isMobile()` true → 初始收起 | Vamis 共享移动 iframe 在示例滚入后按新 schema 首次挂载，`env.mobileUI: true` → 初始收起 | Amis `index.tsx` L395 `props.mobileUI = env.isMobile()` + Panel 构造器；Vamis `preview-frame.html` / `PreviewFrame.vue` env `mobileUI:true` | 记录为宿主状态差；按同状态对齐（展开 / 折叠）后几何 / 样式 / transform 全等；SDK 600px 两边初始均收起、`sdk-mobileui-parity.json` |
| 13 | `className` 落点 | `className` 直接落 Panel 根并替换 `Panel--default` | 作者 `className` 落 `.vamis-node` 包装；仅 `Panel--*` 色档拷到内层根（普通工具类在包装层，视觉间距仍围绕面板） | 全仓 SchemaRenderer 架构（`vamis-node` 包装层） | 记录；`Panel--*` 已对齐 |
| 14 | `wrapperCustomStyle.root` 属性名 | `formatCustomStyle` 原样输出键，不转 camelCase：写 `borderRadius` 不生效，须写 `border-radius` | 同 Amis（共享管道逐行对齐） | Amis `style-helper.ts` `formatCustomStyle` | 对齐；example 已用 `border-radius` |
| 15 | 独立表单控件 `value` | 直接放 Panel 的 `input-text`（无 Form）按 schema `value` 显示、`named=false` | 同位置 Vamis 控件不写值、`named=true`（表单域绑定需 Form） | Amis FormItem vs Vamis Form 域实现（既有；`compare --page panel` 验证子表单示例包 `form` 后 8/8 通过） | 文档子表单示例包 `form`（`wrapWithPanel:false`），SDK 测试另覆盖独立 Panel 布局 |

## 6. 剩余缺口 / 后续

- Panel **无未接 schema 字段**；上表 1–5、7–10、13、15 为全局主题 / 宿主预览 / Button / FormItem 既有差异，均已附源码依据，不构成 Panel 字段缺口。
- 若要推进 Panel 100%：需跨组件统一深色色阶 / Button 默认皮肤 / 移动字号 token（另开全局任务），不在本卡范围。
- `pnpm compare --page panel` 与真实站点证据均已绿；Panel 百分比 76% → **80%**（≥80 共 72）。下一刀按看板推进下一项（Table 剩余 `quickSaveApi` / `persistKey` 等）。

## 7. 复跑方式

```bash
# 需先起 Amis 文档站 8888（../amis-r npm start / vite）与 Vamis 5173（pnpm dev）
pnpm sdk:build
pnpm typecheck
pnpm test
pnpm compare --page panel
pnpm compare --page panel --mobile
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" \
  node .gstack/panel-verify-2026-12-22/site-verify.mjs
node .gstack/panel-verify-2026-12-22/site-compare.mjs
```
