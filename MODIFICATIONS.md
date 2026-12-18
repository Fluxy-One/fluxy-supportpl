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

## Files added by Fluxy

Added files do not need a row each. They live in these places:

| Date | Path | Content |
| --- | --- | --- |
| 2026-12-16 | `fluxy/` | Documentation, decisions and hooks of the Fluxy layer. |
| 2026-12-16 | `MODIFICATIONS.md`, `CLAUDE.md`, `GEMINI.md` | This notice and pointers for coding agents. |
| 2026-12-18 | `fluxy/infra/` | Terraform for the hosting and the install and start scripts. |

## Base updates

| Date | Zammad commit merged into `main` | Zammad version |
| --- | --- | --- |
| 2026-12-16 | `4623fae` (starting point) | 7.3.1 line |
