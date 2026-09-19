#!/usr/bin/env bash
#
# One-off repository setup. Needs ADMIN on the repository, so it is the owner
# (Jefferson) who runs it, not a team member with write access.
#
#   bash .github/setup/branch-protection.sh
#
# What it does:
#   - makes `development` the default branch, so new pull requests target it
#   - protects `main` and `development`: pull request required, one approval,
#     every CI check required, linear history, no force push, no deletion
#
# Re-running it is safe: every call is a full PUT of the desired state.
set -euo pipefail

REPO="${TROCAS_REPO:-jeffpcr-org/Trocas}"

command -v gh >/dev/null || {
  echo "GitHub CLI (gh) is not installed: https://cli.github.com" >&2
  exit 1
}

# Fail early and with a useful message rather than halfway through.
if [ "$(gh api "repos/$REPO" --jq '.permissions.admin')" != "true" ]; then
  echo "You do not have admin on $REPO. Ask the repository owner to run this script." >&2
  exit 1
fi

echo "==> Ensuring the development branch exists on the remote"
if ! gh api "repos/$REPO/branches/development" >/dev/null 2>&1; then
  echo "Branch 'development' does not exist yet. Push it first:" >&2
  echo "  git push -u origin development" >&2
  exit 1
fi

echo "==> Setting development as the default branch"
gh api -X PATCH "repos/$REPO" --field default_branch=development >/dev/null

# Check names must match the `name:` of each job in the workflows, because that
# is what GitHub reports as the check run name.
protect() {
  local branch="$1"
  local approvals="$2"

  echo "==> Protecting $branch (approvals: $approvals)"
  gh api -X PUT "repos/$REPO/branches/$branch/protection" \
    --input - >/dev/null <<JSON
{
  "required_status_checks": {
    "strict": true,
    "contexts": [
      "Repository hygiene",
      "Format, lint and types",
      "Dependency advisories",
      "Tests",
      "Build",
      "Gitflow rules"
    ]
  },
  "enforce_admins": false,
  "required_pull_request_reviews": {
    "required_approving_review_count": $approvals,
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": false,
    "require_last_push_approval": false
  },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "block_creations": false,
  "required_conversation_resolution": true,
  "lock_branch": false,
  "allow_fork_syncing": false
}
JSON
}

# `main` is the release branch: the same one approval, but nothing may be forced
# onto it and its history stays linear so a release is one readable commit.
protect main 1
protect development 1

echo
echo "Done. Verify in the web interface:"
echo "  https://github.com/$REPO/settings/branches"
