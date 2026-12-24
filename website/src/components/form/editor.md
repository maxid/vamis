---
title: Editor 代码编辑器
outline: deep
---

# Editor 代码编辑器

::: info 实现进度 85% · 进行中
主路径已接 Monaco：语言 / 表单项 `value` 回填 / `options` / `disabled` / `size`（高度，含 `full`）/ `allowFullscreen` / `hideButtons` / `intellisense: schema`（`registerRenderer` 自述即感知；按组件树定位 type，同名属性/事件/动作不再串文档）。文档「编辑 Schema」只消费该能力。`editorDidMount(editor, monaco)` 已接：函数值直接调用，字符串函数体仅在 `env.trusted: true` 时编译；返回的清理函数在卸载或重建时调用一次。D7 组件动作 `clear` / `reset` / `focus` / `setValue` 已接（共享 RendererApi + 统一动作入口）。
:::

用于代码编辑。富文本请用 [RichText](/components/form/input-rich-text)。只读高亮请用 [Code](/components/code)。对齐 Amis 同名 schema；YAML 与 JSON 同等有效。属于侧栏分类 **数据输入**。

## 基本用法

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: editor
    name: editor
    label: 编辑器
    value: |
      function hello() {
        console.log('hello world')
      }
```

## 占位

无值时 `placeholder` 画在内容区第一行，字体 / 行高跟行号对齐；不是语法高亮，也不是页面浮层的 `text-sm`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: editor
    name: editor
    label: 编辑器
    placeholder: |
      function hello() {
        console.log('hello world')
      }
```

## 支持的语言

`language` 指定高亮语言，默认 `javascript`，支持 `${xxx}`。也可以写成 `json-editor` 这种 `xxx-editor`（含 `js-editor` / `ts-editor`）。

`bat`、`c`、`coffeescript`、`cpp`、`csharp`、`css`、`dockerfile`、`fsharp`、`go`、`handlebars`、`html`、`ini`、`java`、`javascript`、`json`、`less`、`lua`、`markdown`、`msdax`、`objective-c`、`php`、`plaintext`、`postiats`、`powershell`、`pug`、`python`、`r`、`razor`、`ruby`、`sb`、`scss`、`shell`、`sol`、`sql`、`swift`、`typescript`、`vb`、`xml`、`yaml`

也可以直接用 `language` 指定（与 `json-editor` 等价）：

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: editor
    name: editor
    label: JSON 编辑器
    language: json
    value: |
      {
        "hello": "vamis"
      }
```

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: json-editor
    name: editor
    label: JSON 编辑器
    value: |
      {
        "hello": "vamis"
      }
```

## 只读模式

用 `disabled: true`，不要靠 `options.readOnly`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: json-editor
    name: editor
    disabled: true
    label: JSON 编辑器
    value: |
      {
        "hello": "vamis"
      }
```

## 全屏模式

`allowFullscreen: true` 显示全屏开关。`hideButtons: true` 时不显示。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: editor
    name: editor
    label: 支持全屏
    allowFullscreen: true
```

## 隐藏按钮区

`hideButtons: true` 藏掉编辑器工具按钮（全屏）。若它是表单 body 里**每一项**都开了的配置，默认的提交 / 重置也不画（仍可用 `actions: []` 显式关掉）。文档「编辑 Schema」用的就是这个开关，避免侧栏里再套一层表单按钮。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: editor
    name: editor
    label: 无按钮区
    hideButtons: true
    value: |
      function hello() {
        console.log('hello world')
      }
```

## Schema 代码感知

`intellisense` 控制补全 / 悬停。默认 `true` 走语言自带（JSON 有 worker）。`false` 关掉。

`schema` 是 **包内能力**，不是文档站点特有。实现对齐 monaco-editor 的 JSON Schema 树（`$defs` + `if/then` 按 `type` 分支）：先定位光标所在组件节点，再用**该 type** 的属性 / 事件 / 动作说明。同名键（如 `size`、`options`、`change`、`setValue`）不会串到别的组件。

感知目录来自 **组件自述**：`registerRenderer({ name, description, schema, isFormItem, alias })` 注册即补全 / 悬停。`isFormItem: true` 自动带上表单项通用字段；`alias` 共用同一套说明。已注册的布局 / 表单 / 展示 / 反馈组件都有各自的属性、事件、动作说明（同名 `size` / `options` 按当前节点 type 分支）。低码应用自定义 type 把字段写在 `schema` 即可。

目录查询在 `@maxid-open/vamis-core`（`catalogFor(type)`），Monaco 挂载在 `@maxid-open/vamis` 的 `registerSchemaIntellisense`。两种用法：

1. schema 写 `intellisense: schema`（`yaml-editor` / `json-editor` 或 `language: yaml|json`），Editor 自动挂上。
2. 自管 Monaco 时 `import { registerSchemaIntellisense } from '@maxid-open/vamis'`，对 yaml/json 模型调用一次。

仍可用 `registerSchemaTypeDoc` / `registerSchemaFieldDoc` 事后补一条。不要把网站 Markdown 当目录源。YAML 与 JSON 都有效。

```schema: scope="body"
type: form
body:
  - type: yaml-editor
    name: schema
    label: Schema
    hideButtons: true
    intellisense: schema
    size: lg
    value: |
      type: page
      body:
        - type: tpl
          tpl: Hello
```

## 编辑器展现控制

通过 `options` 来控制编辑器展现，比如下面的配置可以关闭行号

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "editor",
      "name": "editor",
      "label": "编辑器",
      "options": {
        "lineNumbers": "off"
      }
    }
  ]
}
```

## 编辑器自定义开发

Monaco 实例创建完成、初始 `value` 已载入且模型可用之后，`editorDidMount(editor, monaco)` 会被调用一次：

- `editor`：当前编辑器实例（`IStandaloneCodeEditor`），可直接调用 `focus` / `updateOptions` / `createDecorationsCollection` / `onDidChangeModelContent` 等方法。
- `monaco`：Monaco 命名空间（`monaco.editor` / `monaco.languages` / `monaco.Range` 等）。
- 返回值：可返回一个清理函数 `() => void`；编辑器卸载，或因 `intellisense` 切换重建 session 时，会先调用它一次，再销毁 Monaco。返回非函数值会被忽略。回调同步执行，不 await Promise。
- 异常：Vamis 会捕获并写入 `env.onDiagnostic`（`type: 'renderer'`），编辑器保持可用。

函数值写法（Vue / JS 宿主 schema）：直接传函数即可，无需 `env.trusted`。

```javascript
{
    "type": "form",
    "api": "/api/mock2/form/saveForm",
    "body": [
        {
            "type": "editor",
            "name": "editor",
            "label": "编辑器",
            "language": "myLan",
            "editorDidMount": (editor, monaco) => {
                // editor 是 monaco 实例，monaco 是全局的名称空间
                const dispose = monaco.languages.registerCompletionItemProvider('myLan', {
                    /// 其他细节参考 monaco 手册
                });

                // 如果返回一个函数，这个函数会在编辑器组件卸载的时候调用，主要用于清理资源
                return dispose;
            }
        }
    ]
}
```

字符串函数体写法（YAML / JSON schema）：供纯 JSON / YAML 配置使用，按 `new Function('editor', 'monaco', body)` 编译，但**只有 `env.trusted: true` 才执行**（Vamis 安全边界；未开启或函数体语法错误时跳过并写入 `env.onDiagnostic`，不会执行任意 JS）。下面用 Monaco decoration 在第一行后追加可见标记，并返回清理函数：

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: editor
    name: editor
    label: 编辑器
    value: |
      function hello() {
        console.log('hello world')
      }
    editorDidMount: |
      const decorations = editor.createDecorationsCollection([
        {
          range: new monaco.Range(1, 1, 1, 9),
          options: { after: { content: '  ← editorDidMount 已挂载' } },
        },
      ])
      return () => decorations.clear()
```

## 属性表

除 [FormItem](/components/form/formitem) 通用配置外：

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `language` | `string` | `javascript` | 高亮语言，支持 `${xxx}` |
| `size` | `string` | `md` | 编辑器**高度**：`sm` / `md` / `lg` / `xl` / `xxl` / `full`（吃满父级高度）。不是表单项宽度档 |
| `allowFullscreen` | `boolean` | `false` | 是否显示全屏开关。Amis 源码 defaultProps 为 `true`，文档表为 `false`；Vamis 跟文档，要显式打开 |
| `hideButtons` | `boolean` | `false` | 隐藏按钮区：不画全屏开关；作为表单唯一（或全部）项时也不画默认提交 / 重置 |
| `intellisense` | `boolean \| 'schema'` | `true` | 代码感知。`false` 关闭；`schema` 按组件树定位封装节点的 `type`，再补全该组件的字段 / 事件 / 动作 |
| `options` | `object` | | 传给 Monaco 的额外项，见 [options 说明](#options-monaco-编辑器配置)。不能用它设 `readOnly` |
| `placeholder` | `string` | | 无值时的占位，跟 Monaco 第一行对齐 |
| `editorDidMount` | `function` / `string` | | 挂载回调，见[编辑器自定义开发](#编辑器自定义开发)。字符串函数体需 `env.trusted: true`，返回清理函数在卸载 / 重建时调用 |
| `editorTheme` | `string` | | `vs` / `vs-dark`。未写时随文档浅色 / 深色 |

### options（Monaco 编辑器配置）

`options` 原样传给 `monaco.editor.create`，类型是 [`IStandaloneEditorConstructionOptions`](https://microsoft.github.io/monaco-editor/docs.html#interfaces/editor.IStandaloneEditorConstructionOptions.html) / [`IEditorOptions`](https://microsoft.github.io/monaco-editor/docs.html#interfaces/editor.IEditorOptions.html)。后合并；同名键盖掉内置默认。`readOnly` 始终跟 `disabled`，不能在 `options` 里改。

内置默认（对齐 Amis）：

| 参数 | 默认 | 说明 |
|------|------|------|
| `folding` | `true` | 代码折叠 |
| `minimap` | `{ enabled: false }` | 右侧缩略图 |
| `selectOnLineNumbers` | `true` | 点行号选中该行 |
| `scrollBeyondLastLine` | `false` | 最后一行后再滚 |
| `automaticLayout` | `true` | 随容器改尺寸 |
| `fixedOverflowWidgets` | `true` | 感知 / 悬停框 `position: fixed`，挂到带 Monaco 主题的 overflow 宿主 |
| `formatOnType` / `formatOnPaste` | `true` | 输入 / 粘贴时格式化 |

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: editor
    name: editor
    label: 编辑器
    options:
      lineNumbers: off
```

## 事件表

可以用 `onEvent` 监听，再配 `actions`。公式可读 `${字段}`、`${event.data.字段}`。详见 [事件动作](/concepts/event-action)。

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| `change` | `[name]: string` | 代码变化 |
| `focus` | `[name]: string` | 获得焦点 |
| `blur` | `[name]: string` | 失去焦点 |

```schema: scope="body"
type: form
debug: true
body:
  - type: editor
    name: editor
    label: 编辑器
    onEvent:
      change:
        actions:
          - actionType: toast
            args:
              msgType: info
              msg: "change ${event.data.editor}"
```

## 动作表

| 动作名称 | 动作配置 | 说明 |
|----------|----------|------|
| `clear` | | 清空编辑器值与表单字段 |
| `reset` | | 重置为初始值：表单 pristine 优先，其次 `resetValue`，最后 `value` |
| `focus` | | 聚焦编辑器并保留光标位置 |
| `setValue` | `value: string` | 更新值；`componentId` 指向本编辑器 `id`，`target` / `componentName` 也可指向 `name` |

`setValue` 走内置动作落到组件 `setData`；`clear` / `reset` / `focus` 走内置动作到组件 `doAction`，都由共享 `RendererApi` 注入与统一动作入口完成，不在组件里另写一套分发。

### clear

```schema: scope="body"
{
    "type": "form",
    "debug": true,
    "body": [
        {
            "type": "editor",
            "name": "editor",
            "label": "编辑器",
            "id": "clear_text",
            "value": "hello"
        },
        {
            "type": "button",
            "label": "清空",
            "onEvent": {
                "click": {
                    "actions": [
                        {
                            "actionType": "clear",
                            "componentId": "clear_text"
                        }
                    ]
                }
            }
        }
    ]
}
```

### reset

```schema: scope="body"
{
    "type": "form",
    "debug": true,
    "body": [
        {
            "type": "editor",
            "id": "reset_text",
            "name": "editor",
            "label": "编辑器",
            "value": "hello"
        },
        {
            "type": "button",
            "label": "重置",
            "onEvent": {
                "click": {
                    "actions": [
                        {
                            "actionType": "reset",
                            "componentId": "reset_text"
                        }
                    ]
                }
            }
        }
    ]
}
```

### focus

```schema: scope="body"
{
    "type": "form",
    "debug": true,
    "body": [
        {
            "type": "editor",
            "id": "focus_text",
            "name": "editor",
            "label": "编辑器",
            "value": "hello"
        },
        {
            "type": "button",
            "label": "聚焦",
            "onEvent": {
                "click": {
                    "actions": [
                        {
                            "actionType": "focus",
                            "componentId": "focus_text"
                        }
                    ]
                }
            }
        }
    ]
}
```

### setValue

```schema: scope="body"
{
    "type": "form",
    "debug": true,
    "body": [
        {
            "type": "editor",
            "id": "setvalue_text",
            "name": "editor",
            "label": "编辑器",
            "value": "hello"
        },
        {
            "type": "button",
            "label": "赋值",
            "onEvent": {
                "click": {
                    "actions": [
                        {
                            "actionType": "setValue",
                            "componentId": "setvalue_text",
                            "args": {
                                "value": "vamis go go go!"
                            }
                        }
                    ]
                }
            }
        }
    ]
}
```

## 和 Amis 文档的差异
- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core。
- 展示组件是 `code`，编辑器是 `editor`。`code` 不收 `options`。
- 文档「编辑 Schema」用本组件（`yaml-editor` / `json-editor` + `hideButtons` + `intellisense: schema`），不是 textarea。感知来自 `registerRenderer` 自述，站点只消费。
- `editorDidMount`（Amis `Editor.tsx:255-275`）：Amis 允许函数值或字符串函数体，字符串无条件 `new Function('editor', 'monaco', body)`；Vamis 保持 `(editor, monaco)` 参数、挂载后调用一次与返回清理函数的契约。Vamis 安全边界：函数值由 JS 宿主直接传入，原样调用；字符串函数体仅 `env.trusted === true` 时编译，非 trusted 或语法错误跳过并写 `env.onDiagnostic`，避免 schema 隐式执行任意 JS。回调抛错也捕获并诊断，不中断编辑器挂载。
- `editorDidMount` 清理时机：Amis 由渲染器 `componentWillUnmount` 调返回函数（子组件 UI Editor 销毁 Monaco 之后）；Vamis 在共享 session 的 `dispose()` 中先调用清理函数一次，再 `editor.dispose()` / `model.dispose()`，并在重复 dispose 时去重。`diff-editor` schema 在 Amis 6.13.0 也不消费 `editorDidMount`（`DiffEditor.tsx` 不透传），Vamis 不额外新增该字段。
- 视觉壳既有差异（对照证据见验证规格）：Vamis 默认高度跟文档 `size: md` = 250px；Amis 6.13.0 源码只有显式 `size` 才加 `EditorControl--<size>`，基础 `.cxd-EditorControl` 为 202px 高。Vamis 外壳 `rounded-md` 6px + 背景 token + 12×18 Monaco host，Amis 无圆角透明底；实际 `.view-line` 两边均 12×18。深色根背景 / 描边 / label 色与 Amis 的差异来自 Vamis 全局主题 token；本刀不改既有皮肤。
- 文档示例结构：Amis 6.13.0 文档的基本用法用 `placeholder` 展示占位、支持语言只给 `json-editor` 活示例、`editorDidMount` 只有 JS 片段且无事件活示例；Vamis 基本用法展示 `value` 并单列「占位」（`placeholder`）覆盖同一字段，支持语言同时保留 `language: json` 与 `json-editor` 两个活示例，`editorDidMount` 补字符串函数体活示例（文档站 `env.trusted: true` 下执行），另补 `hideButtons` / `intellisense: schema` / 事件活示例，均为 Vamis 文档增强。
- 动作 `clear` / `reset` / `focus` / `setValue` 已接（D7）；`setValue` 额外支持 `target` / `componentName` 指向字段 `name`（Amis 以 `componentId` 为主）。动作示例文案用 Vamis 品牌（`vamis go go go!`），字段 / 结构 / 动作配置与 Amis 文档对应。
- 动作控制流（循环 / switch / parallel / 广播）仍是 D4 P1。
