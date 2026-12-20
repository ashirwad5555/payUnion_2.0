# GlobalBridge AI

GlobalBridge AI is a local, simulated cross-border finance workspace for remittances, study abroad, business invoices and travel. It combines transparent mock quotes with a specialist-agent workflow. **No exchange rate is live and no real money moves.** It is independent of Paytm, PhonePe and Western Union.

## What is included

- Responsive landing/sign-in screen, dashboard, AI assistant, Agent team, remittance, student, business, travel, forex, document, transaction, notification and profile screens.
- Mock remittance route comparison, document checklist, deterministic risk assessment, explicit confirmation, saved recipients and transaction history.
- Student tuition and living-cost plans with editing, timeline, document checklist and a separately confirmed mock tuition payment.
- Invoice text extraction, exposure and route comparison, mock payment approval, reconciliation and history. A sample text invoice is in `examples/`.
- Travel budget editing, emergency reserve, daily budget and INR estimate.
- Secure local file uploads to a Docker volume. Text invoices get deterministic field extraction; PDF and image files are stored for review because no OCR service is configured.
- Simulated currency-rate history chart, transaction search/filter, notification read state, and profile preferences.

## Architecture

One Node.js 22 service hosts the static browser app and JSON API. MongoDB Atlas is the **required runtime database**; startup refuses to silently fall back when Atlas is unavailable. The isolated `APP_ENV=test` Docker service uses an in-memory database only for deterministic automated tests. It never replaces Atlas for a normal run. Passwords use salted scrypt hashes. Session tokens expire after one hour and are stored as keyed hashes. Endpoints enforce ownership, validation and request limits.

The LangGraph workflow runs Supervisor → Forex Intelligence → the relevant Remittance, Student Finance, SMB Invoice or Travel Finance specialist → Document Intelligence and Risk Analysis where applicable → final summary. Calculations and risk rules are deterministic. `AI_PROVIDER=mock` uses a deterministic summary; `AI_PROVIDER=gemini` sends the completed structured analysis to Gemini for the final explanation. Gemini cannot approve a transfer or decide compliance. The configured model is checked before generation.

The **Agent team** sidebar page lists the four core roles and four journey specialists, with recent workflow trails. Assistant responses show the exact roles used. These are coordinated graph nodes, not eight independently prompted Gemini models.

Collections include `users`, `sessions`, `recipients`, `forex_quotes`, `risk_assessments`, `transactions`, `payment_status_history`, `student_plans`, `tuition_payments`, `travel_budgets`, `invoices`, `documents`, `conversations`, `agent_runs`, `notifications` and `audit_logs`. User-scoped records have timestamps and ownership checks. Uploaded bytes are stored in the local Docker volume, while document metadata is in Atlas.

## Configuration and local run

A private root `.env` already exists in this workspace. It is ignored by Git and excluded from images. For a fresh checkout, copy `.env.example` to `.env`, set `MONGODB_URI`, `MONGODB_DATABASE=globalbridge_ai`, and generate a long `SESSION_SECRET`. Leave `AI_PROVIDER=mock` for normal use. Optional Gemini mode requires `GEMINI_API_KEY` and a supported `GEMINI_MODEL`.

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f
# Open http://localhost:8000; health: http://localhost:8000/api/health
docker compose down
```

The current Atlas URI is rejected by Atlas with `bad auth`. Update only the local `.env` when the corrected URI is available, then rerun the commands above. The normal Docker service cannot become healthy until Atlas authenticates.

## Tests

All regular tests use mock providers and no Gemini quota. The Docker test service uses isolated, disposable memory data and listens at `http://localhost:8001` while running. Start the preview with `docker compose -f docker-compose.test.yml up -d --build globalbridge-test`, open that URL, and create a demo account. It does not prove Atlas persistence.

```bash
docker compose -f docker-compose.test.yml up --build --abort-on-container-exit --exit-code-from checks
docker compose -f docker-compose.test.yml down
```

After correcting the URI, verify real Atlas connect/write/read in a dedicated test database with `docker run --rm --env-file .env payunion-checks npm run test:atlas`, then verify the normal app. The script only removes its own verification record. See [TEST_REPORT.md](TEST_REPORT.md) for actual results.

## API summary

Responses use `{ok,data,error}`. After login, send `Authorization: Bearer <token>`. Public routes: `POST /api/register`, `POST /api/login`, `GET /api/health`, `GET /api/forex`, `GET /api/forex/history`. Authenticated routes: `GET/PATCH /api/me`, `POST /api/logout`, `GET /api/dashboard`, `POST /api/assistant`, `GET/POST /api/recipients`, `PATCH/DELETE /api/recipients/:id`, `POST /api/remittances/quote`, `POST /api/remittances/confirm`, `GET /api/transactions`, `GET/POST /api/students`, `PATCH /api/students/:id`, `GET/POST /api/tuition-payments`, `GET/POST /api/travel`, `PATCH /api/travel/:id`, `GET/POST /api/invoices`, `POST /api/invoices/extract`, `POST /api/invoices/:id/pay`, `POST /api/invoices/:id/reconcile`, `GET /api/documents`, `POST /api/documents/upload`, `GET /api/documents/:id/download`, `GET /api/notifications`, `PATCH /api/notifications/:id/read`, and `GET /api/conversations`. Mock payment endpoints require `confirm: true` and reject repeat confirmations.

## Release and deployment status

Code is in the requested GitHub repository. Stable `v1.0.0` and `v2.0.0` tags are withheld until Atlas-backed CRUD and normal Docker journeys can be verified with corrected credentials. No deployment has been performed. See [PROJECT_STATUS.md](PROJECT_STATUS.md), [VERSION_HISTORY.md](VERSION_HISTORY.md) and [DEPLOYMENT.md](DEPLOYMENT.md).
