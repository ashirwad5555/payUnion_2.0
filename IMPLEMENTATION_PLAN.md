# Implementation plan

1. **Baseline and foundation:** inspect the empty folder, create isolated Git repository, ignore real `.env`, add Node/MongoDB and Docker foundation. Implemented.
2. **Functional mock journeys:** deterministic quotes, risk rules, orchestration, remittance approval, student and travel budgets, business invoices, responsive UI. Implemented in code; integration pending Atlas authentication.
3. **Verification and hardening:** full database CRUD, Docker startup, browser journeys, security and component/API tests, final Gemini call. Pending.
4. **Stable release:** only after gate 3 passes, commit and tag a working `v1.0.0`, complete advanced scope, verify and tag `v2.0.0`, publish release notes. Pending.

Architecture choice: a single Node service hosts the API and static client, reducing local Docker complexity. MongoDB Atlas is mandatory and no fallback persistence is silently substituted. Provider calculations are deterministic, while the optional Gemini adapter may summarize a completed workflow.
