# Local git hooks

| Hook | What it stops |
| --- | --- |
| `commit-msg` | AI attribution lines, tracker identifiers and cloud project identifiers in a commit message |
| `pre-commit` | Cloud project identifiers, service account addresses, direct service addresses, unexpected email addresses, keys and Terraform state in lines added to Fluxy files |

## Install

Run once in a clone, from the repository root:

```
git config core.hooksPath fluxy/ci/hooks
```

Zammad keeps its own hooks in `.git-hooks` for its own workflow. This repository uses the ones here.

## Private patterns

Names of internal systems are themselves internal, so they are not listed in this repository.
Put them, one regular expression per line, into `.git/fluxy-private-patterns` of your clone.
Both hooks read that file when it exists.

## Limits

The hooks run on the machine of whoever commits and can be skipped with `--no-verify`.
They catch slips, not intent. The rule itself is in [../../docs/public-repository.md](../../docs/public-repository.md).
