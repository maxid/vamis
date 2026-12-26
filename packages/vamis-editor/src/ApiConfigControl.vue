<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  VamisSwitch,
} from '@maxid-open/vamis-ui'
import {
  API_METHOD_OPTIONS,
  DATA_TYPE_OPTIONS,
  buildApiErrorKeys,
  buildConfirmedApi,
  createApiDialogDraft,
  dataTypeDescription,
  localizeApiDialogTabs,
  type ApiDialogDraft,
  type ApiDialogTabKey,
  type KvGroupKey,
} from './api-config'
import ApiConfigKvGroup from './ApiConfigKvGroup.vue'
import ApiConfigAdaptorGroup from './ApiConfigAdaptorGroup.vue'
import { useEditorTranslate } from './editor-i18n'
import './api-config.css'

const props = defineProps<{
  schema: SchemaObject
}>()

const data = useData()
const host = useValueHost()

function urlOf(source: unknown): string {
  if (typeof source === 'string') return source
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    const url = (source as Record<string, unknown>).url
    return url == null ? '' : String(url)
  }
  return ''
}

function currentValue(): unknown {
  return props.schema.name ? getByPath(data.value, props.schema.name) : undefined
}

const urlDraft = ref(urlOf(currentValue()))
let lastEmittedUrl: string | null = null

watch(
  () => urlOf(currentValue()),
  (next) => {
    if (lastEmittedUrl !== null && next === lastEmittedUrl) return
    lastEmittedUrl = null
    urlDraft.value = next
  },
)

function onUrlInput(raw: string | number) {
  const next = String(raw)
  urlDraft.value = next
  lastEmittedUrl = next
  const current = currentValue()
  if (props.schema.name) {
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      host?.setValue(props.schema.name, { ...(current as Record<string, unknown>), url: next })
    } else {
      host?.setValue(props.schema.name, next)
    }
  }
}

const dialogOpen = ref(false)
const activeTab = ref<ApiDialogTabKey>('interface')
const draft = ref<ApiDialogDraft>(createApiDialogDraft(undefined))
const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const dialogTabs = computed(() => localizeApiDialogTabs(translator.value))
const dataTypeHelp = computed(() => dataTypeDescription(draft.value.dataType, t))

const urlErrorKey = ref('')
const cacheErrorKey = ref('')
const groupErrorKeys = reactive<Record<string, string>>({})

function clearErrors() {
  urlErrorKey.value = ''
  cacheErrorKey.value = ''
  for (const key of Object.keys(groupErrorKeys)) delete groupErrorKeys[key]
}

function openDialog() {
  draft.value = createApiDialogDraft(currentValue())
  activeTab.value = 'interface'
  clearErrors()
  dialogOpen.value = true
}

function closeDialog() {
  dialogOpen.value = false
}

function onDialogOpenChange(open: boolean) {
  if (!open) closeDialog()
}

function onEscapeKeyDown(event: Event) {
  event.preventDefault()
  closeDialog()
}

function preventOutsideClose(event: Event) {
  event.preventDefault()
}

function selectMethod(value: string) {
  draft.value.method = value.toLowerCase()
}

function toggleDataType(value: string) {
  draft.value.dataType = draft.value.dataType === value ? '' : value
}

function onSilentChange(value: boolean) {
  draft.value.silent = value
}

function onCacheToggle(value: boolean) {
  draft.value.cacheEnabled = value
  if (value) draft.value.cacheMs = 3000
  cacheErrorKey.value = ''
}

function onCacheMsInput(value: string | number) {
  draft.value.cacheMs = value
  cacheErrorKey.value = ''
}

function onResponseTypeChange(value: boolean) {
  draft.value.responseBlob = value
}

function onReplaceDataChange(value: boolean) {
  draft.value.replaceData = value
}

function onDraftUrlInput(value: string | number) {
  draft.value.url = String(value ?? '')
  if (draft.value.url.trim()) urlErrorKey.value = ''
}

function onDraftSendOnInput(value: string | number) {
  draft.value.sendOn = String(value ?? '')
}

function confirmDialog() {
  clearErrors()
  const result = buildConfirmedApi(currentValue(), draft.value, t)
  if (!result.ok) {
    const errorKeys = buildApiErrorKeys(draft.value)
    urlErrorKey.value = errorKeys.url || ''
    cacheErrorKey.value = errorKeys.cache || ''
    for (const key of ['headers', 'data', 'responseData', 'query'] as KvGroupKey[]) {
      if (errorKeys[key]) groupErrorKeys[key] = errorKeys[key]
    }
    if (urlErrorKey.value || cacheErrorKey.value) activeTab.value = 'interface'
    else activeTab.value = 'http'
    return
  }
  if (props.schema.name) host?.setValue(props.schema.name, result.value)
  closeDialog()
}
</script>

<template>
  <div
    class="vamis-editor-api-field vamis-form-item vamis-form-item--horizontal"
    data-panel-control="api-config-control"
    :data-name="schema.name"
  >
    <div class="vamis-form-item__label">{{ schema.label }}</div>
    <div class="vamis-form-item__value">
      <div class="vamis-editor-api-field__row">
        <Input
          :model-value="urlDraft"
          class="vamis-editor-api-url min-w-0 flex-1"
          :placeholder="String(schema.placeholder || 'http://')"
          :aria-label="t('Editor.api.urlInputAria')"
          data-field="url"
          @update:model-value="onUrlInput"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="vamis-editor-api-settings shrink-0 px-2"
          :aria-label="t('Editor.api.settings')"
          :title="t('Editor.api.settings')"
          @click="openDialog"
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3"></circle>
            <path
              d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
            ></path>
          </svg>
        </Button>
      </div>
    </div>

    <Dialog :open="dialogOpen" @update:open="onDialogOpenChange">
      <DialogContent
        class="vamis-editor-api-dialog"
        :aria-describedby="undefined"
        @pointer-down-outside="preventOutsideClose"
        @interact-outside="preventOutsideClose"
        @escape-key-down="onEscapeKeyDown"
      >
        <DialogHeader class="vamis-editor-api-dialog__header">
          <DialogTitle class="font-bold">{{ t('Editor.api.advancedTitle') }}</DialogTitle>
          <DialogDescription class="sr-only">{{ t('Editor.api.dialogDesc') }}</DialogDescription>
        </DialogHeader>

        <div class="vamis-editor-api-dialog__body">
          <Tabs v-model="activeTab" class="vamis-api-tabs">
            <TabsList class="vamis-api-tabs__list">
              <TabsTrigger
                v-for="tab in dialogTabs"
                :key="tab.value"
                :value="tab.value"
                class="vamis-api-tabs__trigger"
              >
                {{ tab.label }}
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value="interface"
              force-mount
              class="vamis-api-tab-panel"
              :style="activeTab === 'interface' ? {} : { display: 'none' }"
              data-tab-panel="interface"
            >
              <div class="vamis-api-field" data-api-field="method">
                <div class="vamis-api-field__label">{{ t('Editor.api.methodLabel') }}</div>
                <div class="vamis-api-field__control">
                  <div class="vamis-api-btn-group" role="group" :aria-label="t('Editor.api.methodLabel')">
                    <Button
                      v-for="opt in API_METHOD_OPTIONS"
                      :key="opt.value"
                      type="button"
                      :variant="draft.method.toLowerCase() === opt.value ? 'default' : 'outline'"
                      size="default"
                      class="vamis-api-btn-group__btn"
                      :class="{ 'is-active': draft.method.toLowerCase() === opt.value }"
                      data-field="method"
                      :data-value="opt.value"
                      :aria-pressed="draft.method.toLowerCase() === opt.value"
                      @click="selectMethod(opt.value)"
                    >
                      {{ opt.label }}
                    </Button>
                  </div>
                </div>
              </div>

              <div class="vamis-api-field is-required" data-api-field="url">
                <div class="vamis-api-field__label">
                  <span class="vamis-api-required-star" aria-hidden="true">*</span>{{ t('Editor.api.urlLabel') }}
                </div>
                <div class="vamis-api-field__control">
                  <Input
                    :model-value="draft.url"
                    data-field="url"
                    :aria-label="t('Editor.api.urlLabel')"
                    placeholder="http://"
                    @update:model-value="onDraftUrlInput"
                  />
                  <p v-if="urlErrorKey" class="vamis-api-field__error" data-error-for="url">{{ t(urlErrorKey) }}</p>
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="sendOn">
                <div class="vamis-api-field__label">{{ t('Editor.api.sendOnLabel') }}</div>
                <div class="vamis-api-field__control">
                  <Input
                    :model-value="draft.sendOn"
                    data-field="sendOn"
                    :aria-label="t('Editor.api.sendOnLabel')"
                    :placeholder="t('Editor.api.sendOnPlaceholder')"
                    @update:model-value="onDraftSendOnInput"
                  />
                  <p class="vamis-api-help">{{ t('Editor.api.sendOnHelp') }}</p>
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="dataType">
                <div class="vamis-api-field__label">{{ t('Editor.api.dataTypeLabel') }}</div>
                <div class="vamis-api-field__control">
                  <div class="vamis-api-btn-group" role="group" :aria-label="t('Editor.api.dataTypeLabel')">
                    <Button
                      v-for="opt in DATA_TYPE_OPTIONS"
                      :key="opt.value"
                      type="button"
                      :variant="draft.dataType === opt.value ? 'default' : 'outline'"
                      size="sm"
                      class="vamis-api-btn-group__btn"
                      :class="{ 'is-active': draft.dataType === opt.value }"
                      data-field="dataType"
                      :data-value="opt.value"
                      :aria-pressed="draft.dataType === opt.value"
                      @click="toggleDataType(opt.value)"
                    >
                      {{ opt.label }}
                    </Button>
                  </div>
                  <p class="vamis-api-help" data-description-for="dataType">{{ dataTypeHelp }}</p>
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="silent">
                <div class="vamis-api-field__label">
                  <span :title="t('Editor.api.silentTip')">{{ t('Editor.api.silentLabel') }}</span>
                </div>
                <div class="vamis-api-field__control vamis-api-field__control--switch">
                  <VamisSwitch
                    :model-value="draft.silent"
                    :aria-label="t('Editor.api.silentLabel')"
                    data-switch-for="silent"
                    @update:model-value="onSilentChange"
                  />
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="cache">
                <div class="vamis-api-field__label">{{ t('Editor.api.cacheLabel') }}</div>
                <div class="vamis-api-field__control vamis-api-field__control--switch">
                  <VamisSwitch
                    :model-value="draft.cacheEnabled"
                    :aria-label="t('Editor.api.cacheLabel')"
                    data-switch-for="cache"
                    @update:model-value="onCacheToggle"
                  />
                </div>
              </div>

              <div v-if="draft.cacheEnabled" class="vamis-api-field" data-api-field="cacheMs">
                <div class="vamis-api-field__label"></div>
                <div class="vamis-api-field__control">
                  <Input
                    type="number"
                    :model-value="draft.cacheMs"
                    data-field="cache"
                    :min="0"
                    :step="500"
                    :aria-label="t('Editor.api.cacheMsAria')"
                    @update:model-value="onCacheMsInput"
                  />
                  <p v-if="cacheErrorKey" class="vamis-api-field__error" data-error-for="cache">{{ t(cacheErrorKey) }}</p>
                  <p class="vamis-api-help">{{ t('Editor.api.cacheHelp') }}</p>
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="responseType">
                <div class="vamis-api-field__label">{{ t('Editor.api.responseTypeLabel') }}</div>
                <div class="vamis-api-field__control vamis-api-field__control--switch">
                  <VamisSwitch
                    :model-value="draft.responseBlob"
                    :aria-label="t('Editor.api.responseTypeLabel')"
                    data-switch-for="responseType"
                    @update:model-value="onResponseTypeChange"
                  />
                  <p class="vamis-api-help">{{ t('Editor.api.responseTypeHelp') }}</p>
                </div>
              </div>

              <div class="vamis-api-field vamis-api-field--with-desc" data-api-field="replaceData">
                <div class="vamis-api-field__label">{{ t('Editor.api.replaceDataLabel') }}</div>
                <div class="vamis-api-field__control vamis-api-field__control--switch">
                  <VamisSwitch
                    :model-value="draft.replaceData"
                    :aria-label="t('Editor.api.replaceDataLabel')"
                    data-switch-for="replaceData"
                    @update:model-value="onReplaceDataChange"
                  />
                  <p class="vamis-api-help">{{ t('Editor.api.replaceDataHelp') }}</p>
                </div>
              </div>
            </TabsContent>

            <TabsContent
              value="http"
              force-mount
              class="vamis-api-tab-panel"
              :style="activeTab === 'http' ? {} : { display: 'none' }"
              data-tab-panel="http"
            >
              <ApiConfigKvGroup
                :label="t('Editor.api.headersLabel')"
                field="headers"
                :group="draft.headers"
                :tip="t('Editor.api.headersTip')"
                :suggestions="['Content-Encoding', 'Content-Type']"
                :error="groupErrorKeys.headers ? t(groupErrorKeys.headers) : ''"
              />

              <ApiConfigKvGroup
                :label="t('Editor.api.dataLabel')"
                field="data"
                :group="draft.data"
                :tip="t('Editor.api.dataTip')"
                :help-text="t('Editor.api.dataSendHelp')"
                :error="groupErrorKeys.data ? t(groupErrorKeys.data) : ''"
              />

              <ApiConfigAdaptorGroup
                :label="t('Editor.api.requestAdaptorLabel')"
                field="requestAdaptor"
                :draft="draft"
                params-text="api, context"
                :return-tip="t('Editor.api.requestAdaptorReturn')"
              />

              <ApiConfigKvGroup
                :label="t('Editor.api.responseDataLabel')"
                field="responseData"
                :group="draft.responseData"
                :tip="t('Editor.api.responseDataTip')"
                :help-text="t('Editor.api.dataReceiveHelp')"
                :error="groupErrorKeys.responseData ? t(groupErrorKeys.responseData) : ''"
              />

              <ApiConfigAdaptorGroup
                :label="t('Editor.api.adaptorLabel')"
                field="adaptor"
                :draft="draft"
                params-text="payload, response, api, context"
                :return-tip="t('Editor.api.adaptorReturn')"
              />

              <ApiConfigKvGroup
                :label="t('Editor.api.queryLabel')"
                field="query"
                :group="draft.query"
                :tip="t('Editor.api.queryTip')"
                :error="groupErrorKeys.query ? t(groupErrorKeys.query) : ''"
              />
            </TabsContent>

            <TabsContent
              value="messages"
              force-mount
              class="vamis-api-tab-panel"
              :style="activeTab === 'messages' ? {} : { display: 'none' }"
              data-tab-panel="messages"
            >
              <div class="vamis-api-messages" data-field-group="messages">
                <div class="vamis-api-messages__title">{{ t('Editor.api.messagesTitle') }}</div>
                <div class="vamis-api-field" data-api-field="messages.success">
                  <div class="vamis-api-field__label">{{ t('Editor.api.successLabel') }}</div>
                  <div class="vamis-api-field__control">
                    <Input
                      :model-value="draft.messagesSuccess"
                      name="success"
                      data-field="messages.success"
                      :aria-label="t('Editor.api.successLabel')"
                      @update:model-value="draft.messagesSuccess = String($event ?? '')"
                    />
                  </div>
                </div>
                <div class="vamis-api-field" data-api-field="messages.failed">
                  <div class="vamis-api-field__label">{{ t('Editor.api.failedLabel') }}</div>
                  <div class="vamis-api-field__control">
                    <Input
                      :model-value="draft.messagesFailed"
                      name="failed"
                      data-field="messages.failed"
                      :aria-label="t('Editor.api.failedLabel')"
                      @update:model-value="draft.messagesFailed = String($event ?? '')"
                    />
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <DialogFooter class="vamis-editor-api-dialog__footer">
          <Button type="button" variant="outline" data-action="cancel" @click="closeDialog">{{ t('Editor.action.cancel') }}</Button>
          <Button type="button" variant="default" data-action="confirm" @click="confirmDialog">{{ t('Editor.action.confirm') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
