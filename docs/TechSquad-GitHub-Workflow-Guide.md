# TechSquad GitHub Workflow Guide

**Project:** StockFlow — STN 7.0  
**Applies to:** All team members

## 1. Branch Strategy

Use a simple, group-based branching model:

| Branch        | Purpose                             |
| ------------- | ----------------------------------- |
| `main`        | Stable, approved code               |
| `development` | Integration branch for ongoing work |
| `feature/*`   | A related group of features/tasks   |
| `fix/*`       | Bug fixes                           |
| `hotfix/*`    | Urgent fixes to stable code         |

Do not create a permanent branch for every page or small task. Group related work into one feature branch.

**Examples**

```text
feature/frontend-foundation
feature/frontend-authentication
feature/frontend-product-management
feature/backend-inventory
feature/order-management
fix/inventory-stock-calculation
hotfix/payment-verification
```

Use lowercase kebab-case. Keep branch names short and meaningful.

## 2. Working as a Group

When several developers work on the same feature:

- Create one feature-group branch from `development`.
- If developers need independent work, create temporary `task/*` branches from that feature branch.
- Open PRs from task branches into the feature-group branch.
- Review and test the combined feature.
- Open one PR from the feature-group branch into `development`.
- Delete merged temporary branches.

Example:

```text
development
  └── feature/frontend-product-management
        ├── task/product-list
        ├── task/product-form
        └── task/product-details
```

For a small task handled by one developer, work directly on the relevant feature branch; do not create an unnecessary task branch.

## 3. Standard Workflow

1. Create or select a GitHub Issue with clear scope and acceptance criteria.
2. Start from the latest `development` branch.
3. Create or switch to the appropriate feature/fix branch.
4. Make focused changes and run relevant tests.
5. Review your own changes before committing.
6. Push your branch and open a PR to the correct target branch.
7. Address review feedback and ensure required checks pass.
8. Merge after approval; delete the merged temporary branch.

Example:

```bash
git switch development
git pull origin development
git switch -c feature/frontend-product-management

# Make changes and run relevant checks
git add .
git commit -m "feat: add product management interface"
git push -u origin feature/frontend-product-management
```

## 4. Commit Messages

Use **Conventional Commits**:

**Format:** `<type>: <short description>`

| Type       | Use                       |
| ---------- | ------------------------- |
| `feat`     | New functionality         |
| `fix`      | Bug fix                   |
| `docs`     | Documentation             |
| `refactor` | Code restructuring        |
| `test`     | Tests                     |
| `chore`    | Maintenance/configuration |
| `ci`       | CI changes                |
| `perf`     | Performance improvement   |

Examples:

```text
feat: add product management interface
fix: prevent negative stock adjustments
docs: update GitHub workflow guide
refactor: simplify order service
test: cover payment verification
chore: update dependencies
```

Keep messages specific and concise. Avoid `update`, `changes`, `work`, or `final`.

## 5. Pull Request Rules

Every PR must:

- Target the correct branch: task → feature branch; feature branch → `development`; release → `main`.
- Link the relevant Issue (e.g. `Closes #12` when the PR completes it).
- Explain what changed and why.
- List relevant tests/checks and known limitations.
- Include screenshots for UI changes where useful.
- Receive at least one approval from another team member.
- Have required checks pass and review conversations resolved.

Do not merge your own PR unless the Team Leader has explicitly approved an exception.

## 6. Release and Merge Rules

- Merge completed and tested feature work into `development` through PRs.
- Keep `main` stable; merge into it only after integration testing and team approval.
- Do not commit directly to `main` or `development`.
- Do not force-push shared branches or rewrite shared history.
- Delete merged feature/task branches when they are no longer needed.

## 7. Security and Repository Hygiene

- Never commit passwords, API keys, tokens, private keys, `.env` files, or personal data.
- Use environment variables; keep `.env.example` limited to variable names and safe placeholders.
- Do not commit `node_modules`, build output, logs, or local-only files.
- Check `git status` and `git diff` before committing.
- If a secret is exposed, revoke/rotate it immediately and notify the team. A later deletion commit is not enough.

## 8. Issue and Definition of Done

Each Issue should have a clear title, scope, expected outcome, and acceptance criteria.

A task is done only when:

- Acceptance criteria are met.
- Relevant tests/checks pass.
- The PR is reviewed, approved, and merged into its target branch.
- The Issue is updated or closed.

## Team Agreement

All TechSquad members must follow this workflow. Agree with the Team Leader before making an exception and record the reason in the relevant Issue or PR.

**References:** [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow) · [GitHub Pull Requests](https://docs.github.com/en/pull-requests) · [Conventional Commits](https://www.conventionalcommits.org/) · [GitHub Security](https://docs.github.com/en/code-security/getting-started).
