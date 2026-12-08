# Langfuse for Dopame OS

## Upstream

- URL: https://github.com/langfuse/langfuse
- Version: v4.94.0, commit `548b3c5955bd5bceba6543a7fde40986b5d1fa67`
- Licence: MIT, preserved in `LICENSE`

## Changes

The upstream application is packaged from the official v4.94.0 images without rewriting its source:

- `server.js` starts the local runtime, exposes `/api/dopame/health`, and proxies application traffic.
- `src/assets.js` extracts the bundled application and services into `ACDE_APP_DATA` and creates per-installation secrets.
- `src/services.js` starts PostgreSQL, Redis, MinIO and ClickHouse, runs the upstream migrations through `web/entrypoint.sh`, then starts the Langfuse web and worker processes.
- `src/proxy.js` forwards requests, responses, cookies, redirects and streaming bodies.
- The app origin and NextAuth URL are `http://acde.local`.
- `LANGFUSE_MIGRATION_V4_WRITE_MODE=dual` keeps the v4 migration UI and legacy ingestion test path available.
- The bundled Prisma query engine is selected explicitly because the official image generates the RHEL OpenSSL 3 target.
- Build provenance and pinned image digests are recorded in `docs/build.md`.

## Services

### Shipped

- Langfuse web/worker `4.94.0` with Node.js `24.22.3`: web listens on `127.0.0.1` at a PID-derived port; the gateway reaches it over loopback.
- PostgreSQL `19`: listens on `127.0.0.1` at a PID-derived port; Prisma uses `DATABASE_URL` and `DIRECT_URL`.
- ClickHouse `26.3.62.3`: HTTP and TCP listeners bind to `127.0.0.1` at PID-derived ports.
- Redis `7.4.12`: binds to `127.0.0.1` at a PID-derived port.
- MinIO `RELEASE.2026-12-07`: API and console bind to `127.0.0.1` at PID-derived ports; the `langfuse` bucket is created under the app data directory.

### Installed on site

None. The app does not require an external database, object store, LLM provider or account.

All mutable data is under `ACDE_APP_DATA`: PostgreSQL, ClickHouse, Redis, MinIO, extracted runtimes and per-installation secrets.

## Checking the core features

1. **Sign up, create a project and get its keys**
   - Open the app, create an account, then create an organization and project.
   - Open the project settings and copy the public and secret API keys.
   - Expected: both keys are displayed for the new project.
2. **Send a trace from the test page; it shows up**
   - Open the project tracing/test page, send a sample trace, then open the traces list.
   - Expected: the new trace appears with its input and output.
3. **Create a prompt and publish a second version**
   - Open **Prompts**, create a prompt, then create a second version and publish it.
   - Expected: the prompt history shows both versions and the second version is active.
4. **Create a dataset and score a trace**
   - Open **Datasets**, create a dataset and add an item, then open a trace and add a score.
   - Expected: the dataset item and trace score are saved and visible.

Full evidence is in `docs/core-acceptance.md` and `docs/images/`.

## New features

None. This submission focuses on a complete, persistent migration of the required core features.

## Manager AI

- **Operable:** the upstream UI uses named form fields, buttons, links, tables and dialogs.
- **Callable:** no `acde:actions` functions are declared in this submission.

## AI tools

- StepCode was used for code review, packaging, runtime validation and documentation.

## Build

Validated with acdev `1.2.3-ces.2`.

```bash
acdev check --platform linux
acdev build
```

The package targets Linux x86_64. Email delivery and the optional AI gateway are not configured because they are outside the core feature checklist.
