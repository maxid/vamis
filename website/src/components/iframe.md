---
title: iFrame
outline: deep
---

# iFrame

::: warning 实现进度 90% · 进行中
IFrame 原生属性/动态 src/父子通信/resize/事件/动作
:::

`iframe` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本使用

内嵌外部站点，可用 iframe 来实现。

```schema: scope="body"
{
  "type": "iframe",
  "src": "https://github.com/maxid/vamis",
  "height": 300
}
```

## src 使用动态数据

### 数据域变量

```schema:
{
  "type": "page",
  "data": {
    "iframeSrc": "https://github.com/maxid/vamis"
  },
  "body": {
    "type": "iframe",
    "src": "${iframeSrc}",
    "height": 300
  }
}
```

## 其它原生 iframe 属性

还支持以下原生 iframe 属性，具体配置项请[参考](https://developer.mozilla.org/zh-CN/docs/Web/HTML/Element/iframe)。

- name
- allow
- sandbox
- referrerpolicy

## 支持 base64 格式

`src`属性支持传入符合 base64 编码标准的 [MIME 类型](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Basics_of_HTTP/MIME_types)字符串，具体效果参考[示例](../../../examples/iframe)

## 如何和 iframe 通信

#### Vamis 向 iframe 通信

在 iframe 页面中添加`message`事件监听器，在 iframe 初始化、更新或者接收到其他组件发送数据的时候，会通过 `postMessage` 发送当前数据域数据，iframe 页面的事件监听器中可以通过`e.data`进行获取：

```js
window.addEventListener('message', e => {
  // e.data 获取当前数据域数据，进行使用
});
```

`e.data` 格式及参数说明：

```json
{
  "type": "amis:init", // 当前事件类型
  "data": {
    //... 当前数据域数据
  }
}
```

- **type**: 当前事件类型
  - amis:init：初始化的时候触发
  - amis:update：组件更新时触发
  - amis:receive：组件通过 target 接收到其他组件发送来数据的时候
- **data**：当前数据源数据

> 如果是 webpack 开发环境，注意过滤掉`webpackOk`类型消息

#### iframe 页面向 Vamis 通信

可以通过以下两种方式实现 iframe 页面向 Vamis 通信：

- 方式一：通过 events 属性，基于[Action](./action)实现，有一定的局限性。
- 方式二：通过 onEvent 属性，基于[事件动作](/concepts/event-action)实现，更灵活。

> 注意：如果同时配置了 events 和 onEvent，Vamis 都会执行，且 onEvent 配置的动作行为会先于 events 执行。

步骤如下：

1. 在 iframe 页面中定义消息名称和需要传递的数据。获取父级 window，并使用`postMessage`传递数据，格式如下，：

```js
window.parent.postMessage(
  {
    type: 'amis:detail',
    data: {
      iframeId: '111'
    }
  },
  '*'
);
```

`message`格式：

- `type`: 标识要触发的 Vamis 行为，请使用 `amis:xxx` 的兼容格式，这里我们设置为配置好的`detail`事件
- `data`: 传给 Vamis 的数据，Vamis 会将该数据与当前数据域进行合并使用

2. 在 Vamis 的 iframe 组件中指明需要监听的消息名称，以及需要执行的动作。

```json
// 方式一：即在 vamis 的 iframe 配置项中配置 events 对象
{
  "type": "iframe",
  "src": "http://www.xxx.com",
  "events": {
    "detail": {
      "actionType": "dialog", // 弹窗动作
      "dialog": {
        "title": "弹框",
        "body": "iframe 传给 vamis 的 id 是：${iframeId}" // 在弹框中渲染`"iframe 传给 vamis 的 id 是：${iframeId}"`这段模板，即111
      }
    }
  }
}

// 方式二：即在 vamis 的 iframe 配置项中配置 onEvent 对象
{
  "type": "iframe",
  "src": "http://www.xxx.com",
  "onEvent": {
    "detail": {
      "actions": [
        // 动作 1，弹窗动作
        {
          "actionType": "dialog",
          "dialog": {
            "title": "弹框",
            "body": "iframe 传给 vamis 的 id 是：${iframeId}" // 在弹框中渲染`"iframe 传给 vamis 的 id 是：${iframeId}"`这段模板，即111
          }
        },
        // 动作 2，触发指定组件的特性动作
        {
          "actionType": "crud",
          "componentId": "form01",
          "data": {
            "iframeId": "${iframeId}" // 刷新请求参数为`"iframe 传给 vamis 的 id 是：${iframeId}"`这段模板，即111
          }
        }
      ]
    }
  }
}
```

## 设置高度自适应

默认 Vamis 中只支持给 iframe 配置固定高度，我们可以通过上面说到的通信机制实现高度自适应。

1. 首先在 iframe 页面中获取到页面高度
2. 通过 `amis:resize` 兼容事件，将高度信息发送给 Vamis

```js
window.parent.postMessage(
  {
    type: 'amis:resize',
    data: {
      height: 400
    }
  },
  '*'
);
```

这样就可以动态设置 iframe 组件高度

## 属性表

| 属性名         | 类型               | 默认值     | 说明                 |
| -------------- | ------------------ | ---------- | -------------------- |
| type           | `string`           | `"iframe"` | 指定为 iFrame 渲染器 |
| className      | `string`           |            | iFrame 的类名        |
| frameBorder    | `Array`            |            | frameBorder          |
| style          | `object`           |            | 样式对象             |
| src            | `string`           |            | iframe 地址          |
| allow          | `string`           |            | allow 配置           |
| sandbox        | `string`           |            | sandbox 配置         |
| referrerpolicy | `string`           |            | referrerpolicy 配置  |
| height         | `number`或`string` | `"100%"`   | iframe 高度          |
| width          | `number`或`string` | `"100%"`   | iframe 宽度          |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：对齐 Amis 6.13.0 `IFrame.tsx`：`src`（模板 `${}` / URL 对象 / base64 data URL；非法 scheme 返回 `<p>iframe 地址不合法</p>`）、`width`/`height`（默认 100%，数字转 px，style 合并）、`name`/`allow`/`sandbox`/`referrerpolicy`/`frameBorder`/`className`/`style`；iframe ref 注册 scoped 组件 `reload`/`receive`；load 后向子页 `postMessage({type:"amis:init",data})`，data 变化发 `amis:update`，`receive` 发 `amis:receive`，`amis:resize` 更新宽高；监听 window message 解析 `amis:xxx` 并合并数据触发 `onEvent`（优先、可 preventDefault）与旧 `events[type]` 动作。

- 双站桌面浅色 2 例 iframe 盒 764×300、width/height、frameBorder 0、无边框样式一致；Amis src 指向 Amis 仓库地址、Vamis 指向 github.com/maxid/vamis（Vamis 文档品牌 URL），iframe 背景透明与 Amis 一致。
- HTTPS 页内嵌 http 地址的 `Iframe.invalidProtocol` 提示按源码保留；GitHub frame-ancestors 拒绝为外部站点 CSP（两端相同）；`themeCss` 走全局。