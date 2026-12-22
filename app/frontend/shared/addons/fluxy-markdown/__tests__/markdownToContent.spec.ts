/* eslint-disable zammad/zammad-copyright -- Fluxy file, Fluxy header (fluxy/AGENTS.md §4) */
// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

import { Editor } from '@tiptap/vue-3'

import Image from '#shared/components/Form/fields/FieldEditor/extensions/Image.ts'
import { getHtmlExtensions } from '#shared/components/Form/fields/FieldEditor/extensions.ts'

import {
  isFormattedHtml,
  isUnsafeUrl,
  looksLikeMarkdown,
  markdownToContent,
} from '../markdownToContent.ts'
import { createMarkdownPastePlugin } from '../useMarkdownPaste.ts'

const extensions = () => [...getHtmlExtensions('', undefined), Image]

const toHtml = (markdown: string) => {
  const editor = new Editor({ extensions: extensions() })
  const { content, removedLinks } = markdownToContent(markdown, extensions())
  editor.commands.setContent(content)
  const html = editor.getHTML()
  editor.destroy()
  return { html, removedLinks }
}

describe('markdown to article text', () => {
  it('formats headings, lists, quotes, code, links and tables', () => {
    const { html } = toHtml(
      '# Title\n\nSome **bold**, _it_, `code` and [link](https://fluxy.one).\n\n- one\n- two\n\n1. a\n2. b\n\n> quote\n\n```js\nlet a = 1\n```\n\n| A | B |\n|---|---|\n| 1 | 2 |\n',
    )
    expect(html).toContain('<h1>Title</h1>')
    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<em>it</em>')
    expect(html).toMatch(/<a [^>]*href="https:\/\/fluxy.one"[^>]*>link<\/a>/)
    expect(html).toContain('<ul><li><p>one</p></li><li><p>two</p></li></ul>')
    expect(html).toContain('<ol><li><p>a</p></li><li><p>b</p></li></ol>')
    expect(html).toContain('<blockquote><p>quote</p></blockquote>')
    expect(html).toContain('let a = 1</code></pre>')
    expect(html).toContain('<th><p>A</p></th>')
    expect(html).toContain('<td><p>2</p></td>')
  })

  it.each([
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<iframe src="https://evil.example"></iframe>',
    'text <span onclick="alert(1)">x</span> more',
    '<div style="position:fixed">\n\n# x\n\n</div>',
  ])('keeps HTML as text: %s', (markdown) => {
    const { html } = toHtml(markdown)
    expect(html).not.toMatch(/<(script|img|iframe|span|div)/)
    expect(html).toContain('&lt;')
  })

  it.each([
    '[click](javascript:alert(1))',
    '[click](JaVaScRiPt:alert(1))',
    '[click](<java\tscript:alert(1)>)',
    '![x](data:image/svg+xml;base64,PHN2Zz4=)',
    '[ref]\n\n[ref]: vbscript:msgbox(1)',
    '[f](file:///etc/passwd)',
  ])('drops an unsafe address: %s', (markdown) => {
    const { html } = toHtml(markdown)
    expect(html).not.toMatch(/href=|src=/)
  })

  it('counts removed links', () => {
    expect(toHtml('[a](javascript:x) [b](https://b.example)').removedLinks).toBe(1)
  })

  it('turns a picture by address into a link', () => {
    const { html } = toHtml('![Screen](https://fluxy.one/a.png)')
    expect(html).not.toContain('<img')
    expect(html).toMatch(/href="https:\/\/fluxy.one\/a.png"[^>]*>Screen<\/a>/)
  })

  it('leaves out the head of a file and heading anchors', () => {
    const { html } = toHtml('---\nid: a\ntitle: T\nlast_update:\n  date: 2026-12-22\n---\n\n# T {#t}\n\nText')
    expect(html).toBe('<h1>T</h1><p>Text</p>')
  })

  it.each(['javascript:x', ' javascript:x', 'java\nscript:x', 'data:text/html,x', 'file:///etc/passwd'])(
    'unsafe: %s',
    (url) => expect(isUnsafeUrl(url)).toBe(true),
  )

  it.each(['https://a', 'http://a', 'mailto:a@b', '/a', '#a', './a.md', ''])('safe: %s', (url) =>
    expect(isUnsafeUrl(url)).toBe(false),
  )

  it('tells markdown from plain text', () => {
    expect(looksLikeMarkdown('Hello,\nthis is 5 - 3 and a_b_c # not a heading.')).toBe(false)
    expect(looksLikeMarkdown('## Heading')).toBe(true)
  })

  it('tells a formatted copy from the coloured copy of a code editor', () => {
    expect(isFormattedHtml('<div><span style="color:red"># A</span></div>')).toBe(false)
    expect(isFormattedHtml('<h2>A</h2><p>b</p>')).toBe(true)
  })
})

describe('paste', () => {
  const paste = (plain: string, html = '') => {
    const editor = new Editor({ extensions: extensions() })
    const plugin = createMarkdownPastePlugin(editor)
    const event = {
      clipboardData: { files: [], getData: (type: string) => (type === 'text/html' ? html : plain) },
      preventDefault: vi.fn(),
    }
    const handled = plugin.props.handlePaste!.call(plugin, editor.view, event as any, null as any)
    const result = { handled, html: editor.getHTML() }
    editor.destroy()
    return result
  }

  it('handles markdown', () => {
    expect(paste('## A\n\n- b')).toMatchObject({ handled: true, html: expect.stringContaining('<h2>A</h2>') })
  })

  it('leaves plain text and formatted copies to the editor', () => {
    expect(paste('Just a sentence.').handled).toBe(false)
    expect(paste('# A', '<h1>A</h1>').handled).toBe(false)
  })
})
