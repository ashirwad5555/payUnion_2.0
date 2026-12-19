# Local operation and future deployment

**No deployment has been performed.** The only configured runtime is local Docker Compose. The web and API service binds `127.0.0.1:8000`. Atlas is the intended external database; Gemini is optional and disabled by default.

## Local commands

```bash
cp .env.example .env
# Populate the private .env with Atlas URI and other secrets
docker compose up --build -d
docker compose logs -f
docker compose down
```

Run `npm ci && npm test && npm run check` for local checks. Keep `.env` off GitHub. Atlas network access and database credentials must be valid before the server can start. The app should use a restricted database account and avoid production records during demos.

Any future hosted deployment requires a separate explicit instruction, suitable hosting and DNS decisions, secret management, TLS, access control review, and verified database and Gemini network connectivity. None is provisioned here.
