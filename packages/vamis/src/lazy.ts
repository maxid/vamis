/**
 * 轻量入口：只带按需注册表（渲染器异步分块）+ VamisRoot。
 * 不触发全量 register.ts；给固定 375 移动预览这类单 schema 运行入口使用，
 * 需要全部渲染器同步注册的应用继续从 '@maxid-open/vamis' 导入。
 */
import './register-lazy'

export { default as VamisRoot } from './VamisApp.vue'
export { preloadLazyRenderers } from './register-lazy'
