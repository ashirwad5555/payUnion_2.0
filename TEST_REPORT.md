# Test report

| Check | Result |
| --- | --- |
| `npm run check` | Server and browser syntax pass |
| `npm test` | Unit and DOM checks pass; API smoke checks require the Docker service |
| Docker mock suite | 14/14 pass, exit code 0; includes timing advice, PWA assets, assistant progression, API and frontend to API smoke journeys |
| Mobile browser | At 390 px, home, transfer, active five-step workflow, and final result fit without horizontal page overflow |
| PWA browser | Manifest has no errors; service worker controls the page; the static shell opens on a normal offline reload; API responses remain uncached |
| Atlas persistence | Corrected URI passed connect, write, read, and cleanup in the isolated test database |
| Atlas-backed app | Normal Docker health reports `atlas`; temporary registration, login, timing, five-agent analysis, mock transfer, invoice, document and logout journeys passed; test records were removed |
| Real Gemini generation | Previously verified with the configured model; automated tests use stubs |

The Docker test database is disposable memory. Atlas persistence was separately checked with the corrected private URI. No real funds moved and normal automated tests did not call Gemini.
