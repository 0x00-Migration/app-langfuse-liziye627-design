import { promises as fs } from 'node:fs';
import path from 'node:path';
import { run, spawnLogged, stopChild, waitForExit, waitForHttp, waitForPort } from './process.js';
import { appendLog } from './logs.js';

function libraryPath(bundleDir, ...dirs) {
  return [path.join(bundleDir, ...dirs), process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}

async function startPostgres(bundleDir, dataDir, port) {
  const root = path.join(bundleDir, 'postgres');
  const bin = path.join(root, 'bin');
  const pgData = path.join(dataDir, 'postgres-data');
  const socketDir = path.join(dataDir, 'postgres-socket');
  await fs.mkdir(socketDir, { recursive: true });
  const env = { ...process.env, LD_LIBRARY_PATH: libraryPath(bundleDir, 'postgres', 'lib') };
  if (!await fs.access(path.join(pgData, 'PG_VERSION')).then(() => true, () => false)) {
    await run(path.join(bin, 'initdb'), ['-D', pgData, '-L', path.join(root, 'share', 'postgresql'), '--auth=trust', '--username=postgres'], { env });
  }
  await run(path.join(bin, 'pg_ctl'), [
    '-D', pgData,
    '-l', path.join(dataDir, 'postgres.log'),
    '-o', `-p ${port} -h 127.0.0.1 -k ${socketDir}`,
    '-w', '-t', '30', 'start',
  ], { env });
  await waitForPort(port);
  return { root, bin, data: pgData, env };
}

async function startRedis(bundleDir, dataDir, port) {
  const root = path.join(bundleDir, 'redis');
  const redisData = path.join(dataDir, 'redis-data');
  await fs.mkdir(redisData, { recursive: true });
  const child = spawnLogged(path.join(root, 'redis-server'), [
    '--bind', '127.0.0.1', '--port', String(port), '--dir', redisData,
    '--save', '', '--appendonly', 'no',
  ], { source: 'redis', env: { ...process.env, LD_LIBRARY_PATH: libraryPath(bundleDir, 'redis', 'lib') } });
  await waitForPort(port);
  return child;
}

async function startMinio(bundleDir, dataDir, apiPort, consolePort, secrets) {
  const root = path.join(bundleDir, 'minio');
  const minioData = path.join(dataDir, 'minio-data');
  await fs.mkdir(path.join(minioData, 'langfuse'), { recursive: true });
  const child = spawnLogged(path.join(root, 'minio'), [
    'server', '--address', `127.0.0.1:${apiPort}`,
    '--console-address', `127.0.0.1:${consolePort}`, minioData,
  ], { source: 'minio', env: { ...process.env, MINIO_ROOT_USER: 'minio', MINIO_ROOT_PASSWORD: secrets.minioSecret } });
  await waitForHttp(`http://127.0.0.1:${apiPort}/minio/health/live`);
  return child;
}

async function writeClickHouseConfig(bundleDir, dataDir, httpPort, tcpPort, secrets) {
  const configDir = path.join(dataDir, 'clickhouse-config');
  const data = path.join(dataDir, 'clickhouse-data');
  await fs.mkdir(configDir, { recursive: true });
  await fs.mkdir(data, { recursive: true });
  await fs.writeFile(path.join(configDir, 'config.xml'), `<clickhouse>
  <logger><level>warning</level><console>true</console></logger>
  <http_port>${httpPort}</http_port>
  <tcp_port>${tcpPort}</tcp_port>
  <listen_host>127.0.0.1</listen_host>
  <path>${data}/</path>
  <tmp_path>${data}/tmp/</tmp_path>
  <user_files_path>${data}/user_files/</user_files_path>
  <format_schema_path>${data}/format_schemas/</format_schema_path>
  <users_config>users.xml</users_config>
  <default_profile>default</default_profile>
  <default_database>default</default_database>
  <timezone>UTC</timezone>
  <max_server_memory_usage_to_ram_ratio>0.5</max_server_memory_usage_to_ram_ratio>
</clickhouse>`);
  await fs.writeFile(path.join(configDir, 'users.xml'), `<clickhouse>
  <profiles><default><max_memory_usage>1000000000</max_memory_usage><load_balancing>random</load_balancing></default></profiles>
  <users><default>
    <password>${secrets.clickhousePassword}</password>
    <networks><ip>127.0.0.1</ip></networks>
    <profile>default</profile><quota>default</quota><access_management>1</access_management>
  </default></users>
  <quotas><default><interval><duration>3600</duration><queries>0</queries><errors>0</errors><result_rows>0</result_rows><read_rows>0</read_rows><execution_time>0</execution_time></interval></default></quotas>
</clickhouse>`);
  return configDir;
}

async function startClickHouse(bundleDir, dataDir, httpPort, tcpPort, secrets) {
  const configDir = await writeClickHouseConfig(bundleDir, dataDir, httpPort, tcpPort, secrets);
  const child = spawnLogged(path.join(bundleDir, 'clickhouse', 'clickhouse'), [
    'server', '--config-file', path.join(configDir, 'config.xml'),
  ], { source: 'clickhouse' });
  await waitForHttp(`http://127.0.0.1:${httpPort}/ping`);
  return child;
}

function appEnvironment(bundleDir, dataDir, secrets, ports) {
  const databaseUrl = `postgresql://postgres@127.0.0.1:${ports.postgres}/postgres`;
  const minioEndpoint = `http://127.0.0.1:${ports.minio}`;
  return {
    ...process.env,
    PATH: [path.join(bundleDir, 'tools'), path.join(bundleDir, 'node', 'bin'), process.env.PATH].filter(Boolean).join(path.delimiter),
    LD_LIBRARY_PATH: [path.join(bundleDir, 'postgres', 'lib'), path.join(bundleDir, 'redis', 'lib'), process.env.LD_LIBRARY_PATH].filter(Boolean).join(':'),
    NODE_ENV: 'production',
    DOCKER_BUILD: '0',
    NEXT_MANUAL_SIG_HANDLE: 'true',
    NEXT_TELEMETRY_DISABLED: '1',
    LANGFUSE_MIGRATION_V4_WRITE_MODE: 'dual',
    TELEMETRY_ENABLED: 'false',
    OTEL_SDK_DISABLED: 'true',
    NEXTAUTH_URL: 'http://acde.local',
    NEXTAUTH_SECRET: secrets.nextauthSecret,
    LANGFUSE_INIT_ORG_ID: 'org-dopame-local',
    LANGFUSE_INIT_ORG_NAME: 'Dopame Org',
    LANGFUSE_INIT_PROJECT_ID: 'proj-dopame-local',
    LANGFUSE_INIT_PROJECT_NAME: 'Demo',
    LANGFUSE_INIT_PROJECT_PUBLIC_KEY: secrets.demoPublicKey,
    LANGFUSE_INIT_PROJECT_SECRET_KEY: secrets.demoSecretKey,
    LANGFUSE_INIT_USER_EMAIL: secrets.adminEmail,
    LANGFUSE_INIT_USER_NAME: 'Admin',
    LANGFUSE_INIT_USER_PASSWORD: secrets.adminPassword,
    SALT: secrets.salt,
    ENCRYPTION_KEY: secrets.encryptionKey,
    PRISMA_QUERY_ENGINE_LIBRARY: path.join(bundleDir, 'prisma-cli', 'prisma', 'node_modules', '@prisma', 'engines', 'libquery_engine-rhel-openssl-3.0.x.so.node'),
    DATABASE_URL: databaseUrl,
    DIRECT_URL: databaseUrl,
    CLICKHOUSE_URL: `http://127.0.0.1:${ports.clickhouseHttp}`,
    CLICKHOUSE_MIGRATION_URL: `clickhouse://127.0.0.1:${ports.clickhouseTcp}`,
    CLICKHOUSE_USER: 'default',
    CLICKHOUSE_PASSWORD: secrets.clickhousePassword,
    CLICKHOUSE_DB: 'default',
    CLICKHOUSE_CLUSTER_ENABLED: 'false',
    REDIS_HOST: '127.0.0.1',
    REDIS_PORT: String(ports.redis),
    REDIS_AUTH: '',
    LANGFUSE_S3_EVENT_UPLOAD_BUCKET: 'langfuse',
    LANGFUSE_S3_EVENT_UPLOAD_REGION: 'auto',
    LANGFUSE_S3_EVENT_UPLOAD_ACCESS_KEY_ID: 'minio',
    LANGFUSE_S3_EVENT_UPLOAD_SECRET_ACCESS_KEY: secrets.minioSecret,
    LANGFUSE_S3_EVENT_UPLOAD_ENDPOINT: minioEndpoint,
    LANGFUSE_S3_EVENT_UPLOAD_FORCE_PATH_STYLE: 'true',
    LANGFUSE_S3_EVENT_UPLOAD_PREFIX: 'events/',
    LANGFUSE_S3_MEDIA_UPLOAD_BUCKET: 'langfuse',
    LANGFUSE_S3_MEDIA_UPLOAD_REGION: 'auto',
    LANGFUSE_S3_MEDIA_UPLOAD_ACCESS_KEY_ID: 'minio',
    LANGFUSE_S3_MEDIA_UPLOAD_SECRET_ACCESS_KEY: secrets.minioSecret,
    LANGFUSE_S3_MEDIA_UPLOAD_ENDPOINT: minioEndpoint,
    LANGFUSE_S3_MEDIA_UPLOAD_INTERNAL_ENDPOINT: minioEndpoint,
    LANGFUSE_S3_MEDIA_UPLOAD_FORCE_PATH_STYLE: 'true',
    LANGFUSE_S3_MEDIA_UPLOAD_PREFIX: 'media/',
    PORT: String(ports.web),
    HOSTNAME: '127.0.0.1',
  };
}

function supervise(state, key, label, spawn, isStopping) {
  let attempts = 0;
  const launch = () => {
    if (isStopping()) return;
    const child = spawn();
    state[key] = child;
    child.on('exit', (code, signal) => {
      if (isStopping()) return;
      if (attempts >= 3) {
        appendLog(label, `exited (${code ?? signal}); automatic restart limit reached`);
        return;
      }
      const delay = [1500, 3000, 4500][attempts++];
      appendLog(label, `exited (${code ?? signal}); restarting in ${delay}ms`);
      setTimeout(launch, delay);
    });
  };
  launch();
}

export async function startServices(bundleDir, dataDir, secrets, ports) {
  const postgres = await startPostgres(bundleDir, dataDir, ports.postgres);
  const redis = await startRedis(bundleDir, dataDir, ports.redis);
  const minio = await startMinio(bundleDir, dataDir, ports.minio, ports.minioConsole, secrets);
  const clickhouse = await startClickHouse(bundleDir, dataDir, ports.clickhouseHttp, ports.clickhouseTcp, secrets);
  const env = appEnvironment(bundleDir, dataDir, secrets, ports);
  const state = { postgres, redis, minio, clickhouse, stopping: false };
  supervise(state, 'web', 'web', () => spawnLogged('sh', ['web/entrypoint.sh', 'node', 'web/server.js'], {
    source: 'web',
    cwd: path.join(bundleDir, 'web'),
    env,
  }), () => state.stopping);
  await waitForHttp(`http://127.0.0.1:${ports.web}/auth/sign-in`);
  supervise(state, 'worker', 'worker', () => spawnLogged(path.join(bundleDir, 'node', 'bin', 'node'), ['worker/dist/index.js'], {
    source: 'worker',
    cwd: bundleDir,
    env: { ...env, PORT: String(ports.worker) },
  }), () => state.stopping);
  await waitForPort(ports.worker);
  return state;
}

export async function stopServices(state) {
  if (!state) return;
  state.stopping = true;
  const children = [state.worker, state.web, state.clickhouse, state.minio, state.redis];
  for (const child of children) stopChild(child);
  await Promise.all(children.map((child) => waitForExit(child, 20_000)));
  for (const child of children) {
    if (!child || child.exitCode !== null) continue;
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      child.kill('SIGKILL');
    }
  }
  if (state.postgres?.bin && state.postgres?.data) {
    await run(path.join(state.postgres.bin, 'pg_ctl'), ['-D', state.postgres.data, '-m', 'fast', '-w', '-t', '10', 'stop'], {
      env: state.postgres.env,
    }).catch(() => {});
  }
}
