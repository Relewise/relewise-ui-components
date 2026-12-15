---
name: upgrade-dependencies
description: Inventory or upgrade npm dependencies in relewise-ui-components. Use for dependency audits, refreshes and upgrade PRs. Explicit upgrades include validation and shared Trello delivery by default.
---

# Upgrade Dependencies

## Goal
Upgrade direct npm dependencies to latest stable versions for this repository.

## Upgrade scope and delivery

An explicit upgrade invocation authorizes Trello, commit, push and PR creation by default. Never publish packages, merge or deploy. Respect narrower requests.

Choose one path. These scope rules override later Git and delivery instructions.

- Inventory or audit only: run read-only checks and stop before Git changes or external writes.
- Local only: inspect local status and diff, preserve unrelated work and stop on overlapping edits. Skip Git preflight, branch changes, remote Git operations, card requirements, both handoffs and delivery. Use read-only discovery, apply eligible changes locally, run repository validation, report and stop.
- Full delivery: before fresh preflight, inspect local status, branch and diff. Use the global skill for read-only card lookup. Check the task context, existing branches, cards and PRs for a matching unfinished run. This lookup must not create anything. If matched, use Resume. Otherwise use New full delivery.

### Resume: existing full delivery

For a card without an existing branch or implementation, follow New full delivery with that card. Otherwise verify the task, branch, diff and card. Preserve their identifiers and any in-scope edits. Use the existing worktree on the task branch or switch safely to it from a clean checkout. Stop if unrelated work makes this unsafe, the match is ambiguous or the branch cannot be verified. Confirm `git branch --show-current` matches the task branch before continuing. Skip new-run preflight, discovery and branch creation. Continue at the first unfinished step, including validation and delivery even if the updated branch now looks current.

### Read-only discovery

Apply all exclusions, range rules and compatibility policies below before deciding what qualifies. Keep reports outside the checkout. Do not edit manifests or lockfiles during discovery.

- npm: inspect each in-scope manifest and lockfile. Compare direct registry dependencies with stable releases using `npm view <package> versions --json` without installing. If using `npm outdated --json`, exit 1 can indicate outdated packages. Check the JSON and errors before interpreting it. Defer all installs and lockfile regeneration until implementation.

### New full delivery only

1. Apply repository preflight. When a card is supplied, invoke **Start work** in the global `$deliver-pr-with-trello` skill with that card before discovery.
2. Run read-only discovery. Stop and report incomplete results on failure. If no updates qualify, record the result on any supplied card and stop without creating a card, branch or PR.
3. For eligible changes, inspect local and remote branches and all PRs including closed ones. If no card was supplied, invoke **Start work** with that context. This phase must search for matching cards and reuse a confirmed match before considering creation. If an unfinished run is identified, leave this procedure immediately and follow Resume instead of step 4. For a new run, resolve the sequence across all three sources before creating a card. Exclude the supplied or reused task card itself from collision checks. Require a card before implementation and for every PR.
4. Create the selected branch before editing. Apply the repository upgrade rules and validation below.

With the local start date, use `chore/upgrade-dependencies-yyyyMMdd`, PR title `chore: upgrade dependencies (yyyy-MM-dd)` and new card title `Upgrade dependencies (yyyy-MM-dd)` with the shared routing prefix. For another independent run that day use the next unused sequence across branches, PRs and cards, e.g. branch ending `-2` and both titles ending `(2026-12-15 #2)`. Never overwrite an existing branch.

### Full delivery only

After validation, review the diff. Pass only intended dependency and compatibility changes to **Deliver work** in `$deliver-pr-with-trello`, targeting `main`. Supply versions before and after, fixes, deferrals with reasons and validation results for the card and PR. Let the global skill own delivery and review. Report the branch, card and PR links when created.

If the global skill is unavailable, stop before the first required lookup or handoff. Ask the user to sync the shared OneDrive folder `Development/Codex/.agents/skills/deliver-pr-with-trello` and expose it globally. On Windows, a directory junction at `$CODEX_HOME/skills/deliver-pr-with-trello` (default `~/.codex/skills/deliver-pr-with-trello`) can point to their local synced skill folder containing `SKILL.md`. Reload skills and resume. Never bypass the handoff.

## Preflight Git Safety
Run commands from repository root.

1. Require a strict clean worktree:
```powershell
git status --porcelain
```
Abort when any output exists.

2. Ensure `origin` exists:
```powershell
git remote get-url origin
```
Abort on failure.

3. Fetch refs:
```powershell
git fetch origin --prune
```
Abort on failure.

4. Switch to `main`:
```powershell
git switch main
```
Abort if switch is not safe.

5. Fast-forward local `main`:
```powershell
git pull --ff-only origin main
```
Abort if not fast-forward or if pull fails.

Do not continue when any preflight step fails.

## Version Range Preservation Rules
Preserve existing version-range declarations when upgrading dependencies.

- npm: If the current declaration uses comparator-range syntax (for example `>=1.1.6 <2.0.0`), keep it unchanged and do not rewrite it to caret/tilde/exact forms.
- Skip upgrade commands for dependencies already declared as ranges under the rules above.
- You may still report recommended minimum-version bumps when vulnerabilities or critical fixes are identified.


## Discover npm Manifests
Discover all `package.json` files, excluding `node_modules`.

Preferred command:
```powershell
if (Get-Command rg -ErrorAction SilentlyContinue) {
    rg --files -g "**/package.json" -g "!**/node_modules/**"
} else {
    Get-ChildItem -Recurse -Filter package.json | Where-Object { $_.FullName -notmatch '\\node_modules\\' } | ForEach-Object { $_.FullName }
}
```

Treat each discovered manifest directory as an upgrade target.

## npm Upgrade Workflow
For each discovered manifest directory:

1. Install dependencies:
```powershell
npm install
```

2. Upgrade direct `dependencies` and `devDependencies` to latest stable:
```powershell
$packageJson = Get-Content -Raw .\package.json | ConvertFrom-Json
$allPackages = @()
if ($packageJson.dependencies) { $allPackages += $packageJson.dependencies.PSObject.Properties.Name }
if ($packageJson.devDependencies) { $allPackages += $packageJson.devDependencies.PSObject.Properties.Name }
$allPackages = $allPackages | Sort-Object -Unique

foreach ($pkg in $allPackages) {
    Write-Host "Updating npm package $pkg to latest stable"
    npm install "$pkg@latest"
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to update npm package $pkg."
    }
}
```

3. Report remaining outdated packages:
```powershell
npm outdated
```

Notes:
- Upgrade only direct `dependencies` and `devDependencies` by default.
- Do not auto-upgrade `peerDependencies` unless explicitly requested.
- Keep lockfile updates generated by npm commands.
- Ignore root `package-lock.json` if no root `package.json` exists.

Before running `npm install "$pkg@latest"` for each package, inspect the current declaration in `dependencies` or `devDependencies`:
- If the current declaration uses comparator-range syntax (for example `>=1.1.6 <2.0.0`), skip that package and keep the declaration unchanged.
- Do not rewrite comparator ranges to caret, tilde, or exact-version declarations.
- Record skipped ranged npm packages and any recommended minimum-version bumps in both PR summary and final output.

## Resolve Upgrade Fallout
Fix compatibility issues directly caused by dependency upgrades:
- API or signature changes
- type errors
- build/test failures
- lint failures

Pause and ask for collaborative direction when fixes become extensive, such as broad refactors or product behavior changes.

## Validation (Required)
Run validation in `packages/web-components` and treat failures as blocking unless user accepts a known failure.

1. Build:
```powershell
npm run build
```

2. Type definitions:
```powershell
npm run build:types
```

3. Ensure Playwright browsers are available when required:
```powershell
npx playwright install --with-deps
```

4. Tests:
```powershell
npm run test
```

## Repository PR content

Include these details below the card link. Replace placeholders with actual results.

### Summary
- <short summary of upgraded dependencies and compatibility fixes>
- <skipped ranged dependencies kept unchanged, plus recommended minimum-version bumps (if any)>

### Validation
- `npm run build` (in `packages/web-components`): <result>
- `npm run build:types` (in `packages/web-components`): <result>
- `npm run test` (in `packages/web-components`): <result>

### Notes
- <known issues or env limitations>

## Output Expectations
Provide a final summary with:
- upgraded npm packages grouped by manifest path
- compatibility fixes applied
- results for each validation command
- skipped ranged dependencies kept unchanged, with recommended minimum-version bumps when applicable.
