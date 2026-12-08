
const path = require('path');
const fs = require('fs');
const os = require('os');

const archive = path.join(__dirname, 'app.bin');

if (!process.env.DATABASE_URL) {
  console.error(
    [
      'peaking: DATABASE_URL is not set.',
      '',
      'Peaking stores its data in PostgreSQL. Start it with, for example:',
      '  DATABASE_URL="postgresql://<user>:<password>@localhost:5432/peaking" PORT=3000 ./peaking-linux',
      '',
      'Create the tables once first (needs the source repo): npx prisma db push',
    ].join('\n')
  );
  process.exit(1);
}

function unpack(archiveFile, dest) {
  const buf = require('zlib').gunzipSync(fs.readFileSync(archiveFile));
  const headerLen = buf.readUInt32BE(0);
  const header = JSON.parse(buf.subarray(4, 4 + headerLen).toString());
  const base = 4 + headerLen;
  fs.mkdirSync(dest, { recursive: true });
  for (const e of header.entries) {
    const target = path.join(dest, e.p);
    if (e.d) {
      fs.mkdirSync(target, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, buf.subarray(base + e.o, base + e.o + e.n), { mode: e.m });
    }
  }
}

function readBuildId(archiveFile) {
  const buf = require('zlib').gunzipSync(fs.readFileSync(archiveFile));
  const headerLen = buf.readUInt32BE(0);
  return JSON.parse(buf.subarray(4, 4 + headerLen).toString()).buildId;
}

function pickCacheRoot() {
  const candidates = [
    process.env.PEAKING_HOME,
    process.env.XDG_CACHE_HOME && path.join(process.env.XDG_CACHE_HOME, 'peaking'),
    path.join(os.homedir(), '.cache', 'peaking'),
    path.join(os.tmpdir(), 'peaking-' + (os.userInfo().username || 'user')),
  ].filter(Boolean);
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch (_) {

    }
  }
  throw new Error('peaking: no writable directory found to unpack into. Set PEAKING_HOME.');
}

const buildId = readBuildId(archive);
const appDir = path.join(pickCacheRoot(), buildId);
const marker = path.join(appDir, '.complete');

if (!fs.existsSync(marker)) {
  console.log('peaking: first run, unpacking to ' + appDir + ' ...');
  fs.rmSync(appDir, { recursive: true, force: true });
  unpack(archive, appDir);
  fs.writeFileSync(marker, new Date().toISOString());
}

process.env.HOSTNAME = process.env.HOSTNAME || '0.0.0.0';
process.env.PORT = process.env.PORT || '3000';

const { spawn } = require('child_process');
const child = spawn(process.execPath, [path.join(appDir, 'server.js')], {
  cwd: appDir,
  stdio: 'inherit',
  env: { ...process.env, PKG_EXECPATH: 'PKG_INVOKE_NODEJS' },
});
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => child.kill(sig));
}
child.on('exit', (code, signal) => process.exit(code === null ? (signal ? 1 : 0) : code));
