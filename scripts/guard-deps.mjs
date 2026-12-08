import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const sdk = JSON.parse(await fs.readFile(path.join(root, '.acde-sdk', 'package.json'), 'utf8'));
const workflow = await fs.readFile(path.join(root, '.github', 'workflows', 'check.yml'), 'utf8');

assert.equal(pkg.packageManager, 'bun@1.4.5');
assert.equal(pkg.devDependencies['@acde/api'], 'file:./.acde-sdk');
assert.equal(sdk.version, '1.2.3-ces.7');
assert.match(workflow, /ACDEV_VERSION:\s*1\.2\.3-ces\.7/);
assert.match(workflow, /bun install --frozen-lockfile/);

const assets = path.join(root, 'assets');
const parts = (await fs.readdir(assets)).filter((name) => name.startsWith('langfuse-bundle.tar.gz.part')).sort();
assert.ok(parts.length > 0, 'missing Langfuse bundle parts');
for (const part of parts) {
  const stat = await fs.stat(path.join(assets, part));
  assert.ok(stat.size <= 50 * 1024 * 1024, `${part} exceeds 50 MB`);
}
console.log(`dependency guard passed (${parts.length} bundle parts)`);
