---
title: InputSubForm 子表单
outline: deep
---

# InputSubForm 子表单

::: warning 实现进度 82% · 进行中
弹层子表单编辑、多值增删改、拖拽排序与校验限制
:::

`input-sub-form` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-sub-form",
      "name": "form",
      "label": "子Form",
      "btnLabel": "设置子表单",
      "form": {
        "title": "配置子表单",
        "body": [
          {
            "name": "a",
            "label": "A",
            "type": "input-text"
          },
          {
            "name": "b",
            "label": "B",
            "type": "input-text"
          }
        ]
      }
    }
  ]
}
```

## 多选模式

可以配置`"multiple": true`，实现多选模式

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-sub-form",
      "name": "form2",
      "label": "多选",
      "multiple": true,
      "maxLength": 3,
      "form": {
        "title": "配置子表单",
        "body": [
          {
            "name": "a",
            "label": "A",
            "type": "input-text"
          },
          {
            "name": "b",
            "label": "B",
            "type": "input-text"
          }
        ]
      }
    }
  ]
}
```

## 设置按钮名称

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-sub-form",
      "name": "form2",
      "label": "多选",
      "multiple": true,
      "btnLabel": "设置${title}",
      "form": {
        "title": "配置子表单",
        "body": [
          {
            "name": "title",
            "label": "标题",
            "required": true,
            "type": "input-text"
          },
          {
            "name": "b",
            "label": "其他",
            "type": "input-text"
          }
        ]
      }
    }
  ]
}
```

## 支持拖拽

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-sub-form",
      "name": "form2",
      "label": "多选",
      "multiple": true,
      "btnLabel": "设置${title}",
      "draggable": true,
      "addable": false,
      "removable": false,
      "value": [
        {
          "title": "a"
        },
        {
          "title": "b"
        },
        {
          "title": "c"
        },
        {
          "title": "d"
        }
      ],
      "form": {
        "title": "配置子表单",
        "body": [
          {
            "name": "title",
            "label": "标题",
            "required": true,
            "type": "input-text"
          },
          {
            "name": "b",
            "label": "其他",
            "type": "input-text"
          }
        ]
      }
    }
  ]
}
```

## 属性表

除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名             | 类型            | 默认值   | 说明                                                   |
| ------------------ | --------------- | -------- | ------------------------------------------------------ |
| multiple           | `boolean`       | `false`  | 是否为多选模式                                         |
| labelField         | `string`        |          | 当值中存在这个字段，则按钮名称将使用此字段的值来展示。 |
| btnLabel           | `string`        | `"设置"` | 按钮默认名称                                           |
| minLength          | `number`        | `0`      | 限制最小个数。                                         |
| maxLength          | `number`        | `0`      | 限制最大个数。                                         |
| draggable          | `boolean`       |          | 是否可拖拽排序                                         |
| addable            | `boolean`       |          | 是否可新增                                             |
| removable          | `boolean`       |          | 是否可删除                                             |
| addButtonClassName | `string`        | ``       | 新增按钮 CSS 类名                                      |
| itemClassName      | `string`        | ``       | 值元素 CSS 类名                                        |
| itemsClassName     | `string`        | ``       | 值包裹元素 CSS 类名                                    |
| form               | [Form](./index) |          | 子表单配置，同 [Form](./index)                         |
| addButtonText      | `string`        | ``       | 自定义新增一项的文本                                   |
| showErrorMsg       | `boolean`       | `true`   | 是否在左下角显示报错信息                               |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现（82%）：单/多值 ResultBox 值项、弹层表单编辑（overlay dialog 草稿、确认/取消）、add/edit/remove、minLength/maxLength、addable/removable、draggable（SortableJS）、addButtonText/addButtonClassName/itemClassName/itemsClassName、labelField、btnLabel 模板、placeholder、draggableTip（显式配置才显示）、静态显示、clear/reset/setValue。
- 与 Amis 6.13.0 的差异：移动端仍用 Dialog 而非 Amis PopUp 底部弹层；showErrorMsg 通过 overlay dialog 状态展示。
- 与 Amis 6.13.0 的差异：Amis 源码 scaffold 字段不在文档属性表，Vamis 未实现；弹层编辑走 Vamis overlay dialog，与 Amis render(modal) 等价但 DOM 根不同。
- 与 Amis 6.13.0 的差异：修复 Form inheritData:false 父域同步把表单自有字段覆盖回旧值的根因（syncInheritedParentData 跳过 ownNames），否则弹层 confirm 前输入会回退。
- 双站实测：组件盒模型相对 FormItem 在桌面/375px、浅/深色下主要项与 Amis 6.13.0 一致（文档宿主宽度差 2px、FormItem 标签容器全局 gap 差、Amis Debug JSON 空白排版差异不属于组件皮肤），截图与计算样式证据见 `.gstack/combo-input-verify-2026-12-23/` 与验证规格。
