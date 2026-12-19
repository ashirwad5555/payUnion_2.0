# Version history

No stable version has been released yet. `v1.0.0` and `v2.0.0` are reserved for verified milestones, not used for incomplete code. See PROJECT_STATUS.md and TEST_REPORT.md.

Once tags exist, use `git checkout v1.0.0` or `git checkout v2.0.0` in a separate worktree to inspect a release. Rebuild with `docker compose up --build`. Database schema compatibility must be reviewed before any rollback; this project does not run destructive migrations automatically.
