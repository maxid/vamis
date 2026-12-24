---
title: Audio 音频
outline: deep
---

# Audio 音频

::: warning 实现进度 80% · 进行中
主路径已对齐 Amis 6.13.0：`inline` 默认 true、`loop` / `autoPlay` 默认 false、`controls` 默认 `rates` / `play` / `time` / `process` / `volume`（显式 `[]` 不画控制件）、`rates` 显示 `x1.0` 与倍速面板、悬停音量与静音、进度拖动、`canplay` / `src` 切换重置；cxd Audio 皮肤盒模型与滑块已转写，直播流 `duration === Infinity` 用 `seekable.end` 显示时长并安全 seek。`themeCss` / `wrapperCustomStyle` 走全局皮肤管道。
:::

音频播放器。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **其他**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

没写 `src` 时仍画出控制条，时间是 `0:00 / 0:00`，点击播放/倍速不会发请求也不切面板。`autoPlay` 默认不开；`src` 变化会停播、`load()` 并重置进度。

## 基本使用

```schema: scope="body"
type: audio
src: /audio/demo.wav
```

## 倍速

`rates` 有值才画出倍速。默认显示当前 `x1.0`；点开按 `rates` 顺序排列 `x1.0` / `x1.5` / `x2.0`，选中后更新 `playbackRate` 并收起。

```schema: scope="body"
type: audio
src: /audio/demo.wav
rates:
  - 1.5
  - 2
```

## 只要时间

`controls` 可裁模块，并按数组顺序渲染；写空数组 `[]` 就没有控制条目（对齐 Amis defaultProps 只在未写 `controls` 时给默认五件套）。

```schema: scope="body"
type: audio
controls:
  - time
```

## 块级

`inline` 默认 true（`inline-block`）。设成 false 时是普通块元素，宽度吃满槽。

```schema: scope="body"
type: audio
inline: false
```

## 直播流与皮肤

- 直播流 `audio.duration === Infinity`：`getDuration` 取 `seekable.end(seekable.length - 1)` 显示，进度条 ratio 仍按 `currentTime / duration`；拖动进度时用 seekable 末尾换算 `currentTime`，避免写 `NaN`。
- `progress()` 按 `progressInterval / playbackRate` 轮询（默认 1000ms），`canplay` 后进入 `isReady`，时间显示才从 `0:00` 更新。
- 皮肤逐项对齐 Amis cxd `_audio.scss` 与 `_properties.scss`：50px 高、`1px solid #dee2e6` 边框、左 padding 10px、10px 项间距、40×50 倍速块、16×16 图标（字形与 Amis 内置 SVG 相同）、6px 轨道 + 14px 滑块、音量展开 110px。

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `type` | `string` | `"audio"` | 指定为音频 |
| `src` | `string` | | 音频地址，可模板 |
| `inline` | `boolean` | `true` | 是否行内 |
| `loop` | `boolean` | `false` | 循环 |
| `autoPlay` | `boolean` | `false` | 自动播放 |
| `rates` | `number[]` | `[]` | 倍速，如 `[1, 1.5, 2]` |
| `controls` | `string[]` | `rates` / `play` / `time` / `process` / `volume` | 内部模块；空数组不渲染 |
| `progressInterval` | `number` | `1000` | 进度轮询间隔（ms），实际周期再除以倍速 |
| `className` | `string` | | 根节点类名 |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- Amis 文档「基本使用」示例带 Amis CDN 音频 URL；Vamis 文档示例不依赖外网（「倍速」示例用本地 `/audio/demo.wav` 1 秒静音示例），字段与控制件结构一致，`src` 在属性表说明并支持模板。
- 皮肤与图标已按 Amis cxd `_audio.scss` 逐项转写，不再使用 shadcn 默认控制条。
- 直播流 seek 用 `seekable.end` 代替 Amis `duration * played`（Amis 在 `duration === Infinity` 时会写入 `NaN`），其余状态机与 Amis `Audio.tsx` 一致。
- `controls` 显式 `[]` 不渲染（Amis `controls.map` 行为）；此前 Vamis 把空数组当默认五件套，已修正。
