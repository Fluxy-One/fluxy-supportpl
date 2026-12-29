# Modifications to Zammad

This file is the notice required by section 5(a) of the GNU Affero General Public License v3.0:
it states that this work was modified, by whom and when.

- Modified by: SIA Fluxy One
- Original work: [zammad/zammad](https://github.com/zammad/zammad), branch `stable`
- Base commit: `4623fae2935a40f19701be0b046bd493b41c79ce` (16 December 2026), 50 commits after tag `7.3.1`
- Exact difference at any moment: `git diff upstream-stable main`

## Changes to Zammad files

One row per changed Zammad file. A pull request that touches a Zammad file adds or updates its row.

| Date | Path | Change |
| --- | --- | --- |
| 2026-12-16 | `README.md` | Replaced by the Fluxy Support README. |
| 2026-12-16 | `README.zammad.md` | The original Zammad `README.md`, renamed, content unchanged. |
| 2026-12-22 | `package.json`, `pnpm-lock.yaml` | One package added: `@tiptap/markdown`, the markdown module of the text editor Zammad uses, in the editor's own version. |
| 2026-12-29 | `app/graphql/graphql_introspection.json`, `app/frontend/shared/graphql/schema-types.ts` | Regenerated with Zammad's own generator (`pnpm generate-graphql-api`) so that they hold the two assistant mutations; lines were added only, none changed or removed. |
| 2026-12-29 | `app/frontend/shared/graphql/types.ts` | Regenerated with the same generator after the three assistant documents of the desktop app were added; lines were added only, none changed or removed. |
| 2026-12-30 | `app/graphql/graphql_introspection.json`, `app/frontend/shared/graphql/schema-types.ts` | Regenerated with the same generator for the files of the Fluxy case form (one optional field in the form's input); lines were added only. |

## Changed behaviour without a changed file

| Date | Behaviour | Where it is set |
| --- | --- | --- |
| 2026-12-18 | Zammad runs in its safe mode, without Redis. Live updates over GraphQL subscriptions are off. | `fluxy/infra/run.tf`, `fluxy/docs/decisions/0003-hosting.md` |
| 2026-12-18 | The setting `auto_shutdown` is off. | `fluxy/infra/scripts/init.sh` |
| 2026-12-18 | Lookups at third-party services are off: `geo_ip_backend`, `geo_location_backend`, `geo_calendar_backend`, `image_backend`. | `fluxy/infra/scripts/init.sh` |
| 2026-12-18 | The new desktop app and the mobile app use Fluxy colors and fonts, and the Fluxy mark in place of the Zammad logo. | `app/frontend/apps/desktop/styles/custom/`, `app/frontend/apps/mobile/styles/custom/` (build-time skin folders) |
| 2026-12-18 | After sign-in, users land in the new desktop app (`/desktop/`) instead of the old interface; the old one stays at `/`. | `fluxy/door/door.go` |
| 2026-12-21 | After sign-in, and when a signed-in person opens the bare address, phones land in the mobile app (`/mobile/`) and other devices in the new desktop app (`/desktop/`). The old interface at `/` is reached by a link from inside the site or with a query, such as `/?admin`. | `fluxy/door/door.go` |
| 2026-12-21 | Agents get a "Reply" action on a client's message in a web case when the group has no email address. It opens a public note; Zammad otherwise offers only an internal note there. | `app/frontend/shared/entities/ticket-article/action/plugins/fluxyWebReply.ts` |
| 2026-12-21 | The loading screen of the new desktop and mobile apps shows the Fluxy mark on Fluxy colors in place of the Zammad bird on black. | `fluxy/addons/views/init/spinner-loading.html.erb`, `config/initializers/fluxy_addon_views.rb` |
| 2026-12-21 | The mobile app uses the system UI font of the platform design system for `font-sans` in place of Fira Sans. | `app/frontend/apps/mobile/styles/custom/fluxy.css` |
| 2026-12-21 | The platform has a light theme only. The desktop app's theme is held at light from the loading screen on and its appearance choice is hidden; the mobile app, drawn dark by Zammad, has its palette inverted to the light design system. Colours, radius, shadows and fonts follow the DPP by Fluxy Design System (the platform interface); since 2026-12-21 evening, before that the Website design system. The navigation sidebar is light and bordered. The loading screen shows the flat Fluxy mark, half transparent. Text holds 4.5:1: green text in the deep shade, white text on the darker green. | `fluxy/addons/views/init/spinner-loading.html.erb`, `app/frontend/apps/desktop/styles/custom/fluxy.css`, `app/frontend/apps/mobile/styles/custom/fluxy.css` |
| 2026-12-21 | The old interface (agents and administration) uses the DPP by Fluxy Design System colours and the system UI font, a light bordered navigation like the new interface, and the Fluxy mark in place of the bird; its dark theme shows the same light values. | `app/assets/stylesheets/custom/fluxy.css`, `public/fluxy/fonts/` |
| 2026-12-21 | The public knowledge base uses the public face of the DPP by Fluxy Design System: near-white ground, hairlines, round cards, the system UI font. | `app/assets/stylesheets/custom_knowledge_base_public/fluxy.css` |
| 2026-12-21 | English interface words: "case" in place of "ticket" and "Fluxy Support" in place of "Zammad", as custom translations in the database (584 strings on 21.12); links to Zammad's own sites are hidden. The script that writes the translations is kept in the repository. | `fluxy/i18n/fluxy-terms.js`, the three skin files |
| 2026-12-21 | The mobile app's install manifest (`/mobile/manifest.webmanifest`) is answered by the door with the name "Fluxy Support", short name "Fluxy" and Fluxy colors; the Zammad one says "Zammad". | `fluxy/door/door.go`, `fluxy/door/web/manifest.webmanifest` |
| 2026-12-21 | Error pages of the application (status 400 and above, HTML, for a page request) are replaced by the door with Fluxy pages of the same status; Zammad's pages show the Phoenix, the bird and a dark theme. API answers are not touched. | `fluxy/door/door.go`, `fluxy/door/web/error.html` |
| 2026-12-18 | Users who sign in through the door do not see the "New desktop BETA UI" notice: the door marks it as read in the browser. | `fluxy/door/web/static/login.js` |
| 2026-12-18 | The application runs from an image built from this repository instead of the upstream image. | `fluxy/build/`, `fluxy/infra/registry.tf` |
| 2026-12-21 | Signing out in the new desktop or mobile interface ends the door session too and lands on the door's signed-out page, not on the application's own sign-in page. | `fluxy/door/door.go` |
| 2026-12-21 | The browser and home-screen icons of every page (`/favicon.ico`, `/apple-touch-icon.png`, the mobile app icons) are the Fluxy icons served by the door, not the Zammad files. | `fluxy/door/door.go`, `fluxy/door/web/static/icons/` |
| 2026-12-21 | Device logging is off: the permission `user_preferences.device` is inactive. No device list in the profile, no mail about a sign-in from a new device or country. | `fluxy/infra/scripts/init.sh` |
| 2026-12-21 | The interface language is the installation's own locale `en` ("English", dates dd/mm/yyyy); Zammad's `en-us` and all other locales are switched off until the platform is translated. Custom English strings are copied from `en-us`; knowledge base addresses under `/help/en-us` lead to `/help/en`. | `fluxy/infra/scripts/init.sh`, `fluxy/door/door.go`, `fluxy/i18n/fluxy-terms.js` |
| 2026-12-21 | The sign-in page is at `/login` (`/__door/login` leads there). The application's own sign-in screens (`/desktop/login`, `/mobile/login`, `#login`) lead to Google sign-in through the door, on the server and, by a door script in every page, in the browser. | `fluxy/door/door.go`, `fluxy/door/web/static/session-guard.js` |
| 2026-12-21 | Phones always get the mobile interface: the old interface and the new desktop one lead to it, a case keeps its number. | `fluxy/door/door.go` |
| 2026-12-21 | The reply dialog on a phone has no "Done" button; "Save" sends the reply. | `app/frontend/shared/addons/fluxy-live/fluxy-live.weave.mjs` |
| 2026-12-21 | The phone account page has no "Continue to desktop" entry: phones always get the mobile interface. | `app/frontend/shared/addons/fluxy-live/fluxy-live.weave.mjs` |
| 2026-12-21 | Every page, the door's own and the application's, counts views in Umami when the door has its settings. The door adds the script to each page and allows its address in the page's security policy. Page titles and search terms are removed before a view is sent; no cookies. | `fluxy/door/analytics.go`, `fluxy/door/web/static/analytics-filter.js`, `fluxy/infra/door.tf` |
| 2026-12-21 | The new desktop and mobile interfaces re-read what is on screen after every change the person makes and every 15 seconds while the tab is visible, and do not show the "connection lost" notice. Zammad updates these screens live over a channel that needs Redis, which this installation does not run. | `app/frontend/shared/addons/fluxy-live/` (woven into `AppDesktop.vue` and `AppMobile.vue` at build time; the files stay unchanged) |
| 2026-12-22 | In a case, one's own side is on the right and the other side on the left, for the client and for the support team alike, in the desktop, mobile and old interfaces. Zammad always puts the client on the right. | `app/frontend/shared/addons/fluxy-chat/`, `app/assets/javascripts/app/controllers/article_view/zz_fluxy_conversation_side.coffee` |
| 2026-12-22 | An internal note says in words that the client does not see it. The client sees "Fluxy Support" and the time on every answer (Zammad leaves out both) and, while an answer is due, a line that says where it will appear. | `app/frontend/shared/addons/fluxy-chat/fluxy-chat.weave.mjs`, `app/assets/stylesheets/custom/fluxy.css` |
| 2026-12-22 | The agent's "Reply" action covers every client message of a case without an email address, not only those written in the web form. | `app/frontend/shared/entities/ticket-article/action/plugins/fluxyWebReply.ts` |
| 2026-12-22 | Avatars without a picture have white initials on a deep fill of the platform design system in place of Zammad's colours. | the `fluxy.css` of each interface |
| 2026-12-22 | The old interface starts with the same loading screen as the new ones: the flat Fluxy mark, no "Loading…" text. | `fluxy/addons/views/init/index.html.erb`, `fluxy/addons/views/init/_fluxy_loading_mark.html.erb` |
| 2026-12-22 | The navigation of the old interface looks like the sidebar of the new one: field, captions, rows, icons, foot. Its "Reports" entry is hidden, because reports need Elasticsearch, which this installation runs without. | `app/assets/stylesheets/custom/fluxy.css` |
| 2026-12-22 | The sidebar of the new desktop app has a "Dashboard" entry for agents that leads to the dashboard of the old interface. | `app/frontend/shared/addons/fluxy-navigation/fluxy-navigation.weave.mjs` |
| 2026-12-22 | Markdown pasted into a knowledge base answer becomes formatted text. HTML in it stays text; links go to the web, to mail or to this site only; a picture by address becomes a link. | `app/frontend/shared/addons/fluxy-markdown/` |
| 2026-12-22 | A knowledge base answer with a key, a password or a foreign mail address in its title or text is not saved, in any interface and over the API; the author sees what was found and where. | `lib/fluxy/secret_scan.rb`, `config/initializers/fluxy_secret_scan.rb` |
| 2026-12-22 | The waiting request of the old interface (`message_receive`) does not store the session when its user changed in the meantime. Zammad stores it and so undoes the switch to another user. | `config/initializers/fluxy_long_polling_session.rb` |
| 2026-12-22 | The re-reading without Redis covers what is on screen: the case in view, not the other open tabs, never the query that saves a draft, one re-read at a time. Links, macros and other rarely changed lists are re-read after a change, not by the clock. | `app/frontend/shared/addons/fluxy-live/refreshRules.ts` |
| 2026-12-22 | The fields of a case stay in that case. In Zammad, a case whose tab is left before its form has loaded puts its fields into the panel of the case then on screen. | `app/frontend/apps/desktop/addons/fluxy-tabs/useTabBoundLocation.ts` |
| 2026-12-22 | "New case" in the desktop app opens the empty draft that is already there. A draft is listed as "New case" or "Draft: title", not by its channel ("Received call"). | `app/frontend/apps/desktop/addons/fluxy-tabs/` |
| 2026-12-22 | In a case without an email address, the desktop app has one place to answer, under the conversation: "Reply to the client" and the internal note. The form says who reads the text and has its own send button; "Update" and "Discard" are not shown while it is open. The "Reply" action on each message is on phones only. | `app/frontend/apps/desktop/addons/fluxy-reply/`, `app/frontend/shared/entities/ticket-article/action/plugins/fluxyWebReply.ts` |
| 2026-12-22 | The desktop app has no tool for marking message text with colours. Marks made earlier stay. | `app/frontend/apps/desktop/addons/fluxy-reply/fluxy-reply.weave.mjs` |
| 2026-12-23 | Notices ("saved", errors and the like) stand in the bottom right corner, above the action bar, in the desktop app and the old interface. Zammad shows them at the top centre, over the title. Phones keep the top. | the `fluxy.css` of each interface |
| 2026-12-23 | The old interface reads the CSRF token of a response before the response's own handlers run. With long polling Zammad opened the message channel without a token, took the refusal for the end of the session and left the page. | `app/assets/javascripts/app/lib/app_post/zz_fluxy_csrf_token.coffee` |
| 2026-12-29 | The sidebar of the new desktop app collapses and expands by the handle on its edge at every window width. Zammad shows that handle from 1024 px up and, below that, a second button beside the avatar; the second button stays on touch screens, which have no hover. | `app/frontend/apps/desktop/addons/fluxy-sidebar/fluxy-sidebar.weave.mjs` |
| 2026-12-29 | With the setting `door_auth_on_own_domain`, the Google sign-in window opens under this site's own address: the door serves the identity provider's helper pages (`/__/auth/…`) from here. Off by default; Zammad's own sign-in is not shown at all. | `fluxy/door/door.go`, `fluxy/infra/door.tf` |
| 2026-12-29 | With the setting `fluxy_assistant` on, a client who opens the desktop app lands on the assistant (`/ask`), and a client who starts a new case gets the Fluxy form (`/ask/case`). Zammad shows a client the case overview and its own form for a new case. Agents, and everybody while the setting is off, keep Zammad's pages; the overviews and the cases themselves are unchanged for clients too. | `app/frontend/apps/desktop/addons/fluxy-ask/` |
| 2026-12-30 | After sign-in a person returns to the page they were on or asked for, not to the start page. When the door session ends while a page is open, the browser goes to the sign-in page by itself; before, the page stayed open and showed errors about saving and loading until it was reloaded. Zammad itself opens its start page after every sign-in. | `fluxy/door/door.go`, `fluxy/door/web/static/session-guard.js` |

## Files added by Fluxy

Added files do not need a row each. They live in these places:

| Date | Path | Content |
| --- | --- | --- |
| 2026-12-16 | `fluxy/` | Documentation, decisions and hooks of the Fluxy layer. |
| 2026-12-16 | `MODIFICATIONS.md`, `CLAUDE.md`, `GEMINI.md` | This notice and pointers for coding agents. |
| 2026-12-18 | `fluxy/infra/` | Terraform for the hosting and the install and start scripts. |
| 2026-12-18 | `fluxy/door/` | The sign-in door in front of the application. |
| 2026-12-18 | `fluxy/build/` | How the application image is built and released. |
| 2026-12-18 | `app/frontend/apps/desktop/styles/custom/fluxy.css`, `fonts/`, `fluxy-mark.svg`; the same in `app/frontend/apps/mobile/styles/custom/` | The Fluxy skin and its fonts (SIL Open Font License, files included). |
| 2026-12-21 | `app/frontend/shared/entities/ticket-article/action/plugins/fluxyWebReply.ts` and its test | Reply to a client in a web case. |
| 2026-12-21 | `fluxy/addons/views/`, `config/initializers/fluxy_addon_views.rb` | Templates that take the place of Zammad templates at the same path. |
| 2026-12-21 | `app/assets/stylesheets/custom/fluxy.css`, `public/fluxy/fonts/` | Skin of the old interface; the fonts are no longer loaded since the platform design system (kept, not removed). |
| 2026-12-21 | `app/assets/stylesheets/custom_knowledge_base_public/fluxy.css` | Skin of the public knowledge base. |
| 2026-12-21 | `fluxy/i18n/fluxy-terms.js` | Script that writes the Fluxy words into Zammad's custom translations. |
| 2026-12-21 | `app/assets/javascripts/app/controllers/_dashboard/stats/zz_fluxy_waiting_time.coffee` | Repaints the dashboard's waiting-time dial in Fluxy teal. |
| 2026-12-21 | `app/frontend/shared/addons/fluxy-live/` | Re-reading of the screen without Redis, its build-time weave manifest and its test. |
| 2026-12-22 | `app/frontend/apps/desktop/addons/` | Desktop-only layers: tabs and drafts (`fluxy-tabs`), the reply (`fluxy-reply`). |
| 2026-12-29 | `lib/ai/provider/fluxy_project_model.rb`; `app/services/service/ai/feature/fluxy_client_answer.rb` and its two prompts; `app/services/service/fluxy_assistant/`; `app/graphql/gql/mutations/fluxy_assistant/`, `app/graphql/gql/types/fluxy_assistant/`, `app/graphql/gql/types/input/fluxy_assistant/`; `lib/fluxy/assistant_setup.rb`; their specs | The assistant for clients and the Fluxy case form, server side: a model of the installation's own cloud project reached with a platform token, an answer taken from the knowledge base alone and kept in the AI journal, a rating of that answer, a case opened with what the assistant said before as an internal note, and the three GraphQL mutations behind the setting `fluxy_assistant`. The setup adds that setting, three fields of a case (`fluxy_about`, `fluxy_severity`, `fluxy_billing_signal`: three columns in the table of cases) and the model connection; the init job runs it. Not shown anywhere yet. |
| 2026-12-29 | `app/frontend/apps/desktop/pages/fluxy-ask/`, `app/frontend/apps/desktop/addons/fluxy-ask/` | The assistant screen and the Fluxy form for a new case in the desktop app, their three GraphQL documents, the rule for where a client lands with its weave manifest, and their tests. |

## Base updates

| Date | Zammad commit merged into `main` | Zammad version |
| --- | --- | --- |
| 2026-12-16 | `4623fae` (starting point) | 7.3.1 line |
