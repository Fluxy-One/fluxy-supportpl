/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { MarkdownManager } from '@tiptap/markdown'

import type { Extensions, JSONContent } from '@tiptap/core'

const SAFE_SCHEME = /^(https?:|mailto:)/
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/

// The rule of the Fluxy documentation portal: a link goes to the web, to mail or to this site.
// Browsers drop control characters and spaces inside a scheme ("java\tscript:"), so they are dropped here too.
export const isUnsafeUrl = (url: unknown) => {
  const address = String(url ?? '').replace(/[\u0000- \u007f]/g, '').toLowerCase()

  return HAS_SCHEME.test(address) && !SAFE_SCHEME.test(address)
}

const BLOCK_SYNTAX = [
  /^#{1,6}[ \t]+\S/m, // heading
  /^[ \t]*[-*+][ \t]+\S/m, // bullet list
  /^[ \t]*\d{1,3}[.)][ \t]+\S/m, // numbered list
  /^>[ \t]?\S/m, // quote
  /^[ \t]*(```|~~~)/m, // code block
  /^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*(\|[ \t]*:?-{3,}:?[ \t]*)+\|?[ \t]*$/m, // table
  /\[[^\]\n]+\]\([^)\s]+[^)\n]*\)/, // link
  /(\*\*|__)\S[^\n]*?\1/, // bold
]

export const looksLikeMarkdown = (text: string) => BLOCK_SYNTAX.some((syntax) => syntax.test(text))

// Code editors put a coloured copy next to the plain text: only spans and divs. A real formatted
// copy, from a web page or a document, has one of these elements and is pasted as it is.
export const isFormattedHtml = (html: string) =>
  /<(h[1-6]|ul|ol|li|table|blockquote|strong|b|em|i|a|img)[\s>]/i.test(
    html.replace(/<b [^>]*font-weight:\s*normal[^>]*>/gi, ''),
  )

// The head of a documentation file and the fixed anchors of its headings are not text of the article.
const withoutFileSyntax = (markdown: string) =>
  markdown
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/^---\n(?:[A-Za-z_][\w-]*:.*\n|[ \t]+.*\n)+---(?:\n|$)/, '')
    .replace(/^(#{1,6}[ \t].*?)[ \t]*\{#[A-Za-z0-9][\w-]*\}[ \t]*$/gm, '$1')

let tokenizerReady = false

const createManager = (extensions: Extensions) => {
  const manager = new MarkdownManager({ extensions })

  if (!tokenizerReady) {
    // HTML inside markdown stays text, it never becomes an element of the article.
    manager.instance.use({
      tokenizer: {
        html: () => undefined,
        tag: () => undefined,
      },
    })
    tokenizerReady = true
  }

  return manager
}

export interface MarkdownContent {
  content: JSONContent[]
  removedLinks: number
}

export const markdownToContent = (markdown: string, extensions: Extensions): MarkdownContent => {
  let removedLinks = 0

  const clean = (node: JSONContent): JSONContent => {
    // A picture by address would load from a foreign server at every reader: it becomes a link.
    if (node.type === 'image') {
      const { src, alt } = node.attrs ?? {}
      const text = String(alt || src || '')

      if (!src || isUnsafeUrl(src)) {
        removedLinks += 1
        return { type: 'text', text: text || '-' }
      }
      return { type: 'text', text, marks: [{ type: 'link', attrs: { href: src } }] }
    }

    const cleaned = { ...node }

    if (node.marks) {
      cleaned.marks = node.marks.filter((mark) => {
        if (mark.type !== 'link' || !isUnsafeUrl(mark.attrs?.href)) return true
        removedLinks += 1
        return false
      })
    }
    if (node.content) {
      cleaned.content = node.content.map(clean)
    }

    return cleaned
  }

  const document = createManager(extensions).parse(withoutFileSyntax(markdown))
  const content = (document.content ?? [])
    .map(clean)
    // A picture on a line of its own comes without a paragraph around it.
    .map((node) => (node.type === 'text' ? { type: 'paragraph', content: [node] } : node))

  return { content, removedLinks }
}
