# Test report — 20 December 2026

| Check | Result |
| --- | --- |
| `npm test` | 5/5 deterministic logic tests passed; no Gemini calls |
| `npm run check` | Server and browser JavaScript syntax passed |
| `npm audit` after MongoDB 7.10.1 upgrade | 0 vulnerabilities reported |
| Atlas connection | Failed: `bad auth : authentication failed` |
| `docker compose up --build -d` | Image built successfully; container started then restarted because Atlas rejected authentication |
| API integration and persistence | Blocked by Atlas authentication |
| Browser visual and component tests | Not run |
| Real Gemini integration | Not run; conserved quota while mock and DB gates remain incomplete |

The Atlas URI was not printed in logs. No destructive database operation was run. The tests cover deterministic quotes, risk flags, student and travel arithmetic, and intent routing. They do not establish that the HTTP APIs, persistence, or full user journeys work.

After inspecting logs, `docker compose down` stopped the restarting service. The named volume was preserved. The local site and health endpoint are not available until Atlas authentication succeeds.
