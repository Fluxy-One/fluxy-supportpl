# Working in a public repository

This repository is public from its first commit. Git history cannot be recalled:
what was pushed once stays readable even after it is removed from the files.

## Never commit

| What | Instead |
| --- | --- |
| Passwords, tokens, keys, certificates, session cookies | A secret manager. The code reads the secret by name. |
| Cloud project identifiers, bucket names, service account addresses, internal host names | Variables. Real values live outside the repository. |
| `terraform.tfvars`, Terraform state, saved plans | Ignored by `fluxy/.gitignore`. |
| Names, emails and phone numbers of staff or clients | A role: owner, operator, client. |
| Client data in any form: tickets, emails, screenshots, logs | Synthetic examples. |
| Identifiers of internal trackers and paths of internal knowledge bases | A plain sentence saying what was decided. |
| Operator commands with real resource names | Commands with variables here, the filled version in a private place. |
| Unfixed vulnerabilities and the word "security fix" on a commit | A private report, then a neutral commit message. |

## Before every push

1. Read your own diff as a stranger would: `git diff upstream-stable...HEAD -- fluxy/ MODIFICATIONS.md README.md`.
2. Run the hooks from `fluxy/ci/hooks/`. They catch AI attribution lines and the most common internal identifiers.
3. A secret that reached the remote is rotated first and removed second. Removal alone does not help.

## Author identity

Name and email of a commit author are public. Use the identity agreed for this repository, not a personal one.

## Issues and pull requests from outside

A defect in Zammad itself belongs in the Zammad project. This repository accepts reports about what Fluxy added or changed.

Issues, Wiki and Projects are switched off here. Tasks live in the team's own tracker and nowhere else.
Documentation lives in this repository. Reports reach the team through the contact in the README.
