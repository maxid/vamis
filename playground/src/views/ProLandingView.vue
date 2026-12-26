<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { PRO_CAPABILITY_MANIFEST } from '../../../packages/vamis-pro/src/capabilities'
import { APP_SCHEMA_API_SNIPPET, PROTOCOL_FETCHER_SNIPPET } from '../pro-demo/quickstart-snippets'

const lang = ref<'zh' | 'en'>(
  typeof document !== 'undefined' && (document.documentElement.lang || '').toLowerCase().startsWith('en') ? 'en' : 'zh',
)

function toggleLang() {
  lang.value = lang.value === 'zh' ? 'en' : 'zh'
}

const COPY = {
  zh: {
    badge: 'VAMIS PRO · 预置企业后台模板层',
    heroTitle: '预置企业后台 Schema 模板，用标准 Vamis 运行时跑业务',
    heroDesc: '提供统一外观登录骨架、多步骤认证、Profile 与异常页等纯 JSON 模板组装器；业务页由路由加载 Schema 渲染，运行端不依赖生成包。',
    ctaDemo: '打开全站示例',
    ctaGuide: '接入指南',
    ctaSpec: '查看源码 / 设计规范',
    matrixTitle: '核心能力矩阵',
    archTitle: '架构边界（生成侧 vs 运行侧）',
    archGen: '构建 / 组装侧：@maxid-open/vamis-pro（预置模板 + 纯函数参数组装）',
    archArrow: '↓ 生成普通 JSON（可序列化、无函数、深拷贝） ↓',
    archSchema: '纯 JSON Schema（可存库、经接口下发、可 Git 管理）',
    archRun: '运行侧：标准 Vamis 运行时（vamis / vamis-core / vamis-ui），用 VamisRoot 或 vamis.embed 直接挂载 —— 无需安装 vamis-pro',
    quickTitle: '快速接入（当前版本真实 API）',
    capTitle: '能力清单：已支持 vs 路线规划中（单一真源）',
    npmNote: '@maxid-open/vamis-pro 当前为 private 内部工作区包，尚未公开发布到 npm（公开 npm 安装属路线规划中的 Pro-04 验收项）。以下标签由包根 PRO_CAPABILITY_MANIFEST 单一真源渲染，不代表已发布公网包。',
    langBtn: 'English',
  },
  en: {
    badge: 'VAMIS PRO · PRESET ENTERPRISE SCHEMA LAYER',
    heroTitle: 'Preset enterprise Schema templates on the standard Vamis runtime',
    heroDesc: 'Compose pure JSON schemas for login shells, multi-step auth, profiles and error pages at build time; load business pages by route with zero Pro dependency at runtime.',
    ctaDemo: 'Open Live Demo',
    ctaGuide: 'Integration Guide',
    ctaSpec: 'View Source / Spec',
    matrixTitle: 'Core Capability Matrix',
    archTitle: 'Architecture Boundary (Authoring vs Runtime)',
    archGen: 'Build / Authoring: @maxid-open/vamis-pro (preset templates + pure param builders)',
    archArrow: '↓ plain serializable JSON (no functions, deep-cloned) ↓',
    archSchema: 'Plain JSON Schema (storable, deliverable via API)',
    archRun: 'Runtime: standard Vamis (vamis / vamis-core / vamis-ui) mounted via VamisRoot or vamis.embed — no vamis-pro package needed',
    quickTitle: 'Quick Start (real APIs in current version)',
    capTitle: 'Capabilities: Supported vs Planned (single source of truth)',
    npmNote: '@maxid-open/vamis-pro is currently a private workspace package and is NOT published to public npm yet. Badges below come straight from PRO_CAPABILITY_MANIFEST.',
    langBtn: '中文',
  },
}

const t = computed(() => COPY[lang.value])

const matrixCards = computed(() =>
  lang.value === 'zh'
    ? [
        { title: '预置 Schema 模板', desc: '登录三外观骨架、账号短信双面板、多步骤 2FA、Profile 与 403/404/500/结果页纯函数组装，深拷贝无共享引用。' },
        { title: '多页 app 路由与 schemaApi', desc: '复用 App 多页外壳、参数与查询分域、pages[].schemaApi 按需远程拉 Schema 与 pages[].bare 无壳登录页。' },
        { title: 'API-01 企业协议接入', desc: 'createProtocolFetcher 适配 code/errNo 成功码类型、信封字段映射、401 refreshSession 续期与 messages 多语言文案。' },
        { title: 'ACL-01 身份缓存隔离', desc: 'setEnvCacheIdentity / invalidateEnvCache 递增缓存分区 epoch、中止在途请求并触发 App 卸载清理，防串号与残留菜单。' },
        { title: '权限投影与审核写', desc: '前端按 canApproveOrder 等投影控制按钮显隐，后端独立鉴权与乐观锁 version 校验，支持订单审核写闭环。' },
        { title: '运行端零生成包依赖', desc: '所有模板输出经 JSON.stringify 往返后，仅用 VamisRoot 或 vamis.embed 即可在宿主直接挂载运行。' },
      ]
    : [
        { title: 'Preset Schema Templates', desc: 'Three login shells, credential/SMS panels, multi-step 2FA, profile and error pages as pure JSON builders.' },
        { title: 'Multi-page App & schemaApi', desc: 'Reuse App routing, param/query domains, pages[].schemaApi lazy loading and pages[].bare bare login pages.' },
        { title: 'API-01 Protocol Adapter', desc: 'createProtocolFetcher adapts custom success codes/envelopes, 401 refreshSession and localized messages.' },
        { title: 'ACL-01 Identity Cache Scope', desc: 'setEnvCacheIdentity / invalidateEnvCache bump cache epoch, abort in-flight requests and purge App pages.' },
        { title: 'Permission Projection & Approval', desc: 'Frontend visibility flags plus mandatory server re-authorization and optimistic-lock version checks.' },
        { title: 'Zero Generation Runtime Dependency', desc: 'Serialize templates to JSON and mount directly with VamisRoot or vamis.embed at runtime.' },
      ],
)
</script>

<template>
  <section data-pro-landing class="w-full min-w-0 space-y-8 overflow-y-auto text-foreground">
    <!-- Hero -->
    <div class="rounded-xl border bg-card p-6 text-card-foreground sm:p-8" data-pro-hero>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span class="rounded-md bg-muted px-2.5 py-1 font-mono text-xs tracking-wider text-muted-foreground">{{ t.badge }}</span>
        <button
          type="button"
          data-pro-lang-toggle
          class="rounded-md border px-2.5 py-1 text-xs hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          @click="toggleLang"
        >{{ t.langBtn }}</button>
      </div>
      <h2 class="mt-4 break-words text-2xl font-bold tracking-tight sm:text-3xl">{{ t.heroTitle }}</h2>
      <p class="mt-3 max-w-3xl break-words text-sm leading-relaxed text-muted-foreground">{{ t.heroDesc }}</p>
      <div class="mt-6 flex flex-wrap items-center gap-3 text-sm">
        <RouterLink
          to="/pro/demo"
          data-pro-cta-demo
          data-pro-demo-cta
          class="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90"
        >{{ t.ctaDemo }}</RouterLink>
        <RouterLink
          to="/docs/pro/getting-started"
          data-pro-cta-guide
          data-pro-guide-cta
          class="rounded-md border bg-background px-4 py-2 font-medium text-foreground hover:bg-accent"
        >{{ t.ctaGuide }}</RouterLink>
        <a
          href="https://github.com/maxid/vamis/tree/dev/docs/superpowers/specs/2026-12-26-vamis-pro-design.md"
          target="_blank"
          rel="noopener noreferrer"
          data-pro-cta-spec
          class="rounded-md border bg-background px-4 py-2 font-medium text-foreground hover:bg-accent"
        >{{ t.ctaSpec }}</a>
      </div>
    </div>

    <!-- 核心能力矩阵 -->
    <div class="space-y-4" data-pro-matrix>
      <h3 class="text-lg font-semibold">{{ t.matrixTitle }}</h3>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article
          v-for="card in matrixCards"
          :key="card.title"
          data-pro-matrix-card
          class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground"
        >
          <h4 class="break-words text-sm font-semibold">{{ card.title }}</h4>
          <p class="mt-2 break-words text-xs leading-relaxed text-muted-foreground">{{ card.desc }}</p>
        </article>
      </div>
    </div>

    <!-- 架构边界图（纯 HTML/token 静态结构块，无外部渲染依赖） -->
    <div class="space-y-3 rounded-xl border bg-card p-5 text-card-foreground" data-pro-arch>
      <h3 class="text-base font-semibold">{{ t.archTitle }}</h3>
      <div class="grid grid-cols-1 items-stretch gap-3 text-center text-xs md:grid-cols-3">
        <div class="min-w-0 break-words rounded-md border bg-muted p-3 font-medium text-foreground">{{ t.archGen }}</div>
        <div class="flex min-w-0 flex-col items-center justify-center gap-1 rounded-md border bg-background p-3 text-muted-foreground">
          <span class="text-[11px] md:hidden">↓</span>
          <span class="break-all">{{ t.archArrow }}</span>
        </div>
        <div class="min-w-0 break-words rounded-md border border-primary/30 bg-background p-3 font-medium text-primary">{{ t.archRun }}</div>
      </div>
      <p class="sr-only">{{ t.archSchema }}</p>
    </div>

    <!-- 快速接入代码片段 -->
    <div class="space-y-3" data-pro-quickstart>
      <h3 class="text-lg font-semibold">{{ t.quickTitle }}</h3>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div class="min-w-0 rounded-lg border bg-card p-3">
          <pre class="max-w-full overflow-x-auto rounded bg-muted p-3 font-mono text-xs leading-relaxed text-foreground"><code>{{ PROTOCOL_FETCHER_SNIPPET }}</code></pre>
        </div>
        <div class="min-w-0 rounded-lg border bg-card p-3">
          <pre class="max-w-full overflow-x-auto rounded bg-muted p-3 font-mono text-xs leading-relaxed text-foreground"><code>{{ APP_SCHEMA_API_SNIPPET }}</code></pre>
        </div>
      </div>
    </div>

    <!-- 能力清单标签（直接消费 PRO_CAPABILITY_MANIFEST） -->
    <div class="space-y-3" data-pro-capabilities>
      <h3 class="text-lg font-semibold">{{ t.capTitle }}</h3>
      <p data-pro-npm-note class="rounded-md border bg-muted p-3 text-xs leading-relaxed text-muted-foreground">{{ t.npmNote }}</p>
      <ul class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <li
          v-for="item in PRO_CAPABILITY_MANIFEST"
          :key="item.id"
          :data-cap-id="item.id"
          :data-cap-status="item.status"
          class="flex min-w-0 items-start justify-between gap-3 rounded-lg border bg-card p-3"
        >
          <div class="min-w-0">
            <p class="break-words text-xs font-medium text-foreground">{{ item.label }}</p>
            <p class="mt-1 break-words text-[11px] leading-relaxed text-muted-foreground">{{ item.note }}</p>
          </div>
          <span
            data-cap-badge
            :class="[
              'shrink-0 rounded px-2 py-0.5 text-[11px] font-medium',
              item.status === 'supported' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground border',
            ]"
          >{{ item.status === 'supported' ? '已支持' : '规划中' }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>
