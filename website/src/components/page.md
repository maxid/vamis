---
title: Page 页面
outline: deep
---

# Page 页面

::: info 实现进度 100% · 已完成
文档主路径已对齐：独立数据域、URL 查询种子、`initApi` overlay、轮询（`silentPolling` 只隐藏轮询加载层）、aside、reload / setValue（含 override）、`css` / remark、完整事件对象（`event.data` / `__rendererData` / `preventDefault` / `stopPropagation` / `setData`）、移动端 `pullRefresh`（手势、文案、loading、`reload()` 与 `pullRefresh` 事件可取消）。根 / header / aside 用 `div` 组装（对齐 Amis）。
:::

`page` 是页面入口容器，对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **布局**。对照进度以仓库组件 P0 TODO 为准。

默认铺满布局槽（`w-full min-w-0`），不必先写 `size` / `w-full`。作者态 YAML 与 JSON 同等有效。根、工具栏区、侧栏都是 `div`（对齐 Amis），避免宿主给 `header` / `aside` 写的全局样式漏进来；页面标题仍用 `h1`。

## 基本用法

内容区可以是字符串，也可以继续嵌套其它组件。

```schema
{
  "type": "page",
  "title": "标题",
  "body": "Hello World!"
}
```

## 数据域

Page 会新建一层数据域（D1）。根 Scope 先吃地址栏 query（`?word=myquery` → `${word}`），再合并 `env.initialData` / 入参 `data`；本页 `data` 与 `initApi` 返回盖在上面。子节点沿数据链向上找，`${__super.word}` 读上一层。

```schema
{
  "type": "page",
  "body": {
    "type": "tpl",
    "tpl": "URL word=${word|default:'(无)'}。地址栏加上 ?word=myquery 后刷新即可看到。"
  }
}
```

## 渲染组件

内容区同样可以渲染各种组件。下面是一个表单。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-text",
      "name": "name",
      "label": "姓名："
    }
  ]
}
```

## 在其他区域渲染组件

Page 默认分成内容区（`body`）、侧边栏（`aside`）和工具栏（`toolbar`）。这些区域都是 Page 的子节点，读同一份页面数据。

```schema
{
  "type": "page",
  "aside": [
    {
      "type": "tpl",
      "tpl": "这是侧边栏部分"
    }
  ],
  "toolbar": [
    {
      "type": "tpl",
      "tpl": "这是工具栏部分"
    }
  ],
  "body": [
    {
      "type": "tpl",
      "tpl": "这是内容区"
    }
  ]
}
```

## 页面初始化请求

配置 `initApi` 后，Page **挂载时拉一次**，把返回的 `data` 放进本页 overlay，子节点用 `${date}` 就能读到。地址里没有 `$` 时，后续数据变化不会重拉（对齐 Amis）。GET 默认**不**把当前数据域拼进 query（`/api/mock2/page/initData` 就只请求这个地址）。默认会拉（`initFetch` 为 true）；可用 `initFetch: false` 或 `initFetchOn` 表达式关掉首次请求。要重复拉：配 `interval`，或显式 `reload`。

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData",
  "body": [
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}"
    }
  ]
}
```

接口规范见 [API](/types/api)。adaptor / `replaceData` 等管线仍是 D3，尚未落地。

## 轮询初始化接口

1. 配置 `initApi`；
2. 配置 `interval`：单位毫秒，最小 1000。

请求成功后才会继续下一轮。Page 默认在 `initApi` 请求期间显示遮罩 + Spinner；`silentPolling: true` 只让轮询请求隐藏加载层并不弹错误通知，首次加载与手动 `reload` 仍显示加载层。

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData",
  "interval": 3000,
  "body": [
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}"
    }
  ]
}
```

满足条件时停止轮询，写 `stopAutoRefreshWhen`。Amis 示例用 `this.time % 5`；Vamis 同样把 `this` 指到当前数据域。

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData",
  "stopAutoRefreshWhen": "this.time % 5",
  "interval": 3000,
  "body": [
    {
      "type": "tpl",
      "tpl": "当前时间戳是：${date}"
    }
  ]
}
```

## 下拉刷新

通过配置 `pullRefresh`，可以设置下拉刷新功能（仅用于移动端：`env.mobileUI` 为 true，或 schema 显式 `mobileUI: true`；`useMobileUI: false` 关闭）。默认 `{disabled: true}`；改为 `disabled: false` 后，Page 内容由 PullRefresh 包裹。下拉超过 28px 释放时先派发 `pullRefresh` 事件，再 `reload()` 重新请求 `initApi`；动作里可写 `preventDefault: true`（或自定义动作调用 `event.preventDefault()`）取消本次 reload。桌面端不渲染包裹层，默认行为不变。

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData",
  "pullRefresh": {
    "disabled": false
  },
  "body": [
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}"
    }
  ]
}
```

配置下拉刷新文案

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData",
  "pullRefresh": {
    "disabled": false,
    "pullingText": "继续下拉",
    "loosingText": "可以释放了"
  },
  "body": [
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}"
    }
  ]
}
```

> 对齐 Amis 6.13.0 源码：`PullRefresh` 实际只读取 `contentText` 对象里的文案（`normalText` / `pullingText` / `loosingText` / `loadingText` / `successText` / `completedText`）；Page schema 上的顶层 `pullingText` / `loosingText` 会被透传但不生效。要换文案请写 `contentText`：

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData",
  "pullRefresh": {
    "disabled": false,
    "contentText": {
      "pullingText": "继续下拉",
      "loosingText": "可以释放了"
    }
  },
  "body": [
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}"
    }
  ]
}
```

`pullRefresh` 对象会透传到 PullRefresh 组件，可配 `loading` / `loadingDuration` / `successDuration` / `completed` / `direction: "up"`（上拉）/ `showIcon` / `showText` / `iconType` / `color`。释放时若 `loadingDuration` 为真，内容停在 28px 的 loading 态并显示 `loadingText`（`loading` 为 true 时再显示 Spinner 图标）；`successDuration` 配合 `loading` 由 true 变 false 展示成功文案。Page 自身的 `initApi` 加载遮罩仍在请求期间显示在内容区。

下拉释放会派发 `pullRefresh` 事件（`event.data` 为当前数据域），可用于提示或 `preventDefault` 取消本次 reload：

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData",
  "pullRefresh": {
    "disabled": false
  },
  "onEvent": {
    "pullRefresh": {
      "actions": [
        {
          "actionType": "toast",
          "args": {
            "msg": "触发 pullRefresh，当前数据时间：${date}"
          }
        }
      ]
    }
  },
  "body": [
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}"
    }
  ]
}
```

## CSS 变量

`cssVars` 写在 schema 上，会映射到 shadcn token（例如 Amis `--text-color` → `--foreground`）。

```schema
{
  "type": "page",
  "cssVars": {
    "--text-color": "#108cee"
  },
  "body": {
    "type": "form",
    "wrapWithPanel": false,
    "body": [
      {
        "type": "input-text",
        "label": "文本框",
        "name": "text"
      }
    ]
  }
}
```

## 自定义 CSS

`css` 是选择器到声明的对象。Page 会插入一个 `<style>`，随页面卸载一起拿走（不写进 `document.head`）。选择器和属性值会丢掉含 `</`、`@import`、`expression(` 的内容。

```schema
{
  "type": "page",
  "css": {
    ".myClass": {
      "color": "blue"
    }
  },
  "body": {
    "type": "tpl",
    "tpl": "文本",
    "className": "myClass"
  }
}
```

## aside 可调整宽度

`asideResizor: true` 后可拖宽，夹在 `asideMinWidth` / `asideMaxWidth` 之间（未写时约 160–400）。

```schema
{
  "type": "page",
  "asideResizor": true,
  "asideMinWidth": 150,
  "asideMaxWidth": 400,
  "aside": [
    {
      "type": "tpl",
      "tpl": "这是侧边栏部分"
    }
  ],
  "body": [
    {
      "type": "tpl",
      "tpl": "这是内容区"
    }
  ]
}
```

## aside 位置固定

`asideSticky` 默认开启，侧栏 `position: sticky`。

## aside 展示位置

`asidePosition: right` 把侧栏换到右边。

```schema
{
  "type": "page",
  "asideResizor": true,
  "asidePosition": "right",
  "aside": [
    {
      "type": "tpl",
      "tpl": "这是侧边栏部分"
    }
  ],
  "body": [
    {
      "type": "tpl",
      "tpl": "这是内容区"
    }
  ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `type` | `string` | `"page"` | 指定为 Page |
| `title` | [SchemaNode](/types/schemanode) | | 页面标题。字符串走 tpl；对象走子渲染器 |
| `subTitle` | [SchemaNode](/types/schemanode) | | 副标题，同上 |
| `remark` | [Remark](/components/remark) / `string` | | 标题旁的提示图标。字符串当 `content`；对象交给 remark 渲染器 |
| `aside` | [SchemaNode](/types/schemanode) | | 侧栏 |
| `asideResizor` | `boolean` | | 侧栏可拖宽 |
| `asideMinWidth` | `number` | `160` | 拖宽下限（未写时） |
| `asideMaxWidth` | `number` | `400` | 拖宽上限（未写时） |
| `asideSticky` | `boolean` | `true` | 侧栏 CSS sticky |
| `asidePosition` | `"left" \| "right"` | `"left"` | 侧栏位置 |
| `toolbar` | [SchemaNode](/types/schemanode) | | 顶栏右侧（无标题时仍在顶部） |
| `body` | [SchemaNode](/types/schemanode) | | 内容区 |
| `className` | `string` | | 外层 class，由 SchemaRenderer 套上。`rounded-lg` 会打穿到 Page，左上右上圆角（Vamis 优化，默认直角） |
| `rounded` | `boolean` | `false` | **Vamis 优化**。默认直角对齐 Amis；`true` 时左上 / 右上走 `--borderRadiusLg`（8px） |
| `cssVars` | `object` | | 自定义 CSS 变量 |
| `css` | `object` | | 选择器 → 声明，注入 `<style>` |
| `toolbarClassName` / `bodyClassName` / `asideClassName` / `headerClassName` | `string` | | 打到对应区域，走 `resolveClassName`。不搬 Amis 默认的 `wrapper` / `bg-light` 类名 |
| `initApi` | [API](/types/api) | | 拉初始数据。返回字段进入本页 overlay |
| `initFetch` | `boolean` | `true` | 是否首次拉取 |
| `initFetchOn` | [表达式](/concepts/expression) | | 是否首次拉取 |
| `interval` | `number` | | 轮询间隔（最小 1000） |
| `silentPolling` | `boolean` | `false` | 轮询时隐藏加载层，失败时不 notify；不影响首次加载与手动 `reload` |
| `stopAutoRefreshWhen` | [表达式](/concepts/expression) | | 为真则停止轮询 |
| `pullRefresh` | `object` | `{disabled: true}` | 移动端下拉刷新配置；`disabled: false` 开启。透传 `contentText`（文案对象）及 PullRefresh 参数（`loading` / `loadingDuration` / `successDuration` / `completed` / `direction` / `showIcon` / `showText` / `iconType` / `color`）。顶层 `pullingText` / `loosingText` 为 Amis Page 声明，6.13.0 `PullRefresh` 实际读 `contentText` |
| `data` | `object` | | 静态数据，写入本页 Scope，覆盖父级与 URL 同名键 |
| `onEvent` | `object` | | 见事件表 |

## 事件表

可以用 `onEvent` 监听，再配 `actions`。公式可读 `${字段}`、`${event.data.字段}`、`${__rendererData}`。动作上的 `preventDefault` / `stopPropagation` / `ignoreError` 已生效；`event.setData()` 会改后续动作看到的 `event.data`。

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| `init` | 当前数据域 | 插入 DOM 时 |
| `inited` | `responseData` / `responseStatus` / `responseMsg`，以及接口字段 | `initApi` 结束（成功或失败） |
| `pullRefresh` | 当前数据域 | 仅移动端开启下拉刷新后，下拉释放时触发；`preventDefault` 可取消 reload |

### init 和 inited

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData",
  "body": [
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}"
    }
  ],
  "onEvent": {
    "init": {
      "actions": [
        {
          "actionType": "toast",
          "args": {
            "msgType": "info",
            "msg": "init"
          }
        }
      ]
    },
    "inited": {
      "actions": [
        {
          "actionType": "toast",
          "args": {
            "msgType": "info",
            "msg": "${event.data.responseData|json}"
          }
        }
      ]
    }
  }
}
```

## 动作表

其它组件通过 `actionType` + `componentId`（或 `target`）触发。参数可写在 `args`。详见 [事件动作](/concepts/event-action)。

| 动作名称 | 动作配置 | 说明 |
|----------|----------|------|
| `reload` | 可选 `data`；`dataMergeMode: override` 覆盖 | 先把 `data` 写入 overlay，再请求 `initApi` |
| `setValue` | `args.value` 对象；`dataMergeMode: override` 覆盖 | 更新 overlay。默认合并 |

### reload

#### 只做刷新

只配 `componentId` 即可重新拉 `initApi`。

```schema
{
  "type": "page",
  "id": "page_reload_1",
  "initApi": "/api/mock2/page/initData",
  "body": [
    {
      "type": "button",
      "label": "刷新Page数据加载请求",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "page_reload_1",
              "actionType": "reload"
            }
          ]
        }
      }
    },
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}"
    }
  ]
}
```

#### 发送数据并刷新

配置了 `data` 时，先合并进 overlay 再请求。`"dataMergeMode": "override"` 会先清空本页 overlay。

```schema
{
  "type": "page",
  "id": "page_reload_2",
  "initApi": "/api/mock2/page/initData",
  "body": [
    {
      "type": "button",
      "label": "刷新Page数据加载请求，并将我的年龄设置为18",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "page_reload_2",
              "actionType": "reload",
              "data": {
                "age": 18
              }
            }
          ]
        }
      }
    },
    {
      "type": "tpl",
      "tpl": "当前时间是：${date}， 我的年龄：${age|default:'-'}"
    }
  ]
}
```

### setValue

#### 合并数据

默认与目标组件数据合并。

```schema
{
  "type": "page",
  "id": "page02",
  "initApi": "/api/mock2/page/initData",
  "body": [
    {
      "type": "button",
      "label": "更新数据",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "page02",
              "actionType": "setValue",
              "args": {
                "value": {"date": "2023-05-01"}
              }
            }
          ]
        }
      }
    },
    {
      "type": "tpl",
      "tpl": "标题：${title} 当前时间是：${date}"
    }
  ]
}
```

#### 覆盖数据

`"dataMergeMode": "override"` 用新对象替换 overlay（接口字段若没写进 `value` 就会消失）。

```schema
{
  "type": "page",
  "id": "page02-override",
  "initApi": "/api/mock2/page/initData",
  "body": [
    {
      "type": "button",
      "label": "覆盖数据",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "page02-override",
              "actionType": "setValue",
              "args": {
                "value": {"date": "2023-05-01"}
              },
              "dataMergeMode": "override"
            }
          ]
        }
      }
    },
    {
      "type": "tpl",
      "tpl": "标题：${title|default:'-'} 当前时间是：${date}"
    }
  ]
}
```

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- `pullRefresh` 已接（仅移动端）。Amis 6.13.0 `PullRefresh` 只消费 `contentText.*`，顶层 `pullingText` / `loosingText` 会被忽略；Vamis 保持一致，并额外提供 `contentText` 活示例。
- Amis 文档站移动预览 iframe 只引入 `en-US` 语料、默认 locale 却是 `zh-CN`，原生示例里 `normalText` 等会直接显示 `pullRefresh.*` key；Vamis 内置 zh-CN / en-US 语料，默认文案为空与中文 / 英文 locale 正常显示。
- 可见性守卫：Amis `useOnScreen(loadingRef)` 观察被 `translateY(-100%)` 移到视口外的 header，Page 在视口顶部时 `isIntersecting` 恒为 false，手势无法开始。Vamis 保留 IntersectionObserver 可见性守卫但观察 `.vamis-pull-refresh` 根节点，正常顶部 Page 也能下拉；Page 顶部本身有留白时两站逐状态一致。
- 375px 下 PullRefresh 文案继承根字号：Amis 移动端为 16px、Vamis 为 14px（既有全局移动 typography token 差异）。
- `silentPolling` 不控制加载动画。
- 动作控制流（循环 / switch / parallel / 广播）仍是 D4 P1。
- `css` 挂在 Page 节点上，不写 `document.head`。
- 默认无圆角（对齐 Amis Page）。schema `rounded` / `className: rounded-lg` 是过渡写法；直角 / 圆角将改成 Vamis chrome 全局开关，不再按 type 声明。
