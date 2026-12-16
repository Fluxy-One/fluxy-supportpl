# Fluxy Support

Customer support system of Fluxy. A client submits a case, gets a solution and can follow every step that led to it.

> **Status: preparation.** Nothing is deployed from this repository yet.

## Origin and license

Fluxy Support is a modified version of [Zammad](https://github.com/zammad/zammad).
It is based on the Zammad `stable` branch, release line 7.3.1, upstream commit `4623fae`.
Modifications by SIA Fluxy One started on 16 December 2026 and are listed in
[MODIFICATIONS.md](MODIFICATIONS.md).

Licensed under the GNU Affero General Public License v3.0, see [LICENSE](LICENSE).
Third-party components: [LICENSE-3RD-PARTY.txt](LICENSE-3RD-PARTY.txt) and
[LICENSE-ICONS-3RD-PARTY.json](LICENSE-ICONS-3RD-PARTY.json).

This project is not affiliated with or endorsed by the Zammad Foundation or Zammad GmbH.
"Zammad" is a trademark of the Zammad Foundation.
The original Zammad README is kept unchanged as [README.zammad.md](README.zammad.md).

## How the repository is organised

| Path | What it is |
| --- | --- |
| `fluxy/` | Everything added by Fluxy: documentation, decisions, hooks. Infrastructure code and add-ons will live here too. |
| `MODIFICATIONS.md` | Every change made to a Zammad file, with its date. |
| everything else | Zammad, kept as close to upstream as possible. |

Branches:

| Branch | Rule |
| --- | --- |
| `upstream-stable` | Exact copy of the Zammad `stable` branch. Nobody commits to it. |
| `main` | Fluxy Support. Changes arrive only through pull requests. |

## Rules in one screen

1. Zammad files stay unchanged wherever an extension point exists: a setting, a trigger, a webhook,
   the API, a package or the front-end add-on layer. See [fluxy/AGENTS.md](fluxy/AGENTS.md).
2. A change to a Zammad file needs a line in [MODIFICATIONS.md](MODIFICATIONS.md) in the same pull request.
3. This repository is public. No secrets, no internal identifiers, no personal data.
   See [fluxy/docs/public-repository.md](fluxy/docs/public-repository.md).
4. Updates from Zammad are merged, never rebased. See [fluxy/docs/upstream-sync.md](fluxy/docs/upstream-sync.md).

## Documentation

- [fluxy/README.md](fluxy/README.md): map of the Fluxy layer.
- [fluxy/docs/decisions/](fluxy/docs/decisions/): decisions and their status.
- Zammad documentation: <https://docs.zammad.org>, developer manual in [doc/developer_manual](doc/developer_manual/index.md).

## Security

A vulnerability in Zammad itself is reported to Zammad, see [SECURITY.md](SECURITY.md).
A vulnerability in what Fluxy added or changed is reported to <info@fluxy.one>.
Please do not open a public issue for either.

© 2026 SIA Fluxy One for the Fluxy additions. Zammad © Zammad Foundation.
