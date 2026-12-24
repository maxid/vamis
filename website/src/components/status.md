---
title: Status 状态
outline: deep
---

# Status 状态

::: info 实现进度 95% · 进行中
默认状态列表对齐 Amis 6.13.0 `StatusField`：0/1 与 success/fail/queue/schedule 的图标来自 Amis `registerIcon` 同源 SVG（随 `@maxid-open/vamis-ui` 打包，不依赖宿主字体），pending 是 30×10 双圆点滚动；label 12px + 左 4px、图标 14px 与状态配色逐项一致。`value` / `name`、`map`、`labelMap`、`source`、`placeholder`、mapping 单元格嵌套 schema 继续可用。余全局移动字阶 / 深色色阶 / `themeCss`。
:::

状态展示，一般放在 Table / List 列中表示状态。Vamis 用 YAML 或 JSON 书写，字段名不改写。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。

## 基本用法

```schema: scope="body"
type: status
value: 1
```

## 默认状态列表

| value | 文本 | 图标 |
|-------|------|------|
| `1` | （无，只有图标） | 对勾 |
| `0` | （无，只有图标） | 叉号 |
| `success` | 成功 | 对勾 |
| `fail` | 失败 | 叉号 |
| `pending` | 运行中 | 转圈 |
| `queue` | 排队中 | 警告 |
| `schedule` | 调度中 | 时钟 |
| `warning` | 警告 | 警告 |
| `info` | 信息 | 信息 |

```schema: scope="body"
{
    "type": "table",
    "data": {
        "items": [
            {
                "label": "-",
                "value": "0",
                "icon": "fail",
                "status": 0
            },
            {
                "label": "-",
                "value": "1",
                "icon": "success",
                "status": 1
            },
            {
                "label": "成功",
                "value": "success",
                "icon": "success",
                "status": "success"
            },
            {
                "label": "运行中",
                "value": "pending",
                "icon": "rolling",
                "status": "pending"
            },
            {
                "label": "排队中",
                "value": "queue",
                "icon": "warning",
                "status": "queue"
            },
            {
                "label": "调度中",
                "value": "schedule",
                "icon": "schedule",
                "status": "schedule"
            },
            {
                "label": "失败",
                "value": "fail",
                "icon": "fail",
                "status": "fail"
            }
        ]
    },
    "columns": [
        {
            "name": "value",
            "label": "默认value值"
        },
        {
            "name": "label",
            "label": "默认label"
        },
        {
          "name": "icon",
          "label": "默认icon值"
        },
        {
            "name": "status",
            "label": "状态",
            "type": "mapping",
            "map": {
                "*": {
                    "type": "status"
                }
            }
        }
    ]
}
```

## 自定义状态图标、文本、颜色

`source` 用对象定义每个状态的展示，`label` 支持模板：

```schema: scope="body"
type: page
body:
  - type: status
    source:
      "0":
        label: 正常
        icon: fa fa-times-circle
        color: "#000"
      "1":
        label: 异常
        icon: fa fa-times-circle
        color: "#f00"
    value: 0
```

```schema
type: page
data:
  mysource:
    "0":
      label: 正常
      icon: fa fa-times-circle
      color: "#000"
    "1":
      label: 异常
      icon: fa fa-times-circle
      color: "#f00"
body:
  - type: status
    source: ${mysource}
    className: mr-4
    value: 0
  - type: status
    source: ${mysource}
    value: 1
```

## 使用 map / labelMap

`map` 覆盖图标，`labelMap` 覆盖文本：

```schema: scope="body"
type: status
value: "2"
map:
  "2": fa fa-heart
labelMap:
  "2": 喜欢
```

## 动态数据

`name` 从数据域取值，配合 Table / List 使用：

```schema: scope="body"
type: page
data:
  statusLabel:
    success: 任务成功
    warning: 已停机
  statusIcon:
    waiting: far fa-clock
    warning: fas fa-exclamation
body:
  type: table
  data:
    items:
      - id: "1"
        name: Task1
        status: success
      - id: "2"
        name: Task2
        status: processing
      - id: "3"
        name: Task3
        status: waiting
      - id: "4"
        name: Task4
        status: warning
      - id: "5"
        name: Task5
        status: fail
  columns:
    - name: id
      label: ID
    - name: name
      label: Name
    - name: status
      label: 状态
      type: mapping
      map:
        "*":
          type: status
          map:
            processing: rolling
            waiting: ${statusIcon.waiting}
            warning: ${statusIcon.warning}
          labelMap:
            success: ${statusLabel.success}
            processing: 处理中
            waiting: 等待中
            warning: ${statusLabel.warning}
```

## 自定义状态图标和文本

> 推荐使用新属性`source`配置

> 如果默认提供的状态无法满足业务需求，可以使用`map` 和 `labelMap`属性分别配置状态组件的**图标**和**展示文案**。用户自定义的`map` 和 `labelMap`会和默认属性进行 merge，如果只需要修改某一项配置时，无需全量覆盖。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "status",
      "map": {
        "0": "fa fa-check-circle",
        "1": "fa fa-times-circle"
      },
      "labelMap": {
        "0": "正常",
        "1": "异常"
      },
      "value": 0,
      "className": "mr-3"
    },
    {
      "type": "status",
      "map": {
        "0": "fas fa-check-circle",
        "1": "fas fa-times-circle"
      },
      "labelMap": {
        "0": "正常",
        "1": "异常"
      },
      "value": 1
    }
  ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `value` | `any` | | 状态值；不写时用 `name` 映射 |
| `name` | `string` | | 数据域字段名 |
| `map` | `object` | | 值 → 图标 |
| `labelMap` | `object` | | 值 → 文本 |
| `source` | `object` | | 自定义 `{label, icon, color, className}` |
| `placeholder` | `string` | `-` | 无匹配时的占位 |
| `className` | `string` | | 外层 class |

## 和 Amis 文档的差异
- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core。
- 与 Amis 一致：默认状态、`map` / `labelMap`、`source` 自定义、`placeholder`。
- 图标名映射到 Font Awesome 常用图标；非默认 `fa-*` 依赖宿主字体。
