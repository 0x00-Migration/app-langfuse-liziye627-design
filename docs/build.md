# Reproducing the Langfuse bundle

The submitted package is assembled from the official Langfuse v4.94.0 images and the matching service images. No upstream application source is rewritten.

Pinned images:

- `docker.langfuse.com/langfuse/langfuse@sha256:6a08d0f90e11e05149197117602735d9aaa98c30eeeb445bc1844538f499aa67`
- `docker.langfuse.com/langfuse/langfuse-worker@sha256:32b94b87c99ad51375e5dddf15c57f572e3d8a59aa602c63e68158c014caad8d`
- `clickhouse/clickhouse-server@sha256:de3e47c64078aa196dae2349e048fc98ba81947f651f5c20e06e46baea8ae40a`
- `redis@sha256:6b645a37f49b0546582468706b32e71a8b7fbb5ba4583d0f9e27a8004716b738`
- `cgr.dev/chainguard/minio@sha256:b76ffa2ab2e8ce1e2616995370c6c512c8acca40643f3c4240be6b1a67ae504c`

The bundle contains:

- `/app` from the Langfuse web image (Next.js standalone, static assets, Prisma schema/migrations and ClickHouse migrations)
- `/app/worker` from the Langfuse worker image
- the Prisma CLI and `migrate` binary from the web image
- PostgreSQL 19 binaries/share files and required non-glibc libraries (reused from the Cal.diy submission bundle)
- ClickHouse 26.3.62.3 and its default configuration
- Redis 7.4.12 and required OpenSSL libraries
- MinIO RELEASE.2026-12-07 and the Langfuse/native license notices
- Node.js 24.22.3 Linux x64

After extracting those files into a staging directory, run:

```bash
node scripts/prune-bundle.mjs /path/to/staging
node scripts/dedupe-bundle.mjs /path/to/staging
node scripts/assemble-bundle.mjs --source /path/to/staging
```

Pruning removes compiled test directories, caches, test-only packages and non-Linux Datadog prebuilds. Deduplication hard-links identical large files so the archive stores one copy. The final package is about 515 MB. The script creates `assets/langfuse-bundle.tar.gz.part*` in 50 MB parts to stay below GitHub's recommended per-file limit. Browser source maps are excluded because they are not required at runtime; PostgreSQL template `.map` files are preserved.
