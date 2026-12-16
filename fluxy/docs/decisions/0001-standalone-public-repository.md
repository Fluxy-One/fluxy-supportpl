# 0001. A standalone public repository with a mirror branch

- Status: accepted
- Date: 2026-12-16
- Decided by: the owner

## Decision

Fluxy Support lives in its own public repository, not in a GitHub fork of Zammad.
The Zammad history is imported in full. The branch `upstream-stable` mirrors Zammad `stable`;
the branch `main` carries the Fluxy changes. The repository is public from its first commit,
and every process is set up for that.

## Why

- The AGPL asks for the source of the modified version to be offered to its users. A public repository does that; a GitHub fork is not required.
- A GitHub fork opens pull requests against the parent by default. An unattended coding agent could publish into Zammad by mistake.
- Full shared history keeps updates from Zammad an ordinary merge.

## Consequences

- No "Sync fork" button. Updates follow [upstream-sync.md](../upstream-sync.md).
- The origin is stated in `README.md` and `MODIFICATIONS.md` instead of a fork badge.
- Internal material is kept out by rule and by hooks, see [public-repository.md](../public-repository.md).
