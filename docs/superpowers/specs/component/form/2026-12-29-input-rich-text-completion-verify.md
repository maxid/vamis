# InputRichText 完成验证（2026-12-29）

> 组件：`input-rich-text`（#77 / #113，canonical input-rich-text）
> 状态：**进行中 80%**（25% → 80%）
> 依据：Amis 6.13.0 `InputRichText.tsx`（464 行）+ `amis-ui/Tinymce.tsx` / `RichText.tsx`；文档 `../amis/docs/zh-CN/components/form/input-rich-text.md`（6 示例）
> 证据：`.gstack/input-rich-text-completion-verify-2026-12-29/`（`report.json`、`verify.mjs`、双站浅/深/移动截图、compare/门禁日志）

## 1. 目标与范围

- 将 `input-rich-text` 从「多行 Textarea 精简实现」（25%，非目标占位）推进到真实富文本编辑器 80%：与 Amis 同源依赖 `tinymce` + `froala-editor`，补齐 vendor/配置/工具栏/上传/base64/change 事件/静态展示/禁用与错误态。
- 不改写 schema 字段名；新增可消费属性进入契约，Amis 文档遗留但源码未消费的 `saveAsUbb` 保持 NON_PROPERTY 原值透传。
- 每个 vendor 独立动态 chunk + CSS，不进入首屏；不直接 fetch，上传走 `env.fetcher`/`requestApi`。

## 2. 实现

| 项 | 内容 |
|---|---|
| 依赖 | `packages/vamis` 新增 `tinymce@6.8.6`、`froala-editor@3.1.1`（与 Amis 6.13 lock 同版本；`pnpm-lock.yaml` 同步） |
| Vendor 加载 | `rich-text-editor.ts`（137 行）：默认 buttons/plugins/toolbar/menu/content_style 与 `createRichTextEditor` 动态分派；`rich-text-tinymce.ts`（198 行）静态引入 tinymce core/icons/silver/dom/24 plugins/help keynav + `skin.min.css`（仅动态 chunk）+ 中文词典 `rich-text-tinymce-zh.ts`（176 行）；`rich-text-froala.ts`（170 行）引入核心 + 30 插件 + zh_cn + pkgd/editor CSS，设置自定义 VIDEO_PROVIDERS |
| 组件 | `InputRichText.vue`（455 行）：value/name/formItemStatic、vendor（`froala`/`tinymce`，缺省按 `env.richTextToken` 选）、placeholder（`placeholder.enter` 翻译）、borderMode/readOnly/disabled、options/buttons、receiver/videoReceiver/fileReceiver API 解析（normalizeApi + dataMapping）、上传 `uploadFile`（File 包装、receiver/媒体/文件 fallback、空 URL FileReader base64、requestApi form-data、链接/嵌套 data 读取、失败抛错）、change 事件（value payload + name，`preventDefault` 阻写）、编辑器重建/销毁（configKey 依赖 locale/placeholder/options/buttons/disabled/fileField/vendor/token）、值同步 `setContent`、loading 遮罩、`loadFailed` 错误态、静态 HTML 过滤展示 |
| 配置细节 | TinyMCE：默认 24 插件、默认 toolbar/menu/quickbars/paste_data_images/content_style、`skin:false`/`content_css:false`/`branding:false`/`promotion:false`、zh_CN 词典、`images_upload_handler`、`file_picker_callback`、options 覆盖、非 standards mode 抛错转错误态；Froala：默认 imageAllowedTypes/imageDefaultAlign/imageEditButtons/key/attribution:false、imageUploadURL/Params + videoUploadURL/Params（from: rich-text）、language zh_cn、buttons→toolbarButtons、initialized/contentChanged/focus/blur、disabled 调 `edit.off()` |
| 安全 | `rich-text-html.ts`（45 行）`sanitizeRichHtml`：静态展示移除 script/style/iframe/object/embed/link/meta/base/form、`on*`、`srcdoc`、`javascript:` URL（有 DOMParser 时及正则回退） |
| 契约 | `INPUT_RICH_TEXT_PROPERTIES` 37→**46**（FormItem 36 + value/vendor/receiver/videoReceiver/fileReceiver/fileField/borderMode/options/buttons/readOnly；auto 32/custom 14）；events 3→**4**（change + 3 宿主鼠标；change dataSchema value 无 nativeEvent）；styles 显式 []；locale 71→**91** 键/语言（+groups/属性/options/event/data/runtime loadFailed/uploadFailed，去旧 placeholder/hint）；`saveAsUbb`、`options.*` 入 NON_PROPERTY；编辑器 `buildInputRichTextPanel` 新增 Editor/Upload 分组（vendor/borderMode/fileField/options JSON/buttons JSON + receiver/videoReceiver/fileReceiver api-config-control） |
| Playground | 新增 `playground/src/tinymce-example-plugin.ts`（注册 `example` 插件对齐 Amis Play.jsx）；`SchemaPreview.vue` / `PreviewFrame.vue` / `PlaygroundView.vue` 注入 `env.loadTinymcePlugin`，文档插件示例无 404 |
| 文档 | `website/src/components/form/input-rich-text.md` 更新 80% 说明、属性/事件表与差异；设计文档 `docs/design/component/form/input-rich-text.md` 重写 |
| compare | `embed-case.html`：FormItem data-name 分支纳入 `input-rich-text`；值读取优先 formData 返回 schemaValue |

## 3. 验证

### 3.1 双站桌面 / 交互 / 深色 / 375 移动（Chromium）

脚本：`.gstack/input-rich-text-completion-verify-2026-12-29/verify.mjs`；报告 `report.json`。

- **Vamis 桌面浅色 6 示例**：全部渲染、0 pageerror、0 console error。
  - 外框：基础/图片上传/base64 200 高 × 736 宽（Amis SDK 注入 200×746，仅宿主宽度）；自定义 options（height 200/menubar:false）202/tox 200；plugin debug 202/tox 200；Froala 240.6 / fr-box 238.6。TinyMCE tox 高 163（与 Amis 163 一致），menubar 39 / toolbar 39 / status 25 一致；外框 border 1px rgb(232,233,235)、radius 0、透明底与 Amis 一致。
  - TinyMCE 默认工具栏/中文界面：文件/编辑/视图/插入/格式/工具/表格/帮助、撤销/重做/正文/粗体/斜体等；Froala 图标工具栏与占位「请输入」；0 水印可见（attribution:false）。
- **交互（真实 Vamis 文档示例）**：
  - 基础：在 TinyMCE iframe 输入 `hello vamis`，点击提交 POST `/api/mock2/form/saveForm` body `{"rich":"<p>hello vamis</p>"}`。
  - 图片上传示例：调用当前编辑器真实 `images_upload_handler`（Blob probe.png），返回 mock receiver link `/vamis/static/logo_c812f54.png`。
  - tinymce 自定义配置：`.tox-menubar` 数量 0，tox 高 200，toolbar 仅 `undo redo | formatselect | bold italic backcolor | ... | removeformat | help` 对应按钮。
  - base64 示例（receiver=""）：handler 返回 `data:image/png;base64,...`，不请求上传接口。
  - 扩充插件示例：TinyMCE 工具栏存在 `My button`；点击打开 `Example plugin` 对话框（1 input）；输入 `demo` 保存后编辑器内容为 `Title: demo`，无 404/console error。
  - Froala 示例：`.fr-element` 输入 `froala work`，点击提交 POST body `{"rich":"<p>froala work</p>"}`。
- **Amis 桌面浅色**：使用本地 Amis 页 origin 注入 Amis 6.13.0 SDK（unpkg sdk.js/sdk.css），对同一 6 个 schema 逐例渲染并截图 `amis-light-ex*.png`：0 pageerror/0 console error；外框/tox/fr 高度与 Vamis 对齐（200/202/240.6；tox 163/200；fr 238.6）。
- **深色**：Vamis 6 例 0 pageerror/0 console error，外框透明底、边框 `rgb(70,83,106)`（全局 `--input`），TinyMCE/Froala 内部保持浅色皮肤同 Amis；Amis docs 深色基础例 0 error，外框透明底、边框 `rgb(92,96,102)`（全局 token 差异）。
- **375 移动**：Vamis 文档移动 iframe 6 例全部渲染、`scrollW=375` 无横向溢出：TinyMCE 外框 223.9 宽 × 204 高（例 2 自定义 311 宽 × 202 高），tox scrollWidth=222（不撑破）；Froala 外框 223.9 × 384.6（工具栏换行）fr scrollWidth=222；Amis 移动文档 iframe 仅基础例（外框 239.8×204、tox 237.8×202、scrollW=365）。

### 3.2 SDK compare

```text
pnpm sdk:build
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page input-rich-text          # 6/6 pass 0 fail 0 P0
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page input-rich-text --mobile # 6/6 pass 0 fail 0 P0
```

- 报告 0 全局/样式 helper/组件差异；6 例 tree 探针全部通过。

### 3.3 自动化 / 门禁

- `pnpm typecheck`：**0**。
- SDK：`input-rich-text-ui.test.ts` 5 条 + `b-editor-runtime-contract.test.ts` 3 条 + `b-editor-runtime-i18n.test.ts` 3 条 → **11/11**（mock editor 覆盖 loading、默认/环境 token/强制 vendor、change/preventDefault/外部值同步、配置重建/边框/readOnly/静态 XSS 过滤、上传 API 映射/回退/base64/失败、loadFailed 双语与卸载销毁；runtime 测试验证真实 change payload、宿主鼠标事件一次、占位与 loadFailed 宿主覆盖/根 translate）。
- 编辑器：`src/b-editor` 6 文件 **14/14**（contracts 46 属性 4 事件、writeback 全字段、pure locales 91 键、roundtrip 46 属性/4 事件）。
- core 相关：`style-system.test.ts` + `form-extra.test.ts` + `form-item.test.ts` **86/86**（样式守卫通过，含 `.fr-popup`/富文本外框无 hex 与字号标尺）。
- `pnpm contract:plan` + `pnpm contract:plan:check`：通过；found canonical 152、内建专用面板 162、属性/样式/事件 **4882 / 54 / 672**、运行时挂载待核 0；计划内 B-Editor 描述同步（132P/96 auto/36 custom/16E、InputRichText 46P/4E/91 键）。
- `node scripts/editor-i18n-guard.mjs`：0。
- `pnpm sdk:build`：通过（`rich-text-tinymce` 2,232.68 kB / gzip 561.27 kB；`rich-text-froala` 719.59 kB / gzip 174.69 kB，均独立动态 chunk，不进首屏）。

## 4. 剩余差异（可数）

1. Amis 文档页只渲染首个 playground；Vamis 文档渲染全部 6 个活示例（交互均已验证）。
2. TinyMCE 中文词典：Vamis 补全「按 ⌥0 获取帮助」等常用文案，`Paragraph` 译「正文」而 Amis 词典为「段落」；Amis 部分菜单/提示为英文残留。
3. TinyMCE oxide skin 与 Froala CSS 随动态 chunk 加载（Amis 全局 SCSS `_thirds`）；首屏无编辑器 CSS/JS。
4. 深色外框边框色跟随 Vamis 全局 `--input`（rgb(70,83,106)）vs Amis `rgb(92,96,102)`；内部浅色皮肤一致。
5. Froala 去水印需宿主提供合法 `env.richTextToken`（`attribution:false`/`key` 已透传，判断同 Amis）；`key` 为空仍遵循 Froala 许可。
6. `saveAsUbb`：Amis 6.13 文档属性表列出但源码未消费，Vamis 不进入契约、原值透传。
7. `themeCss`/`wrapperCustomStyle` 未接（styles=[]）。
8. `editorClass` 未暴露/未透传（Amis FormControlProps 内部字段，文档未列）。
9. 非 standards mode 文档下 TinyMCE 入口显示本地化 `loadFailed`，不抛控制台异常（相对 Amis 更收敛）。
10. Amis 文档 page 移动 iframe 只有基础示例；其余 5 例移动由 Vamis 文档 + compare mobile 覆盖。

## 5. 结论

`input-rich-text` 以真实 TinyMCE 6.8.6 / Froala 3.1.1 动态接入达到 **80%**：6 个文档示例桌面双站逐章（含真实输入/提交、receiver 上传、base64、插件示例、Froala 输入提交）、深色 0 error、375 移动无溢出、compare 桌面/移动 6/6、契约 46 属性/4 事件/91 键 locale、编辑器面板/测试与文档同步；剩余为上述可数差异，不虚标 100%。至此侧栏 155 项全部 ≥80%，剩余 <80 组件为 0。
