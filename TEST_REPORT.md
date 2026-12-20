# Test report

| Check | Result |
| --- | --- |
| `npm run check` | Server and browser syntax pass |
| `npm test` | Unit and DOM checks pass; API smoke checks require the Docker service |
| Docker mock suite | 12/12 pass, exit code 0; includes API and frontend to API smoke journeys |
| Atlas persistence | Blocked by the current URI's `bad auth` response |
| Real Gemini generation | Previously verified with the configured model; automated tests use stubs |

The Docker test database is disposable memory. It does not establish Atlas persistence.
