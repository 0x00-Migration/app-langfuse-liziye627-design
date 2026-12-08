import { promises as fs } from 'node:fs';
import path from 'node:path';
import { bundleDir, dataDir, ensureSecrets, extractBundle } from './assets.js';
import { stopServices, startServices } from './services.js';
import { beginPhase, endPhase, markReady } from './status.js';

const basePort = 3300 + (process.pid % 1000);
const ports = {
  postgres: basePort,
  redis: basePort + 1,
  minio: basePort + 2,
  minioConsole: basePort + 3,
  clickhouseHttp: basePort + 4,
  clickhouseTcp: basePort + 5,
  web: basePort + 6,
  worker: basePort + 7,
};

let state = null;
let stopping = false;

export async function startRuntime() {
  if (stopping) throw new Error('Runtime is shutting down');
  await fs.mkdir(dataDir, { recursive: true });
  beginPhase('extract-bundle');
  await extractBundle();
  endPhase();
  beginPhase('prepare-secrets');
  const secrets = await ensureSecrets();
  endPhase();
  state = await startServices(bundleDir, dataDir, secrets, ports);
  markReady();
  return {
    ...ports,
    bundleDir,
    dataDir,
    templateVersion: state.templateVersion,
    demoKeys: { publicKey: secrets.demoPublicKey, secretKey: secrets.demoSecretKey },
    admin: { email: secrets.adminEmail, password: secrets.adminPassword },
  };
}

export async function stopRuntime() {
  if (stopping) return;
  stopping = true;
  await stopServices(state);
  state = null;
}
