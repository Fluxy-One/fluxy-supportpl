<!-- eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) -->
<!-- Copyright (C) 2026 SIA Fluxy One -->
<!-- SPDX-License-Identifier: AGPL-3.0-only -->

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import { useFormUploadCacheAddMutation } from '#shared/components/Form/fields/FieldFile/graphql/mutations/uploadCache/add.api.ts'
import { useFormUploadCacheRemoveMutation } from '#shared/components/Form/fields/FieldFile/graphql/mutations/uploadCache/remove.api.ts'
import UserError from '#shared/errors/UserError.ts'
import { MutationHandler } from '#shared/server/apollo/handler/index.ts'
import { useSessionStore } from '#shared/stores/session.ts'
import { convertFileList } from '#shared/utils/files.ts'
import getUuid from '#shared/utils/getUuid.ts'

import { useAssistantTalk } from '../composables/useAssistantTalk.ts'
import { useFluxyAssistantOpenCaseMutation } from '../graphql/mutations/fluxyAssistantOpenCase.api.ts'

const ABOUT = [
  { value: 'not_working', label: __('Something does not work') },
  { value: 'question', label: __('A question') },
  { value: 'billing', label: __('Invoice, payment or contract') },
  { value: 'idea', label: __('An idea or a request') },
]

const SEVERITY = [
  {
    value: 'minor',
    label: __('Minor issue'),
    text: __('Workarounds exist; core workflows aren’t blocked'),
  },
  {
    value: 'major',
    label: __('Major issue'),
    text: __('Key workflows are blocked, but the platform is still reachable'),
  },
  {
    value: 'down',
    label: __('System down'),
    text: __('Platform or API is unavailable for everyone'),
  },
]

const BILLING = [
  { value: '', label: __('No, nothing') },
  { value: 'account_blocked', label: __('Our account is blocked') },
  { value: 'payment_failed', label: __('A payment failed') },
  { value: 'deadline_close', label: __('A renewal or a deadline is close') },
]

const TITLE_LENGTH = 120

const NOT_OPENED = __('The case could not be opened. Please try again.')
const NOT_UPLOADED = __('The file could not be added. Please try again.')

interface Attached {
  id: string
  name: string
  type?: string | null
  size?: number | null
}

const router = useRouter()
const session = useSessionStore()
const { turns, runIds, firstQuestion, reset } = useAssistantTalk()

// A talk that led here was about something that does not work, more often than not.
const about = ref(turns.length ? 'not_working' : '')
const severity = ref('')
const billingSignal = ref('')
const title = ref(firstQuestion.value.split('\n')[0].slice(0, TITLE_LENGTH))
const text = ref(turns.map((turn) => turn.question).join('\n'))
const failure = ref('')
const sending = ref(false)

// Files wait on the server under this id, as in Zammad's own forms, until the case is opened.
const formId = getUuid()
const files = ref<Attached[]>([])
const uploading = ref(0)
const dragging = ref(false)

const addFileMutation = new MutationHandler(useFormUploadCacheAddMutation({}), {
  errorShowNotification: false,
})
const removeFileMutation = new MutationHandler(useFormUploadCacheRemoveMutation({}), {
  errorShowNotification: false,
})

const addFiles = async (list: FileList | File[] | null | undefined) => {
  const chosen = Array.from(list || [])
  if (!chosen.length) return

  failure.value = ''
  uploading.value += chosen.length

  try {
    const uploads = await convertFileList(chosen)
    const data = await addFileMutation.send({ formId, files: uploads })

    files.value.push(...(data?.formUploadCacheAdd?.uploadedFiles || []))
  } catch (error) {
    failure.value = (error instanceof UserError && error.generalErrors[0]) || NOT_UPLOADED
  } finally {
    uploading.value -= chosen.length
  }
}

const onChoose = (event: Event) => {
  const input = event.target as HTMLInputElement

  addFiles(input.files)
  input.value = ''
}

const removeFile = (file: Attached) => {
  files.value = files.value.filter((kept) => kept.id !== file.id)
  removeFileMutation.send({ formId, fileIds: [file.id] }).catch(() => {})
}

const sizeOf = (bytes?: number | null) => {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

const isBug = computed(() => about.value === 'not_working')
const isBilling = computed(() => about.value === 'billing')

const openCaseMutation = new MutationHandler(useFluxyAssistantOpenCaseMutation(), {
  errorShowNotification: false,
})

const submit = async () => {
  if (sending.value || uploading.value) return

  sending.value = true
  failure.value = ''

  let opened: number | undefined

  try {
    const data = await openCaseMutation.send({
      input: {
        about: about.value,
        severity: isBug.value ? severity.value : null,
        billingSignal: isBilling.value && billingSignal.value ? billingSignal.value : null,
        title: title.value,
        text: text.value,
        runIds: runIds.value,
        attachments: files.value.length
          ? { formId, files: files.value.map(({ name, type }) => ({ name, type })) }
          : null,
      },
    })

    opened = data?.fluxyAssistantOpenCase?.ticket?.internalId
    if (!opened) throw new Error('no case')
  } catch (error) {
    failure.value = (error instanceof UserError && error.generalErrors[0]) || NOT_OPENED
  } finally {
    sending.value = false
  }

  // The case exists from here on: a page that fails to load must not read as "not opened".
  if (!opened) return

  reset()
  router.replace(`/tickets/${opened}`)
}
</script>

<template>
  <div class="FluxyCase">
    <main class="FluxyCasePaper">
      <form class="FluxyCaseSheet" @submit.prevent="submit">
        <header class="FluxyCaseHead">
          <span class="FluxyCaseAvatar" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 21a8 8 0 0 1 16 0" />
            </svg>
          </span>
          <div>
            <h1>{{ $t('Open a case') }}</h1>
            <p>{{ $t('A person at Fluxy reads it and answers you.') }}</p>
          </div>
        </header>

        <fieldset class="FluxyCaseField">
          <legend>{{ $t('What is it about?') }}</legend>
          <div class="FluxyCaseTiles">
            <label
              v-for="option in ABOUT"
              :key="option.value"
              class="FluxyCaseTile"
              :for="`fluxy-about-${option.value}`"
            >
              <input
                :id="`fluxy-about-${option.value}`"
                v-model="about"
                type="radio"
                name="fluxy-about"
                required
                :value="option.value"
              />
              <span>{{ $t(option.label) }}</span>
            </label>
          </div>
        </fieldset>

        <fieldset v-if="isBug" class="FluxyCaseField">
          <legend>{{ $t('Severity') }}</legend>
          <div class="FluxyCaseCards">
            <label
              v-for="option in SEVERITY"
              :key="option.value"
              class="FluxyCaseTile FluxyCaseCard"
              :for="`fluxy-severity-${option.value}`"
            >
              <input
                :id="`fluxy-severity-${option.value}`"
                v-model="severity"
                type="radio"
                name="fluxy-severity"
                required
                :value="option.value"
              />
              <strong
                ><span class="FluxyCaseDot" aria-hidden="true" />{{ $t(option.label) }}</strong
              >
              <span>{{ $t(option.text) }}</span>
            </label>
          </div>
        </fieldset>

        <fieldset v-if="isBilling" class="FluxyCaseField">
          <legend>{{ $t('Is anything blocked or urgent?') }}</legend>
          <div class="FluxyCasePills">
            <label
              v-for="option in BILLING"
              :key="option.value"
              class="FluxyCasePill"
              :for="`fluxy-billing-${option.value || 'none'}`"
            >
              <input
                :id="`fluxy-billing-${option.value || 'none'}`"
                v-model="billingSignal"
                type="radio"
                name="fluxy-billing"
                :value="option.value"
              />
              <span>{{ $t(option.label) }}</span>
            </label>
          </div>
        </fieldset>

        <div class="FluxyCaseField">
          <label for="fluxy-case-title">
            <span>{{ $t('Title') }}</span>
            <input
              id="fluxy-case-title"
              v-model="title"
              class="FluxyCaseInput"
              type="text"
              required
              :maxlength="TITLE_LENGTH"
              :placeholder="$t('One line, as you would name it')"
            />
          </label>
        </div>

        <div class="FluxyCaseField">
          <label for="fluxy-case-text">
            <span>{{ isBug ? $t('What happened?') : $t('Your message') }}</span>
            <textarea
              id="fluxy-case-text"
              v-model="text"
              class="FluxyCaseInput"
              rows="5"
              required
              :placeholder="
                isBug ? $t('What you did, what you saw, and since when') : $t('In your own words')
              "
            />
          </label>
          <p v-if="runIds.length" class="FluxyCaseHint">
            {{ $t('The automatic answers go along, so nobody repeats them to you.') }}
          </p>
        </div>

        <div class="FluxyCaseField">
          <label for="fluxy-case-files">
            <span>{{ $t('Files') }}</span>
            <span class="FluxyCaseDrop" :class="{ FluxyCaseDropOver: dragging }">
              <!-- Over the whole zone: a file input takes a click and a drop by itself. -->
              <input
                id="fluxy-case-files"
                type="file"
                multiple
                @change="onChoose"
                @dragenter="dragging = true"
                @dragleave="dragging = false"
                @drop="dragging = false"
              />
              <strong>{{ $t('Choose files') }}</strong>
              {{ $t('or drop them here: a screenshot, the import file, the e-mail you got') }}
            </span>
          </label>
          <ul v-if="files.length || uploading" class="FluxyCaseFiles">
            <li v-for="file in files" :key="file.id">
              <span class="FluxyCaseFileName">{{ file.name }}</span>
              <span class="FluxyCaseFileSize">{{ sizeOf(file.size) }}</span>
              <button
                type="button"
                :aria-label="$t('Remove %s', file.name)"
                @click="removeFile(file)"
              >
                {{ $t('Remove') }}
              </button>
            </li>
            <li v-if="uploading" class="FluxyCaseFileWait" aria-live="polite">
              {{ $t('Adding…') }}
            </li>
          </ul>
        </div>

        <p v-if="failure" class="FluxyCaseFailure" role="alert">{{ $t(failure) }}</p>

        <footer class="FluxyCaseFoot">
          <p>
            {{ $t('The answer goes to') }} <strong>{{ session.user?.email }}</strong>
          </p>
          <button type="submit" class="FluxyCaseSubmit" :disabled="sending || uploading > 0">
            {{ $t('Open the case') }}
          </button>
        </footer>
      </form>

      <p class="FluxyCaseBack">
        <button type="button" @click="router.push('/ask')">
          {{ turns.length ? $t('Back to the chat') : $t('Back') }}
        </button>
      </p>
    </main>
  </div>
</template>

<style scoped>
/* The page fills the place the layout gives it and scrolls by itself. It takes its height from
   that place, not from the viewport: on a phone the two differ, and a taller page pushes the
   whole row, the sidebar included, under the layout's clip. */
.FluxyCase {
  position: absolute;
  overflow-y: auto;
  inset: 0;
  background: #f6f8fa;
  color: #425466;
  font-size: 14px;
  line-height: 20px;
}

.FluxyCasePaper {
  padding: 40px 32px 56px;
}

.FluxyCaseSheet {
  max-width: 792px;
  overflow: hidden;
  box-sizing: border-box;
  margin: 0 auto;
  border: 1px solid #d5dce4;
  border-radius: 12px;
  background: #fff;
}

.FluxyCaseHead {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 22px 28px;
  border-bottom: 1px solid #e3e8ee;
  background: #fbfcfd;
}

.FluxyCaseHead h1 {
  margin: 0;
  color: #0a2540;
  font-size: 22px;
  font-weight: 600;
  line-height: 30px;
}

.FluxyCaseHead p {
  margin: 2px 0 0;
  font-size: 15px;
  line-height: 22px;
}

.FluxyCaseAvatar {
  display: flex;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #0f243c;
  color: #fff;
}

.FluxyCaseField {
  min-width: 0;
  margin: 0;
  padding: 18px 28px;
  border: 0;
  border-bottom: 1px solid #e3e8ee;
}

.FluxyCaseField > label {
  display: block;
}

.FluxyCaseField > legend,
.FluxyCaseField > label > span:first-child {
  display: block;
  float: left;
  width: 100%;
  margin: 0 0 8px;
  padding: 0;
  color: #0a2540;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.FluxyCaseField > legend + *,
.FluxyCaseField > label > span:first-child + * {
  clear: both;
}

.FluxyCaseTiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.FluxyCaseCards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.FluxyCaseTile {
  position: relative;
  display: flex;
  min-height: 52px;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  padding: 10px 14px;
  border: 1px solid #c3ccd6;
  border-radius: 8px;
  background: #fff;
  color: #0a2540;
  font-size: 15px;
  font-weight: 500;
  line-height: 20px;
  cursor: pointer;
}

.FluxyCaseTile:hover {
  border-color: #8898aa;
  background: #f6f8fa;
}

.FluxyCaseTile:has(input:checked) {
  border-color: #0a2540;
  background: #f6f8fa;
  box-shadow: 0 0 0 1px #0a2540;
}

.FluxyCaseTile:has(input:focus-visible),
.FluxyCasePill:has(input:focus-visible) {
  outline: 2px solid #3f73da;
  outline-offset: 2px;
}

.FluxyCaseTile input,
.FluxyCasePill input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.FluxyCaseCard {
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  padding: 14px;
  color: #425466;
  font-size: 14px;
  font-weight: 400;
}

.FluxyCaseCard strong {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #0a2540;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.FluxyCaseDot {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  box-sizing: border-box;
  border: 1.5px solid #8898aa;
  border-radius: 50%;
  background: #fff;
}

.FluxyCaseCard:has(input:checked) .FluxyCaseDot {
  border: 5px solid #0a2540;
}

.FluxyCasePills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.FluxyCasePill {
  position: relative;
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  box-sizing: border-box;
  padding: 0 16px;
  border: 1px solid #c3ccd6;
  border-radius: 20px;
  background: #fff;
  color: #0a2540;
  font-size: 15px;
  cursor: pointer;
}

.FluxyCasePill:has(input:checked) {
  border-color: #0a2540;
  background: #0a2540;
  color: #fff;
}

.FluxyCaseInput {
  display: block;
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border: 1px solid #8898aa;
  border-radius: 6px;
  background: #fff;
  color: #0a2540;
  font-size: 16px;
  line-height: 24px;
}

.FluxyCaseDrop {
  position: relative;
  display: block;
  box-sizing: border-box;
  padding: 14px 16px;
  border: 1px dashed #8898aa;
  border-radius: 8px;
  background: #fbfcfd;
  color: #425466;
  font-size: 14px;
  line-height: 20px;
  cursor: pointer;
}

.FluxyCaseDrop:hover,
.FluxyCaseDropOver {
  border-color: #0a2540;
  background: #f6f8fa;
}

.FluxyCaseDrop:has(input:focus-visible) {
  outline: 2px solid #3f73da;
  outline-offset: 2px;
}

.FluxyCaseDrop input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
  opacity: 0;
}

.FluxyCaseDrop strong {
  color: #0a2540;
  font-weight: 600;
  text-decoration: underline;
}

.FluxyCaseFiles {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.FluxyCaseFiles li {
  display: flex;
  min-height: 36px;
  align-items: center;
  gap: 12px;
  padding: 0 4px;
  border-bottom: 1px solid #e3e8ee;
}

.FluxyCaseFiles li:last-child {
  border-bottom: 0;
}

.FluxyCaseFileName {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: #0a2540;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.FluxyCaseFileSize,
.FluxyCaseFileWait {
  color: #5b6b7f;
  font-size: 13px;
}

.FluxyCaseFiles button {
  min-height: 32px;
  padding: 0;
  border: 0;
  background: none;
  color: #425466;
  text-decoration: underline;
  cursor: pointer;
}

.FluxyCaseHint {
  margin: 8px 0 0;
  color: #5b6b7f;
  font-size: 13px;
}

.FluxyCaseFailure {
  margin: 0;
  padding: 12px 28px;
  border-bottom: 1px solid #e3e8ee;
  background: #fef2f2;
  color: #991b1b;
  font-size: 15px;
}

.FluxyCaseFoot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 28px;
}

.FluxyCaseFoot p {
  margin: 0;
}

.FluxyCaseFoot strong {
  color: #0a2540;
  font-weight: 600;
}

.FluxyCaseSubmit {
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid #0a2540;
  border-radius: 6px;
  background: #0a2540;
  color: #fff;
  font-weight: 500;
  cursor: pointer;
}

.FluxyCaseSubmit:hover {
  background: #1b3a5c;
}

.FluxyCaseSubmit:disabled {
  cursor: default;
  opacity: 0.6;
}

.FluxyCaseBack {
  max-width: 792px;
  margin: 12px auto 0;
}

.FluxyCaseBack button {
  min-height: 40px;
  padding: 0;
  border: 0;
  background: none;
  color: #425466;
  text-decoration: underline;
  cursor: pointer;
}
</style>
