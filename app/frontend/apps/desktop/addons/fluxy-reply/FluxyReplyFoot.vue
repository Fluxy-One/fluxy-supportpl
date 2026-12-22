<!-- Copyright (C) 2026 SIA Fluxy One -->
<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- eslint-disable zammad/zammad-copyright -->

<script setup lang="ts">
import CommonButton from "#desktop/components/CommonButton/CommonButton.vue";

defineProps<{ internal: boolean; disabled?: boolean }>();

defineEmits<{ send: [] }>();
</script>

<template>
  <div data-fluxy-reply-foot>
    <span>{{
      internal ? $t("Only the support team sees this.") : $t("The client sees this and can answer.")
    }}</span>
    <CommonButton size="medium" variant="submit" :disabled="disabled" @click="$emit('send')">
      {{ internal ? $t("Save the note") : $t("Send the reply") }}
    </CommonButton>
  </div>
</template>
