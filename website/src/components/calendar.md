---
title: Calendar 日历日程
outline: deep
---

# Calendar 日历日程

::: info 实现进度 95% · 进行中
文档主路径已对齐：`value`、`schedules`、默认色循环、`largeMode` 跨日连条与格子样式、年/月滚轮、点击日程点弹出内容、`todayActiveStyle`。月历与 `input-date` 共用 `DateCalendarPanel`（对齐 Amis Calendar extends DateControlRenderer）。2026-12-24 补点日期写回 `valueFormat || format || 'X'`（默认 unix 秒）、`change` / `click` / `mouseenter` / `mouseleave` 事件（参数 `value`，有 `name` 时同时落该字段）及 `setValue`（`componentId` / `id`）/ `clear` / `reset` 组件动作。面板色走 `--cal-*`（深色跟 Select 菜单）。
:::

日历里展示日程。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

设置 `schedules`。`value` 是 unix 秒，对应 2021 年 12 月。

```schema: scope="body"
type: calendar
value: "1638288000"
schedules:
  - startTime: "2021-12-11 05:14:00"
    endTime: "2021-12-11 06:14:00"
    content: 这是一个日程1
  - startTime: "2021-12-21 05:14:00"
    endTime: "2021-12-22 05:14:00"
    content: 这是一个日程2
```

## 自定义颜色

`className` 参考背景色 helper。没写则按 `scheduleClassNames` 循环。

```schema: scope="body"
type: calendar
value: "1638288000"
schedules:
  - startTime: "2021-12-11 05:14:00"
    endTime: "2021-12-11 06:14:00"
    content: 这是一个日程1
    className: bg-success
  - startTime: "2021-12-21 05:14:00"
    endTime: "2021-12-22 05:14:00"
    content: 这是一个日程2
    className: bg-info
```

## 自定义日程展示

点击日程点默认弹出「日程」表。也可以用 `scheduleAction` 换成抽屉等。

```schema: scope="body"
type: calendar
value: "1638288000"
schedules:
  - startTime: "2021-12-11 05:14:00"
    endTime: "2021-12-11 06:14:00"
    content: 这是一个日程1
  - startTime: "2021-12-21 05:14:00"
    endTime: "2021-12-22 05:14:00"
    content: 这是一个日程2
scheduleAction:
  actionType: drawer
  drawer:
    title: 日程
    body:
      type: table
      columns:
        - name: time
          label: 时间
        - name: content
          label: 内容
      data: "${scheduleData}"
```

## 支持从数据源中获取日程

```schema
type: page
data:
  schedules:
    - startTime: "2021-12-11 05:14:00"
      endTime: "2021-12-11 06:14:00"
      content: 这是一个日程1
    - startTime: "2021-12-21 05:14:00"
      endTime: "2021-12-22 05:14:00"
      content: 这是一个日程2
body:
  type: calendar
  value: "1638288000"
  schedules: "${schedules}"
```

## 放大模式

```schema: scope="body"
type: calendar
value: "1638288000"
largeMode: true
schedules:
  - startTime: "2021-12-10 23:59:59"
    endTime: "2021-12-11 00:00:00"
    content: 这是一个日程1
  - startTime: "2021-12-12 00:00:00"
    endTime: "2021-12-13 00:00:01"
    content: 这是一个日程2
  - startTime: "2021-12-20 05:14:00"
    endTime: "2021-12-21 05:14:00"
    content: 这是一个日程3
  - startTime: "2021-12-21 05:14:00"
    endTime: "2021-12-22 05:14:00"
    content: 这是一个日程4
  - startTime: "2021-12-22 02:14:00"
    endTime: "2021-12-23 05:14:00"
    content: 这是一个日程5
  - startTime: "2021-12-22 02:14:00"
    endTime: "2021-12-22 05:14:00"
    content: 这是一个日程6
  - startTime: "2021-12-22 02:14:00"
    endTime: "2021-12-22 05:14:00"
    content: 这是一个日程7
  - startTime: "2021-12-25 12:00:00"
    endTime: "2021-12-25 15:00:00"
    content: 这是一个日程8
```

## 今日高亮样式自定义

```schema: scope="body"
type: calendar
value: NOW()
todayActiveStyle:
  backgroundColor: "#ef4444 !important"
  color: "#f8f9fa"
  border: none
  borderRadius: 15px
schedules:
  - startTime: "2021-12-11 05:14:00"
    endTime: "2021-12-11 06:14:00"
    content: 这是一个日程1
  - startTime: "2021-12-21 05:14:00"
    endTime: "2021-12-22 05:14:00"
    content: 这是一个日程2
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| type | `string` | `"calendar"` | 指定为 calendar 渲染器 |
| value | `string` | | 当前月。unix 秒、日期字符串或 `NOW()` |
| schedules | `Array` 或 `string` | | 日程，静态或从上下文取 |
| scheduleClassNames | `string[]` | `['bg-warning', 'bg-danger', 'bg-success', 'bg-info', 'bg-secondary']` | 未写 className 时循环 |
| scheduleAction | SchemaNode | | 自定义日程展示。未写则弹出默认「日程」对话框 |
| largeMode | `boolean` | `false` | 放大模式，格子里直接出内容 |
| todayActiveStyle | `object` | | 今日格子的自定义样式 |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`来获取事件产生的数据（`< 2.3.2 及以下版本 为 ${event.data.[事件参数名]}`），详细请查看[事件动作](/concepts/event-action)。

| 事件名称   | 事件参数                 | 说明               |
| ---------- | ------------------------ | ------------------ |
| change     | `value: string` 组件的值 | 时间值变化时触发   |
| click      | `value: string` 组件的值 | 点击日期时触发     |
| mouseenter | `value: string` 组件的值 | 鼠标移入日期时触发 |
| mouseleave | `value: string` 组件的值 | 鼠标移出日期时触发 |

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定`actionType: 动作名称`、`componentId: 该组件id`来触发这些动作，动作配置可以通过`args: {动作配置项名称: xxx}`来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置                 | 说明                                             |
| -------- | ------------------------ | ------------------------------------------------ |
| clear    | -                        | 清空                                             |
| reset    | -                        | 将值重置为初始值。否则为`resetValue` |
| setValue | `value: string` 更新的值 | 更新数据                                         |

## Calendar 属性表

| 属性名             | 类型                                                                                      | 默认值                                                                 | 说明                                                                                                                                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| type               | `string`                                                                                  | `"calendar"`                                                           | 指定为 calendar 渲染器                                                                                                                                                                                                          |
| schedules          | `Array<{startTime: string, endTime: string, content: any, className?: string}> \| string` |                                                                        | 日历中展示日程，可设置静态数据或从上下文中取数据，startTime 和 endTime 格式参考[文档](https://momentjs.com/docs/#/parsing/string/)，className 参考[背景色](/style/background/background-color) |
| scheduleClassNames | `Array<string>`                                                                           | `['bg-warning', 'bg-danger', 'bg-success', 'bg-info', 'bg-secondary']` | 日历中展示日程的颜色，参考[背景色](/style/background/background-color)                                                                                                                         |
| scheduleAction     | `SchemaNode`                                                                              |                                                                        | 自定义日程展示                                                                                                                                                                                                                  |
| largeMode          | `boolean`                                                                                 | `false`                                                                | 放大模式                                                                                                                                                                                                                        |
| todayActiveStyle   | `Record<string, any>`                                                                     |                                                                        | 今日激活时的自定义样式                                                                                                                                                                                                          |

## 和 Amis 文档的差异
- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- Calendar 在 Amis 里挂在 InputDate embed 上；Vamis 独立渲染 `DateCalendarPanel`，但事件 / 写值格式与 `DateControl.handleChange / handleClick / setData` 对齐：`change`、`click`、`mouseenter`、`mouseleave`，组件动作 `setValue` / `clear` / `reset`。
- Vamis 仍是紧凑月历（240px；Amis `.rdt` 242px）、`largeMode` 格子高度与条数有差、全局移动字号与深色色阶不同，已写入验证规格差异表。
- Amis 同 type 挂在 InputDate embed 上。Vamis 用同一套周一 7 列紧凑月历（不用 helper `grid-cols-7`，那个 class 实际是 6 列）。顶栏用 SVG 箭头；点「2021年 / 12月」切年、月。窄屏是 取消/确认 滚轮：选月是「选择年月」两年列、当前项居中、无滚动条、上下渐浅。`largeMode` 跨日连条；点击日程点或放大格弹出内容。Calendar 默认没有时/分列（那是 `input-datetime`）。
