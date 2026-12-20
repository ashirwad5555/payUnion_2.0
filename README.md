# PayUnion

A mobile-friendly PWA for planning cross-border transfers and bill payments. Country selection fills the currency automatically. Gemini or text OCR fills any recipient, amount, currency, country, due date and purpose visible in an attachment; the user reviews uncertain or missing details. Bill amounts are treated as recipient amounts, so timing options compare the estimated source amount needed. The app supports two journeys: **Send money to a person** and **Pay a bill**. One Forex Intelligence agent uses image reading, live rates, fee comparison, tax review, trend analysis and email reminders. The app compares five ranked sending dates with the best estimated route for each date, displays a 10-day rate history, a short hourly pattern for a suggested send time, and an illustrative 7-day forecast, saves drafts and reminders in MongoDB, lets users edit or continue them from Future Transactions, and shows a simulated payment flow. No real money moves.

## Run

Copy `.env.example` to `.env`, set `MONGODB_URI` and `SESSION_SECRET`, then run:

```sh
docker compose up -d --build payunion
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). `.env` is ignored by Git.

For a disposable mock preview with no external keys or database:

```sh
docker compose -f docker-compose.test.yml up -d --build payunion-test
```

Open [http://127.0.0.1:8001](http://127.0.0.1:8001).

## Providers

- `FASTFOREX_API_KEY`: activates FastForex live spot and daily time-series API calls. Without it, rates are labeled sample data.
- `GEMINI_API_KEY`: activates image analysis for bill OCR and purpose suggestions. Text bills are parsed locally. Review extracted fields before saving.
- `SENDGRID_API_KEY` and `SENDGRID_FROM_EMAIL`: activate styled confirmation and due-date/rate-alert emails drafted by Forex Intelligence from the saved option and current reference rate. Each email also includes a plain-text version. The sender address must be verified in SendGrid. Without both variables, reminder state is labeled mock and no email is sent.

These keys are read only by the server. The 7-day rate projection and route costs are illustrative estimates. Tax is assessed on the server as requiring review because the amount and corridor alone do not establish applicable tax. Estimated payouts exclude tax. The suggested send hour comes from recent FastForex hourly history when available; otherwise 09:00 UTC is a default reminder time. This is a planning cue, not a guaranteed best hour. Weekend dates are excluded; local holidays are not assessed. The scheduler checks saved plans every minute while the server is running; production use needs a durable worker and delivery monitoring.

## Test

```sh
npm ci
npm run check
npm test
docker compose -f docker-compose.test.yml up --build --abort-on-container-exit --exit-code-from checks checks
```

The test container runs API and provider tests against isolated in-memory data. Live Atlas, FastForex, Gemini and SendGrid require valid credentials and are not exercised by the mock suite.
