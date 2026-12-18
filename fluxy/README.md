# The Fluxy layer

Everything Fluxy adds to Zammad lives in this folder. A path here never exists in Zammad,
so an update from Zammad cannot conflict with it.

| Path | Content | State |
| --- | --- | --- |
| `AGENTS.md` | Rules for coding agents and people working in this repository | in force |
| `docs/public-repository.md` | What may and may not appear in a public repository | in force |
| `docs/upstream-sync.md` | How an update from Zammad is taken | in force |
| `docs/decisions/` | Decisions, one file each, with status | see each file |
| `ci/hooks/` | Local git hooks | in force |
| `infra/` | Infrastructure as code | in force |
| `door/` | Sign-in door in front of the application | in force; see `docs/decisions/0004-door.md` |
| `addons/` | Zammad packages and front-end add-ons made by Fluxy | not started |

## Words used here

| Word | Meaning |
| --- | --- |
| case | One client matter from first contact to closure, with its full record. Clients and auditors see this word. |
| ticket | The Zammad object that stores a case. An engineering word. |
| article | One message or note inside a ticket. A Zammad word. |
| upstream | The Zammad repository. |
| core file | Any file that exists in Zammad. |
| layer | Anything Fluxy builds around or on top of Zammad without changing core files. |
