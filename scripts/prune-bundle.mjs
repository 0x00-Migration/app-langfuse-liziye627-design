import { promises as fs } from 'node:fs';
import path from 'node:path';

const source = path.resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Usage: node scripts/prune-bundle.mjs <source-dir>');

const removed = [];
async function remove(target) {
  try {
    await fs.rm(target, { recursive: true, force: true });
    removed.push(target);
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
  }
}

async function walk(directory) {
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
    throw error;
  }
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === '.cache') await remove(fullPath);
      else await walk(fullPath);
    }
  }
}

for (const root of ['worker/dist', 'worker/node_modules', 'web/node_modules']) {
  await walk(path.join(source, root));
}

for (const root of ['worker/node_modules', 'web/node_modules']) {
  const modules = path.join(source, root);
  const pnpm = path.join(modules, '.pnpm');
  let entries = [];
  try {
    entries = await fs.readdir(pnpm, { withFileTypes: true });
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('fast-check@')) {
      await remove(path.join(pnpm, entry.name));
      continue;
    }
    if (!entry.name.startsWith('@datadog+')) continue;
    const prebuilds = path.join(pnpm, entry.name, 'node_modules', '@datadog', entry.name.split('+')[1]?.split('@')[0], 'prebuilds');
    let platforms = [];
    try {
      platforms = await fs.readdir(prebuilds, { withFileTypes: true });
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') continue;
      throw error;
    }
    const keep = entry.name.startsWith('@datadog+pprof@') ? 'linux-x64' : 'linuxglibc-x64';
    for (const platform of platforms) {
      if (platform.isDirectory() && platform.name !== keep) await remove(path.join(prebuilds, platform.name));
    }
  }
  await remove(path.join(modules, 'fast-check'));
}

console.log(`pruned ${removed.length} paths`);
