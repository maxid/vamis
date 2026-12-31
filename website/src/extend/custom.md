---
title: 自定义组件
---

# 自定义组件

::: warning 实现进度 55% · 进行中
注册、匹配优先级、作用域、Vue / SDK 同注册表、校验扩展与渲染错误边界均已按源码核对；插件市场和远程加载不在当前范围。
:::

用 `registerRenderer` 注册 Vue 组件。渲染器通过 props 接收 `schema` / `data`；`env` 不是在 SchemaRenderer 上逐项转发的普通 prop，而是在组件内用 `useEnv()` 注入。

```ts
import { defineComponent, h } from 'vue'
import { registerRenderer, useEnv } from '@maxid-open/vamis-core'

registerRenderer({
  type: 'hello',
  test: /^hello-/,
  weight: 0,
  isolateScope: false,
  component: defineComponent({
    props: {
      schema: { type: Object, required: true },
      data: { type: Object, required: true },
    },
    setup(props) {
      const env = useEnv()
      return () => h('button', {
        class: 'text-sm',
        onClick: () => env.notify('info', `你好 ${props.data.name || ''}`),
      }, String(props.schema.text || 'hello'))
    },
  }),
})
```

```yaml
type: page
data:
  name: Vamis
body:
  type: hello
  text: 自定义节点
```

不要在组件里直接 `fetch`。需要请求就通过注入的 `env` 走统一管线，或包在 `service` 里。重组件（图表、编辑器）可以包一层 [LazyComponent](/concepts/schema#lazycomponent)，默认进视口再挂。

`type` 精确匹配优先；没有精确命中时再按 `weight` 从高到低检查 `test`。重复注册同一个 `type` 会更新既有注册，不会叠加两个组件。`isolateScope: true` 会截断父域查找，只用于数据隔离，不是安全沙箱。

JS SDK 宿主用同一套注册表：`vamis.registerRenderer({ type, component })`。非 Vue 页面也可以用已有 `custom` 的 `onMount` 往 DOM 插节点；`onMount` / `onUpdate` / `onUnmount` 的函数值由 JS 宿主传入，YAML / JSON 里的字符串函数体仅在 `env.trusted: true` 时编译（见 [Custom 自定义组件](/components/custom#安全边界)）。不提供 `amisRequire('react')`。

## 带标准契约注册（扩充生产级组件推荐方式）

给 `registerRenderer` 一并传 `contract`（标准 `ComponentContract`）与 `contractLocales`（或随后调用 `registerComponentContract(contract, { locales })`），就能把组件完整登记进 Vamis 组件目录，而不只是注册一个运行时渲染函数：

```ts
import { registerRenderer } from '@maxid-open/vamis-core'

registerRenderer({
  type: 'my-card',
  component: MyCardVueComponent,
  contract: {
    protocol: 1,
    type: 'my-card',
    labelKey: 'MyCard.meta.name',
    category: 'MyCard.meta.category',
    slots: [{ key: 'body', labelKey: 'MyCard.slot.body', multiple: true }],
    properties: [
      { name: 'title', labelKey: 'MyCard.property.title', valueType: 'string', edit: 'auto' },
    ],
    events: [],
    styles: [],
    actions: [],
    scaffold: { type: 'my-card', title: '标题', body: [] },
  },
  contractLocales: {
    'zh-CN': {
      'MyCard.meta.name': '示例卡片',
      'MyCard.meta.category': '展示组件',
      'MyCard.slot.body': '内容区',
      'MyCard.property.title': '标题',
    },
    'en-US': {
      'MyCard.meta.name': 'My Card',
      'MyCard.meta.category': 'Display',
      'MyCard.slot.body': 'Body',
      'MyCard.property.title': 'Title',
    },
  },
})
```

一次标准注册后，以下链路同源生效，不需要再写专用设计器插件：

- 运行时：`<VamisRoot>` 与 JS SDK `vamis.embed` 直接渲染（`extras/*` 内建组件会进懒加载分块）。
- 契约与校验：`getComponentContract` 先查运行时契约注册表（经统一契约校验），`validateSchema` 自动接管契约事件、插槽与专有动作合法集，YAML / JSON 补全目录同步生成。
- 设计器（`/editor`）：内建通用插件自动把组件上架到物料对应分组、按契约生成属性面板（支持 `bindPath` 映射 `props.*`）、把 `slots` 映射为可拖拽插槽区域并生成大纲/`__editorPath`、把 `events` / `actions` 放进事件与动作编辑器。组件专有动作在 Vue 组件内用标准 `useScoped().register({ doAction })` 响应。

完整生产级参考实现见内置组件 [Watermark 水印](/components/watermark)（源码位于 `packages/vamis/src/renderers/display/Watermark.*` 与 `watermark-tile.ts`）。

**新增组件必须同步文档站**：任何新增 `type`（包括轨道 B 扩展与宿主标准契约注册组件）都必须在同一刀补齐 `website/src/components/<type>.md` 文档页、`website/nav.mjs` `componentNav` 侧栏项，并把文档页加入 `website/scripts/gen-component-pages.mjs` 的 `HANDWRITTEN` 防止 `docs:build` 生成器覆盖。仓内守卫测试 `packages/vamis-sdk/__tests__/registered-component-docs.test.ts` 会自动检查所有运行时契约注册组件的文档完整性、示例 `validateSchema` 校验与挂载渲染。

## 失败态

- 未注册 type 会显示占位并进入诊断；先检查注册是否发生在 `VamisRoot` / `embed` 之前。
- 重复 `type` 是覆盖更新；需要多个匹配规则时用 `test` / `weight`，不要依赖注册顺序猜结果。
- 组件抛错会由 [SchemaRenderer 错误边界](/concepts/schema) 显示带路径的错误块，并调用 `env.onDiagnostic`；不需要每个扩展组件另写一套全局错误处理。

调试与诊断字段见 [调试](/extend/debug)，SDK 加载顺序见 [JS SDK](/start/sdk)。

## 扩展表单验证

如果默认的表单检测规则不满足需求，还可以通过代码的方式扩展。

### 普通用法

JS SDK 中的用法：

```javascript
vamis.addRule(
  // 校验名
  'isZXS',
  // 校验函数，values 是表单里所有表单项的值，可用于做联合校验；value 是当前表单项的值
  (values, value) => {
    if (
      value === '北京' ||
      value === '上海' ||
      value === '天津' ||
      value === '重庆'
    ) {
      // return true 表示校验通过
      return true
    }
    // return false 表示校验不通过，会进行错误提示
    return false
  },
  // 出错时的报错信息
  '输入的不是直辖市'
)
```

这样在配置中就能使用下面的验证方法

```
"validations": {
  "isZXS": true
}
```

Vue 宿主的用法是类似的：

```javascript
import { addRule } from '@maxid-open/vamis-core'
```

### 更加灵活的提示错误

如果想在一个验证函数里根据不同情况提示不同的错误信息，需要返回固定格式的结果：

```js
{
  error: true,
  msg: '错误信息'
}
```

注意，当返回对象时，`error` 必须为 `true` 才会判定为错误。

具体用法如下：

```javascript
vamis.addRule(
  // 校验名
  'isZXS',
  // 校验函数，values 是表单里所有表单项的值，可用于做联合校验；value 是当前表单项的值
  (values, value) => {
    if (value === '新加坡') {
      // 校验不通过，提示：该地区不在国内
      return {
        error: true,
        msg: '该地区不在国内',
      }
    }

    if (
      value === '北京' ||
      value === '上海' ||
      value === '天津' ||
      value === '重庆'
    ) {
      // return true 表示校验通过
      return true
    }

    // 校验不通过，提示：输入的不是直辖市
    return {
      error: true,
      msg: '输入的不是直辖市',
    }
  }
)
```
