---
title: Tasks 任务操作集合
outline: deep
---

# Tasks 任务操作集合

::: warning 实现进度 80% · 进行中
主路径已对齐 Amis 6.13.0：`items` 的 `label` / `key` / `status` 0–5 / `remark`（支持 HTML / Schema）、列名、状态文案与 `statusLabelMap`；`checkApi` 初始拉取 + 有进行中任务时按 `interval`（默认 3000ms）轮询；`submitApi` / `reSubmitApi` 提交、loading spinner、`replaceData`、失败落 `errorStatusCode` 与错误备注；`checkApi`/`submitApi` 未配置按 Amis 提示。`themeCss` / `wrapperCustomStyle` 走全局皮肤管道。
:::

任务操作集合。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **其他**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

`status`：0 未开始、1 就绪、2 进行中、3 出错不可重试、4 已完成、5 出错可重试。`statusTextMap` / `statusLabelMap` 可覆盖默认六档。

## 基本用法

```schema: scope="body"
{
  "type": "tasks",
  "name": "tasks",
  "items": [
    {
      "label": "hive 任务",
      "key": "hive",
      "status": 4,
      "remark": "查看详情<a target=\"_blank\" href=\"http://www.baidu.com\">日志</a>。"
    },
    {
      "label": "小流量",
      "key": "partial",
      "status": 4
    },
    {
      "label": "全量",
      "key": "full",
      "status": 4
    }
  ]
}
```

## 状态

六个状态都会画出对应文案。就绪有「上线」，可重试有「重试」。

```schema: scope="body"
type: tasks
name: tasksStatus
interval: 0
items:
  - label: 未开始
    key: s0
    status: 0
  - label: 就绪
    key: s1
    status: 1
  - label: 进行中
    key: s2
    status: 2
  - label: 出错
    key: s3
    status: 3
    remark: 不可重试
  - label: 已完成
    key: s4
    status: 4
  - label: 可重试
    key: s5
    status: 5
    remark: 可重试
```

> 静态示例里含 status 2（进行中）且未配 `checkApi` 时，Amis 会在轮询时提示「checkApi 没有设置」。这里把 `interval` 设 0 以避免文档页一进来就弹提示；真实轮询看下节。

## checkApi 轮询

`checkApi` 返回 `response.data` 任务数组。挂载时会强制查一次；只要还有 `loadingStatusCode`（默认 2）的任务，就每隔 `interval`（默认 3000ms）再查一次，全部结束即停。

```schema: scope="body"
[
  {
    "type": "tasks",
    "name": "tasks",
    "checkApi": "/api/mock2/task"
  },
  "为了演示，目前获取的状态都是随时间随机出现的。"
]
```

## submitApi / reSubmitApi

`submitApi` 用于就绪任务「上线」，`reSubmitApi` 用于状态 5 的「重试」。请求数据是当前数据域合并该行 `item`；响应 `data` 为数组时整体替换任务列表，为对象时按 `key` 合并到对应行（`replaceData` 时整行替换）。下面的示例用 `mockResponse` 模拟后端返回。

```schema: scope="body"
type: tasks
name: tasksSubmit
submitApi:
  method: post
  url: /api/mock2/task/submit
  mockResponse:
    status: 0
    data:
      key: hive
      label: Hive 运算
      status: 4
      remark: 上线成功
reSubmitApi:
  method: post
  url: /api/mock2/task/resubmit
  mockResponse:
    status: 0
    data:
      key: partial
      label: 小流浪
      status: 4
      remark: 重试成功
items:
  - label: Hive 运算
    key: hive
    status: 1
  - label: 小流浪
    key: partial
    status: 5
    remark: 上次失败
```

## 列名

```schema: scope="body"
type: tasks
name: tasksCols
taskNameLabel: 任务名称
statusLabel: 状态
remarkLabel: 备注说明
operationLabel: 操作
btnText: 上线
retryBtnText: 重试
items:
  - label: hive 任务
    key: col
    status: 5
    remark: 日志
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `type` | `string` | `"tasks"` | 指定为任务列表 |
| `name` | `string` | | 组件名；Vamis 另支持从数据域读同名数组 |
| `items` | `Array` | | `label` / `key` / `status` / `remark` |
| `items[x].status` | `number` | `0` | 0–5 |
| `checkApi` | `API` | | 获取任务状态；返回 `data` 为任务数组 |
| `interval` | `number` | `3000` | 有进行中任务时的轮询间隔（ms） |
| `submitApi` | `API` | | 上线提交接口 |
| `reSubmitApi` | `API` | | 状态 5 重试提交接口 |
| `taskNameLabel` | `string` | `任务名称` | 名称列 |
| `statusLabel` | `string` | `状态` | 状态列 |
| `remarkLabel` | `string` | `备注说明` | 备注列 |
| `operationLabel` | `string` | `操作` | 操作列 |
| `btnText` | `string` | `上线` | 就绪按钮 |
| `retryBtnText` | `string` | `重试` | 可重试按钮 |
| `btnClassName` | `string` | | 操作按钮类名 |
| `retryBtnClassName` | `string` | | 重试按钮类名 |
| `tableClassName` | `string` | | table 类名 |
| `statusTextMap` | `string[]` | 未开始…出错 | 状态文案 |
| `statusLabelMap` | `string[]` | `label-*` 六档 | 状态类名 |
| `initialStatusCode` / `readyStatusCode` / `loadingStatusCode` / `errorStatusCode` / `finishStatusCode` / `canRetryStatusCode` | `number` | 0 / 1 / 2 / 3 / 4 / 5 | 自定义状态码 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- `remark` 支持 HTML / Schema（走 `SchemaRenderer`）；`name` 可回落到数据域同名数组是 Vamis 扩展。
- 进行中行使用 Vamis 共享 `VamisSpinnerMark`（16px），Amis 为 `Icon icon="reload"` 的 Spinner；其余按钮 / 行盒走共享 shadcn 原语，与 Amis raw `<table>` 的细小行高差异见验证规格差异表。
- 提交接口默认 POST 并在无响应 `data` 时 4ms 后重查状态；`checkApi` 未配置而仍有进行中任务的提示文案与 Amis 源码一致。
