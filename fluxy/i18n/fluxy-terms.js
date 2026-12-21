// Copyright (C) 2026 SIA Fluxy One
// SPDX-License-Identifier: AGPL-3.0-only

// Fluxy words in the English interface: "case" for "ticket" and "Fluxy Support" for "Zammad".
// Zammad keeps custom translations in its database, not in files, so this script is the record of
// how they were made. Run it in the browser console of the old interface, signed in as an
// administrator, after a Zammad update or on a new installation. It only rewrites strings whose
// Fluxy form differs from what is stored, and it refuses to run if a placeholder would change.

;(async () => {
  // The sources are Zammad's en-us strings; the installation's language is its own locale en,
  // which holds a row only where its text differs from the source.
  let en = []
  const stored = new Map()
  for (let page = 1; page <= 40; page += 1) {
    const rows = await (await fetch(`/api/v1/translations?per_page=500&page=${page}`)).json()
    if (!rows.length) break
    en = en.concat(rows.filter((row) => row.locale === 'en-us'))
    rows.filter((row) => row.locale === 'en').forEach((row) => stored.set(row.source, row.target))
  }

  const words = { ticket: 'case', tickets: 'cases', Ticket: 'Case', Tickets: 'Cases', TICKET: 'CASE', TICKETS: 'CASES' }
  // Not inside a placeholder, a path, an identifier or a domain: #{ticket.title}, #ticket/zoom, zammad.org.
  const before = '(?<![#{./_\\w-])'
  const after = '(?![_}(\\w-])(?!\\.[\\w/])'
  const zammad = new RegExp(`${before}Zammad${after}`, 'g')
  const ticket = new RegExp(`${before}(tickets?|Tickets?|TICKETS?)${after}`, 'g')
  const fluxy = (text) => text.replace(zammad, 'Fluxy Support').replace(ticket, (word) => words[word] || word)

  const placeholders = (text) =>
    JSON.stringify([text.match(/#\{[^}]*\}/g), text.match(/%[sd0-9]/g), text.match(/<[^>]+>/g)])

  // The invitation to translate Zammad leads to Zammad's platform: its words are emptied (a zero-width space,
  // because an empty translation falls back to the English source).
  const emptied = new Set(['Did you know?', 'Did you know? You can help translating %s at:'])

  const todo = en
    .map((row) => [row.source, emptied.has(row.source) ? '\u200b' : fluxy(row.source), stored.get(row.source) ?? row.source])
    .filter(([source, target, stored]) => source !== target && target !== stored)

  const broken = todo.filter(
    ([source, target]) => !emptied.has(source) && placeholders(source) !== placeholders(target),
  )
  if (broken.length) {
    console.error('Placeholders would change; nothing written.', broken)
    return
  }

  const csrf = (await fetch('/api/v1/signshow')).headers.get('CSRF-TOKEN')
  let written = 0
  for (const [source, target] of todo) {
    const response = await fetch('/api/v1/translations/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: JSON.stringify({ locale: 'en', source, target }),
    })
    if (response.ok) written += 1
  }
  console.log(`Fluxy words: ${written} of ${todo.length} strings written.`)
})()
