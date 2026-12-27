<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  SchemaRenderer,
  actionActive,
  actionActiveClassName,
  actionActiveLevel,
  actionBody,
  actionConfirmText,
  actionConfirmTitle,
  actionCountDown,
  actionCountDownTpl,
  actionHotKey,
  actionIsContainer,
  actionKind,
  actionLabel,
  actionLevel,
  actionSchemaLoading,
  actionIconOnly,
  actionShowLabel,
  actionTooltipConfig,
  actionTooltipRootClose,
  actionTooltipTriggers,
  countdownRemaining,
  countdownStorageKey,
  createVamisEvent,
  eventEvalData,
  filterTpl,
  iconVendor,
  matchHotKey,
  overlayContainerFrom,
  readCountdownEnd,
  useDropdownMenuItem,
  resolveIcon,
  runAction,
  runOnEvent,
  runSchemaOnClick,
  tooltipEnterable,
  tooltipMouseEnterDelay,
  tooltipMouseLeaveDelay,
  useData,
  useEnv,
  useFormApi,
  useCustomStyle,
  themeStateWeights,
  useOverlay,
  useScope,
  useScoped,
  writeCountdownEnd,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { Button, cn, levelToVariant, sizeToButtonSize } from '@maxid-open/vamis-ui'
import VamisTooltipLayer from '../overlay/VamisTooltipLayer.vue'
import BadgeHost from './BadgeHost.vue'
import IconMark from './IconMark.vue'
import { useActionLoading } from '../actionLoadingContext'
import { useCrudHost } from './data/crudHost'
import { ACTION_EVENT, type ActionEventName } from './Action.meta'
import { ACTION_EVENT_LOCALES } from './Action.locale'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'

registerComponentRuntimeLocales(ACTION_EVENT_LOCALES)

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, any>
  disabled?: boolean
}>()

const data = useData()
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const actionLoading = useActionLoading()
const form = useFormApi()
const crudHost = useCrudHost()
const isMenuItem = useDropdownMenuItem()
const isCardAction = computed(() => props.schema.__cardAction === true)
const tipOpen = ref(false)
const triggerEl = ref<HTMLElement | null>(null)
const inCountDown = ref(false)
const timeLeft = ref(0)
const countDownEnd = ref(0)
const instanceKey = `${props.schema.name || ''}${props.schema.id || ''}` || `anon-${Math.random().toString(36).slice(2)}`
let countTimer: ReturnType<typeof setTimeout> | null = null
let tipEnterTimer: ReturnType<typeof setTimeout> | null = null
let tipLeaveTimer: ReturnType<typeof setTimeout> | null = null

const kind = computed(() => actionKind(props.schema))
const isContainer = computed(() => actionIsContainer(props.schema))
const body = computed(() => actionBody(props.schema))
const label = computed(() => actionLabel(props.schema, data.value))
const showLabel = computed(() => actionShowLabel(props.schema) || inCountDown.value)
/** 纯图标按钮可访问名：优先 schema ariaLabel / aria-label，否则回落到隐藏的标签文本。 */
const buttonAriaLabel = computed(() => {
  const explicit = props.schema.ariaLabel ?? props.schema['aria-label']
  if (typeof explicit === 'string' && explicit) return explicit
  if (!showLabel.value && displayLabel.value) return displayLabel.value
  return undefined
})
const isActive = computed(() => actionActive(props.schema))
const activeLevel = computed(() => actionActiveLevel(props.schema))
const variant = computed(() => {
  const level = isActive.value && activeLevel.value ? activeLevel.value : actionLevel(props.schema)
  // type:submit 本身不是 primary，只有 schema.primary / level 才实心（Amis Action）
  return levelToVariant(level, kind.value)
})
const size = computed(() => sizeToButtonSize(props.schema.size, !inCountDown.value && actionIconOnly(props.schema)))
function resolveSchemaIcon(raw: unknown) {
  const value = typeof raw === 'string' ? filterTpl(raw, data.value) : raw
  return resolveIcon(value, { vendor: iconVendor(props.schema) })
}
const icon = computed(() => resolveSchemaIcon(props.schema.icon))
const rightIcon = computed(() => resolveSchemaIcon(props.schema.rightIcon))
const schemaLoading = computed(() => actionSchemaLoading(props.schema, data.value))
const isLoading = computed(() => schemaLoading.value)
const overlayContainer = computed(() => overlayContainerFrom(props.schema, env))
const isDisabled = computed(() => props.disabled === true || inCountDown.value || isLoading.value)
const tipConfig = computed(() => actionTooltipConfig(props.schema, data.value, isDisabled.value))
const hasTip = computed(() => !!tipConfig.value)
const tipTriggers = computed(() => actionTooltipTriggers(tipConfig.value))
const tipEnterable = computed(() => (tipConfig.value ? tooltipEnterable(tipConfig.value) : false))
const block = computed(() => props.schema.block === true)
const displayLabel = computed(() => {
  if (inCountDown.value) {
    const tpl = actionCountDownTpl(
      props.schema,
      translateComponentRuntime(env, 'Action.runtime.countDown', { fallback: '${timeLeft} 秒' }),
    )
    return filterTpl(tpl, { ...data.value, timeLeft: timeLeft.value })
  }
  return label.value
})
const INTERACTIVE_PSEUDO_GUARD = ':not(:disabled):not(.is-disabled)'

const ACTION_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  {
    key: 'className',
    weights: {
      ...themeStateWeights({
        defaultImportant: true,
        disabledSuf: ':disabled',
        focusedSuf: ':focus-visible',
      }),
      hover: { suf: INTERACTIVE_PSEUDO_GUARD, important: true },
      active: { suf: INTERACTIVE_PSEUDO_GUARD, important: true },
    },
  },
  {
    key: 'iconClassName',
    weights: {
      ...themeStateWeights({
        defaultImportant: true,
        disabledSuf: ':disabled',
        focusedSuf: ':focus-visible',
      }),
      hover: { suf: INTERACTIVE_PSEUDO_GUARD, important: true },
      active: { suf: INTERACTIVE_PSEUDO_GUARD, important: true },
    },
  },
]
const { themeClass: actionThemeClass, wrapperClass: actionWrapperClass } = useCustomStyle(
  () => props.schema,
  { classNames: ACTION_CUSTOM_STYLE_CLASSES },
)
const actionIconThemeClass = computed(() => actionThemeClass('iconClassName'))
const actionIconImgClass = computed(() => cn('size-4', actionIconThemeClass.value))
const buttonClass = computed(() =>
  cn(
    block.value ? 'w-full' : undefined,
    isActive.value ? actionActiveClassName(props.schema) : undefined,
    actionThemeClass('className'),
    actionWrapperClass.value,
  ),
)

function clearCountTimer() {
  if (countTimer) clearTimeout(countTimer)
  countTimer = null
}

function tickCountDown() {
  const left = countdownRemaining(countDownEnd.value)
  if (left <= 0) {
    inCountDown.value = false
    timeLeft.value = 0
    writeCountdownEnd(countdownStorageKey(props.schema, instanceKey), 0)
    return
  }
  timeLeft.value = left
  countTimer = setTimeout(tickCountDown, 1000)
}

function startCountDown() {
  const seconds = actionCountDown(props.schema, data.value)
  if (!seconds) return
  const end = Date.now() + seconds * 1000
  countDownEnd.value = end
  timeLeft.value = seconds
  inCountDown.value = true
  writeCountdownEnd(countdownStorageKey(props.schema, instanceKey), end)
  clearCountTimer()
  countTimer = setTimeout(tickCountDown, 1000)
}

function restoreCountDown() {
  const seconds = actionCountDown(props.schema, data.value)
  if (!seconds) return
  const end = readCountdownEnd(countdownStorageKey(props.schema, instanceKey))
  if (!end || Date.now() >= end) return
  countDownEnd.value = end
  timeLeft.value = countdownRemaining(end)
  inCountDown.value = true
  tickCountDown()
}

function rowNav() {
  if (!crudHost?.getItems) return undefined
  const items = crudHost.getItems()
  if (!Array.isArray(items) || !items.length) return undefined
  const row = data.value || {}
  const index = crudHost.getRowIndex ? crudHost.getRowIndex(row) : items.indexOf(row)
  if (index < 0) return undefined
  return { items, index, baseData: crudHost.getData?.() || {} }
}

function makeCtx(native?: Event, type: ActionEventName = ACTION_EVENT.click) {
  const event = createVamisEvent(type, data.value, native || { type })
  return {
    env,
    data: eventEvalData(data.value, event),
    scoped,
    overlay,
    loading: actionLoading,
    form,
    scope: scope.value,
    event,
    rowNav: rowNav(),
  }
}

async function onClick(native?: Event) {
  if (tipTriggers.value.includes('click') && hasTip.value) {
    if (tipOpen.value) hideTip(true)
    else showTip()
  }
  if (isDisabled.value || inCountDown.value) return
  if (native) {
    let allowed = true
    try {
      allowed = await runSchemaOnClick(props.schema, native, {
        data: data.value,
        trusted: env.trusted,
        form,
        onAction: (_event, action) =>
          runAction(
            { ...action, actionType: action.actionType || actionKind(action) },
            makeCtx(native),
          ),
      })
    } catch (error) {
      env.notify('error', error instanceof Error ? error.message : translateComponentRuntime(env, 'Action.runtime.failed'))
      allowed = false
    }
    if (!allowed) return
  }
  const ctx = makeCtx(native)
  const confirmText = actionConfirmText(props.schema, data.value)
  if (confirmText) {
    const title = actionConfirmTitle(props.schema, data.value)
    if (!(await env.confirm(confirmText, title))) return
  }
  try {
    await runOnEvent(props.schema, ACTION_EVENT.click, ctx)
    if (!ctx.event.prevented) {
      const ran = await runAction(
        { ...props.schema, actionType: kind.value, ignoreConfirm: true },
        ctx,
      )
      if (ran) startCountDown()
    }
  } catch (error) {
    env.notify('error', error instanceof Error ? error.message : translateComponentRuntime(env, 'Action.runtime.failed'))
  }
}

function onHotKey(event: KeyboardEvent) {
  const hotKey = actionHotKey(props.schema)
  if (!hotKey || !matchHotKey(hotKey, event)) return
  event.preventDefault()
  void onClick(event)
}

function clearTipTimers() {
  if (tipEnterTimer) clearTimeout(tipEnterTimer)
  if (tipLeaveTimer) clearTimeout(tipLeaveTimer)
  tipEnterTimer = null
  tipLeaveTimer = null
}

function showTip() {
  if (!hasTip.value) return
  clearTipTimers()
  const wait = tooltipMouseEnterDelay(tipConfig.value)
  if (!wait) {
    tipOpen.value = true
    return
  }
  tipEnterTimer = setTimeout(() => {
    tipOpen.value = true
  }, wait)
}

function hideTip(immediate = false) {
  clearTipTimers()
  const wait = immediate ? 0 : tooltipMouseLeaveDelay(tipConfig.value)
  if (!wait) {
    tipOpen.value = false
    return
  }
  tipLeaveTimer = setTimeout(() => {
    tipOpen.value = false
  }, wait)
}

async function runPointerEvent(name: ActionEventName, native: Event) {
  const ctx = makeCtx(native, name)
  await runOnEvent(props.schema, name, ctx)
}

function onEnter(native: MouseEvent) {
  if (tipTriggers.value.includes('hover')) showTip()
  if (!isDisabled.value) void runPointerEvent(ACTION_EVENT.mouseenter, native)
}

function onLeave(native: MouseEvent) {
  if (tipTriggers.value.includes('hover')) hideTip()
  if (!isDisabled.value) void runPointerEvent(ACTION_EVENT.mouseleave, native)
}

function onFocusIn() {
  if (tipTriggers.value.includes('focus')) showTip()
}

function onFocusOut() {
  if (tipTriggers.value.includes('focus')) hideTip()
}

function onTipOutside() {
  if (actionTooltipRootClose(tipConfig.value)) hideTip(true)
}

function onTipLayerEnter() {
  if (!tipEnterable.value) return
  clearTipTimers()
  tipOpen.value = true
}

function onTipLayerLeave() {
  if (!tipEnterable.value) return
  if (tipTriggers.value.includes('hover')) hideTip()
}

onMounted(() => {
  restoreCountDown()
  if (actionHotKey(props.schema)) {
    window.addEventListener('keydown', onHotKey)
  }
})

onBeforeUnmount(() => {
  clearCountTimer()
  clearTipTimers()
  window.removeEventListener('keydown', onHotKey)
})
</script>

<template>
  <BadgeHost :schema="schema" :data="data">
    <span
      v-if="isContainer"
      ref="triggerEl"
      data-vamis-action
      class="inline-block cursor-pointer"
      @click="onClick($event)"
      @mouseenter="onEnter($event)"
      @mouseleave="onLeave($event)"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
    </span>
    <a
      v-else-if="isCardAction"
      ref="triggerEl"
      data-vamis-action
      class="vamis-card-action"
      :class="{ 'is-disabled': isDisabled, 'is-active': isActive }"
      :aria-disabled="isDisabled || undefined"
      @click="onClick($event)"
      @mouseenter="onEnter($event)"
      @mouseleave="onLeave($event)"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <IconMark v-if="icon.kind !== 'empty'" :icon="icon" :img-class="actionIconImgClass" />
      <span v-if="showLabel">{{ displayLabel }}</span>
      <IconMark v-if="rightIcon.kind !== 'empty'" :icon="rightIcon" :img-class="actionIconImgClass" />
    </a>
    <a
      v-else-if="isMenuItem"
      ref="triggerEl"
      data-vamis-action
      class="vamis-dropdown-action"
      :class="{ 'is-disabled': isDisabled, 'is-active': isActive }"
      role="menuitem"
      :aria-disabled="isDisabled || undefined"
      @click="onClick($event)"
      @mouseenter="onEnter($event)"
      @mouseleave="onLeave($event)"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <IconMark v-if="icon.kind !== 'empty'" :icon="icon" :img-class="actionIconImgClass" />
      <span v-if="showLabel">{{ displayLabel }}</span>
      <IconMark v-if="rightIcon.kind !== 'empty'" :icon="rightIcon" :img-class="actionIconImgClass" />
    </a>
    <span
      v-else
      ref="triggerEl"
      data-vamis-action
      class="inline-block"
      :class="block ? 'w-full' : undefined"
      @mouseenter="onEnter($event)"
      @mouseleave="onLeave($event)"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
    >
      <Button
        :variant="variant"
        :size="size"
        :disabled="isDisabled"
        type="button"
        :aria-label="buttonAriaLabel"
        :class="buttonClass"
        @click="onClick($event)"
      >
        <span
          v-if="isLoading"
          class="inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
        <IconMark v-else-if="icon.kind !== 'empty'" :icon="icon" :img-class="actionIconImgClass" />
        <span v-if="showLabel">{{ displayLabel }}</span>
        <IconMark v-if="rightIcon.kind !== 'empty'" :icon="rightIcon" :img-class="actionIconImgClass" />
      </Button>
    </span>
    <VamisTooltipLayer
      v-if="tipConfig"
      :show="hasTip && tipOpen"
      :target="triggerEl"
      :container="overlayContainer"
      :tooltip="tipConfig"
      :data="data"
      @outside="onTipOutside"
      @enter="onTipLayerEnter"
      @leave="onTipLayerLeave"
    />
  </BadgeHost>
</template>
