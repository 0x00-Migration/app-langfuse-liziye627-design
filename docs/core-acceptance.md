# Langfuse core acceptance

Date: 2026-12-07  
Runtime: Linux x86_64, acdev 1.2.3-ces.2 contract level 1  
Upstream: `langfuse/langfuse@548b3c5955bd5bceba6543a7fde40986b5d1fa67` (v4.94.0)

## Setup and persistence

1. Started the bundled web/worker payloads with a fresh `ACDE_APP_DATA`.
2. Started PostgreSQL 19, ClickHouse 26.3.62.3, Redis 7.4.12 and MinIO locally.
3. Ran the upstream Prisma and ClickHouse migrations through `web/entrypoint.sh`.
4. Confirmed `/api/dopame/health` returned `ready: true` with all selected ports.
5. Restarted the backend with the same data directory and confirmed the account, project, trace, score, prompt versions and dataset item were still present.

## Account, project and keys

1. Signed up as `admin@example.com`.
2. Created organization `Dopame Test Org`.
3. Created project `Dopame Test Project`.
4. Created a Developer API key and confirmed both public and secret keys were displayed.

## Trace ingestion

1. From the Langfuse page, sent a `trace-create` event to `/api/public/ingestion` using the project keys.
2. The API returned HTTP 207 with a successful event result.
3. Refreshed the traces list and confirmed `Dopame smoke trace` appeared with input `hello from Dopame` and output `trace received`.

The runtime sets `LANGFUSE_MIGRATION_V4_WRITE_MODE=dual` so the v4 migration UI and legacy ingestion test path both work.

## Prompt versions

1. Created prompt `dopame-prompt` with version 1 and commit message `Initial version`.
2. Created version 2 with the text `Provide a concise summary of the following text: {{text}}`.
3. Published version 2 with the `production` and `latest` labels.
4. Confirmed the prompt history shows both versions.

## Dataset and trace score

1. Created dataset `dopame-dataset`.
2. Added dataset item `c1c644e4-5c98-4753-bef1-aae2c65f79c2`.
3. Opened `dopame-smoke-trace`, chose **Annotate → Add score → pass or fail**, and selected **Pass**.
4. Confirmed the trace list shows the `Pass` score after saving and after restart.

## Evidence

- Trace list: `docs/images/langfuse-trace.png`
- Prompt versions: `docs/images/langfuse-prompt.png`
- Dataset item: `docs/images/langfuse-dataset.png`
- Trace score: `docs/images/langfuse-score.png`

## Known limitations

- Email delivery and the optional AI gateway are not configured because they are outside the core feature checklist.
- The UI shows the upstream v4 migration banner while dual write mode is enabled; all required legacy and v4 paths used in this checklist work.
