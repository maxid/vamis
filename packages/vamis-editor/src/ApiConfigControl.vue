<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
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
  API_DIALOG_TABS,
  API_METHOD_OPTIONS,
  DATA_RECEIVE_HELP,
  DATA_SEND_HELP,
  DATA_TYPE_OPTIONS,
  createApiDialogDraft,
  buildConfirmedApi,
  dataTypeDescription,
  type ApiDialogDraft,
  type ApiDialogTabKey,
  type KvGroupKey,
} from './api-config'
import ApiConfigKvGroup from './ApiConfigKvGroup.vue'
import ApiConfigAdaptorGroup from './ApiConfigAdaptorGroup.vue'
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
const urlError = ref('')
const cacheError = ref('')
const groupErrors = reactive<Record<string, string>>({})

function clearErrors() {
  urlError.value = ''
  cacheError.value = ''
  for (const key of Object.keys(groupErrors)) delete groupErrors[key]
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
  cacheError.value = ''
}

function onCacheMsInput(value: string | number) {
  draft.value.cacheMs = value
  cacheError.value = ''
}

function onResponseTypeChange(value: boolean) {
  draft.value.responseBlob = value
}

function onReplaceDataChange(value: boolean) {
  draft.value.replaceData = value
}

function onDraftUrlInput(value: string | number) {
  draft.value.url = String(value ?? '')
  if (draft.value.url.trim()) urlError.value = ''
}

function onDraftSendOnInput(value: string | number) {
  draft.value.sendOn = String(value ?? '')
}

function confirmDialog() {
  clearErrors()
  const result = buildConfirmedApi(currentValue(), draft.value)
  if (!result.ok) {
    urlError.value = result.errors.url || ''
    cacheError.value = result.errors.cache || ''
    for (const key of ['headers', 'data', 'responseData', 'query'] as KvGroupKey[]) {
      if (result.errors[key]) groupErrors[key] = result.errors[key]
    }
    if (urlError.value || cacheError.value) activeTab.value = 'interface'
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
          aria-label="接口地址输入"
          data-field="url"
          @update:model-value="onUrlInput"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="vamis-editor-api-settings shrink-0 px-2"
          aria-label="配置接口"
          title="配置接口"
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
          <DialogTitle class="font-bold">高级设置</DialogTitle>
          <DialogDescription class="sr-only">配置接口的请求参数、HTTP 映射、适配器与提示信息</DialogDescription>
        </DialogHeader>

        <div class="vamis-editor-api-dialog__body">
          <Tabs v-model="activeTab" class="vamis-api-tabs">
            <TabsList class="vamis-api-tabs__list">
              <TabsTrigger
                v-for="tab in API_DIALOG_TABS"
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
                <div class="vamis-api-field__label">发送方式</div>
                <div class="vamis-api-field__control">
                  <div class="vamis-api-btn-group" role="group" aria-label="发送方式">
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
                  <span class="vamis-api-required-star" aria-hidden="true">*</span>接口地址
                </div>
                <div class="vamis-api-field__control">
                  <Input
                    :model-value="draft.url"
                    data-field="url"
                    aria-label="接口地址"
                    placeholder="http://"
                    @update:model-value="onDraftUrlInput"
                  />
                  <p v-if="urlError" class="vamis-api-field__error" data-error-for="url">{{ urlError }}</p>
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="sendOn">
                <div class="vamis-api-field__label">发送条件</div>
                <div class="vamis-api-field__control">
                  <Input
                    :model-value="draft.sendOn"
                    data-field="sendOn"
                    aria-label="发送条件"
                    placeholder='如：this.type == "123"'
                    @update:model-value="onDraftSendOnInput"
                  />
                  <p class="vamis-api-help">用表达式来设置该请求的发送条件</p>
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="dataType">
                <div class="vamis-api-field__label">数据格式</div>
                <div class="vamis-api-field__control">
                  <div class="vamis-api-btn-group" role="group" aria-label="数据格式">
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
                  <p class="vamis-api-help" data-description-for="dataType">{{ dataTypeDescription(draft.dataType) }}</p>
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="silent">
                <div class="vamis-api-field__label">
                  <span title="是否静默发送请求，屏蔽报错提示">静默请求</span>
                </div>
                <div class="vamis-api-field__control vamis-api-field__control--switch">
                  <VamisSwitch
                    :model-value="draft.silent"
                    aria-label="静默请求"
                    data-switch-for="silent"
                    @update:model-value="onSilentChange"
                  />
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="cache">
                <div class="vamis-api-field__label">是否设置缓存</div>
                <div class="vamis-api-field__control vamis-api-field__control--switch">
                  <VamisSwitch
                    :model-value="draft.cacheEnabled"
                    aria-label="是否设置缓存"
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
                    aria-label="缓存有效时间"
                    @update:model-value="onCacheMsInput"
                  />
                  <p v-if="cacheError" class="vamis-api-field__error" data-error-for="cache">{{ cacheError }}</p>
                  <p class="vamis-api-help">设置该请求缓存有效时间，单位 ms</p>
                </div>
              </div>

              <div class="vamis-api-field" data-api-field="responseType">
                <div class="vamis-api-field__label">文件下载</div>
                <div class="vamis-api-field__control vamis-api-field__control--switch">
                  <VamisSwitch
                    :model-value="draft.responseBlob"
                    aria-label="文件下载"
                    data-switch-for="responseType"
                    @update:model-value="onResponseTypeChange"
                  />
                  <p class="vamis-api-help">当接口为二进制文件下载时请勾选，否则会文件乱码。</p>
                </div>
              </div>

              <div class="vamis-api-field vamis-api-field--with-desc" data-api-field="replaceData">
                <div class="vamis-api-field__label">数据替换</div>
                <div class="vamis-api-field__control vamis-api-field__control--switch">
                  <VamisSwitch
                    :model-value="draft.replaceData"
                    aria-label="数据替换"
                    data-switch-for="replaceData"
                    @update:model-value="onReplaceDataChange"
                  />
                  <p class="vamis-api-help">默认数据为追加方式，开启后完全替换当前数据</p>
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
                label="请求头"
                field="headers"
                :group="draft.headers"
                tip="可以配置headers对象，添加自定义请求头"
                :suggestions="['Content-Encoding', 'Content-Type']"
                :error="groupErrors.headers"
              />

              <ApiConfigKvGroup
                label="发送数据"
                field="data"
                :group="draft.data"
                tip="当没开启数据映射时，发送 API 的时候会发送尽可能多的数据；开启后可自定义发送的数据映射"
                :help-text="DATA_SEND_HELP"
                :error="groupErrors.data"
              />

              <ApiConfigAdaptorGroup
                label="发送适配器"
                field="requestAdaptor"
                :draft="draft"
                params-text="api, context"
                return-tip="必须将修改好的 api 对象 return 出去。"
              />

              <ApiConfigKvGroup
                label="返回数据"
                field="responseData"
                :group="draft.responseData"
                tip="如果需要对返回结果中的data做额外的数据处理，请开启此选项"
                :help-text="DATA_RECEIVE_HELP"
                :error="groupErrors.responseData"
              />

              <ApiConfigAdaptorGroup
                label="返回适配器"
                field="adaptor"
                :draft="draft"
                params-text="payload, response, api, context"
                return-tip="返回处理后的响应数据（payload）。"
              />

              <ApiConfigKvGroup
                label="查询参数"
                field="query"
                :group="draft.query"
                tip="配置 URL 查询参数（写入 api.query，支持 ${} 模板值）"
                :error="groupErrors.query"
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
                <div class="vamis-api-messages__title">默认提示文案</div>
                <div class="vamis-api-field" data-api-field="messages.success">
                  <div class="vamis-api-field__label">请求成功</div>
                  <div class="vamis-api-field__control">
                    <Input
                      :model-value="draft.messagesSuccess"
                      name="success"
                      data-field="messages.success"
                      aria-label="请求成功"
                      @update:model-value="draft.messagesSuccess = String($event ?? '')"
                    />
                  </div>
                </div>
                <div class="vamis-api-field" data-api-field="messages.failed">
                  <div class="vamis-api-field__label">请求失败</div>
                  <div class="vamis-api-field__control">
                    <Input
                      :model-value="draft.messagesFailed"
                      name="failed"
                      data-field="messages.failed"
                      aria-label="请求失败"
                      @update:model-value="draft.messagesFailed = String($event ?? '')"
                    />
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <DialogFooter class="vamis-editor-api-dialog__footer">
          <Button type="button" variant="outline" data-action="cancel" @click="closeDialog">取消</Button>
          <Button type="button" variant="default" data-action="confirm" @click="confirmDialog">确认</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
