# Test report — current development run

| Check | Result |
| --- | --- |
| `npm run check` | Server, graph, provider, fixture DB and browser JavaScript syntax pass |
| `docker compose -f docker-compose.test.yml up --build --abort-on-container-exit --exit-code-from checks` | 14/14 tests pass; exit code 0 |
| Mock HTTP journeys | Registration, login, authorization, dashboard, quote approval, repeat approval rejection, student and travel updates, tuition payment, invoice extraction/payment/reconciliation, document upload/download, assistant history and logout pass |
| Frontend component/DOM tests | Dashboard, eight Agent team cards, and student, business, document and forex navigation/chart rendering pass in jsdom |
| Frontend-to-API smoke test | Registration, assistant, Agent team roster and workflow trail, remittance confirmation, tuition payment, invoice payment/reconciliation, travel, forex chart, notifications, profile and logout pass against the Docker mock API |
| LangGraph and Gemini adapter unit tests | Exact agent execution order for four graph routes, model checks, structured JSON, failures and timeout behavior pass with stubs; no real calls in automated tests |
| `npm audit --audit-level=low` | 0 vulnerabilities reported across 64 packages |
| Gemini model listing | API key authenticated; configured `gemini-3.5-flash-lite` listed |
| Gemini real generation | One workflow summary and one structured JSON response succeeded on `gemini-3.5-flash-lite` |
| Previous `gemini-2.5-flash` configuration | Model listed, but generation returned 404 for this key; local `.env` and example changed to supported model |
| Normal `docker compose up --build -d` | Image previously built; Atlas authentication failure prevented healthy runtime |
| Atlas persistence | Blocked by `bad auth : authentication failed`; no real CRUD claim |
| Browser screenshots/console | Not run: browser-use plugin unavailable in this environment |
| GitHub stable releases | Pending Atlas-backed verification |

The Docker test database is disposable memory and never accesses Atlas. No normal test consumed Gemini quota. The controlled real Gemini checks used only the supplied key and did not print it. No personal data or destructive database operation was used. The normal application remains stopped until credentials are corrected; the mock preview can run separately on port 8001.
