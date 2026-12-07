# ArtVault — Git Conventions

> MANDATORY SOURCE-CONTROL RULES
>
> These conventions protect reviewability and project history. Follow any more specific
> conventions already established in the repository.

## 1. General rules

- Inspect the current branch and working tree before making changes.
- Do not overwrite or discard existing user changes.
- Do not assume every uncommitted change belongs to the current task.
- Keep changes focused on the requested task.
- Do not mix unrelated refactors, formatting changes, and feature work.
- Do not commit secrets, credentials, private keys, environment files, or user data.
- Do not commit generated files unless the repository explicitly tracks them.

## 2. Branching

Follow the repository's existing branching strategy if one exists.

If no strategy exists, use descriptive branch names such as:

- `feature/artwork-registration`
- `feature/ownership-transfer`
- `fix/duplicate-flag-review`
- `fix/private-file-access`
- `chore/prisma-indexes`
- `docs/agent-rules`

Do not create or rename protected branches.

Do not assume that a branch may be merged without the project's required review process.

## 3. Commit messages

If the repository has no existing commit-message standard, use this format:

`type(scope): short imperative description`

Suggested types:
- `feat`
- `fix`
- `refactor`
- `test`
- `docs`
- `chore`
- `perf`
- `build`
- `ci`

Examples:

- `feat(artworks): add artist artwork registration`
- `fix(ownership): require both transfer approvals`
- `test(ai): cover duplicate flag review outcomes`
- `docs(rules): add database schema conventions`

Keep the subject concise and describe the actual change.

Do not claim that a feature is complete in a commit message if it is only partially implemented.

## 4. Commit scope

Each commit should represent a coherent, reviewable unit.

- Keep unrelated changes out of the commit.
- Include tests relevant to the change.
- Include required Prisma migrations.
- Include documentation updates when behaviour or setup changes.
- Do not hide a schema change inside an unrelated refactor.
- Do not commit temporary debugging code.

A database migration should be independently understandable from its commit history.

## 5. Before committing

Review:

1. `git status`.
2. The complete diff.
3. Newly created and deleted files.
4. Environment and secret files.
5. Prisma schema and migration changes.
6. Tests and configuration changes.
7. Accidental generated output.

Run relevant lint, type-check, tests, and build commands where available.

Do not claim checks passed unless they were executed successfully.

## 6. Protected and destructive operations

Never perform any of the following without explicit authorization:

- Force-push.
- Rewrite shared branch history.
- Delete a remote branch.
- Delete a protected branch.
- Reset or discard another contributor's work.
- Run destructive cleanup against a shared or production environment.
- Merge or deploy to production.
- Remove migrations that may already have been applied.

Do not use destructive Git commands as a shortcut for resolving conflicts.

If a conflict involves work that may belong to another contributor, stop and ask.

## 7. Pull requests and review

When creating a pull request is part of the authorized task, include:

- Purpose of the change.
- Relevant PRD requirement IDs.
- Important implementation decisions.
- Database migration impact.
- Security and permission impact.
- Tests executed.
- Known limitations.
- Any unresolved assumptions.

Call out changes affecting:
- Ownership history.
- Artwork immutability.
- Role permissions.
- File access.
- AI review outcomes.
- Payment amounts or payment state.

Do not conceal known failures or incomplete acceptance criteria.

## 8. Release and deployment

A commit is not authorization to deploy.

Do not deploy, release, or change production configuration unless explicitly instructed.

Before an authorized release, verify:
- Required checks pass.
- Migrations have been reviewed.
- Secrets are configured securely.
- Environment-specific settings are correct.
- Rollback or recovery considerations are understood.

## 9. Uncertainty

If the repository's Git conventions conflict with this file, follow the established repository convention unless it creates a security or data-loss risk.

Ask before taking an irreversible action or changing shared history.