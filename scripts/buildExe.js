const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs-extra');

const zlib = require('zlib');

const stage = path.resolve('.pkg-stage');
const appDir = path.join(stage, 'app');

function packDir(dir, outFile, meta) {
  const entries = [];
  const chunks = [];
  let offset = 0;
  (function walk(rel) {
    for (const name of fs.readdirSync(path.join(dir, rel)).sort()) {
      const relPath = path.join(rel, name);
      const full = path.join(dir, relPath);
      const st = fs.lstatSync(full);
      if (st.isDirectory()) {
        entries.push({ p: relPath, d: true });
        walk(relPath);
      } else if (st.isFile()) {
        const data = fs.readFileSync(full);
        entries.push({ p: relPath, o: offset, n: data.length, m: st.mode & 0o777 });
        chunks.push(data);
        offset += data.length;
      }
    }
  })('');
  const header = Buffer.from(JSON.stringify({ ...meta, entries }));
  const len = Buffer.alloc(4);
  len.writeUInt32BE(header.length);
  fs.writeFileSync(outFile, zlib.gzipSync(Buffer.concat([len, header, ...chunks]), { level: 9 }));
}

function run(cmd) {
  execSync(cmd, { stdio: 'inherit' });
}

async function build() {
  console.log('1. Generating Prisma client and building Next.js (standalone)...');
  run('npx prisma generate');
  run('npx next build');

  console.log('2. Assembling a self-contained bundle in .pkg-stage/ ...');
  fs.emptyDirSync(stage);
  fs.copySync('.next/standalone', appDir, { dereference: true });
  for (const f of fs.readdirSync(appDir)) if (f.startsWith('.env')) fs.removeSync(path.join(appDir, f));
  fs.copySync('.next/static', path.join(appDir, '.next', 'static'));
  if (fs.existsSync('public')) fs.copySync('public', path.join(appDir, 'public'));
  const buildId = fs.readFileSync(path.join(appDir, '.next', 'BUILD_ID'), 'utf8').trim();
  packDir(appDir, path.join(stage, 'app.bin'), { buildId });
  fs.removeSync(appDir);
  fs.copySync('scripts/pkg-entry.js', path.join(stage, 'entry.js'));
  fs.writeJsonSync(path.join(stage, 'package.json'), {
    name: 'peaking-bundle',
    version: '1.0.0',
    bin: 'entry.js',
    pkg: { assets: ['app.bin'] },
  });

  console.log('3. Packaging into a single Linux executable...');
  fs.ensureDirSync('dist');
  run(
    'npx --yes @yao-pkg/pkg .pkg-stage --target node22-linux-x64 --output dist/peaking-linux'
  );

  console.log('Built dist/peaking-linux (single file, no other files needed)');
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
