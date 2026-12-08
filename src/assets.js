import crypto from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import * as tar from 'tar';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = [
  path.join(moduleDir, 'assets'),
  path.join(moduleDir, '..', 'assets'),
  path.join(moduleDir, '..', 'backend', 'assets'),
].find((candidate) => existsSync(candidate)) ?? path.join(moduleDir, 'assets');

export const dataDir = process.env.ACDE_APP_DATA || path.join(os.homedir(), '.local', 'share', 'acde', 'apps', 'langfuse');
export const bundleDir = path.join(dataDir, 'runtime', 'langfuse');
export const secretsFile = path.join(dataDir, 'secrets.json');

async function* concatFiles(files) {
  for (const file of files) {
    for await (const chunk of createReadStream(file)) yield chunk;
  }
}

async function bundleFingerprint(files) {
  const hash = crypto.createHash('sha256');
  for (const file of files) {
    const stat = await fs.stat(file);
    hash.update(path.basename(file));
    hash.update(String(stat.size));
    hash.update(String(stat.mtimeMs));
  }
  return hash.digest('hex');
}

export async function extractBundle() {
  const marker = path.join(bundleDir, '.extracted');
  const entries = await fs.readdir(assetsDir);
  const parts = entries.filter((name) => name.startsWith('langfuse-bundle.tar.gz.part')).sort();
  const files = parts.length > 0
    ? parts.map((name) => path.join(assetsDir, name))
    : entries.includes('langfuse-bundle.tar.gz')
      ? [path.join(assetsDir, 'langfuse-bundle.tar.gz')]
      : [];
  if (files.length === 0) throw new Error('Missing bundled asset: langfuse-bundle');
  const fingerprint = await bundleFingerprint(files);
  if (await fs.readFile(marker, 'utf8').then((value) => value.trim() === fingerprint, () => false)) return;
  await fs.rm(bundleDir, { recursive: true, force: true });
  await fs.mkdir(bundleDir, { recursive: true });
  await pipeline(Readable.from(concatFiles(files)), zlib.createGunzip(), tar.x({ cwd: bundleDir, strict: true }));
  const executables = [
    'node/bin/node',
    'tools/prisma',
    'tools/migrate',
    'clickhouse/clickhouse',
    'redis/redis-server',
    'minio/minio',
    'web/web/entrypoint.sh',
  ];
  for (const relative of executables) await fs.chmod(path.join(bundleDir, relative), 0o755);
  await fs.writeFile(path.join(bundleDir, 'tools', 'prisma'), `#!/bin/sh\nROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)\nexec "$ROOT/node/bin/node" "$ROOT/prisma-cli/prisma/build/index.js" "$@"\n`, { mode: 0o755 });
  const postgresBin = path.join(bundleDir, 'postgres', 'bin');
  for (const entry of await fs.readdir(postgresBin)) await fs.chmod(path.join(postgresBin, entry), 0o755);
  await fs.writeFile(marker, `${fingerprint}\n`);
}

export async function ensureSecrets() {
  try {
    return JSON.parse(await fs.readFile(secretsFile, 'utf8'));
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
  }
  const secrets = {
    nextauthSecret: crypto.randomBytes(32).toString('base64'),
    salt: crypto.randomBytes(32).toString('hex'),
    encryptionKey: crypto.randomBytes(32).toString('hex'),
    clickhousePassword: crypto.randomBytes(24).toString('hex'),
    minioSecret: crypto.randomBytes(24).toString('hex'),
    adminEmail: 'admin@langfuse.local',
    adminPassword: crypto.randomBytes(18).toString('base64url'),
    demoPublicKey: `pk-lf-${crypto.randomUUID()}`,
    demoSecretKey: `sk-lf-${crypto.randomUUID()}`,
  };
  await fs.writeFile(secretsFile, JSON.stringify(secrets, null, 2), { mode: 0o600 });
  return secrets;
}
