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

## Changed behaviour without a changed file

| Date | Behaviour | Where it is set |
| --- | --- | --- |
| 2026-12-18 | Zammad runs in its safe mode, without Redis. Live updates over GraphQL subscriptions are off. | `fluxy/infra/run.tf`, `fluxy/docs/decisions/0003-hosting.md` |
| 2026-12-18 | The setting `auto_shutdown` is off. | `fluxy/infra/scripts/init.sh` |
| 2026-12-18 | Lookups at third-party services are off: `geo_ip_backend`, `geo_location_backend`, `geo_calendar_backend`, `image_backend`. | `fluxy/infra/scripts/init.sh` |
| 2026-12-18 | The new desktop app and the mobile app use Fluxy colors and fonts, and the Fluxy mark in place of the Zammad logo. | `app/frontend/apps/desktop/styles/custom/`, `app/frontend/apps/mobile/styles/custom/` (build-time skin folders) |
| 2026-12-18 | After sign-in, users land in the new desktop app (`/desktop/`) instead of the old interface; the old one stays at `/`. | `fluxy/door/door.go` |
| 2026-12-21 | After sign-in, and when a signed-in person opens the bare address, phones land in the mobile app (`/mobile/`) and other devices in the new desktop app (`/desktop/`). The old interface at `/` is reached by a link from inside the site or with a query, such as `/?admin`. | `fluxy/door/door.go` |
| 2026-12-18 | Users who sign in through the door do not see the "New desktop BETA UI" notice: the door marks it as read in the browser. | `fluxy/door/web/static/login.js` |
| 2026-12-18 | The application runs from an image built from this repository instead of the upstream image. | `fluxy/build/`, `fluxy/infra/registry.tf` |
| 2026-12-21 | Signing out in the new desktop or mobile interface ends the door session too and lands on the door's signed-out page, not on the application's own sign-in page. | `fluxy/door/door.go` |
| 2026-12-21 | The browser and home-screen icons of every page (`/favicon.ico`, `/apple-touch-icon.png`, the mobile app icons) are the Fluxy icons served by the door, not the Zammad files. | `fluxy/door/door.go`, `fluxy/door/web/static/icons/` |
| 2026-12-21 | Device logging is off: the permission `user_preferences.device` is inactive. No device list in the profile, no mail about a sign-in from a new device or country. | `fluxy/infra/scripts/init.sh` |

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

## Base updates

| Date | Zammad commit merged into `main` | Zammad version |
| --- | --- | --- |
| 2026-12-16 | `4623fae` (starting point) | 7.3.1 line |
