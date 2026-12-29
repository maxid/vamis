---
title: DiffEditor 对比编辑器
outline: deep
---

# DiffEditor 对比编辑器

::: warning 实现进度 80% · 进行中
主路径 Monaco Diff 已对齐 Amis：左侧 `diffValue`（只读，支持 `${}` 模板实时同步）、右侧绑 `name` 写值；`language`（含 `${}` 变量）、`editorTheme`、`size`、`options`；`disabled` / `disabledOn` 右侧只读实时切换；`change` / `focus` / `blur` 与 `clear` / `reset` / `focus` / `setValue` 动作（只改右侧，左侧不变）；schema 层不透传 `editorDidMount`（对齐 Amis 6.13.0，低层 `mountDiffEditor` 支持回调）。桌面 8 个文档示例/事件/动作双站逐章一致，深色/375 移动并排布局核对，SDK compare 桌面/移动 **5/5**。
:::

左右对比编辑。左侧始终只读，右侧写入表单。对齐 Amis 同名 schema；YAML 与 JSON 同等有效。属于侧栏分类 **数据输入**。Monaco 参数与 [Editor options](/components/form/editor#options-monaco-编辑器配置) 相同。

## 基本用法

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: diff-editor
    name: diff
    label: Diff-Editor
    diffValue: hello world
    value: hello
```

## 禁用编辑器

左侧始终不可编辑。右侧用 `disabled` / `disabledOn`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: diff-editor
    name: diff
    label: Diff-Editor
    diffValue: hello world
    value: hello
    disabledOn: this.isDisabled
  - type: switch
    name: isDisabled
    label: 是否禁用
```

## 数据域中的两个变量

左侧 `"diffValue": "${value1}"`，右侧 `"name": "value2"`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
data:
  value1: hello world
  value2: hello wrold
body:
  - type: diff-editor
    name: value2
    label: Diff-Editor
    diffValue: "${value1}"
```

## diff 数据域中的两个变量

如下例，左侧编辑器中的值，通过`"diffValue": "${value1}"`获取，右侧编辑器的值，通过设置`"name": "value2"`，自动映射数据域中`value2`的值

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "data": {
    "value1": "hello world",
    "value2": "hello wrold"
  },
  "body": [
    {
      "type": "diff-editor",
      "name": "value2",
      "label": "Diff-Editor",
      "diffValue": "${value1}"
    }
  ]
}
```

## 属性表

除 [FormItem](/components/form/formitem) 通用配置外：

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `language` | `string` | `javascript` | 高亮语言，见 [Editor 支持的语言](/components/form/editor#支持的语言) |
| `diffValue` | 模板 / `string` | | 左侧值 |
| `options` | `object` | | 传给 Monaco Diff，见 [Editor options](/components/form/editor#options-monaco-编辑器配置) |
| `size` | `string` | `md` | 高度档，同 Editor |
| `editorTheme` | `string` | | `vs` / `vs-dark`。未写时随文档浅色 / 深色 |

> schema 层不提供 `editorDidMount`：Amis 6.13.0 `DiffEditor.tsx` 只把内部 `handleEditorMounted` 传给 Amis UI 的 DiffEditor 组件，文档属性表也未列该字段；Vamis 对齐。宿主直接调用 `@maxid-open/vamis-sdk` 的 `mountDiffEditor` 时可传 `editorDidMount(editor, monaco)`，参数与清理语义同 [Editor 自定义开发](/components/form/editor#编辑器自定义开发)。

## 事件表

可以用 `onEvent` 监听，再配 `actions`。公式可读 `${字段}`、`${event.data.字段}`。详见 [事件动作](/concepts/event-action)。

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| `change` | `[name]: string` | 右侧代码变化 |
| `focus` | `[name]: string` | 右侧获得焦点 |
| `blur` | `[name]: string` | 右侧失去焦点 |

## 动作表

| 动作名称 | 动作配置 | 说明 |
|----------|----------|------|
| `clear` | | 清空右侧修改值与表单字段，左侧只读值不变 |
| `reset` | | 右侧重置为初始值：表单 pristine 优先，其次 `resetValue`，最后 `value` |
| `focus` | | 聚焦右侧（modified）编辑器 |
| `setValue` | `value: string` | 更新右侧值；`componentId` 指向本组件 `id`，`target` / `componentName` 也可指向 `name` |

`setValue` 走内置动作落到组件 `setData`；`clear` / `reset` / `focus` 走内置动作到组件 `doAction`，都由共享 `RendererApi` 注入与统一动作入口完成。

### clear

```schema: scope="body"
{
    "type": "form",
    "debug": true,
    "body": [
        {
            "type": "diff-editor",
            "name": "diff",
            "id": "clear_text",
            "label": "Diff-Editor",
            "diffValue": "hello world",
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
            "id": "reset_text",
            "type": "diff-editor",
            "name": "diff",
            "label": "Diff-Editor",
            "diffValue": "hello world",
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
            "id": "focus_text",
            "type": "diff-editor",
            "name": "diff",
            "label": "Diff-Editor",
            "diffValue": "hello world",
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
            "id": "setvalue_text",
            "type": "diff-editor",
            "name": "diff",
            "label": "Diff-Editor",
            "diffValue": "hello world",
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
- 作者态同时支持 YAML 与 JSON。
- 走 monaco `createDiffEditor`，不再是左右 textarea。
- `editorDidMount`：Amis 6.13.0 `DiffEditor.tsx` 的 schema 没有也不透传该字段（仅内部 `handleEditorMounted` 保存实例），Vamis schema 层同样不接，非缺口；共享 `mountDiffEditor` 低层 API 已支持 `(editor, monaco)` 回调与返回清理函数（同 Editor）。
- 深色主题默认：Amis 6.13.0 `DiffEditor.tsx` 的 `defaultProps` 固定 `editorTheme: 'vs'` 且渲染直接透传，不随文档深色切 `vs-dark`（实测深色下 diff 编辑区仍为浅底）；Vamis 未显式写 `editorTheme` 时随文档深色切 `vs-dark`（与 Editor 同主题策略），因此深色 diff 配色不逐像素对齐，属有 Amis 源码依据的既有 Vamis 主题差异。
- 文档示例结构：基本用法 / 禁用编辑器 / 数据域两变量 / 四个动作示例与 Amis 6.13.0 文档的字段、结构、事件与动作配置逐项对应；Vamis 额外保留 YAML 版「数据域中的两个变量」活示例（Amis 只有 JSON 版），动作示例仅 `setValue` 文案改为 Vamis 品牌。
- 动作 `clear` / `reset` / `focus` / `setValue` 已接（D7）；`setValue` 额外支持 `target` / `componentName` 指向字段 `name`。动作示例文案用 Vamis 品牌（`vamis go go go!`），字段 / 结构 / 动作配置与 Amis 文档对应。
- 动作控制流（循环 / switch / parallel / 广播）仍是 D4 P1。
- 2026-12-29 双站复核：桌面 8 个示例与 Amis 7 示例逐章值一致（基本 `hello world`/`hello`；disabledOn 开关切换后两站输入拦截 typedAfter 保持 `helloX`；YAML/JSON 变量 `hello world`/`hello wrold`；clear 右侧 `""`、reset 输入 `changed` 后回 `hello`、focus 右侧聚焦、setValue `vamis go go go!` 且左侧保持 `hello world`）；深色 0 error（Amis `editorTheme` 固定浅底 `rgb(255,255,254)` vs Vamis 自动 `vs-dark` `rgb(30,30,30)`）；375 移动两站左右并排；`pnpm compare --page diff-editor` 桌面/移动均 **5/5**。
- 剩余可数差异：① 默认高度 Vamis `size: md` 250（外高）vs Amis 无 `size` 时基础 202（`size` 显式档对应）；② 外壳 Vamis `rounded-md` 6px + 背景 token vs Amis 方角透明底；③ 深色未写 `editorTheme` 时主题策略差异（Amis 源码固定 `vs`）；④ 宿主宽度 736 vs 738（移动 223.9 vs 180.7）、文档 YAML 额外示例；⑤ `themeCss` / `wrapperCustomStyle` 归全局管道未接；`readOnly` 小写 / `theme` / `intellisense` / `allowFullscreen` / `hideButtons` 非文档字段不消费（meta 说明）。
- 验证规格：[2026-12-29 DiffEditor 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-diff-editor-completion-verify.md)；前置证据 `.gstack/editor-did-mount-verify-2026-12-24/`。