<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VamisRoot } from '@maxid-open/vamis'
import type { RendererEnv } from '@maxid-open/vamis-core'
import { buildProDemoShellSchema } from '../pro-demo/demo-shell-schema'
import { demoRouteTargetFromInternalTo, internalLocationForDemoRoute } from '../pro-demo/host-location'

const route = useRoute()
const router = useRouter()

const subPath = computed(() => {
  const raw = route.params.path
  if (Array.isArray(raw)) return raw.filter(Boolean).join('/')
  return raw ? String(raw) : ''
})

const schema = buildProDemoShellSchema()

function currentSearch(): string {
  const full = route.fullPath || ''
  const qIdx = full.indexOf('?')
  if (qIdx < 0) return ''
  const hIdx = full.indexOf('#', qIdx)
  return hIdx >= 0 ? full.slice(qIdx, hIdx) : full.slice(qIdx)
}

// VamisRoot 会对 props.env 做浅展开：location 用共享可变对象引用，保证后续原地更新能读到的永远是最新位置。
const locationSnapshot = internalLocationForDemoRoute(route.path, currentSearch())
const routeListeners = new Set<() => void>()

function syncSnapshot() {
  const next = internalLocationForDemoRoute(route.path, currentSearch())
  locationSnapshot.pathname = next.pathname
  locationSnapshot.search = next.search
  locationSnapshot.hash = next.hash
}

const demoEnv: Partial<RendererEnv> = {
  location: locationSnapshot as RendererEnv['location'],
  watchRouteChange(fn: () => void) {
    routeListeners.add(fn)
    return () => {
      routeListeners.delete(fn)
    }
  },
  updateLocation(to: string, replace?: boolean) {
    const target = demoRouteTargetFromInternalTo(to)
    if (target === route.fullPath) {
      syncSnapshot()
      return
    }
    const nav = replace ? router.replace(target) : router.push(target)
    void nav.catch(() => {})
  },
}

const stopWatch = watch(
  () => route.fullPath,
  () => {
    syncSnapshot()
    for (const fn of [...routeListeners]) fn()
  },
)

onBeforeUnmount(() => {
  stopWatch()
  routeListeners.clear()
})
</script>

<template>
  <section data-pro-demo :data-pro-demo-path="subPath" class="w-full min-w-0">
    <VamisRoot :schema="schema" :env="demoEnv" />
  </section>
</template>
