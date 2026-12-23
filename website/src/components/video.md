---
title: Video 视频
outline: deep
---

# Video 视频

::: warning 实现进度 80% · 进行中
Video 原生播放/封面/自动播放/静音/循环/倍速/帧图/切帧/时长提醒/事件
:::

`video` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "video",
  "src": "raw:https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
  "poster": "raw:https://internal-amis-res.cdn.bcebos.com/images/2019-12/1577157239810/da6376bf988c.png"
}
```

## flv 和 hls 直播

需要设置 `isLive: true`，目前 flv 和 hls 是通过文件后缀来判断的，还可以通过设置 videoType 来指定，它有两个值：

- `video/x-flv`，使用 [mpegts.js](https://github.com/xqq/mpegts.js) 播放 flv
- `application/x-mpegURL`，使用 [hls.js](https://github.com/video-dev/hls.js/) 播放 hls 格式

## 视频帧切换功能

可以定义一组视频帧，渲染的时候会列出来这些帧，点击的时候会自动跳转到对应位置开始播放。

```schema: scope="body"
{
  "type": "video",
  "src": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
  "poster": "https://internal-amis-res.cdn.bcebos.com/images/2019-12/1577157239810/da6376bf988c.png",
  "jumpFrame": true,
  "jumpBufferDuration": 0,
  "frames": {
    "00:10": "",
    "00:20": "",
    "00:30": ""
  }
}
```

可以设置帧图片如果有的话，这个示例偷懒直接用封面了。

```schema: scope="body"
{
  "type": "video",
  "src": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
  "poster": "https://internal-amis-res.cdn.bcebos.com/images/2019-12/1577157239810/da6376bf988c.png",
  "jumpFrame": true,
  "jumpBufferDuration": 0,
  "stopOnNextFrame": true,
  "frames": {
    "00:10": "https://internal-amis-res.cdn.bcebos.com/images/2019-12/1577157239810/da6376bf988c.png",
    "00:20": "https://internal-amis-res.cdn.bcebos.com/images/2019-12/1577157239810/da6376bf988c.png",
    "00:30": "https://internal-amis-res.cdn.bcebos.com/images/2019-12/1577157239810/da6376bf988c.png"
  }
}
```

## 属性表

| 属性名             | 类型      | 默认值    | 说明                                                                      |
| ------------------ | --------- | --------- | ------------------------------------------------------------------------- |
| type               | `string`  | `"video"` | 指定为 video 渲染器                                                       |
| className          | `string`  |           | 外层 Dom 的类名                                                           |
| src                | `string`  |           | 视频地址                                                                  |
| isLive             | `boolean` | false     | 是否为直播，视频为直播时需要添加上，支持`flv`和`hls`格式                  |
| videoType          | `string`  |           | 指定直播视频格式                                                          |
| poster             | `string`  |           | 视频封面地址                                                              |
| muted              | `boolean` |           | 是否静音                                                                  |
| loop               | `boolean` |           | 是否循环播放                                                              |
| autoPlay           | `boolean` |           | 是否自动播放                                                              |
| rates              | `array`   |           | 倍数，格式为`[1.0, 1.5, 2.0]`                                             |
| frames             | `object`  |           | key 是时刻信息，value 可以为空，也可设置为图片地址，请看上方示例          |
| jumpBufferDuration | `boolean` |           | 点击帧的时候默认是跳转到对应的时刻，如果想提前 3 秒钟，可以设置这个值为 3 |
| stopOnNextFrame    | `boolean` |           | 到了下一帧默认是接着播放，配置这个会自动停止                              |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：对齐 Amis 6.13.0 `Video.tsx` schema 契约：`src`/`name`（去 `raw:` 前缀 + `${}`）、`poster`、`autoPlay`、`muted`、`loop`、`aspectRatio`（默认 auto 16:9 padding-top 56.25%，4:3→75%，与 video-react-fluid 一致）、`playerClassName`/`className`/`style`、`rates`（倍速 select 1/1.5/2 等）、`frames` + `framesClassName` + `columnsCount`（帧图/时刻标注网格、fill blanks）、`jumpFrame`（默认 true）、`jumpBufferDuration`（提前秒数）、`stopOnNextFrame`（到帧暂停）、光标框 rect 高亮、`splitPoster`（封面双栏+尺寸分析+`minPosterDimension` 红字提示）、`minVideoDuration` 短视频红字提示；大播放按钮 90×45/圆角 9/1px 白边/rgba(43,51,63,.7)，初始控制栏隐藏（is-started 后显示），播放/暂停/进度条/时间/音量/静音/全屏；`play` `{currentTime,duration,src}`、`pause`、`ended {duration}` 事件；`isLive` + flv/hls 动态 import（宿主提供 mpegts.js/hls.js）。

- 双站桌面浅色 3 例：player 764×429.75、paddingTop 56.25%、背景 rgb(0,0,0)、font-size 10/line-height 10、big play 90×45/30px/圆角 9px/白色 1px 边、初始控制栏 display none、帧标签 00:10/00:20/00:30 与空位 5 格一致（修 vamis-wrapper-xs 4px 内边距后）。
- 差异：Amis 用 video-react@0.x + 图标字体控制栏（启动后进度/音量/全屏/字幕图标样式与 hover 动画为 video-react 资产）；Vamis 用原生 `<video>` + 同布局自研控制栏（SVG 图标、range 进度），初始态像素一致、播放后控件外观与图标字形不同，基于外部依赖策略不引入 React video-react。海报/视频示例 Vamis 文档用 MDN flower.mp4 + 与 Amis 不同封面 URL，属示例数据差。live 直播栈仅动态加载，文档示例外无真实流可测；`themeCss` 走全局。