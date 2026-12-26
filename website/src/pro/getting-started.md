# Vamis Pro 接入指南

Vamis Pro 的定位是**预置企业后台 Schema 模板与纯函数组装层**：用普通 JSON Schema 组合多页后台骨架、登录与认证面板、资源管理页，业务页面交给标准 Vamis 运行时渲染。它不是一个独立的黑盒运行时。

## 1. 包边界与当前交付形态（重要）

- `@maxid-open/vamis-pro` 当前是仓库内的 **`private: true` 内部工作区包，尚未公开发布到 npm**。公开 npm 安装属于后续 Pro-04 路线规划，不能在对外项目中直接 `npm install @maxid-open/vamis-pro`。
- **运行端零 Pro 包依赖**：预置模板函数只负责在构建期或宿主初始化时生成普通 Schema JSON（纯数据、无函数、无随机 ID）。把 JSON 序列化后交给 `@maxid-open/vamis-core` 的 `VamisRoot` 或 `@maxid-open/vamis-sdk` 的 `embed`，运行页面本身完全不需要安装或导入 `vamis-pro`。
- **通用运行时底座**：UI 渲染器来自 `@maxid-open/vamis`，样式与主题 token 来自 `@maxid-open/vamis-ui`，核心协议与动作引擎来自 `@maxid-open/vamis-core`。

## 2. 从纯函数模板生成可挂载 Schema

预置函数只接收普通 JSON 参数（接口 URL、字段映射、词包、状态键名等），输出深拷贝的纯 Schema 对象：

```ts
import { createProtocolFetcher, VamisRoot } from '@maxid-open/vamis-core'
import { createCredentialSmsPanelTemplate, createLoginShellTemplate } from '@maxid-open/vamis-pro'

const panel = createCredentialSmsPanelTemplate({
  urls: {
    password: '/api/pro-mock/auth/pair',
    sms: '/api/pro-mock/auth/otp',
    sendCode: '/api/pro-mock/auth/sms/send',
  },
  countDownVar: 'cooldown',
  agreement: { show: true, required: true },
})

const loginSchema = createLoginShellTemplate({ variant: 'split', panel })
const portableJson = JSON.stringify(loginSchema)
// portableJson 可直接存入数据库、下发给 App 的 pages[].schema，或交给 VamisRoot / embed 挂载
```

若不使用 `App` 外壳，登录页、结果页也可以作为普通 Schema 直接挂载。使用 `App` 时，把 `loginSchema` 放进 `pages` 并设置 `bare: true`、`visible: false`，即可在不渲染后台侧栏与顶栏的「无壳页」中打开登录页。

## 3. 下一步

- 想先看页面长什么样，可直接[打开全站示例](/pro/demo)（演示外壳、业务页面与文档站 Mock 正按执行计划逐批接入）。
- 需要配置后台布局与资源页，请阅读[配置说明](/pro/configuration)。
- 后端返回结构不是默认 `{ status: 0, data }` 时，请看[企业协议接入](/pro/protocol-integration)。
- 登录方式、多步骤认证与密码加密见[认证模板与密码保护](/pro/auth-templates)。

[返回 Pro 宣传页](/pro)
