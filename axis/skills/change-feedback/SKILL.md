---
name: change-feedback
argument-hint: "[maintainability|architecture|open-source|security]"
description: >
  Sigrid's verdict on local changes before committing or pushing, checked locally without
  publishing anything to Sigrid. Covers maintainability, open-source health, security, and
  architecture (findings introduced or resolved). For every new dependency in the diff, use
  /architecture-drift. Use for "run Sigrid on my changes", "check this before I push",
  "sigrid ci", "is this new dependency safe".
---

# Change feedback

## Which models

Take the models from `$ARGUMENTS` or the request; phrasing is flexible ("for security problems").
With none named, run all four.

Customer, system, and baseline branch come from `.sigrid/profile.md` at the repository root, or
from the request. Missing: ask, suggest `/setup`, and write the answer back to the profile.

## How

One Sigrid CI run covering all requested models; follow `references/sigrid-ci.md`.
`<SKILL_DIR>` there is this skill's directory. Report per model.
