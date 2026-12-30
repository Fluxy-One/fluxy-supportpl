<!-- eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) -->
<!-- Copyright (C) 2026 SIA Fluxy One -->
<!-- SPDX-License-Identifier: AGPL-3.0-only -->

<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'

import { useAssistantTalk } from '../composables/useAssistantTalk.ts'

import type { AssistantTurn } from '../composables/useAssistantTalk.ts'

const OFTEN = [
  __('Import rejected my rows'),
  __('QR code opens nothing'),
  __('Supplier cannot open the link'),
  __('Fluxy put my product on hold'),
  __('A published value is wrong'),
  __('Someone asks for proof or a list'),
]

const router = useRouter()
const { turns, busy, ask, rate } = useAssistantTalk()

const draft = ref('')
const end = useTemplateRef<HTMLElement>('end')

const send = async (text: string) => {
  if (!text.trim() || busy.value) return

  draft.value = ''

  const asked = ask(text)
  await nextTick()
  end.value?.scrollIntoView?.({ block: 'end' })

  await asked
  await nextTick()
  end.value?.scrollIntoView?.({ block: 'end' })
}

const onEnter = (event: KeyboardEvent) => {
  if (event.shiftKey || event.isComposing) return

  event.preventDefault()
  send(draft.value)
}

const openCase = (turn?: AssistantTurn) => {
  if (turn?.answer?.answered) rate(turn, false)

  router.push('/ask/case')
}
</script>

<template>
  <div class="FluxyAsk">
    <main class="FluxyAskTalk">
      <section v-if="!turns.length" class="FluxyAskHello">
        <h1>{{ $t('What is wrong?') }}</h1>
        <div class="FluxyAskOften">
          <button v-for="text in OFTEN" :key="text" type="button" @click="send($t(text))">
            {{ $t(text) }}
          </button>
        </div>
      </section>

      <ol v-else class="FluxyAskTurns" aria-live="polite">
        <li v-for="(turn, index) in turns" :key="index">
          <p class="FluxyAskQuestion">{{ turn.question }}</p>

          <article class="FluxyAskAnswer" :aria-busy="turn.pending">
            <span class="FluxyAskMark" aria-hidden="true">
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
                <path
                  d="M7 7h10v10H7z M9 3v4 M15 3v4 M9 17v4 M15 17v4 M3 9h4 M3 15h4 M17 9h4 M17 15h4"
                />
              </svg>
            </span>
            <div>
              <p class="FluxyAskWho">{{ $t('Automatic answer') }}</p>

              <p v-if="turn.pending" class="FluxyAskWait">
                {{ $t('Looking in the knowledge base…') }}
              </p>

              <template v-else-if="turn.answer?.answered">
                <p class="FluxyAskVerdict">{{ turn.answer.verdict }}</p>
                <p v-if="turn.answer.sub" class="FluxyAskSub">{{ turn.answer.sub }}</p>
                <ol v-if="turn.answer.steps.length" class="FluxyAskSteps">
                  <li v-for="step in turn.answer.steps" :key="step">{{ step }}</li>
                </ol>

                <p v-if="turn.helped === true" class="FluxyAskAfter">
                  {{ $t('Good, no case was opened.') }}
                </p>
                <p v-else-if="index === turns.length - 1" class="FluxyAskAfter">
                  {{ $t('Did it help?') }}
                  <button type="button" class="FluxyAskLink" @click="rate(turn, true)">
                    {{ $t('Yes') }}
                  </button>
                  {{ $t('or') }}
                  <button type="button" class="FluxyAskLink" @click="openCase(turn)">
                    {{ $t('open a case') }}
                  </button>
                </p>
              </template>

              <template v-else>
                <p class="FluxyAskVerdict">
                  {{
                    turn.answer
                      ? $t('Nothing in the knowledge base answers this for certain.')
                      : $t('The assistant cannot answer right now.')
                  }}
                </p>
                <p class="FluxyAskAfter">
                  {{ $t('A person at Fluxy will answer it:') }}
                  <button type="button" class="FluxyAskLink" @click="openCase()">
                    {{ $t('open a case') }}
                  </button>
                </p>
              </template>
            </div>
          </article>
        </li>
      </ol>

      <div ref="end" />

      <form v-if="!turns.length" class="FluxyAskBox" @submit.prevent="send(draft)">
        <textarea
          v-model="draft"
          rows="3"
          :aria-label="$t('Your question')"
          :placeholder="
            $t('Write it in your own words, or paste the error, the link or the e-mail you got.')
          "
          @keydown.enter="onEnter"
        />
        <div class="FluxyAskActions">
          <button type="button" class="FluxyAskButton" @click="openCase()">
            {{ $t('Open a case') }}
          </button>
          <button type="submit" class="FluxyAskButton FluxyAskGo" :disabled="busy">
            {{ $t('Ask AI assistant') }}
          </button>
        </div>
      </form>

      <form v-else class="FluxyAskCompact" @submit.prevent="send(draft)">
        <textarea
          v-model="draft"
          rows="1"
          :aria-label="$t('Ask further')"
          :placeholder="$t('Ask further')"
          @keydown.enter="onEnter"
        />
        <button
          type="submit"
          class="FluxyAskSend"
          :aria-label="$t('Ask AI assistant')"
          :disabled="busy"
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 19V5 M6 11l6-6 6 6" />
          </svg>
        </button>
      </form>
    </main>

    <footer class="FluxyAskNotice">
      <strong>{{ $t('AI-Generated Content:') }}</strong>
      {{
        $t(
          'Content on this website may be created, generated, edited or enhanced, in whole or in part, using Artificial Intelligence (AI) technologies.',
        )
      }}
    </footer>
  </div>
</template>

<style scoped>
/* The page fills the place the layout gives it and scrolls by itself. It takes its height from
   that place, not from the viewport: on a phone the two differ, and a taller page pushes the
   whole row, the sidebar included, under the layout's clip. */
.FluxyAsk {
  position: absolute;
  display: flex;
  overflow-y: auto;
  inset: 0;
  flex-direction: column;
  background: #fff;
  color: #425466;
  font-size: 14px;
  line-height: 20px;
}

.FluxyAskTalk {
  display: flex;
  width: 100%;
  max-width: 792px;
  flex: 1;
  flex-direction: column;
  box-sizing: border-box;
  margin: 0 auto;
  padding: 0 32px 20px;
}

.FluxyAskHello {
  margin: auto 0;
  padding: 40px 0 32px;
}

.FluxyAskHello h1 {
  margin: 0;
  color: #0a2540;
  font-size: 28px;
  font-weight: 600;
  line-height: 36px;
  text-align: center;
}

.FluxyAskOften {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 24px;
}

.FluxyAskOften button,
.FluxyAskButton {
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid #c3ccd6;
  border-radius: 6px;
  background: #fff;
  color: #0a2540;
  font-weight: 500;
  cursor: pointer;
}

.FluxyAskOften button:hover,
.FluxyAskButton:hover {
  border-color: #8898aa;
  background: #f6f8fa;
}

.FluxyAskTurns {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 24px;
  margin: 0;
  padding: 32px 0 24px;
  list-style: none;
}

.FluxyAskQuestion {
  width: fit-content;
  max-width: 80%;
  margin: 0 0 16px auto;
  padding: 10px 14px;
  border-radius: 12px;
  background: #f1f4f8;
  color: #0a2540;
  font-size: 16px;
  line-height: 24px;
  white-space: pre-wrap;
}

.FluxyAskAnswer {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr);
  gap: 12px;
}

.FluxyAskMark {
  display: flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #166534;
  color: #fff;
}

.FluxyAskWho {
  margin: 0 0 4px;
  color: #166534;
  font-size: 13px;
  font-weight: 600;
}

.FluxyAskVerdict {
  margin: 0;
  color: #0a2540;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
}

.FluxyAskSub,
.FluxyAskWait {
  margin: 4px 0 0;
  font-size: 16px;
  line-height: 24px;
}

.FluxyAskSteps {
  margin: 12px 0 0;
  padding-inline-start: 22px;
  color: #0a2540;
  font-size: 16px;
  line-height: 26px;
  list-style: decimal;
}

.FluxyAskAfter {
  margin: 14px 0 0;
  font-size: 15px;
  line-height: 22px;
}

.FluxyAskLink {
  padding: 0;
  border: 0;
  background: none;
  color: #0a2540;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}

.FluxyAskBox {
  overflow: hidden;
  border: 1px solid #d5dce4;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 1px 1px rgba(10, 37, 64, 0.04);
}

.FluxyAskBox:focus-within,
.FluxyAskCompact:focus-within {
  border-color: #15803d;
  box-shadow: 0 0 0 1px #15803d;
}

.FluxyAskBox textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  padding: 16px 20px;
  border: 0;
  outline: 0;
  background: #fff;
  color: #0a2540;
  font-size: 16px;
  line-height: 24px;
  resize: none;
}

.FluxyAskActions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid #eef1f4;
  background: #fafbfc;
}

.FluxyAskGo {
  border-color: #166534;
  background: #166534;
  color: #fff;
}

.FluxyAskGo:hover {
  border-color: #14532d;
  background: #14532d;
}

.FluxyAskCompact {
  position: sticky;
  bottom: 20px;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  padding: 7px;
  border: 1px solid #8898aa;
  border-radius: 12px;
  background: #fff;
}

.FluxyAskCompact textarea {
  min-width: 0;
  min-height: 44px;
  max-height: 168px;
  flex: 1;
  box-sizing: border-box;
  padding: 10px 8px;
  border: 0;
  outline: 0;
  background: none;
  color: #0a2540;
  font-size: 16px;
  line-height: 24px;
  resize: none;
  field-sizing: content;
}

.FluxyAskSend {
  display: flex;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 6px;
  background: #166534;
  color: #fff;
  cursor: pointer;
}

.FluxyAskSend:disabled,
.FluxyAskGo:disabled {
  cursor: default;
  opacity: 0.6;
}

.FluxyAskNotice {
  flex-shrink: 0;
  padding: 10px 28px;
  border-top: 1px solid #e3e8ee;
  background: #fbfcfd;
  color: #5b6b7f;
  font-size: 13px;
  line-height: 18px;
}

.FluxyAskNotice strong {
  font-weight: 600;
}
</style>
