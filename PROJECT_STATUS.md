# Project status

PayUnion now has a simpler home screen and navigation for transfers, invoices, assistant analysis, activity, documents, the agent team, and settings. The trip and university fee features are removed from the UI, API, and orchestrator. The orchestrator has four core roles and two journey specialists. All payments and rates remain simulated.

Transfer timing guidance compares 14 illustrative rate observations with a user deadline. It shows when waiting may make sense, when a sample rate looks favorable, and when a short deadline should take priority. It is explicitly not a live market forecast. The assistant displays the five remittance roles sequentially before the final result. The mobile UI includes an installable PWA shell; API data is not cached offline.

The local mock preview runs at `http://127.0.0.1:8001` with disposable in-memory data. Normal Docker mode requires Atlas. The supplied Atlas URI returns `bad auth`; the user plans to update the private `.env` later. Atlas persistence and a stable release cannot be verified until then. No hosted deployment has been performed.
