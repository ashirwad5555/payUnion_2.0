# PayUnion

PayUnion is a local demo for cross-border transfers and business invoices. Rates, payments, and risk checks are simulated. No money moves.

## What you can do

- Compare transfer routes and fees, save a recipient, and record a mock transfer after confirmation.
- Save a cross-border invoice, extract fields from a text invoice, record a mock invoice payment, and reconcile it.
- Ask PayUnion for a transfer or invoice analysis. The Agent team page shows the coordinated roles and recent execution trails.
- Upload and download documents, review activity, and edit account settings.

The LangGraph supervisor routes each request through Forex Intelligence, a Remittance or SMB Invoice specialist, Document Intelligence, and Risk Analysis. These six roles use deterministic calculations. `AI_PROVIDER=gemini` can write the final explanation; it does not approve actions or calculate quotes. Trip planning and university fee flows are no longer supported.

## Run the mock preview

```bash
docker compose -f docker-compose.test.yml up -d --build payunion-test
# Open http://127.0.0.1:8001
```

Create a demo account in the browser. The preview has disposable in-memory data and uses no Gemini quota or Atlas connection. Stop it with `docker compose -f docker-compose.test.yml down`.

## Run with Atlas

A private root `.env` exists in this workspace. It is ignored by Git and excluded from Docker images. In a fresh checkout, copy `.env.example` to `.env`, set `MONGODB_URI` and a long `SESSION_SECRET`, then run:

```bash
docker compose up --build -d
# Open http://127.0.0.1:8000
```

The currently supplied Atlas credentials return `bad auth`. Update the local `.env` when corrected credentials are available. Normal startup requires Atlas and will not fall back to in-memory data. Uploaded files are stored in a local Docker volume; metadata is stored in Atlas.

## Verify

```bash
npm run check
npm test
docker compose -f docker-compose.test.yml up --build --abort-on-container-exit --exit-code-from checks
```

The Docker suite covers the API, agent routing, frontend modules, authorization and mock actions. See [TEST_REPORT.md](TEST_REPORT.md) and [PROJECT_STATUS.md](PROJECT_STATUS.md) for current results and limits.
