<script setup lang="ts">
import { computed } from 'vue'
import type { NavLink } from '@maxid-open/vamis-core'
import { useNavContext } from './context'
import NavIcon from './NavGlyph.vue'

const props = defineProps<{
  parent: NavLink
  chain: string[]
}>()

const ctx = useNavContext()
const hasThirdLevel = computed(() =>
  props.parent.children.some((child) => child.children.length > 0),
)

async function select(link: NavLink, event: MouseEvent) {
  if (link.disabled) return
  await ctx.onPanelItemClick(link, event)
  const top = props.chain[props.chain.length - 1]
  if (top) ctx.closePopup(top)
}
</script>

<template>
  <section class="vamis-nav__panel-wrapper">
    <div v-if="hasThirdLevel" class="vamis-nav__panel-group">
      <div
        v-for="group in parent.children"
        :key="group.id"
        class="vamis-nav__panel-group-item"
      >
        <div class="vamis-nav__panel-group-header">
          <button
            type="button"
            class="vamis-nav__panel-item"
            :disabled="group.disabled"
            @click="select(group, $event)"
          >
            <span v-if="ctx.linkIcon(group)" class="vamis-nav__panel-item-icon">
              <NavIcon :icon="ctx.linkIcon(group)" :raw="group.icon" />
            </span>
            <span class="vamis-nav__panel-item-label is-group-header">{{ group.label }}</span>
          </button>
        </div>
        <button
          v-for="sub in group.children"
          :key="sub.id"
          type="button"
          class="vamis-nav__panel-item"
          :disabled="sub.disabled"
          @click="select(sub, $event)"
        >
          <span v-if="ctx.linkIcon(sub)" class="vamis-nav__panel-item-icon">
            <NavIcon :icon="ctx.linkIcon(sub)" :raw="sub.icon" />
          </span>
          <span class="vamis-nav__panel-item-label">{{ sub.label }}</span>
        </button>
      </div>
    </div>
    <div v-else class="vamis-nav__panel-list">
      <button
        v-for="item in parent.children"
        :key="item.id"
        type="button"
        class="vamis-nav__panel-item"
        :disabled="item.disabled"
        @click="select(item, $event)"
      >
        <span v-if="ctx.linkIcon(item)" class="vamis-nav__panel-item-icon">
          <NavIcon :icon="ctx.linkIcon(item)" :raw="item.icon" />
        </span>
        <span class="vamis-nav__panel-item-label">{{ item.label }}</span>
      </button>
    </div>
  </section>
</template>
