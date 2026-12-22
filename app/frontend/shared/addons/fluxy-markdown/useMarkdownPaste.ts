/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { Plugin, PluginKey } from '@tiptap/pm/state'
import { watch } from 'vue'

import {
  NotificationTypes,
  useNotifications,
} from '#shared/components/CommonNotifications/index.ts'

import { isFormattedHtml, looksLikeMarkdown, markdownToContent } from './markdownToContent.ts'

import type { Editor } from '@tiptap/vue-3'
import type { Ref } from 'vue'

export const markdownPasteKey = new PluginKey('fluxy-markdown-paste')

export const createMarkdownPastePlugin = (editor: Editor) => {
  const { notify } = useNotifications()

  return new Plugin({
    key: markdownPasteKey,
    props: {
      handlePaste: (view, event) => {
        const { clipboardData } = event
        if (!clipboardData || clipboardData.files?.length) return false
        if (view.state.selection.$from.parent.type.spec.code) return false

        const text = clipboardData.getData('text/plain')
        if (!text || !looksLikeMarkdown(text)) return false
        if (isFormattedHtml(clipboardData.getData('text/html'))) return false

        const { content, removedLinks } = markdownToContent(
          text,
          editor.extensionManager.baseExtensions,
        )
        if (!content.length || !editor.commands.insertContent(content)) return false

        event.preventDefault()

        if (removedLinks) {
          notify({
            id: 'fluxy-markdown-links',
            type: NotificationTypes.Warn,
            message: __('Links with an unsafe address were removed from the pasted text.'),
          })
        }
        return true
      },
    },
  })
}

// Pasted markdown becomes formatted text. Only in fields that ask for it: the articles.
export const useMarkdownPaste = (editor: Ref<Editor | undefined>, isEnabled: boolean) => {
  if (!isEnabled) return

  watch(
    editor,
    (instance) => {
      // First in line: the paste handler of the editor itself would insert the text as it is.
      instance?.registerPlugin(createMarkdownPastePlugin(instance), (plugin, plugins) => [
        plugin,
        ...plugins,
      ])
    },
    { immediate: true },
  )
}
