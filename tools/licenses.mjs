// Controlla le licenze delle dipendenze e il registro dei materiali.
// Con --notices <file> scrive invece i testi delle licenze distribuite con il gioco.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';

const RUNTIME = new Set([
  'MIT',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'Zlib',
  'Apache-2.0',
  '0BSD',
]);
const FONTS = new Set(['OFL-1.1']);
// Strumenti di sviluppo: si usano ma non si distribuiscono.
const DEVELOPMENT = new Set([...RUNTIME, 'MPL-2.0', 'BlueOak-1.0.0', 'CC0-1.0', 'Python-2.0']);
const MEDIA = new Set(
  '.png .jpg .jpeg .webp .gif .ktx2 .hdr .exr .glb .gltf .obj .fbx .blend .wav .mp3 .ogg .flac .woff .woff2 .ttf .otf .mp4'.split(
    ' ',
  ),
);

const errors = [];
const notices = [];
const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'));
for (const [path, info] of Object.entries(packages)) {
  if (!path || info.link) continue;
  const name = path.replace(/^.*node_modules\//, '');
  const development = info.dev || info.devOptional;
  const allowed = development ? DEVELOPMENT : name.startsWith('@fontsource/') ? FONTS : RUNTIME;
  if (!allowed.has(info.license))
    errors.push(`${name}@${info.version}: licenza "${info.license ?? 'assente'}" non ammessa`);
  if (!development && existsSync(path)) {
    const file = readdirSync(path).find((f) => /^(licen[cs]e|copying)/i.test(f));
    const text = file
      ? readFileSync(join(path, file), 'utf8').trim()
      : `Licenza ${info.license}. Il pacchetto non include il testo.`;
    notices.push(`${name} ${info.version} (${info.license})\n\n${text}`);
  }
}

const target = process.argv.indexOf('--notices');
if (target > 0) {
  const output = process.argv[target + 1];
  writeFileSync(output, notices.join(`\n\n${'='.repeat(72)}\n\n`) + '\n');
  console.log(`${basename(output)}: ${notices.length} licenze`);
} else checkAssets();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Licenze a posto: ${Object.keys(packages).length - 1} pacchetti.`);

function checkAssets() {
  const register = readFileSync('ASSETS.md', 'utf8');
  const files = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    {
      encoding: 'utf8',
    },
  )
    .split('\0')
    .filter((f) => MEDIA.has(extname(f).toLowerCase()));
  for (const file of files) {
    // Una riga può coprire un file o un'intera cartella.
    if (!register.includes(`\`${file}\``) && !register.includes(`\`${dirname(file)}/\``))
      errors.push(`${file}: manca in ASSETS.md`);
  }
}
