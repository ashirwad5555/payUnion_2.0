# Project status

PayUnion now has a simpler home screen and navigation for transfers, invoices, assistant analysis, activity, documents, the agent team, and settings. The trip and university fee features are removed from the UI, API, and orchestrator. The orchestrator has four core roles and two journey specialists. All payments and rates remain simulated.

Transfer timing guidance compares 14 illustrative rate observations with a user deadline. It shows when waiting may make sense, when a sample rate looks favorable, and when a short deadline should take priority. It is explicitly not a live market forecast. The assistant displays the five remittance roles sequentially before the final result. The mobile UI includes an installable PWA shell; API data is not cached offline.

The local mock preview runs at `http://127.0.0.1:8001` with disposable in-memory data. The normal app runs at `http://127.0.0.1:8000` using Atlas. The corrected private `.env` passed isolated Atlas connect/write/read and end-to-end user journeys against both the isolated test database and the normal app. Temporary test records were removed. No hosted deployment has been performed.
