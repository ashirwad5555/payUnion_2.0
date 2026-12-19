# Version history and rollback

The GitHub `main` branch contains the implementation history. Stable `v1.0.0` and `v2.0.0` tags have not been created because Atlas-backed startup and persistence remain unverified with the current URI. Do not treat the development candidate as a stable release.

After verification, create milestone commits and annotated tags without force-pushing or overwriting older tags. Release notes should record the exact tested commit, Docker result, Atlas CRUD result, mock journeys, Gemini status and known limitations.

To inspect a future tag, use `git worktree add ../globalbridge-v1 v1.0.0` or the corresponding V2 tag, then build with `docker compose up --build`. Before returning to a previous version, review collection/index compatibility. This project performs no destructive database migration automatically; retain a database backup when a future schema change requires one.
