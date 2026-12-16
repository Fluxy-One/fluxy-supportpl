# Taking an update from Zammad

Zammad publishes a minor release roughly every three months and security releases in between.
Security releases are taken first, ahead of other work.

## Remotes and branches

| Name | Points to | Rule |
| --- | --- | --- |
| `origin` | this repository | |
| `upstream` | `https://github.com/zammad/zammad` | fetch only; the push address is disabled |
| `upstream-stable` | copy of `upstream/stable` | moved only by fast-forward |
| `main` | Fluxy Support | receives Zammad updates by merge, through a pull request |

One-time setup in a fresh clone:

```
git remote add upstream https://github.com/zammad/zammad
git remote set-url --push upstream DISABLED
```

## Steps

```
git fetch upstream stable
git switch upstream-stable
git merge --ff-only upstream/stable
git switch -c update/zammad-$(git rev-parse --short upstream-stable) main
git merge --no-ff upstream-stable
```

Then, in the same branch:

1. Resolve conflicts. A conflict is possible only in files listed under "Changes to Zammad files" in `MODIFICATIONS.md`.
   A conflict anywhere else means a core file was changed without a row there: stop and report it.
2. Read `BREAKING_CHANGES.md` and `CHANGELOG.md` for the merged range.
3. Add a row to "Base updates" in `MODIFICATIONS.md` and correct the base commit in `README.md`.
4. Open a pull request. Its description lists the Zammad version, the conflicts and how each was resolved.

## Rules

- `main` is never rebased onto Zammad. Public history is not rewritten.
- `upstream-stable` never receives a commit made here. If `--ff-only` fails, the branch was damaged: stop and report it.
- Zammad tags are not pushed to `origin`. Release tags of this repository use their own names.
- Database migrations arrive with an update. An update is rolled out to a candidate first and gets users only after its checks pass.
