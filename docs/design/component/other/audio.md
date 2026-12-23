# Audio 音频 · `audio` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/audio) · Amis：`/zh-CN/components/audio`
> 盘点日期：2026-11-18；2026-12-24 补皮肤与直播流并按 Amis 6.13.0 双站复核。

## 0. 一页结论

Audio 是自定义音频播放器（Amis 510 行）：src、inline、loop/autoPlay、controls（rates/play/time/process/volume）、倍速面板、进度/音量/静音。2026-12-24 按 Amis cxd `_audio.scss` / `_properties.scss` 重写皮肤，补直播流 duration Infinity → `seekable.end`、`canplay`/isReady、`src` 切换重置与 `progressInterval / rate` 轮询。

## 1. 边界与优先级（先读）

1. **src**：`audioSrc` 模板插值；无 src 不播放/不切倍速面板，时间 `0:00 / 0:00`。
2. **controls**：按数组顺序渲染；未写默认五件套；显式 `[]` 不渲染（Amis defaultProps 只在 undefined 生效）。
3. **播放状态**：playing/muted/volume/prevVolume/rate/played/duration/isReady；timer 按 `progressInterval / playbackRate`，卸载清理；`src` 变化停播、`load()` 重置。
4. **inline**：true → `inline-block`；false → 块元素。
5. **直播流**：`duration === Infinity` 用 `seekable.end(last)` 显示时长；seek 用同基准避免 NaN。
6. **安全 / 包边界**：src 由宿主决定；不 fetch 音频内容；无 `<style>`、无 fetch。

### 边界用例

- 空 src / 非法 URL / autoPlay / loop / muted
- controls 组合 / 顺序 / 空数组 / rates / 音量 / 进度 / 静音
- 播放结束 / loop / 倍速 / seek / src 切换 / 卸载 timer
- 直播流 duration Infinity、窄屏、深色

### 优先级

1. src/状态；2. controls / seek / volume / rate；3. 卸载 / 直播流；4. 皮肤。

## 2. 复杂度

- 等级：**L 重**（Amis 510 行；Vamis Audio.vue 约 300 行）；依赖 audio 工具。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| src | 音频源（模板） | 已接 |
| inline/loop/autoPlay | 布局/播放 | 已接 |
| controls | 5 种模块，按序渲染 | 已接（含 `[]`） |
| rates | 倍速列表 / 当前 x1.0 | 已接 |
| progressInterval | 轮询间隔，缺省 1000 | 已接 |
| className | 根类名 | 已接 |

## 4. 架构

- [`display/Audio.vue`](../../../../packages/vamis/src/renderers/display/Audio.vue)：audio / controls / tick / seek / volume。
- [`audio.ts`](../../../../packages/vamis-core/src/utils/audio.ts)：src/controls/format/rate/duration/interval 纯函数。

## 5. 样式

- `.vamis-audio*` 在 `packages/vamis-ui/src/styles.css`：50px 高、1px solid #dee2e6、左 padding 10、项间距 10、倍速 40×50、rateControl 项边框 #d3dae0、图标 16×16 + top 6px（SVG 字形同 Amis）、轨道 6px 圆角 3 #d7dbdd、滑块 14×14 #606670、音量展开 min-width 110。
- 图标用 VAMIS_ICONS 的 play/pause/volume/mute（与 Amis `icons/*.svg` 同路径）。

## 6. 缺口

- `themeCss` / `wrapperCustomStyle` 归全局皮肤管道；无其它主路径缺口。
- 无事件/动作表（Amis 6.13.0 Audio 没有）。

## 7. 验收

- src/controls/播放/seek/倍速/卸载/直播流/窄屏/深色；证据见验证规格。

### 验收清单

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（Amis 无事件动作表）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page audio`（本轮以真实双站浏览器实测替代，见验证规格）
- [x] 深色 / 375px 窄屏核对

## 8. 后续

`themeCss` 归全局任务；直播流真实 HLS 解码由浏览器原生支持范围决定（组件不做流协议解析）。

---

返回 [组件设计索引](../README.md)
