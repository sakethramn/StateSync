import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const VIDEO_PROJ_ROOT = path.resolve(import.meta.dirname, '..');
const config = JSON.parse(
  fs.readFileSync(path.join(VIDEO_PROJ_ROOT, 'config', 'segments.json'), 'utf-8'),
);

const OUT_DIR = path.join(VIDEO_PROJ_ROOT, 'output');
const SEG_OUT_DIR = path.join(OUT_DIR, 'segments');
const FFMPEG_BIN =
  'C:\\Users\\saket\\AppData\\Local\\Programs\\Python\\Python311\\Lib\\site-packages\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v9.0.2.exe';

fs.mkdirSync(SEG_OUT_DIR, { recursive: true });

function runRemotion(args) {
  const res = spawnSync('npx.cmd', ['remotion', ...args], {
    cwd: VIDEO_PROJ_ROOT,
    stdio: 'inherit',
    shell: true,
  });
  if (res.status !== 0) {
    throw new Error(`Remotion failed for args: ${args.join(' ')}`);
  }
}

console.log('=== Rendering 8 individual modular segments ===');
const segInputs = [];
for (const seg of config.segments) {
  const outPath = path.join('output', 'segments', seg.outputFile);
  console.log(`\nRendering ${seg.compositionId} -> ${outPath} (${seg.durationSec}s)...`);
  runRemotion(['render', 'src/index.ts', seg.compositionId, outPath]);
  segInputs.push('-i', outPath);
}

console.log('\n=== Assembling final 3-minute master MP4 ===');
const n = config.segments.length;
const filterStreams = config.segments.map((_, i) => `[${i}:v][${i}:a]`).join('');
const ffmpegArgs = [
  '-y',
  ...segInputs,
  '-filter_complex',
  `${filterStreams}concat=n=${n}:v=1:a=1[v][a]`,
  '-map',
  '[v]',
  '-map',
  '[a]',
  '-t',
  String(config.totalDurationSec),
  '-c:v',
  'libx264',
  '-preset',
  'fast',
  '-crf',
  '20',
  '-pix_fmt',
  'yuv420p',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-movflags',
  '+faststart',
  path.join('output', 'statesync-3min-demo.mp4'),
];

const mux = spawnSync(FFMPEG_BIN, ffmpegArgs, { cwd: VIDEO_PROJ_ROOT, stdio: 'inherit' });
if (mux.status !== 0) {
  throw new Error('FFmpeg assembly failed');
}

console.log('\nAll 8 segments and output/statesync-3min-demo.mp4 rendered successfully.');
