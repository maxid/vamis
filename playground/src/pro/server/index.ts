/**
 * 【后端模拟】Pro 全站示例 Mock 服务端桶入口。
 * 只包含纯内存业务数据、认证与 Schema 下发接口，不依赖 Vue / DOM；由 `src/mock/` 传输适配层挂到 dev 中间件与纯静态兜底。
 */
export * from './order-center'
export * from './handler'
export { handleProAuth } from './auth'
export * from './login-schema'
export { buildProDemoBootstrapConfig, buildProDemoShellSchema, type ProDemoShellOptions } from './bootstrap-schema'
