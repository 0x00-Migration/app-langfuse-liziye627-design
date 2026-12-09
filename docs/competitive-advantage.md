# Langfuse competitive advantage

## Public same-project field

The 2026-12-09 check found two active public opponents and one archived attempt:

- `app-langfuse-ibh4`: latest main `db59d27`, successful CI.
- `app-langfuse-whuaying`: latest main `cb91e04`, successful CI.
- `app-langfuse-a2439595073-lgtm`: archived after the 48-hour no-push timeout; only the bot initial commit exists.

## Quantified comparison

| Metric | This submission | ibh4 | whuaying |
| --- | ---: | ---: | ---: |
| Upstream | 4.94.0 | 4.92.0 | 3.172.0 |
| Backend size | ~515 MB | ~645 MB | ~2.1 GB |
| Manager Actions | 10 | 9 | 3 |
| API E2E checks | 12 | E2E script present | Shell E2E present |
| Pre-migrated DB templates | Yes | No | No |
| Startup phase timing | Yes | Startup page | Status page |
| Process supervision | Web + worker | Not documented | Not documented |
| CI runtime E2E | Yes | Not documented | Not documented |
| Bundle/action CI guards | Yes | No | No |

## Differentiators

- Smallest public bundle while shipping the newest upstream version.
- Fresh installs copy migrated PostgreSQL and ClickHouse templates; version mismatches automatically run migrations.
- Built-in test/status/log pages, default Demo project and 10 Manager Actions including trace search.
- Runtime E2E runs in GitHub Actions with clean data volumes, process kill recovery and restart persistence.
- Pruning and hard-link deduplication are reproducible through checked-in scripts.

## Validation limits

Real Dopame OS VM boot was attempted but blocked by missing QEMU and insufficient host disk. The exact evidence is in `vm-validation.md`; no VM pass is claimed.
