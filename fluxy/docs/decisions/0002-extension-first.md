# 0002. Extend Zammad, do not rewrite it

- Status: proposed, waiting for the owner
- Date: 2026-12-16

## Context

The first version is built on Zammad and grows afterwards only by adding layers.
Zammad shipped four minor releases in 2026 plus security releases. Every edited core file
is a possible conflict at each of them.

Zammad offers extension points that leave core files untouched:

| Need | Extension point |
| --- | --- |
| Behaviour on ticket events | triggers, schedulers, macros, core workflows, webhooks |
| Integration with other systems | REST and GraphQL API, the built-in MCP server |
| Back-end additions | packages (`.szpm` / `.zpm`) |
| Changes to the new Vue interface | the front-end add-on layer: a build-time rewrite of a component's source, driven by a manifest next to the add-on. The core component stays byte-for-byte unchanged on disk |
| Changes to the old interface | its `_plugin` folder |

## Proposal

1. Fluxy code lives in `fluxy/`. Add-ons live in `fluxy/addons/`.
2. The order of options in [AGENTS.md](../../AGENTS.md), section 2, is binding.
3. The interface is restyled in the new Vue desktop through the add-on layer and design tokens.
   The admin interface still runs on the old stack and gets logo, colours and fonts only.
4. A core file is edited only with the owner's approval, and the edit is listed in `MODIFICATIONS.md`.

## Not verified yet

- How far the add-on layer carries a full restyle. Zammad's own note says a missed anchor fails the whole build.
- Whether the client-facing screens are complete in the new desktop in 7.3.1. It was labelled beta in 7.2.
- Packages are described by Zammad as unsupported in container installs; here they would be built into the image.
