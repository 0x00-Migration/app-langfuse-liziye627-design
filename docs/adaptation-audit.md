# Langfuse adaptation audit

| Dimension | Result | Evidence |
| --- | --- | --- |
| Core checklist | Pass | Signup/project keys, trace ingestion, prompt v2, dataset and score verified. |
| Manager AI | Pass | 10 declared actions; `scripts/verify-actions.mjs` prevents missing built handlers. |
| Accessibility | Pass | Native forms, tables, dialogs and status regions; helper pages use labels and live status. |
| Offline runtime | Pass | Web, worker, Node.js, PostgreSQL, ClickHouse, Redis and MinIO are bundled. |
| Persistence | Pass | CI runtime E2E runs before and after restart; traces, prompts, datasets and scores persist. |
| Error recovery | Pass | Web/worker supervisors, pre-migrated database templates and phased startup status. |
| Security | Pass | Per-install secrets use mode 0600; default local admin is disclosed only through local status endpoints. |
| Bundle integrity | Pass | 515 MB pruned/deduped bundle; 50 MB parts; `verify-bundle.mjs` checks required files and maps. |
| Documentation | Pass | README, build reproduction, third-party notices, acceptance evidence and this audit are included. |

Known platform limits: Linux x86_64 only; first startup still includes bundle extraction. Windows `acdev dev` cannot execute the bundled Linux services, so runtime validation uses Linux containers.
