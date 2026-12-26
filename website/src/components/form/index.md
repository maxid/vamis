---
title: Form 表单
outline: deep
---

# Form 表单

::: info 实现进度 95% · 进行中
主路径已对齐：`initApi` / 提交 API / 校验 / 重置 / 调试、生命周期事件、`rules` 组合校验、`submitOnInit` / `submitOnChange`、`resetAfterSubmit`、`redirect`、`messages`、`trimValues`、`persistData`、`preventEnterSubmit`、`autoFocus`、`static` 切换、`target` / `reload`、`debug`、`canAccessSuperData`（默认 true，只映射同名表单项；父域其它字段不进 debug / 提交）、`inheritData`（默认 true；`false` 把上层公开字段摊进本域）、`horizontal` 比例 / `leftFixed` / `justify` / `labelAlign` / `labelWidth`（表单项 > 表单，horizontal / inline / row 都吃到）、`columnCount`、`validate` / `validateFormItem` / `clearError` 动作与 `outputVar`、`interval` / `silentPolling` / `stopAutoRefreshWhen`、`initAsyncApi` / `asyncApi` / `asyncApiFinished`、`affixFooter`、`promptPageLeave`、`closeDialogOnSubmit`、表单项 `validate` / 表单 `onValidate`（可 Promise；`validate()` 仍同步 boolean，提交与 validate 动作走 `validateAsync`）。不进 100%：InputTable 行内校验（Combo 文档已逐章节双站核完）。
:::

表单是数据输入的根，主要作用是提交或者展示表单数据。子节点是表单项（`name` 写入表单数据）。提交走 `api` + `env.fetcher`。对齐 Amis 同名 schema；YAML 与 JSON 同等有效。默认吃满布局槽，不必先写 `size` / `w-full`。

## 基本用法

最基本的用法是配置 [表单项](./formitem) 和提交接口 `api`。

如下配置姓名和邮箱表单项，填写后提交给 `/api/mock2/form/saveForm`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: input-text
    name: name
    label: 姓名：
  - type: input-email
    name: email
    label: 邮箱：
```

## 表单展示

### 默认模式

默认展示模式为文字表单项分行显示。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
body:
  - type: input-text
    name: name
    label: 姓名：
  - type: input-email
    name: email
    label: 邮箱：
```

### 水平模式

水平模式，左右摆放，左右比率分配。

```schema: scope="body"
type: form
title: 水平模式
mode: horizontal
body:
  - type: input-email
    name: email
    label: 邮箱
    required: true
  - type: input-password
    name: password
    label: 密码
  - type: checkbox
    name: rememberMe
    label: 记住登录
```

可以配置 `horizontal` 属性，调整偏移量，格式如下：

```json
{
  "horizontal": {
    "left": 2,
    "right": 10,
    "offset": 2
  }
}
```

```schema: scope="body"
type: form
title: 水平模式
mode: horizontal
horizontal:
  left: 2
  right: 10
  offset: 2
body:
  - type: input-email
    name: email
    label: 邮箱
    required: true
  - type: input-password
    name: password
    label: 密码
  - type: checkbox
    name: rememberMe
    label: 记住登录
```

通过上面的配置可以看出水平布局其实按比率分配。有时固定左侧宽度更好看。

```json
{
  "horizontal": {
    "leftFixed": true
  }
}
```

也可以直接配置 `xs` | `sm` | `md` | `lg` 来定义左侧 label 的宽度。未写 `horizontal` 时走云舍默认 `leftFixed: true`（98px）。

```schema: scope="body"
type: form
title: 水平模式
mode: horizontal
horizontal:
  leftFixed: sm
body:
  - type: input-email
    name: email
    label: 邮箱
    required: true
  - type: input-password
    name: password
    label: 密码
  - type: checkbox
    name: rememberMe
    label: 记住登录
```

#### 两端对齐

有时表单内容需要两端对齐，可在 `horizontal` 中增加 `justify`，注意只对内联控件生效。

```schema: scope="body"
type: container
style:
  width: 300px
body:
  - type: form
    title: 两端对齐
    mode: horizontal
    horizontal:
      justify: true
      left: 3
      right: 9
    body:
      - type: input-text
        name: name
        label: 姓名
        required: true
      - type: input-text
        name: name
        label: 班级
        required: true
      - type: switch
        name: status
        inputClassName: is-inline
        label: 是否在职
        onText: 在职
        offText: 非在职
```

#### label 对齐模式

水平模式下 `labelAlign` 可以设置标签文本的对齐方式，支持 `right` 和 `left`，默认为 `right`。该属性的优先级：表单项 > 表单。

```schema: scope="body"
type: form
title: label对齐模式
mode: horizontal
labelAlign: left
body:
  - type: input-email
    name: email
    label: 邮箱
    labelAlign: right
    required: true
  - type: input-password
    name: password
    label: 密码
    required: true
```

### 内联模式

使用内联模式展现表单项。

```schema: scope="body"
type: form
title: 内联模式
mode: inline
body:
  - type: input-email
    name: email
    label: 邮箱
  - type: input-password
    name: password
  - type: checkbox
    name: rememberMe
    label: 记住登录
  - type: submit
    label: 登录
```

### 自定义 label 宽度

水平模式下 `labelWidth` 可以设置标签文本的自定义宽度，默认单位为 `px`。该属性的优先级：表单项 > 表单。

```schema: scope="body"
type: form
title: label对齐模式
mode: horizontal
labelWidth: 120
body:
  - type: input-email
    name: email
    label: 邮箱
    labelWidth: 200
    required: true
  - type: input-password
    name: password
    label: 密码
    required: true
  - type: input-text
    name: address
    label: 地址
    mode: inline
  - type: input-text
    name: mailCode
    label: 邮编
    mode: inline
    labelWidth: 80
  - type: radios
    name: mailCode
    label: 性别
    mode: row
    options:
      - label: Male
        value: male
      - label: Female
        value: female
```

### 实现一行展示多个表单项

有两种方法，一个是通过 `columnCount` 来控制表单显示几列。

```schema: scope="body"
type: form
title: 内联模式
columnCount: 2
body:
  - type: input-email
    name: email
    label: 邮箱
    required: true
  - type: input-password
    name: password
    label: 密码
```

另一个方法是使用 [group](./group)，它能实现每行显示不同列数，以及不同列的宽度分配。

```schema: scope="body"
- type: form
  title: 常规模式
  body:
    - type: group
      body:
        - type: input-text
          name: text1
          label: 文本1
        - type: input-text
          name: text2
          label: 文本2
    - type: divider
    - type: group
      body:
        - type: input-text
          name: text3
          label: 文本3
          columnRatio: 4
        - type: input-text
          name: text4
          label: 文本4
          columnRatio: 6
        - type: input-text
          name: text5
          label: 文本5
- type: form
  title: 水平模式
  mode: horizontal
  body:
    - type: group
      body:
        - type: input-email
          name: email2
          label: 邮箱
        - type: input-password
          name: password2
          label: 密码
- type: form
  title: 内联模式
  mode: inline
  body:
    - type: group
      body:
        - type: input-email
          name: email
          label: 邮箱
        - type: input-password
          name: password
          label: 密码
```

### 底部按钮栏

#### 隐藏默认提交按钮

Form 默认会在底部渲染一个提交按钮。可以通过两种方式去掉：

1. 配置 `"submitText": ""`
2. 配置 `"actions": []`

```schema: scope="body"
- type: form
  title: 通过 submitText 去掉提交按钮
  submitText: ""
  body:
    - type: input-text
      name: email
      label: 邮箱
- type: form
  title: 通过 actions 去掉提交按钮
  actions: []
  body:
    - type: input-text
      name: email
      label: 邮箱
```

#### 配置若干自定义按钮

同样可以通过 `actions` 配置任意行为按钮。

```schema: scope="body"
type: form
title: 表单
body:
  - type: input-text
    name: email
    label: 邮箱
  - type: input-password
    name: password
    label: 密码
actions:
  - type: submit
    label: 登录
  - type: action
    actionType: dialog
    label: 登录须知
    dialog:
      title: 登录须知
      body: 登录须知
  - type: button
    label: 百度一下
    url: https://www.baidu.com/
```

请记住，如果想触发表单提交行为，请配置 `"actionType": "submit"` 或 `"type": "submit"` 按钮。

### 去掉表单边框

通过配置 `"wrapWithPanel": false`，可以去掉默认表单边框（包括标题、按钮栏以及边距样式等）。

```schema: scope="body"
type: form
wrapWithPanel: false
body:
  - type: input-text
    name: email
    label: 邮箱
  - type: input-password
    name: password
    label: 密码
```

配置该属性后，`title` 和 `actions` 将失效并无法渲染，请在表单内自行配置。

### 固定底部栏

如果表单项较多导致表单过长，可以配置 `"affixFooter": true`，将底部按钮栏固定在浏览器底部（`position: sticky`，对齐 Amis Panel `Panel-fixedBottom`）。`wrapWithPanel: false` 时没有按钮栏，此配置无效。Amis 该节没有活示例，下面这份方便对照滚动贴底。文档预览井限高 360px，井内滚动即可看到贴底；真实页面贴的是浏览器视口底。

```schema: scope="body"
type: form
title: 表单
affixFooter: true
mode: horizontal
api: /api/mock2/form/saveForm
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
  - type: input-text
    name: phone
    label: 手机
  - type: input-text
    name: company
    label: 公司
  - type: input-text
    name: title
    label: 职位
  - type: input-text
    name: city
    label: 城市
  - type: textarea
    name: address
    label: 地址
  - type: textarea
    name: remark
    label: 备注
```

## 表单静态展示

在一些场景，表单提交后需要将填写的内容静态展示。

### 设置初始状态

通过配置 `static: true` 将整个表单设置为静态展示，单个表单项也支持此配置。

```schema: scope="body"
type: form
title: 表单状态切换
mode: horizontal
labelWidth: 150
id: allFormStatic
static: true
body:
  - type: input-text
    name: var1
    label: 输入框
    value: text
  - type: input-color
    name: var2
    label: 颜色选择
    value: "#F0F"
  - type: switch
    name: switch
    label: 开关
    option: 开关说明
    value: true
actions: []
```

### 切换输入态和展示态

也支持使用[动作](#动作表)切换表单的输入态和展示态（静态），也可以对单个表单项做状态切换。

```schema: scope="body"
type: form
title: 表单状态切换
mode: horizontal
labelWidth: 150
id: allFormSwitch
data:
  isStatic: false
body:
  - type: input-text
    name: var1
    label: 输入框
    value: text
  - type: input-color
    name: var2
    label: 颜色选择
    value: "#F0F"
  - type: switch
    name: switch
    label: 开关
    option: 开关说明
    value: true
  - type: button-toolbar
    buttons:
      - type: button
        label: "${isStatic ? '编辑' : '提交'}"
        level: primary
        onEvent:
          click:
            actions:
              - actionType: setValue
                componentId: allFormSwitch
                args:
                  value:
                    isStatic: "${!isStatic}"
              - actionType: static
                componentId: allFormSwitch
                expression: "${!isStatic}"
              - actionType: nonstatic
                componentId: allFormSwitch
                expression: "${isStatic}"
actions: []
```

## 表单项数据初始化

表单可以通过配置 `initApi`，在初始化时请求接口，用于展示数据或初始化表单项。

```schema: scope="body"
type: form
initApi: /api/mock2/form/initData
title: 编辑用户信息
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-text
    name: email
    label: 邮箱
```

比如以上这个例子接口返回为：

```json
{
  "status": 0,
  "msg": "",
  "data": {
    "name": "Vamis Renderer",
    "author": "vamis",
    "date": 1615978757,
    "info": ""
  }
}
```

第一个表单项的 `name` 配置为 `name`，所以这个表单初始化完毕后展示 `Vamis Renderer`。

> 表单项的 `value` 不支持表达式，所以不要尝试用 `value: "${xxx}"` 来关联数据。

### 轮询初始化请求

Form 支持轮询初始化接口。配置 `interval` 后会按间隔重拉 `initApi`（最小 `1000` ms）。`silentPolling: true` 时不显示 loading。接口继续用 Amis 的 `/api/mock2/page/initData`；`date` 每次带当前时分秒，输入框才会看得出刷新。不要还原成仓里的静态 `2017-10-13`。

1. 配置 `initApi`
2. 配置 `interval`：单位为毫秒，最小 `1000`

```schema: scope="body"
type: form
initApi: /api/mock2/page/initData
interval: 3000
title: 表单
body:
  - type: input-text
    name: date
    label: 时间戳
```

如果希望在满足某个条件的情况下停止轮询，配置 `stopAutoRefreshWhen` 表达式。

```schema: scope="body"
type: form
initApi: /api/mock2/page/initData
interval: 3000
title: 表单
stopAutoRefreshWhen: this.date % 5
body:
  - type: input-text
    name: date
    label: 时间戳
```

### 静态初始化数据域

也可以手动设置 form 的数据域来初始化多个表单项值。

```schema: scope="body"
type: form
data:
  name: rick
  email: rick@gmail.com
title: 用户信息
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
```

注意这里的 `data` 会进行数据映射，如果想不映射，需要进行转义：

```schema: scope="body"
type: form
data:
  name: "\\${rick}"
  email: rick@gmail.com
title: 用户信息
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
```

### 数据格式一致性问题

当表单来初始化表单项值时，需要保持数据格式的一致性。

如果表单初始化的值与表单项配置的数据格式不符合，而且用户没有再次操作该表单项，而直接提交表单，那么会将当前默认值原封不动的提交给后端，也许会导致不一致性。

```schema: scope="body"
type: form
data:
  select:
    - a
    - c
body:
  - label: 选项
    type: select
    name: select
    multiple: true
    options:
      - label: A
        value: a
      - label: B
        value: b
      - label: C
        value: c
```

上例中，`select` 配置了 `"multiple": true`，预期选中 A 和 C 时数据格式为 `"a,c"`，但数据域默认值是 `["a", "c"]`。因此一定确保默认值与选择器表单项数据格式配置相匹配。通过 `initApi` 配置默认值同理。

## 表单提交

配置 `api` 属性，当表单执行提交行为时，会默认将当前表单数据域中的数据使用 `post` 方式发送给所配置 `api`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
title: 用户信息
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
```

点击提交按钮，请求数据体为：

```json
{
  "name": "xxx",
  "email": "xxx@xx.com"
}
```

发送请求默认为 `POST`。除此之外你可以主动获取以下信息：

- `diff` 只会包含 diff 结果
- `prinstine` 原始数据

```json
{
  "api": {
    "method": "post",
    "url": "/api/xxx/save",
    "data": {
      "modified": "$$",
      "diff": "${diff}",
      "origin": "${prinstine}"
    }
  }
}
```

> 如果返回了 `data` 对象，且是对象，会把结果 merge 到表单数据里面。

当你需要配置特定的请求方式、请求体、`header` 时，使用对象类型 api，并用[数据映射](/concepts/data-mapping)配置。下面示例更改请求方法为 `PUT`，并在原提交数据的基础上添加 `_from`。更多用法查看 [API](/types/api)。

```schema: scope="body"
type: form
initApi:
  method: put
  url: /api/mock2/page/initData
  data:
    "&": "$$$$"
    _from: browser
title: 用户信息
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
```

触发表单提交行为有下面几种方式：

1. 默认的提交按钮
2. 为行为按钮配置 `"actionType": "submit"`
3. 配置 `"type": "submit"` 的按钮

### 轮询提交请求

通过设置 `asyncApi`，当表单提交发送保存接口后，还会继续轮询请求该接口，直到返回 `finished` 为 `true` 才结束。未写 `checkInterval` 时对齐 Amis `until()` 默认 **5000** ms。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
asyncApi: /api/mock2/form/asyncCheck
title: 用户信息
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
```

如果决定结束轮询的标识字段名不是 `finished`，请设置 `finishedField`，比如 `"finishedField": "is_success"`。

## 表单校验

一般可以通过在[表单项格式校验](./formitem#%E6%A0%BC%E5%BC%8F%E6%A0%A1%E9%AA%8C)中配置校验规则完成校验。需要组合多个表单项时，可以通过 `rules` 实现组合校验。

例如校验 `a` 和 `b` 不可以同时有值：

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
rules:
  - rule: "!(data.a && data.b)"
    message: a 和 b 不能同时有值
body:
  - type: input-text
    name: a
    label: A
  - type: input-text
    name: b
    label: B
```

> `rule` 编写使用[表达式](/concepts/expression)

### 组合校验高亮表单项

默认组合校验的错误信息显示在表单的底部。如果希望定位到表单项自己，可以通过配置 `name` 来高亮错误。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
rules:
  - rule: "!(data.a && data.b)"
    message: a 和 b 不能同时有值
    name: [a, b]
body:
  - type: input-text
    name: a
    label: A
  - type: input-text
    name: b
    label: B
```

### 自定义校验函数

表单级 `onValidate` 在内置规则之后跑，可返回 `{ 字段: 文案 }` 或 Promise。字符串函数体参数是 `values, form`，只在 `env.trusted` 时编译。表单项自己的 `validate` 见 [自定义校验函数](./formitem#自定义校验函数)。

```schema: scope="body"
type: form
debug: true
data:
  a: '1'
  b: '2'
onValidate: "if (values.a === values.b) return true; return { a: 'a 必须等于 b' }"
body:
  - type: input-text
    name: a
    label: A
  - type: input-text
    name: b
    label: B
```

## 重置表单

配置 `"type": "reset"` 或者 `"actionType": "reset"` 的按钮，可以实现点击重置表单项值。

```schema: scope="body"
type: form
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
actions:
  - type: reset
    label: 重置
  - type: submit
    label: 保存
```

> 这里的重置是将表单数据域重置到**初始状态**，**而不是清空**。如果配置了初始化接口，重置会将表单项重置至初始化表单项值。

## 表单数据域调试

配置 `debug: true` 可以查看当前表单的数据域，方便数据映射、表达式等功能调试。Vamis 在表单内容顶部用轻量 JSON 树展示，和 Amis 一样不加载 Monaco。`debugConfig` 可以额外配置 JSON 属性，具体见 [Json 属性表](/components/json#%E5%B1%9E%E6%80%A7%E8%A1%A8)。

```schema: scope="body"
type: form
title: 用户信息
debug: true
debugConfig:
  enableClipboard: true
  displayDataTypes: true
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
```

> 该配置不会展示完整的数据链，只会展示当前表单的数据域。

## 禁用数据链

默认表单可以获取到完整数据链中的数据。例如在 CRUD 列表项弹框里放表单，同 `name` 表单项会按上层行数据初始化。如果是新建而不是编辑，可以设置 `"canAccessSuperData": false` 关闭该行为。父域其它字段默认不会写进表单数据域：`debug` 只展示当前表单本域，提交 payload 也不带上。

若希望提交时带上上层字段、不必再写 hidden 或显式映射，设 `"inheritData": false`。这会把上层**公开**字段摊进本域（跳过 `__*`），`debug` / 提交都能看见。默认 `inheritData: true` 仍是独立本域。Amis 该节没有活示例，下面这份方便看 debug JSON。

```schema
type: page
data:
  engine: Chromium
  version: '120'
body:
  type: form
  title: 表单
  inheritData: false
  debug: true
  api: /api/mock2/form/saveForm
  body:
    - type: input-text
      name: name
      label: 姓名：
```

## 提交后行为

表单提交成功后，可以执行一些行为。

Dialog 内的 Form 提交成功默认关层（底栏确认同样）。设 `"closeDialogOnSubmit": false` 保持弹层打开，方便连续提交。Drawer 不读这个字段。Amis 属性表有、没有活示例。

```schema
type: page
body:
  type: button
  label: 打开弹窗
  actionType: dialog
  dialog:
    title: 编辑
    body:
      type: form
      api: /api/mock2/form/saveForm
      closeDialogOnSubmit: false
      body:
        - type: input-text
          name: name
          label: 姓名：
```

点确认会提交并 toast，弹层仍开着。

### 重置表单

提交成功后重置当前表单至初始状态，配置 `"resetAfterSubmit": true`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
resetAfterSubmit: true
body:
  - type: input-text
    name: name
    label: 姓名：
  - type: input-email
    name: email
    label: 邮箱：
```

编辑表单项，点击提交，成功后表单项的值会重置到初始状态（空）。如果表单项有默认值，则会重置至该默认值。

### 跳转页面

配置 `redirect` 属性，可以指定表单提交成功后要跳转至的页面。

```schema: scope="body"
type: form
initApi: /api/mock2/page/initData
redirect: /user/list
title: 用户信息
body:
  - type: input-text
    name: name
    label: 姓名
  - type: input-email
    name: email
    label: 邮箱
```

### 刷新目标组件

配置 `reload` 属性为其他组件 `name` 值，可以在表单提交成功之后刷新指定组件。

```schema: scope="body"
- type: form
  initApi: /api/mock2/page/initData
  title: 用户信息
  reload: my_service
  body:
    - type: input-text
      name: name
      label: 姓名
    - type: input-email
      name: email
      label: 邮箱
- type: service
  name: my_service
  api: /api/mock2/page/initData
  body: service初识数据
```

上例中 form 提交成功后，会触发 `name` 为 `my_service` 的 Service 重新请求初始化接口。这是一种[组件间联动](/concepts/linkage#%E7%BB%84%E4%BB%B6%E9%97%B4%E8%81%94%E5%8A%A8)。

### 显示提交的返回结果

默认情况下表单提交返回结果会写入当前表单的数据域。要显示在当前表单，可以直接使用 `static`：

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
title: 用户信息
body:
  - type: input-text
    name: name
    label: 姓名
  - type: static
    name: id
    visibleOn: typeof data.id !== 'undefined'
    label: 返回 ID
```

### 将提交返回内容发送到其它组件

还可以将返回结果发送到其它组件：先设置另一个表单的 `name`，再通过 `reload` 配置参数来提交。

```schema: scope="body"
- type: form
  api: /api/mock2/form/saveForm
  title: 用户信息
  reload: otherForm?id=${id}
  body:
    - type: input-text
      name: name
      label: 姓名
- type: form
  name: otherForm
  title: 返回结果
  actions: []
  body:
    - type: static
      name: id
      label: 返回 ID
```

### 将数据域发送给目标组件

配置 `target` 属性为目标组件 `name` 值，可以在触发提交行为后，将当前表单的数据域发送给目标组件。

```schema: scope="body"
- type: form
  target: detailForm
  body:
    - type: input-text
      placeholder: 关键字
      name: keywords
- type: form
  name: detailForm
  initApi: /api/mock2/page/initData?keywords=${keywords}
  body:
    - label: 名称
      type: static
      name: name
    - label: 作者
      type: static
      name: author
    - label: 关键字
      type: static
      name: keywords
    - label: 请求时间
      type: static-datetime
      format: YYYY-MM-DD HH:mm:ss
      name: date
```

第一个表单在提交时，会将它的表单数据域发送给 `detailForm`，触发初始化接口联动。上面示例组合使用了[组件间联动](/concepts/linkage#%E7%BB%84%E4%BB%B6%E9%97%B4%E8%81%94%E5%8A%A8)和[接口联动](/concepts/linkage#%E6%8E%A5%E5%8F%A3%E8%81%94%E5%8A%A8)。

## 持久化保存表单项数据

表单默认在重置之后（切换页面、弹框中表单关闭）会清空数据。如果想持久化保留，通过 Form 配置 `persistData: "xxx"`，指定一个 `key`。

> 如果用在 CRUD 列表编辑框内的 Form，可以利用数据映射，`persistData: "xxx:${id}"`，来为 form 指定一个唯一的 key。

如果想提交成功后清空该缓存，则配置 `"clearPersistDataAfterSubmit": true`（默认已经是 `true`）。

### 限制只存储某些 key

如果只想存储部分 key，可以配置 `"persistDataKeys": ["key1", "key2"]`，这样就只有 name 为 key1 和 key2 的表单项数据会持久化。

```schema: scope="body"
type: form
title: 持久化
persistData: vamis-form-demo
persistDataKeys:
  - name
body:
  - type: input-text
    name: name
    label: 名称
  - type: input-text
    name: email
    label: 邮箱
```

## 禁用回车提交

表单默认情况下回车就会提交。如果想阻止这个行为，加上 `preventEnterSubmit`。

```schema: scope="body"
type: form
api: /api/mock2/form/saveForm
preventEnterSubmit: true
body:
  - type: input-text
    name: name
    label: 姓名：
  - type: input-email
    name: email
    label: 邮箱：
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| type | `string` | | `"form"` 指定为 Form 渲染器 |
| name | `string` | | 设置一个名字后，方便其他组件与其通信 |
| mode | `string` | `normal` | 表单展示方式：`normal`、`horizontal` 或者 `inline` |
| horizontal | `Object` | `{"left":2, "right":10, "justify": false}` | `mode: horizontal` 时控制标签列。未写时走云舍 `leftFixed: true`（98px）；`left` / `right` 按 12 栏；`leftFixed` 为 `true` / `xs` / `sm` / `md` / `lg`；`justify` 两端对齐。`offset` 对齐 Amis 源码（未启用） |
| labelAlign | `"right"` \| `"left"` | `"right"` | 表单项标签对齐，仅 `horizontal` 生效。优先级：表单项 > 表单 |
| labelWidth | `number` \| `string` | | 标签自定义宽度。优先级：表单项 > 表单；水平 / 内联 / row 的侧栏 label 都吃到 |
| title | `string` | `"表单"` | Form 的标题。`false` 或 `""` 隐藏 |
| submitText | `string` | `"提交"` | 默认提交按钮名称，设置成空则去掉默认按钮 |
| className | [`ClassName`](/types/classname) | | 外层 Dom 的类名 |
| body | Array<[表单项](./formitem) or [SchemaNode](/types/schemanode)> | | Form 表单项集合 |
| actions | Array<[行为按钮](../action)> | | Form 提交按钮，成员为 Action |
| messages | `Object` | | 消息提示覆写 |
| messages.fetchSuccess | `string` | | 获取成功时提示 |
| messages.fetchFailed | `string` | | 获取失败时提示 |
| messages.saveSuccess | `string` | | 保存成功时提示 |
| messages.saveFailed | `string` | | 保存失败时提示 |
| messages.validateFailed | `string` | `"依赖的部分字段没有通过验证"` | 表单验证失败时的提示 |
| wrapWithPanel | `boolean` | `true` | 是否让 Form 用 panel 包起来，设置为 false 后 actions 将无效 |
| panelClassName | [`ClassName`](/types/classname) | | 外层 panel 的类名（作者 helper；chrome 圆角不靠这个字段） |
| api | [API](/types/api) | | Form 用来保存数据的 api |
| initApi | [API](/types/api) | | Form 用来获取初始数据的 api |
| rules | `Array<{rule,message,name?}>` | | 表单组合校验规则 |
| onValidate | `string` \| `Function` | | 内置规则之后的自定义钩子 `(values, form)`。可返回 `{ 字段: 文案 }` 或 Promise。字符串函数体需 `env.trusted` |
| interval | `number` | | 轮询 `initApi` 的间隔，最小 `1000`。未写不轮询 |
| silentPolling | `boolean` | `false` | `true` 时轮询不显示 loading |
| stopAutoRefreshWhen | `string` | `""` | 通过[表达式](/concepts/expression)配置停止刷新的条件 |
| initAsyncApi | [API](/types/api) | | `initApi` 成功后再轮询该接口，直到 `finished` |
| initFetch | `boolean` | `true` | 设置了 initApi 后默认发请求，`false` 则不立刻请求 |
| initFetchOn | `string` | | 用表达式来配置是否首次拉取 |
| initFinishedField | `string` | `finished` | `initAsyncApi` 完成字段 |
| initCheckInterval | `number` | `5000` | `initAsyncApi` 间隔。未写对齐 Amis `until()` 默认 5000（文档表写 3000） |
| asyncApi | [API](/types/api) | | 提交成功后再轮询直到 `finished` |
| checkInterval | `number` | 5000 | `asyncApi` 间隔。未写对齐 Amis `until()` 默认 5000（文档表写 3000） |
| finishedField | `string` | `"finished"` | `asyncApi` 完成字段 |
| submitOnChange | `boolean` | `false` | 表单修改即提交 |
| submitOnInit | `boolean` | `false` | 初始就提交一次 |
| resetAfterSubmit | `boolean` | `false` | 提交后是否重置表单 |
| primaryField | `string` | `"id"` | Amis 6.13 类型有，`Form.tsx` 未消费，Vamis 同样不裁请求体 |
| target | `string` | | 提交后把数据发给目标组件并刷新。目标是 Form 会重触发 `initApi`；目标是 CRUD 会重新搜索；`window` 会附带到页面地址 |
| redirect | `string` | | 保存成功后跳转（支持相对 / 绝对地址） |
| reload | `string` | | 操作完后刷新目标对象（填组件 `name`；`window` 整页刷新） |
| autoFocus | `boolean` | `false` | 是否自动聚焦 |
| canAccessSuperData | `boolean` | `true` | 是否把上层同名字段映射到表单项。默认 true；父域其它字段不进本域 |
| persistData | `string` | `""` | 指定一个唯一 key，开启本地缓存 |
| persistDataKeys | `string[]` | | 只缓存指定 key |
| clearPersistDataAfterSubmit | `boolean` | `true` | 提交成功后是否清除本地缓存 |
| preventEnterSubmit | `boolean` | `false` | 禁用回车提交表单 |
| trimValues | `boolean` | `false` | trim 当前表单项的每一个值 |
| promptPageLeave | `boolean` | `false` | 未保存离开页面前是否弹框确认。关标签走 `beforeunload`；站内 `url` / `link` / `redirect` 走 `env.blockRouting`（默认 ConfirmHost）。文案 `promptPageLeaveMessage`，默认「新的修改没有保存，确认要离开？」 |
| columnCount | `number` | 0 | 表单项显示为几列，`1`–`10`。未写或 `0` 关闭 |
| inheritData | `boolean` | `true` | 默认用数据链建独立本域，提交只发本域。`false` 时把上层公开字段摊进本域，提交 / debug 带上，不必 hidden 或显式映射 |
| static | `boolean` | | 整个表单静态方式展示 |
| staticClassName | [`ClassName`](/types/classname) | | 表单静态展示时使用的类名 |
| closeDialogOnSubmit | `boolean` | | 提交成功是否关闭弹窗。未写或 true：Dialog 内 Form 提交 / 底栏确认后关层；`false` 保持打开。Drawer 不读。 |
| debug | `boolean` | `false` | 在表单顶部展示当前公开数据域的 JSON 树 |
| debugConfig | `object` | | debug JSON 配置，支持 `levelExpand` / `displayDataTypes` / `enableClipboard` / `sortKeys` / `quotesOnKeys` / `ellipsisThreshold` |
| lazyLoad | `boolean` | `false` | 源码已接。进视口再绘制；`initApi` 仍在挂载时发。Amis 属性表未列 |
| wrapperComponent | `"form"` / `"div"` | 顶层 `form`，嵌套 `div` | 禁止嵌套 HTML form |
| reset | `boolean` | `false` | 默认底栏显示重置钮 |
| affixFooter | `boolean` | `false` | 表单项较多时把底部按钮栏 sticky 贴在视口底。`true` / `always`。`wrapWithPanel: false` 无底栏时无效 |
| onEvent | `object` | | 见事件表 |

## 事件表

当前组件会对外派发以下事件，可以通过 `onEvent` 来监听这些事件，并通过 `actions` 来配置执行的动作，在 `actions` 中可以通过 `${事件参数名}` 来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| inited | `responseData` 请求的响应数据<br />`responseStatus` 响应状态，0 表示成功<br />`responseMsg` 响应消息<br />`error` 接口是否成功<br />`[name]` 当前数据域中指定字段的值 | 表单初始化完成，不管配置不配置 initApi 都会触发 |
| change | `event.data` 当前表单数据 | 表单值变化时触发 |
| formItemValidateSucc | `event.data` 当前表单数据<br />`__formName` 表单项名字<br />`__formValue` 表单项值 | 表单项校验成功时触发 |
| formItemValidateError | `event.data` 当前表单数据<br />`__formName` / `__formValue` / `__errors` | 表单项校验失败时触发 |
| validateSucc | `event.data` 当前表单数据 | 表单校验成功时触发 |
| validateError | `event.data` 当前表单数据 | 表单校验失败时触发 |
| submit | `event.data` 当前表单数据 | 点击提交或触发表单提交动作时触发。**差异**：Vamis 先校验并保存，再发事件（Amis 配了 submit 事件会改成自定义提交，不再走默认 api） |
| submitSucc | `event.data.result` api 远程请求成功后返回的结果 | 提交成功时触发 |
| submitFail | `event.data.error` 原始错误对象<br />`event.data.result` / `event.data.responseData` 失败响应 `data` 副本（无 `data` 时为 `{}`）<br />`event.data.responseStatus` 响应状态码（无响应信封的网络异常为 `-1`）<br />`event.data.responseMsg` 响应错误消息<br />`event.data.errorInfo` 标准错误上下文（`message`/`status`/`httpStatus`/`businessCode`/`errorCategory`/`data`） | 远程提交失败时触发 |
| initApiFinished | `[name]` 当前数据域字段<br />`event.data.__trigger`：`init` \| `reload`（数据链上，json 过滤器看不到） | initApi 请求完成后触发（初始化与后续刷新都会） |
| asyncApiFinished | `[name]` 当前数据域字段 | 提交后 `asyncApi` 轮询结束 |

### inited

```schema: scope="body"
- type: form
  initApi: /api/mock2/form/initData
  title: 初始化表单
  body:
    - type: input-text
      name: name
      label: 姓名
    - type: input-text
      name: email
      label: 邮箱
  actions: []
  onEvent:
    inited:
      actions:
        - actionType: setValue
          componentId: init_text
          args:
            value: "responseData: ${event.data.responseData|json},responseStatus: ${event.data.responseStatus},responseMsg: ${event.data.responseMsg}"
- type: input-text
  id: init_text
  static: true
  name: tip
  label: 上下文
```

### change

```schema: scope="body"
- type: form
  title: 尝试修改表单项
  body:
    - type: input-text
      name: name
      label: 姓名
    - type: input-text
      name: email
      label: 邮箱
  actions: []
  onEvent:
    change:
      actions:
        - actionType: setValue
          componentId: change_text
          args:
            value: ${event.data|json}
- type: input-text
  id: change_text
  static: true
  name: tip
  label: 上下文
```

### formItemValidateSucc

事件上下文：

- `event.data` 表单的全部数据
- `event.data.__formName` 表单项名字
- `event.data.__formValue` 表单项值

```schema: scope="body"
- type: form
  title: 尝试修改表单项
  api: /api/mock2/form/saveForm
  body:
    - type: input-text
      name: name
      label: 姓名
      validateOnChange: true
      value: vamis
    - type: input-text
      name: email
      label: 邮箱
      value: vamis@example.com
      validateOnChange: true
      required: true
      validations:
        isEmail: true
  onEvent:
    formItemValidateSucc:
      actions:
        - actionType: setValue
          componentId: formitem_validate_succ_text
          args:
            value: ${event.data|json}
    formItemValidateError:
      actions:
        - actionType: setValue
          componentId: formitem_validate_succ_text
          args:
            value: failed
- type: input-text
  id: formitem_validate_succ_text
  static: true
  name: tip
  label: 上下文
```

### formItemValidateError

事件上下文：

- `event.data` 表单的全部数据
- `event.data.__formName` 表单项名字
- `event.data.__formValue` 表单项值
- `event.data.__errors` 表单项的错误，字符数组

示例请参考 `formItemValidateSucc` 的例子。

### validateSucc

```schema: scope="body"
- type: form
  title: 尝试修改表单项
  api: /api/mock2/form/saveForm
  body:
    - type: input-text
      name: name
      label: 姓名
      value: vamis
    - type: input-text
      name: email
      label: 邮箱
      value: vamis@example.com
      required: true
      validations:
        isEmail: true
  onEvent:
    validateSucc:
      actions:
        - actionType: setValue
          componentId: validate_succ_text
          args:
            value: ${event.data|json}
- type: input-text
  id: validate_succ_text
  static: true
  name: tip
  label: 上下文
```

### validateError

```schema: scope="body"
- type: form
  title: 尝试修改表单项
  api: /api/mock2/form/x
  body:
    - type: input-text
      name: name
      label: 姓名
      value: vamis
    - type: input-text
      name: email
      label: 邮箱
      value: vamis
      required: true
      validations:
        isEmail: true
  onEvent:
    validateError:
      actions:
        - actionType: setValue
          componentId: validate_fail_text
          args:
            value: ${event.data|json}
- type: input-text
  id: validate_fail_text
  static: true
  name: tip
  label: 上下文
```

### submit

```schema: scope="body"
- type: form
  title: 尝试提交表单
  body:
    - type: input-text
      name: name
      label: 姓名
      value: vamis
    - type: input-text
      name: email
      label: 邮箱
      value: vamis@example.com
  onEvent:
    submit:
      actions:
        - actionType: setValue
          componentId: submit_text
          args:
            value: ${event.data|json}
- type: input-text
  id: submit_text
  static: true
  name: tip
  label: 上下文
```

### submitSucc

```schema: scope="body"
- type: form
  title: 尝试提交表单
  api: /api/mock2/form/saveForm
  body:
    - type: input-text
      name: name
      label: 姓名
      value: vamis
    - type: input-text
      name: email
      label: 邮箱
      value: vamis@example.com
  onEvent:
    submitSucc:
      actions:
        - actionType: setValue
          componentId: submit_succ_text
          args:
            value: ${event.data.result|json}
- type: input-text
  id: submit_succ_text
  static: true
  name: tip
  label: 上下文
```

### submitFail

远程提交接口返回业务失败或发生网络异常时触发（本地表单校验不通过不会触发 `submitFail`）。`event.data` 在保留原有 `error` 对象的基础上，额外提供可直接用于 `expression` 或动作参数映射的字段：

- `result` / `responseData`：失败响应中 `data` 的副本（响应没有 `data` 时都是 `{}`）；
- `responseStatus`：响应信封中的状态码（纯网络异常无响应信封时为 `-1`）；
- `responseMsg`：响应错误消息字符串（响应无 `msg` 时为错误消息）；
- `errorInfo`：结构化错误对象，可用 `errorInfo.businessCode`（有显式业务码时取业务码，否则回退数值 `status`）、`errorInfo.status`、`errorInfo.errorCategory`、`errorInfo.data` 做精确失败分支。

```schema: scope="body"
- type: form
  title: 尝试提交表单
  api: /api/mock2/form/x
  body:
    - type: input-text
      name: name
      label: 姓名
      value: vamis
    - type: input-text
      name: email
      label: 邮箱
      value: vamis@example.com
  onEvent:
    submitFail:
      actions:
        - actionType: setValue
          componentId: submit_fail_text
          args:
            value: ${event.data.error|json}
- type: input-text
  id: submit_fail_text
  static: true
  name: tip
  label: 上下文
```

### initApiFinished

initApi 请求完成后触发，包括初始化过程和后续的重新刷新都会触发。可以通过 `event.data.__trigger` 来判断，分别是 `init` 和 `reload`。`__trigger` 在数据链上，`${event.data|json}` 里看不到这一项。

```schema: scope="body"
- type: form
  title: 尝试提交表单
  initApi: /api/mock2/page/initData
  id: theform
  actions:
    - label: Reload
      type: button
      onEvent:
        click:
          actions:
            - actionType: reload
              componentId: theform
  body:
    - type: input-text
      name: name
      label: 姓名
    - type: input-email
      name: email
      label: 邮箱
  onEvent:
    initApiFinished:
      actions:
        - actionType: toast
          args:
            msgType: info
            msg: "context: ${event.data|json} trigger: ${event.data.__trigger}"
```

### asyncApiFinished

提交后 `asyncApi` 轮询结束时触发。`event.data` 是当时的表单数据域。Amis 事件表把这条和 `initApiFinished` 都写成「asyncApi 轮训结束」是笔误；源码里只在提交 `until()` 完成后派发。

```schema: scope="body"
- type: form
  title: 尝试提交表单
  api: /api/mock2/form/saveForm
  asyncApi:
    url: /api/mock2/page/initData
    mockResponse:
      status: 200
      data:
        status: 0
        msg: ok
        data:
          id: 2
          finished: true
  body:
    - type: input-text
      name: name
      label: 姓名
    - type: input-email
      name: email
      label: 邮箱
  onEvent:
    asyncApiFinished:
      actions:
        - actionType: setValue
          componentId: async_finished_text
          args:
            value: ${event.data|json}
- type: input-text
  id: async_finished_text
  static: true
  name: tip
  label: 上下文
```

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定 `actionType: 动作名称`、`componentId: 该组件id` 来触发这些动作，动作配置可以通过 `args` 配置具体参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置 | 说明 |
|----------|----------|------|
| validate | `outputVar: string` 校验结果，默认为 validateResult | 校验表单 |
| submit | `outputVar: string` 提交结果，默认为 submitResult | 提交表单 |
| setValue | `value: object` 更新的表单数据 | 更新数据，对数据进行 merge |
| reload | - | 刷新（重新加载） |
| reset | - | 重置表单 |
| clear | - | 清空表单 |
| static | - | 表单切换为静态展示 |
| nonstatic | - | 表单切换为普通输入态 |
| validateFormItem | `componentId` 要校验的表单项 id；`outputVar` | 校验表单项 |
| clearError | - | 清除表单校验错误状态 |

### validate

校验结果默认缓存在 `${event.data.validateResult}`，可以通过 `outputVar` 修改。`error` 非空表示失败。结构如下：

```json
{
  "error": "依赖的部分字段没有通过验证",
  "errors": {
    "email": ["Email 格式不正确"]
  },
  "payload": {
    "name": "vamis",
    "email": "vamis@example.com"
  }
}
```

```schema: scope="body"
- type: button
  label: 校验表单
  className: mb-2
  onEvent:
    click:
      actions:
        - actionType: validate
          componentId: form_validate
          outputVar: form_validate_result
        - actionType: setValue
          componentId: validate_info
          args:
            value: ${event.data.form_validate_result|json}
- type: input-text
  name: validate_info
  id: validate_info
  label: 校验结果：
  static: true
- type: form
  id: form_validate
  api: /api/mock2/form/saveForm
  body:
    - type: input-text
      name: name
      label: 姓名：
      required: true
    - name: email
      type: input-text
      label: 邮箱：
      required: true
      validations:
        isEmail: true
```

### submit

提交结果默认缓存在 `${event.data.submitResult}`，可以通过 `outputVar` 修改。结构如下：

```json
{
  "error": "依赖的部分字段没有通过验证",
  "errors": {},
  "payload": {
    "name": "vamis",
    "email": "vamis@example.com"
  },
  "responseData": {
    "id": "1"
  }
}
```

```schema: scope="body"
- type: button
  label: 提交表单
  className: mb-2
  onEvent:
    click:
      actions:
        - actionType: submit
          componentId: form_submit
          outputVar: form_submit_result
        - actionType: setValue
          componentId: submit_info
          args:
            value: ${event.data.form_submit_result|json}
- type: input-text
  name: submit_info
  id: submit_info
  label: 提交结果：
  static: true
- type: form
  id: form_submit
  api: /api/mock2/form/saveForm
  body:
    - type: input-text
      name: name
      label: 姓名：
      required: true
    - name: email
      type: input-text
      label: 邮箱：
      required: true
      validations:
        isEmail: true
```

### setValue

通过 `setValue` 更新指定表单的数据。

#### 合并数据

默认 `setValue` 会将新数据与目标组件数据进行合并。

```schema: scope="body"
- type: button
  label: 修改表单数据
  className: mb-2
  onEvent:
    click:
      actions:
        - actionType: setValue
          componentId: form_setvalue
          args:
            value:
              name: vamis
              email: vamis@example.com
- type: form
  id: form_setvalue
  data:
    name: vamis
    email: vamis@example.com
  body:
    - type: input-text
      name: name
      label: 姓名：
    - name: email
      type: input-text
      label: 邮箱：
```

#### 覆盖数据

可以通过 `"dataMergeMode": "override"` 来覆盖目标组件数据。

```schema: scope="body"
- type: button
  label: 修改表单数据
  className: mb-2
  onEvent:
    click:
      actions:
        - actionType: setValue
          componentId: form_setvalue
          args:
            value:
              name: vamis
          dataMergeMode: override
- type: form
  id: form_setvalue
  data:
    name: vamis
    email: vamis@example.com
  body:
    - type: input-text
      name: name
      label: 姓名：
    - name: email
      type: input-text
      label: 邮箱：
```

### reload

#### 只做刷新

重新发送 `initApi` 请求，刷新 Form 时只配置 `componentId` 即可。

```schema: scope="body"
- type: button
  label: 刷新表单
  className: mb-2
  onEvent:
    click:
      actions:
        - actionType: reload
          componentId: form_reload
- type: form
  id: form_reload
  debug: true
  initApi: /api/mock2/form/initData
  body:
    - type: input-text
      name: name
      label: 姓名：
    - name: author
      type: input-text
      label: 作者：
```

#### 发送数据并刷新

刷新 Form 时如果配置了 `data`，将发送 `data` 给目标组件，合并到目标数据域（`"dataMergeMode": "override"` 则覆盖），然后重新请求数据。

```schema: scope="body"
- type: button
  label: 刷新Form数据加载请求，并将我的年龄设置为18
  className: mb-2
  onEvent:
    click:
      actions:
        - actionType: reload
          componentId: form_reload2
          data:
            age: 18
- type: form
  id: form_reload2
  debug: true
  initApi: /api/mock2/form/initData
  body:
    - type: input-text
      name: name
      label: 姓名：
    - name: author
      type: input-text
      label: 作者：
    - name: age
      type: input-text
      label: 年龄：
```

### reset

通过 `reset` 将表单数据重置为初始数据，初始数据可以是静态数据或初始化接口返回的数据。

```schema: scope="body"
- type: button
  label: 重置表单
  className: mb-2
  onEvent:
    click:
      actions:
        - actionType: reset
          componentId: form_reset
- type: form
  id: form_reset
  initApi: /api/mock2/form/initData
  body:
    - type: alert
      body: 修改表单项的值，然后点击【重置表单】，表单数据将被重置为初始化数据
    - type: input-text
      name: name
      label: 姓名：
    - name: author
      type: input-text
      label: 作者：
```

### clear

通过 `clear` 来清空表单中的表单项数据，不包含 `hidden` 类型、未绑定表单项的初始化数据字段。

```schema: scope="body"
- type: button
  label: 清空表单
  className: mb-2
  onEvent:
    click:
      actions:
        - actionType: clear
          componentId: form_clear
- type: form
  id: form_clear
  debug: true
  initApi: /api/mock2/form/initData
  body:
    - type: input-text
      name: name
      label: 姓名：
    - name: author
      type: hidden
      label: 作者：
```

### static 和 nonstatic

```schema: scope="body"
- type: button
  label: 静态模式
  className: mr-2 mb-2
  onEvent:
    click:
      actions:
        - actionType: static
          componentId: form_static
- type: button
  label: 非静态模式
  className: mr-2 mb-2
  onEvent:
    click:
      actions:
        - actionType: nonstatic
          componentId: form_static
- type: form
  id: form_static
  title: 表单
  body:
    - type: input-text
      name: text
      label: 输入框
      mode: horizontal
      value: text
```

### validateFormItem

对单个表单项进行校验，校验结果默认缓存在 `${event.data.validateFormItemResult}`。

```json
{
  "error": "错误信息",
  "value": ""
}
```

```schema: scope="body"
type: page
title: 更新表单数据
body:
  - type: form
    title: 表单
    wrapWithPanel: false
    body:
      - type: input-text
        label: 必填项
        name: required
        id: required
        required: true
  - type: input-text
    name: validate_info
    id: validate_info
    label: 校验结果：
    static: true
  - type: button
    label: 校验
    level: primary
    className: mt-2
    onEvent:
      click:
        actions:
          - actionType: validateFormItem
            componentId: required
          - actionType: setValue
            componentId: validate_info
            args:
              value: ${event.data.validateFormItemResult|json}
```

### clearError

清除表单校验产生的错误状态。

```schema: scope="body"
type: page
title: 清除表单错误
body:
  - type: form
    title: 表单
    id: form
    body:
      - type: input-text
        label: 必填项
        name: required
        required: true
  - type: button
    label: 清除错误
    level: primary
    onEvent:
      click:
        actions:
          - actionType: clearError
            componentId: form
```

## 滑块行为验证（slider-verify）

`slider-verify` 是一个通用的滑块行为验证值表单项（Vamis 扩展，`type: "slider-verify"`）。它只负责拉取挑战、接收滑动偏移并请求验证接口，验证通过后把约定字段提取出的票据值当作普通表单项的 `value` 写进表单（支持 `name`、`label`、`required`、`disabled`），**不绑定任何特定后端字段名或第三方厂商脚本**。

```json
{
  "type": "form",
  "api": "/your/form/save",
  "body": [
    {
      "type": "slider-verify",
      "name": "captchaProof",
      "label": "滑动验证",
      "required": true,
      "challengeApi": "/your/challenge/init",
      "verifyApi": {
        "url": "/your/challenge/check",
        "method": "post"
      },
      "valueField": "ticket",
      "challengeParamMapping": {
        "challengeId": "${challengeId}",
        "x": "${offsetX}"
      }
    }
  ]
}
```

**配置与交互规则**

- `challengeApi`：拉取挑战的接口（走统一请求管线 `requestApi`，默认 `get`）；返回的业务 `data` 可用于 `challengeParamMapping` 模板取值（也可通过 `${challenge.xxx}` 引用整个挑战对象）。
- `verifyApi`：验证接口（默认 `post`）。`challengeParamMapping` 把挑战字段和当前滑块偏移 `offsetX` 映射成提交参数（例如上面映射后提交 `{ challengeId: '后端返回的ID', x: 当前偏移 }`）；未配 `challengeParamMapping` 时默认提交 `{ offsetX }`。若同时写了 `verifyApi.data`，会与映射结果合并。
- `valueField`：从验证成功响应的业务 `data` 里按点路径取哪个字段作为表单项 `value`（如 `"ticket"` 或 `"result.token"`）。**未配置时**：只有当响应 `data` 本身是字符串时才取整串；若 `data` 是对象，组件不会瞎猜字段名，会发出配置诊断并视为验证未通过。
- `resetOnFail`：默认 `true`，验证未通过时自动清空已写入的值、偏移归零并重新拉取新挑战；设为 `false` 则失败后不自动重拉挑战，保留失败提示供用户重试。
- 操作与无障碍：聚焦滑块手柄后按 `←` / `→`（或 `↑` / `↓`）移动偏移（步长 `step` 默认 4 像素），`Home` / `End` 跳到起点或终点，按 `Enter` 提交验证；也可直接点击旁边的「验证」按钮，或鼠标拖动手柄松手提交。状态栏始终有可读文字提示（`role="status"`），不只靠颜色区分通过/失败。
- 重置与第三方验证组件：支持通用 `reload` 动作（`{ "actionType": "reload", "target": "组件id或name" }`），会清空当前票据值并重新拉取挑战。需要接入第三方滑动/行为验证服务商 SDK 时，推荐由宿主把厂商 SDK 封装成自定义表单值组件后用 `registerRenderer` 注册，本组件本身不加载任何厂商外部脚本。

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- `submit` 事件不会拦掉默认提交；Vamis 先校验并保存，再发事件。
- 已接 FormItem `validate` / Form `onValidate`（可 Promise；字符串函数体需 `env.trusted`）。`validate()` 仍返回同步 boolean（Combo / `action.required` / Wizard）；`validate` 动作与提交走 `validateAsync`。
- Combo 独立数据域（scaffold / 行校验 / 子项 api / unique 远程）已接，文档主路径已逐章节双站核完（2026-12-22）。`horizontal.offset` 对齐 Amis 源码（注释掉未启用）。`primaryField` 对齐 Amis 6.13：类型有，运行时未裁 asyncApi 请求体。InputTable 行内校验另刀，不与 Form 混批。
- `closeDialogOnSubmit` 已接。对齐 Amis Dialog `handleChildFinished` / 底栏确认：未写或 true 关层，`false` 保持打开。Amis 文档写成「form 里面有且只有一个弹窗」，源码实际是 Dialog 内 Form；Vamis 跟源码。Drawer 不读这个字段。Amis 没有活示例，Vamis 在「提交后行为」补了一份。
- `inheritData` 已接。默认 true 仍只收本域（同名表单项走 `canAccessSuperData`）。`false` 对齐 Amis WithStore `extendsData === false`：`publicScopeData(parent)` 摊进 store，schema.data 覆盖同名字段；父域后续更新时公开字段盖进本域，表单自有字段留下。Amis「禁用数据链」节没有活示例，Vamis 补了一份 `debug` 页。
- `promptPageLeave` 已接。脏检测深比较公开数据域（Vamis 原地改 `store.data`，不能用 Amis 的 `savedData !== data` 引用）。`initApi` 首次成功才刷新 pristine，轮询 / `reload` 不刷（轮询回写也会算脏，对齐 Amis `fetchData`）。远程 `api` 保存成功（含 `resetAfterSubmit`）后 `markSaved`，`redirect` 不再弹。默认 env 拦 `jumpTo`；宿主自带 `blockRouting` 时不包。侧栏路由不经 `jumpTo`，文档页切菜单不会拦。没有活示例（行为在关标签 / `url` 跳转，对照探针会点活按钮）。
- `affixFooter` 走 Form 自己的 `.vamis-form-footer-wrap` sticky（Amis 是把字段交给 Panel `Panel-fixedBottom`）。Amis 文档该节没有活示例；Vamis 补了一份长表单方便滚动核贴底。
- `interval` 仍走 Amis 路径 `/api/mock2/page/initData`，但 `date` 每次带当前时分秒（Amis 仓是静态 `2017-10-13`），禁止还原。「轮询提交请求」活示例走 `/api/mock2/form/asyncCheck`（立刻 `finished: true`），避免 Amis 把 `asyncApi` 也写成 `/page/initData` 导致提交钮一直转圈。`asyncApiFinished` 事件示例跟 Amis，用 `mockResponse` 让 `until()` 第一次检查就结束。`checkInterval` / `initCheckInterval` 未写时跟 Amis `until()` 源码默认 5000，不是文档表的 3000。
- 动作控制流（循环 / switch / parallel / 广播）仍是 D4 P1。
- 默认 panel 圆角对齐 Amis（`--panel-radius` = `--radius` 4px），不是 shadcn Card 的 `rounded-lg` 8px。Vamis chrome 圆角由全局开关 `env.chromeRadius: 'round'`（或 `data-vamis-radius="round"`）控制，把 Page / Form 面板 / Dialog / Drawer / Card / Panel 标题栏一起切到 `--borderRadiusLg`；不再接受 Form `rounded` 字段。
