---
title: Group 表单项组
outline: deep
---

# Group 表单项组

::: warning 实现进度 85% · 进行中
≥768 横排 `Form-groupColumn` 均分，`mode` / `subFormMode` 传给未写 mode 的子项；`columnRatio` 按 12 等分控制宽度（<768 与 Amis 同不压窄列盒）；`gap` 支持 `xs` / `sm` / `normal`；有 `label` 时按 Amis FormItemWrap 包装（含 `label: false` / `''`、模板 label、static 表单子项静态）。深色 / 移动全局主题差与源码未文档化字段见下方差异
:::

`group` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

表单项，默认都是一行显示一个，Group 组件用于在一行展示多个表单项，会自动根据表单项数量均分宽度。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "group",
      "body": [
        {
          "type": "input-text",
          "name": "text1",
          "label": "文本1"
        },
        {
          "type": "input-text",
          "name": "text2",
          "label": "文本2"
        }
      ]
    },
    {
      "type": "divider"
    },
    {
      "type": "group",
      "body": [
        {
          "type": "input-text",
          "name": "text3",
          "label": "文本3"
        },
        {
          "type": "input-text",
          "name": "text4",
          "label": "文本4"
        },
        {
          "type": "input-text",
          "name": "text5",
          "label": "文本5"
        }
      ]
    }
  ]
}
```

## 展示

可以给`group`组件设置`mode`调整展示模式，用法同 [Form 展示](./index#%E8%A1%A8%E5%8D%95%E5%B1%95%E7%A4%BA)

下面`group`我们配置了`"mode": "horizontal"`，观察显示情况

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "input-text",
      "name": "text",
      "label": "文本"
    },
    {
      "type": "divider"
    },
    {
      "type": "group",
      "mode": "horizontal",
      "body": [
        {
          "type": "input-text",
          "name": "text1",
          "label": "文本1"
        },
        {
          "type": "input-text",
          "name": "text2",
          "label": "文本2"
        }
      ]
    }
  ]
}
```

当表单在水平模式下时，如果`group`内表单项设置`"label": false`，会导致布局错乱，如下

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "body": [
    {
      "type": "input-text",
      "name": "text",
      "label": "文本"
    },
    {
      "type": "divider"
    },
    {
      "type": "group",
      "body": [
        {
          "type": "input-text",
          "name": "text1",
          "label": false
        },
        {
          "type": "input-text",
          "name": "text2",
          "label": false
        }
      ]
    }
  ]
}
```

这时可以给`group`配置`label`属性，保持和其他表单项布局统一

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "body": [
    {
      "type": "input-text",
      "name": "text",
      "label": "文本"
    },
    {
      "type": "divider"
    },
    {
      "type": "group",
      "label": "文本组",
      "body": [
        {
          "type": "input-text",
          "name": "text1",
          "label": false
        },
        {
          "type": "input-text",
          "name": "text2",
          "label": false
        }
      ]
    }
  ]
}
```

## 间距

`gap` 控制横向排列时相邻列的间距，可选 `xs`、`sm`、`normal`。按 Amis 6.13.0 `_properties.scss`：`xs` 为 10px gutter，`sm` 与 `normal` 都走默认 16px gutter（`normal` 会输出类名但没有单独 SCSS 规则）；低于 768px 时横向 group 不分列，`gap` 不生效。`direction: "vertical"` 时不输出 gap 类。

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "group",
      "label": "xs 间距",
      "gap": "xs",
      "body": [
        {
          "type": "input-text",
          "name": "guestName",
          "label": "姓名"
        },
        {
          "type": "input-text",
          "name": "guestPhone",
          "label": "电话"
        }
      ]
    },
    {
      "type": "group",
      "label": "sm 间距",
      "gap": "sm",
      "body": [
        {
          "type": "input-text",
          "name": "contactEmail",
          "label": "邮箱"
        },
        {
          "type": "input-text",
          "name": "contactAddress",
          "label": "地址"
        }
      ]
    },
    {
      "type": "group",
      "label": "normal 间距",
      "gap": "normal",
      "body": [
        {
          "type": "input-text",
          "name": "companyName",
          "label": "公司"
        },
        {
          "type": "input-text",
          "name": "companyPhone",
          "label": "座机"
        }
      ]
    }
  ]
}
```

## 宽度占比

在表单项内部可以通过 `columnRatio` 来控制宽度，整体是 12 等分

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "group",
      "body": [
        {
          "type": "input-text",
          "name": "text1",
          "label": "text1",
          "columnRatio": 8
        },
        {
          "type": "input-text",
          "name": "text2",
          "label": "text2",
          "columnRatio": 4
        }
      ]
    },
    {
      "type": "divider"
    },
    {
      "type": "group",
      "body": [
        {
          "type": "input-text",
          "name": "text1",
          "label": "text1",
          "columnRatio": 6
        },
        {
          "type": "input-text",
          "name": "text2",
          "label": "text2",
          "columnRatio": 4
        },
        {
          "type": "input-text",
          "name": "text3",
          "label": "text3"
        }
      ]
    }
  ]
}
```

## 属性表

| 属性名    | 类型                        | 默认值         | 说明                                                                       |
| --------- | --------------------------- | -------------- | -------------------------------------------------------------------------- |
| className | `string`                    |                | CSS 类名                                                                   |
| label     | `string`                    |                | group 的标签                                                               |
| body      | Array<[表单项](./formitem)> |                | 表单项集合                                                                 |
| mode      | `string`                    |                | 展示默认，同 [Form](./index#%E8%A1%A8%E5%8D%95%E5%B1%95%E7%A4%BA) 中的模式 |
| gap       | `string`                    |                | 表单项之间的间距，可选：`xs`、`sm`、`normal`                               |
| direction | `string`                    | `"horizontal"` | 可以配置水平展示还是垂直展示。对应的配置项分别是：`vertical`、`horizontal` |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 新增「间距」活示例：Amis 6.13.0 文档只在属性表声明 `gap: xs / sm / normal`，没有对应示例；Vamis 用一个表单展示三档（Amis 侧用同 schema 注入文档页示例做双站核对）。按 `amis-ui/scss/_properties.scss` + `_group.scss`：`xs` gutter 10px，`sm` 与 `normal` 都走 `--gap-md` / 默认 `--Form--horizontal-gutterWidth` = 16px；`normal` 会输出类名但没有单独 SCSS 规则；`vertical` 不输出 gap 类；<768 不生效。
- 组标签：`label` 按 Amis `Group.tsx` 的 `typeof label !== 'undefined'` 包 FormItem，`label:false` / `''` 仍保留包装层（只是不画文本）；`label` 模板表达式取数据域；static 表单只折子项，不把 Group 折成纯文本。
- 深色主题（全局 FormItem / 主题差）：Amis `themes/cxd.ts` 给 `form.horizontal.leftFixed=true`，`dark` 主题未覆写，横向表单项 label 走 `2/12`（实测 123px）；Vamis 深色沿用 cxd 固定 98px。Amis dark 标签文字色 `#e8e9eb` vs Vamis `--text-secondary` `#d4dae3`。
- 375px 窄屏（全局移动皮肤差）：Group 已对齐 Amis 移动规则——`columnRatio` 列盒 `width:100%`、列 `margin-bottom:0`、horizontal 无 label 的 value 占满、label 包装内子项 `padding-bottom:10px`；剩余输入内部差来自全局 InputText 移动皮肤（Amis 21px 无边框下划线 vs Vamis 23px）。
- FormItem 布局表达（全局）：normal 模式 label 在 Amis 是 `margin-bottom: 8px`，Vamis 用 grid `gap: 8px`；horizontal label 盒高 Amis 36 / Vamis 26.5，文本行高 21 且 wrapper 高度一致。Vamis 在 group 外多一层 `.vamis-control--fluid` 包装（Amis 把 `.Form-control` 加在 group 根），盒模型一致。
- 源码有、文档属性表未列的字段暂未接：`subFormHorizontal`、`columnRatio: 'auto'`、`columnClassName`；`gap` 的 SCSS `md` / `lg`（30px / 40px）不在 `AMISGroupSchema.gap` 类型内，Vamis 只接受 `xs` / `sm` / `normal`。`themeCss` / `wrapperCustomStyle` 未接（全局 FormItem 管道）。
