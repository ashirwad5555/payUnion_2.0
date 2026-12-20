# PayUnion

PayUnion is a local demo for cross-border transfers and business invoices. Rates, payments, and risk checks are simulated. No money moves.

## What you can do

- Compare transfer routes and fees, save a recipient, and record a mock transfer after confirmation.
- Open **Send money → When should I send?** for a timing guide that compares illustrative recent rates, the current sample rate, and your deadline. It may suggest sending, waiting and watching, or that there is no clear edge. It cannot identify the best future time or use live market data.
- Save a cross-border invoice, extract fields from a text invoice, record a mock invoice payment, and reconcile it.
- Ask PayUnion for a transfer or invoice analysis. The Agent team page shows the coordinated roles and recent execution trails.
- Upload and download documents, review activity, and edit account settings.

The LangGraph supervisor routes each request through Forex Intelligence, a Remittance or SMB Invoice specialist, Document Intelligence, and Risk Analysis. Forex Intelligence includes the timing check for transfers. These six roles use deterministic calculations. The assistant displays each completed role in order, about two seconds per step, before showing the result. `AI_PROVIDER=gemini` can write the final explanation; it does not approve actions or calculate quotes. Trip planning and university fee flows are no longer supported.

The browser app has an installable PWA manifest, 192/512 px icons, a service worker for the static shell, and mobile layouts. The service worker never caches API responses. Account and financial data still require the API connection.

## Run the mock preview

```bash
docker compose -f docker-compose.test.yml up -d --build payunion-test
# Open http://127.0.0.1:8001
```

Create a demo account in the browser. The preview has disposable in-memory data and uses no Gemini quota or Atlas connection. Stop it with `docker compose -f docker-compose.test.yml down`.

**Market data limit:** The project instructions permit only Atlas and Gemini remote connections and require mock FX providers. Timing advice therefore uses local illustrative observations, never today's market rates. A real current-market feature needs a permitted, reliable rate-history source and fresh quote verification before real use.

## Run with Atlas

A private root `.env` exists in this workspace. It is ignored by Git and excluded from Docker images. In a fresh checkout, copy `.env.example` to `.env`, set `MONGODB_URI` and a long `SESSION_SECRET`, then run:

```bash
docker compose up --build -d
# Open http://127.0.0.1:8000
```

The updated local Atlas credentials have passed a connect/write/read check and an application user journey. Normal startup requires Atlas and will not fall back to in-memory data. Uploaded files are stored in a local Docker volume; metadata is stored in Atlas.

## Verify

```bash
npm run check
npm test
docker compose -f docker-compose.test.yml up --build --abort-on-container-exit --exit-code-from checks
docker run --rm --env-file .env payunion-checks npm run test:atlas
ATLAS_SMOKE_TARGET=normal node scripts/smoke-atlas-runtime.js
```

The Docker suite covers the API, agent routing, frontend modules, authorization and mock actions. See [TEST_REPORT.md](TEST_REPORT.md) and [PROJECT_STATUS.md](PROJECT_STATUS.md) for current results and limits.

## Versions

`v1.0.0` is the tested core rollback point. `v2.0.0` adds the timing guide, mobile PWA and sequential agent display. See [VERSION_HISTORY.md](VERSION_HISTORY.md). Neither version moves real funds or provides live FX quotes.
