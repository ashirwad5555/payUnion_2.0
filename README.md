# GlobalBridge AI

Local, simulated cross-border finance workspace for remittances, student budgeting, international invoices, and travel. It includes a responsive dashboard, a supervisor and specialist roles in a deterministic orchestration flow, mock FX quotes, simulated transaction approvals, and MongoDB persistence code. **No real money moves. No rates are live.** The project is independent of Paytm, PhonePe, and Western Union.

## Architecture

- Node.js 22 HTTP server, native ES modules, MongoDB Node driver 7.10.1.
- Static browser client with responsive CSS and no runtime CDN dependencies.
- Atlas is the required primary database. The server refuses to start without `MONGODB_URI` and does not silently fall back to memory storage.
- Mock FX, OCR, payment, risk and AI analysis. `AI_PROVIDER=gemini` only changes the final natural-language summary; deterministic calculations and approval rules remain in the application.
- Salted scrypt password hashes, one-hour random session tokens, ownership checks, bounded request bodies, and server-side secrets.

## Local setup

1. Copy `.env.example` to `.env` and set `MONGODB_URI`, `MONGODB_DATABASE`, and a secure `SESSION_SECRET`. Set `GEMINI_API_KEY` only for controlled final testing. `.env` is Git ignored and excluded from Docker images.
2. Run `docker compose up --build -d`.
3. Open [http://localhost:8000](http://localhost:8000). Health: [http://localhost:8000/api/health](http://localhost:8000/api/health).
4. Run `docker compose logs -f` to inspect logs, and `docker compose down` to stop. Do not use `down -v` unless you intend to remove local uploads.

The Docker container needs outbound access to MongoDB Atlas. The Atlas user must be allowed to authenticate and reach the cluster. This project does not deploy to any hosting provider.

## APIs

All endpoints return `{ok,data,error}`. Send `Authorization: Bearer <token>` after login. Public routes: `POST /api/register`, `POST /api/login`, `GET /api/forex?amount=1000&currency=USD`, and `GET /api/health`. Authenticated routes: `GET/PATCH /api/me`, `POST /api/logout`, `GET /api/dashboard`, `POST /api/assistant`, `POST /api/remittances/quote`, `POST /api/remittances/confirm`, `GET /api/transactions`, `GET/POST /api/students`, `PATCH /api/students/:id`, `GET/POST /api/travel`, `GET/POST /api/invoices`, `POST /api/invoices/extract`, `POST /api/invoices/:id/pay`, and `GET /api/documents`, `/api/notifications`, `/api/recipients`, `/api/conversations`.

Both confirmation endpoints require `confirm: true` and only record a simulated outcome. Text invoice extraction is a deterministic mock and accepts a text file under 100 KB through the browser.

## Data and agents

The application uses indexed `users`, `sessions`, `transactions`, `student_plans`, `travel_budgets`, `invoices`, `documents`, `conversations`, `agent_runs`, `notifications`, `recipients`, and `forex_quotes` collections. The supervisor classifies a request and invokes Forex Intelligence plus relevant Remittance, Student Finance, SMB Invoice, Document Intelligence, Risk Analysis, or Travel Finance steps. Financial arithmetic and risk flags are deterministic. Agent execution metadata is persisted without hidden model reasoning.

## Testing and status

Run `npm ci && npm test && npm run check && npm audit`. Tests make no Gemini calls. The current validation and external blockers are recorded in [TEST_REPORT.md](TEST_REPORT.md). Stable tags will be created only after the required Atlas and Docker end-to-end gates pass. Deployment is intentionally deferred.
