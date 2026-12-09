---
title: ButtonToolbar 按钮工具栏
outline: deep
---

# ButtonToolbar 按钮工具栏

::: warning 实现进度 80% · 进行中
文档章节与源码字段已两站核对：`inline-flex` + 换行 + 垂直居中、4px 负 margin / 子项 4px 间距、FormItem 标签、`buttons` / `body` 别名。Amis ButtonToolbar 源码没有 `themeCss`。
:::

`button-toolbar` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

默认按钮会独占一行，如果想让多个按钮并排方式，可以使用 `button-toolbar` 组件包裹起来，另外还有能用 [button-group](./button-group) 来在展现上更紧凑。

工具条本身是 `inline-flex`：宽度随按钮内容收缩，空间不足时换行；容器用 4px 负 margin，每个子项补 4px 左上间距，所以首行/首列不会多出内边距。

## 基本使用

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "input-text",
      "name": "test",
      "label": "Text"
    },
    {
      "type": "button-toolbar",
      "label": "按钮组",
      "buttons": [
        {
          "type": "button",
          "label": "按钮",
          "actionType": "dialog",
          "dialog": {
            "title": "提示",
            "body": "对，你刚点击了！"
          }
        },
        {
          "type": "submit",
          "label": "提交"
        },
        {
          "type": "reset",
          "label": "重置"
        }
      ]
    }
  ]
}
```

## 属性表

| 属性名  | 类型                        | 默认值             | 说明                      |
| ------- | --------------------------- | ------------------ | ------------------------- |
| type    | `string`                    | `"button-toolbar"` | 指定为 ButtonToolbar 组件 |
| label   | `string`                    |                    | 表单标签，跟随 FormItem   |
| buttons | Array<[行为按钮](./action)> |                    | 按钮组                    |
| body    | Array<[行为按钮](./action)> |                    | `buttons` 的别名          |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- `className` / `style` 落在 SchemaRenderer 宿主；Amis 的 `className` 在工具条自身，`style` 源码未消费。
- `body` 是 Vamis 扩展，等价于 `buttons`。
- Amis ButtonToolbar 源码没有 `themeCss`。
