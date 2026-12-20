# Version history and rollback

## v1.0.0 — PayUnion core baseline

Tag target: `0c9bb02`. This version has the simplified transfer and invoice journeys, six coordinated agent roles, Docker packaging, and an Atlas-backed API. Its mock suite passed 12/12 checks. The exact commit was rebuilt and passed an isolated Atlas user journey after the credentials were corrected. It does not include the timing guide or installable PWA.

## v2.0.0 — PayUnion mobile PWA and timing guide

This milestone adds simulated transfer timing guidance, the five-step assistant progression, responsive mobile screens, PWA install assets and offline static shell. Its mock Docker suite passed 14/14 checks. The normal Atlas-backed service passed a full temporary user journey and remains available locally. The timing guide still uses illustrative rates; it is not a live market feed or a prediction of the best future rate.

## Rollback

Inspect a release without changing the current checkout using `git worktree add ../payunion-v1 v1.0.0` or `git worktree add ../payunion-v2 v2.0.0`. Build with Docker Compose from that worktree. Review database and index compatibility before switching versions. Tags and GitHub releases are immutable; do not force-push or move them.
