---
title: InputDatetimeRange 日期时间范围
outline: deep
---

# InputDatetimeRange 日期时间范围

::: info 实现进度 96% · 进行中
与 `input-date-range` 共用渲染器：桌面单活日历 + 时间列、窄屏 CalendarMobile 范围 + 时间轮播、confirm 草稿、`animation` 游标、`popOverContainerSelector`、`timeConstraints`、范围值 / 分隔符 / extraName / 事件动作已接。
:::

`input-datetime-range` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-datetime-range",
      "name": "select",
      "label": "日期时间范围"
    }
  ]
}
```

## 时间显示到秒

通过 `"timeFormat": "HH:mm:ss"` 设置时间输入框显示秒

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-datetime-range",
      "name": "select",
      "timeFormat": "HH:mm:ss",
      "label": "日期时间范围"
    }
  ]
}
```

## 快捷键

`shortcuts`属性支持自定义日期时间范围快捷键

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-datetime-range",
      "name": "select",
      "label": "日期范围",
      "shortcuts": "today,yesterday,1dayago,7daysago"
    }
  ]
}
```

快捷键也支持使用表达式的写法，可以使用这种方式自定义快捷键

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-datetime-range",
      "name": "select",
      "label": "日期范围",
      "inputFormat": "YYYY-MM-DD HH:mm:ss",
      "timeFormat": "HH:mm:ss",
      "format": "x",
      "shortcuts": [
        {
          "label": "1天前",
          "startDate": "${DATEMODIFY(NOW(), -1, 'day')}",
          "endDate": "${NOW()}"
        },
        {
          "label": "1个月前",
          "startDate": "${DATEMODIFY(NOW(), -1, 'months')}",
          "endDate": "${NOW()}"
        },
        {
          "label": "本季度",
          "startDate": "${STARTOF(NOW(), 'quarter')}",
          "endDate": "${ENDOF(NOW(), 'quarter')}"
        }
      ]
    }
  ]
}
```

## 存成两个字段

默认日期范围存储一个字段，用 `delimiter` 分割，如果配置 `extraName` 则会存两个字段。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-datetime-range",
      "name": "begin",
      "extraName": "end",
      "label": "日期范围"
    }
  ]
}
```

## 属性表

除了支持 [普通表单项属性表](./formitem#%E5%B1%9E%E6%80%A7%E8%A1%A8) 中的配置以外，还支持下面一些配置

| 属性名 | 类型 | 默认值 | 说明 |
| ------------------------ | ---------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| valueFormat | `string` | `X` | [日期时间选择器值格式](./input-datetime#%E5%80%BC%E6%A0%BC%E5%BC%8F) |
| displayFormat | `string` | `YYYY-MM-DD` | [日期时间选择器显示格式](./input-datetime#%E6%98%BE%E7%A4%BA%E6%A0%BC%E5%BC%8F) |
| placeholder | `string` | `"请选择日期范围"` | 占位文本 |
| shortcuts | `string \| string[] \| Array<{label: string; startDate: string; endDate: string}>` | `"yesterday,7daysago,prevweek,thismonth,prevmonth,prevquarter"` | 日期范围快捷键，详情参考[快捷键](./input-date-range#快捷键) |
| minDate | `string` |  | 限制最小日期时间，用法同 [限制范围](./input-datetime#%E9%99%90%E5%88%B6%E8%8C%83%E5%9B%B4) |
| maxDate | `string` |  | 限制最大日期时间，用法同 [限制范围](./input-datetime#%E9%99%90%E5%88%B6%E8%8C%83%E5%9B%B4) |
| utc | `boolean` | `false` | [保存 UTC 值](./input-datetime#utc) |
| clearable | `boolean` | `true` | 是否可清除 |
| animation | `boolean` | `true` | 是否启用游标动画 |
| extraName | `string` |  | 是否存成两个字段 |
| popOverContainerSelector | `string` |  | 弹层挂载位置选择器，会通过`querySelector`获取 |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。

| 事件名称 | 事件参数                  | 说明                             |
| -------- | ------------------------- | -------------------------------- |
| change   | `[name]: string` 组件的值 | 时间值变化时触发                 |
| focus    | `[name]: string` 组件的值 | 输入框获取焦点(非内嵌模式)时触发 |
| blur     | `[name]: string` 组件的值 | 输入框失去焦点(非内嵌模式)时触发 |

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定`actionType: 动作名称`、`componentId: 该组件id`来触发这些动作，动作配置可以通过`args: {动作配置项名称: xxx}`来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置                                    | 说明                                                     |
| -------- | ------------------------------------------- | -------------------------------------------------------- |
| clear    | -                                           | 清空                                                     |
| reset    | -                                           | 将值重置为初始值。否则为`resetValue`         |
| setValue | `value: string` 更新的时间区间值，用`,`隔开 | 更新数据，依赖格式`format`，例如 '1650556800,1652889599' |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 与 `input-date-range` 同一实现：桌面单活面板（日期面板 + 时间列总宽 449.8×373）、窄屏 CalendarMobile 范围 + 时间轮播、confirm 草稿、`animation` 游标、`popOverContainerSelector`、`timeConstraints` 已与 Amis 6.13.0 双站核。
- 窄屏为 Amis 同构 CalendarMobile（深色走 Vamis token，Amis 源码 `.CalendarMobile-pop` 固定浅底），桌面 Escape 关闭为 Vamis 无障碍扩展；embed 日历 Amis 6.13 上游渲染为空，Vamis 显示真实只读面板。
- 双站桌面 / 375 × 浅 / 深证据见 `/tmp/vamis-date-family-verify/`。
