# Local operation and future deployment

**No deployment has been performed.** The application is configured only for localhost Docker Compose. The normal web/API service binds `127.0.0.1:8000`; the isolated mock test service uses `127.0.0.1:8001` when started.

## Normal local operation after Atlas credentials are corrected

```bash
# Edit only the private, Git-ignored root .env
docker compose up --build -d
docker compose ps
docker compose logs -f
docker compose down
```

Health is `http://localhost:8000/api/health`. The Atlas account needs connect, read and write access to `globalbridge_ai`. `MONGODB_URI`, `MONGODB_DATABASE`, and `SESSION_SECRET` are required. `AI_PROVIDER=mock` is the default; `AI_PROVIDER=gemini` also requires `GEMINI_API_KEY` and `GEMINI_MODEL`. Uploaded bytes live in the `uploads` Docker volume. Do not use `docker compose down -v` in normal operation.

## Mock-only verification

```bash
docker compose -f docker-compose.test.yml up --build --abort-on-container-exit --exit-code-from checks
docker compose -f docker-compose.test.yml down
```

The test database is disposable memory, accepted only with `APP_ENV=test`. After changing the Atlas URI, the dedicated CRUD check can run in the test image with `docker run --rm --env-file .env payunion-checks npm run test:atlas`; it writes and removes only one marker in `globalbridge_ai_test`. Then run the normal Compose service and verify the user journeys. If the Atlas user lacks access to the test database, grant suitable test-database access or choose another isolated test database with `MONGODB_TEST_DATABASE`.

## Future hosted deployment

Only after a separate explicit instruction: choose a hosting target and DNS, configure TLS and secret storage, review network restrictions, verify Atlas access and Gemini quotas, and run end-to-end checks. No hosting resource, production database, DNS, paid service or deployment pipeline is provisioned now.
