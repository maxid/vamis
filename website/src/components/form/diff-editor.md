---
title: DiffEditor 对比编辑器
outline: deep
---

# DiffEditor 对比编辑器

::: warning 实现进度 65% · 进行中
主路径已接 Monaco Diff：左侧 `diffValue`（只读，支持模板），右侧绑 `name`。`disabled` 只关右侧。`change` / `focus` / `blur` 已发。`options` 可传。D7 组件动作 `clear` / `reset` / `focus` / `setValue` 已接，只更新右侧，左侧 `diffValue` 不变。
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
- 动作 `clear` / `reset` / `focus` / `setValue` 已接（D7）；`setValue` 额外支持 `target` / `componentName` 指向字段 `name`。动作示例文案用 Vamis 品牌（`vamis go go go!`），字段 / 结构 / 动作配置与 Amis 文档对应。
- 动作控制流（循环 / switch / parallel / 广播）仍是 D4 P1。
