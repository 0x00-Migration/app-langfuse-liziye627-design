# Langfuse Dopame OS architecture

## Runtime layout

The Dopame app is a gateway around the official Langfuse v4.94.0 web and worker payloads.

- `server.js` starts the local runtime, exposes `/api/dopame/health`, and proxies application traffic.
- `src/assets.js` extracts the bundle into `ACDE_APP_DATA` and creates per-installation NextAuth, encryption, ClickHouse and MinIO secrets.
- `src/services.js` starts PostgreSQL, Redis, MinIO and ClickHouse, runs the upstream Prisma/ClickHouse migrations through `web/entrypoint.sh`, then starts the web and worker processes.
- `src/proxy.js` forwards requests, responses, cookies, redirects and streaming bodies.
- `assets/langfuse-bundle.tar.gz.part*` contains the web/worker payloads, Node.js, Prisma CLI, migration tool and service binaries.

## Persistence

All mutable state lives under `ACDE_APP_DATA`:

- `runtime/` — extracted application and service binaries
- `postgres-data/` — accounts, projects, prompts, datasets and scores
- `clickhouse-data/` — traces and observations
- `redis-data/` — queues and cache
- `minio-data/` — event and media objects
- `secrets.json` — per-installation credentials

Restarting the app reuses the same data and secrets.

The extracted runtime is tagged with a bundle fingerprint so package updates refresh the web/worker payloads without touching PostgreSQL, ClickHouse, Redis or MinIO data. Bundle parts are limited to 50 MB, request bodies are proxied as streams, and shutdown waits for every child service before stopping PostgreSQL.

## Network behavior

The gateway listens only through Dopame's backend socket. Every shipped service binds to `127.0.0.1` on a PID-derived port. The public app origin is `http://acde.local`; NextAuth and generated links use the same origin.
