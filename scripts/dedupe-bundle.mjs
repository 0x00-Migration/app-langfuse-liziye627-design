import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const source = path.resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Usage: node scripts/dedupe-bundle.mjs <source-dir>');
const minimumSize = 1024 * 1024;
const files = [];

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) await walk(fullPath);
    else if (entry.isFile()) {
      const stat = await fs.stat(fullPath);
      if (stat.size >= minimumSize) files.push({ path: fullPath, size: stat.size });
    }
  }
}

async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

await walk(source);
const bySize = new Map();
for (const file of files) {
  const group = bySize.get(file.size) || [];
  group.push(file);
  bySize.set(file.size, group);
}

let linked = 0;
let saved = 0;
for (const group of bySize.values()) {
  if (group.length < 2) continue;
  const byHash = new Map();
  for (const file of group) {
    const hash = await sha256(file.path);
    const match = byHash.get(hash);
    if (!match) {
      byHash.set(hash, file);
      continue;
    }
    await fs.unlink(file.path);
    await fs.link(match.path, file.path);
    linked++;
    saved += file.size;
  }
}
console.log(`deduped ${linked} files, logical bytes saved=${saved}`);
