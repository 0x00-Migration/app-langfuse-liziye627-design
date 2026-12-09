# Langfuse for Dopame OS

## Upstream

- URL: https://github.com/langfuse/langfuse
- Version: v4.94.0, commit `548b3c5955bd5bceba6543a7fde40986b5d1fa67`
- Licence: MIT, preserved in `LICENSE`

## Changes

The upstream application is packaged from the official v4.94.0 images without rewriting its source:

- `server.js` starts the local runtime, exposes `/api/dopame/health`, and proxies application traffic.
- `src/assets.js` extracts the bundled application and services into `ACDE_APP_DATA` and creates per-installation secrets.
- Pre-migrated PostgreSQL and ClickHouse templates are copied on first start, so a fresh install skips the full migration chain; version mismatches automatically run migrations.
- `src/services.js` starts PostgreSQL, Redis, MinIO and ClickHouse, runs the upstream migrations through `web/entrypoint.sh`, then starts and supervises the Langfuse web and worker processes.
- `src/proxy.js` forwards requests, responses, cookies, redirects and streaming bodies, and injects the Dopame helper toolbar into HTML pages.
- `src/pages.js` adds a built-in trace test page, runtime status page, log view and helper toolbar.
- `src/actions.js` implements the manager-callable Langfuse actions.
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

On first start the app creates `admin@langfuse.local` and a `Demo` project. The generated password and project keys are available from the built-in **Runtime status** page, so no terminal setup is required.

## Checking the core features

1. **Sign up, create a project and get its keys**
   - Open the app, create an account, then create an organization and project.
   - Open the project settings and copy the public and secret API keys.
   - Expected: both keys are displayed for the new project.
2. **Send a trace from the test page; it shows up**
   - Click the floating **Dopame → Test trace** button, load the Demo project keys, then click **Send trace**.
   - Open **Tracing** and refresh.
   - Expected: the new trace appears with its input and output.
3. **Create a prompt and publish a second version**
   - Open **Prompts**, create a prompt, then create a second version and publish it.
   - Expected: the prompt history shows both versions and the second version is active.
4. **Create a dataset and score a trace**
   - Open **Datasets**, create a dataset and add an item, then open a trace and add a score.
   - Expected: the dataset item and trace score are saved and visible.

Full evidence is in `docs/core-acceptance.md` and `docs/images/`. Quantified delivery, peer comparison, CI runtime evidence and the VM attempt are summarized in `docs/competitive-advantage.md`, `docs/adaptation-audit.md` and `docs/vm-validation.md`.

## New features

- **Built-in test page:** send a trace with the Demo project keys and see the raw API result without opening developer tools.
- **Runtime status and logs:** inspect startup phases with per-phase timing, readiness, the generated Demo account and recent service logs from inside the app.
- **Process supervision:** web and worker restart automatically after unexpected exits, with backoff and a three-attempt limit.
- **Default Demo project:** first start creates a local administrator and project so acceptance can begin immediately.

## Manager AI

- **Operable:** the upstream UI uses named form fields, buttons, links, tables and dialogs; the helper pages use native forms and status regions.
- **Callable:** `get_status`, `get_project_keys`, `ingest_test_trace`, `list_traces`, `search_traces`, `create_prompt_version`, `create_dataset`, `create_dataset_item`, `score_trace` and `open_test_page`.

## AI tools

- StepCode was used for code review, packaging, runtime validation and documentation.

## Build

Validated with acdev `1.2.3-ces.7`.

```bash
node scripts/guard-deps.mjs
node scripts/test-proxy.mjs
acdev check --platform linux
acdev build
node scripts/verify-actions.mjs
bash scripts/ci-runtime.sh
```

Against a running instance:

```bash
BASE_URL=http://127.0.0.1:3000 node scripts/e2e.mjs
```

The package targets Linux x86_64. Email delivery and the optional AI gateway are not configured because they are outside the core feature checklist. Third-party versions and licenses are listed in `THIRD_PARTY_NOTICES.md`.
