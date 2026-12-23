---
title: Log 实时日志
outline: deep
---

# Log 实时日志

::: warning 实现进度 85% · 进行中
Log 流式读取/ANSI/操作栏/行号/过滤/清空/rowHeight 虚拟化
:::

`log` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

用于实时显示日志或程序输出结果。

## 基本用法

通过设置 source 来获取日志，支持 ANSI 基本颜色显示。

```json
{
  "type": "log",
  "height": 300,
  "source": "http://localhost:3000/"
}
```

由于缺少线上服务，所以这个例子无法在线演，它的运行效果如下图所示

![示例](https://suda.cdn.bcebos.com/images%2Famis%2Flog.gif)

### 后端实现参考

后端需要通过流的方式输出结果，比如 Node 实现示例：

```javascript
const http = require('http');

let app = http.createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/plain',
    'Access-Control-Allow-Origin': 'http://localhost:8888',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': '*'
  });

  let index = 1;
  let timer = setInterval(() => {
    if (index < 50) {
      // 每次 write 都会立刻传给前端
      res.write(`line: ${index}\n`);
      index += 1;
    } else {
      res.end('end');
      clearInterval(timer);
    }
  }, 100);
});

app.listen(3000, '127.0.0.1');
console.log('Node server running on port 3000');
```

其它语言请查找如何使用 stream 的方式返回内容，比如 Spring 的 `StreamingResponseBody`：

```java
@Controller
public class StreamingResponseBodyController {
    @GetMapping("/logs")
    public ResponseEntity<StreamingResponseBody> handleLog() {
        StreamingResponseBody stream = out -> {
          for (int i = 0; i < 1000; i++) {
            String msg = "log" + " @ " + new Date();
            out.write(msg.getBytes());
            out.flush();
          }
          out.close();
        };
        return new ResponseEntity(stream, HttpStatus.OK);
    }
}
```

需要注意有些反向代理有 buffer 设置，比如 nginx 的 [proxy_buffer_size](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_buffer_size)，它会使得即便后端返回内容也需要等 buffer 满了才会真正返回前端，如果需要更实时的效果就需要关掉此功能。

### 轮询方案

如果后端无法提供流的方式，也可以通过轮询的方式获取数据，比如：

```schema
{
  "type": "page",
  "title": "轮询日志演示，当秒钟到 59 时会停止轮询",
  "body": [
    {
      "type": "service",
      "api": {
        "method": "get",
        "url": "/api/mock2/log/date?offset=${offset}",
        "autoRefresh": false,
        "concatDataFields": "log"
      },
      "silentPolling": true,
      "interval": 1000,
      "stopAutoRefreshWhen": "${finished}",
      "body": [
        {
          "type": "log",
          "height": 300,
          "source": "${log}"
        }
      ]
    }
  ]
}
```

此示例利用了 Service 组件的轮询能力，并通过 `concatDataFields` 将多次返回的日志拼接起来，然后通过给 log 设置 `source` 属性来关联日志数据。

## 对于超长日志的优化

如果日志非常长会导致页面卡顿，这时有几种处理方法，请根据需求进行选择，也可以都使用：

1. 设置 `rowHeight`，比如 `"rowHeight": 22`，这时就会默认启用虚拟渲染，避免渲染卡顿
   - 优点：仍然可以查看所有日志
   - 缺点：如果某一行日志很长也不会自动折行，会出现水平滚动条；目前暂时不支持 autoScroll
2. 设置 `maxLength`，限制最大显示行数
   - 优点：某一行日志很长的时候会自动折行
   - 缺点：无法查看之前的日志

## 自动滚动到底部

通过 `autoScroll` 可以关闭此功能

## source 支持变量

可以初始设置为空，这样初始不会加载，而等这个变量有值的时候再加载

```json
{
  "type": "form",
  "body": [
    {
      "label": "数据源",
      "type": "select",
      "name": "source",
      "options": [
        {
          "label": "A",
          "value": "http://localhost:3000/"
        },
        {
          "label": "B",
          "value": "http://localhost:4000/"
        }
      ]
    },
    {
      "type": "log",
      "height": 300,
      "placeholder": "请点击上面的数据源",
      "source": "${source | raw}"
    }
  ]
}
```

## source 支持高级配置

可以类似 api 那样自定义 header、method 等，比如：

```json
{
  "type": "log",
  "height": 300,
  "source": {
    "method": "post",
    "url": "[/api/mock2/form/saveForm](http://localhost:3000/)",
    "data": {
      "myName": "${name}",
      "myEmail": "${email}"
    },
    "headers": {
      "my-header": "${myHeader}"
    }
  }
}
```

## 属性表

| 属性名       | 类型      | 默认值    | 说明                                                              |
| ------------ | --------- | --------- | ----------------------------------------------------------------- |
| height       | `number`  | 500       | 展示区域高度                                                      |
| className    | `string`  |           | 外层 CSS 类名                                                     |
| autoScroll   | `boolean` | true      | 是否自动滚动                                                      |
| disableColor | `boolean` | false     | 是否禁用 ansi 颜色支持                                            |
| placeholder  | `string`  |           | 加载中的文字                                                      |
| encoding     | `string`  | utf-8     | 返回内容的字符编码                                                |
| source       | `string`  |           | 接口                                                              |
| credentials  | `string`  | 'include' | fetch 的 credentials 设置                                         |
| rowHeight    | `number`  |           | 设置每行高度，将会开启虚拟渲染                                    |
| maxLength    | `number`  |           | 最大显示行数                                                      |
| operation    | `Array`   |           | 可选日志操作：['stop','restart',clear','showLineNumber','filter'] |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：对齐 Amis 6.13.0 `Log.tsx`：`source` 字符串变量/数组/API（字符串或带 method/headers/data/credentials 对象，支持 `${var | raw}`）、流式 `fetch().body.getReader()` + TextDecoder(encoding) 逐块按 `\n` 拼接、`height` 默认 500、`autoScroll` 默认 true（离底 50px 自动停）、`maxLength`（源码语义只裁旧日志）、`rowHeight` 虚拟窗口、`operation: stop|restart|showLineNumber|clear|filter`（暂停取消 reader/重启清空重拉/行号/清空/过滤高亮）、ANSI 前/背景 30–37/40–47/90 着色与 `disableColor`、`placeholder` 默认 loading、无 source 显示“需要配置 Source”、`className`/`style`。

- 双站桌面浅色 1 例 mock `/api/mock2/log/date`：轮询日志标题+3 行正文，body 背景 `rgb(34,34,34)`、文字 `rgb(241,241,241)`、padding 8px 0、14px/21px 等宽栈、行 padding 0 8px 全部一致；操作栏空态 height 0。
- 旧 `vamis-log` 静态皮肤已替换为 Amis `_log.scss` 对应规则；操作栏有多项时按钮/过滤框见 SDK 回归；`themeCss` 走全局。