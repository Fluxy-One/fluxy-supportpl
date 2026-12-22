/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Markdown pasted into an article becomes formatted text. The link to another answer is a tool that
// only the article editor declares, so it tells an article from every other text field.
export const addonWeaveRules = [
  {
    target: 'shared/components/Form/fields/FieldEditor/FieldEditorInput.vue',
    scriptSetup: [
      "import { useMarkdownPaste as __fluxyMarkdownPaste } from '#shared/addons/fluxy-markdown/useMarkdownPaste.ts'",
      '__fluxyMarkdownPaste(editor, !!props.context.meta?.knowledgeBaseAnswerLink && !isPlainText.value)',
    ].join('\n'),
  },
]
