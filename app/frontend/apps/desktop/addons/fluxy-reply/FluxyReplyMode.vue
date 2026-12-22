<!-- Copyright (C) 2026 SIA Fluxy One -->
<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- eslint-disable zammad/zammad-copyright -->

<script setup lang="ts">
// Who the text is for, in words, instead of a channel tab and a lock switch.
defineProps<{ internal: boolean }>();

defineEmits<{ change: [internal: boolean] }>();

const options = [
  { internal: false, label: __("Reply to the client") },
  { internal: true, label: __("Internal note") },
];
</script>

<template>
  <div role="radiogroup" :aria-label="$t('Who reads it')" data-fluxy-reply-mode>
    <button
      v-for="option in options"
      :key="option.label"
      type="button"
      role="radio"
      :aria-checked="option.internal === internal"
      @click="$emit('change', option.internal)"
    >
      {{ $t(option.label) }}
    </button>
  </div>
</template>
