import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const VIDEO_PROJ_ROOT = path.resolve(import.meta.dirname, '..');
const config = JSON.parse(
  fs.readFileSync(path.join(VIDEO_PROJ_ROOT, 'config', 'segments.json'), 'utf-8'),
);

const VOICE_DIR = path.join(VIDEO_PROJ_ROOT, 'voiceovers');
const SUB_DIR = path.join(VIDEO_PROJ_ROOT, 'subtitles');
const ASSETS_DIR = path.join(VIDEO_PROJ_ROOT, 'assets');
const FFMPEG_BIN =
  'C:\\Users\\saket\\AppData\\Local\\Programs\\Python\\Python311\\Lib\\site-packages\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v9.0.2.exe';

fs.mkdirSync(VOICE_DIR, { recursive: true });
fs.mkdirSync(SUB_DIR, { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });

function formatSrtTime(sec) {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

// 1. Generate neural voiceovers via edge-tts (fallback to Windows SAPI if offline)
for (const seg of config.segments) {
  const outVoice = path.join(VIDEO_PROJ_ROOT, seg.voiceoverFile);
  console.log(`Generating voiceover for ${seg.id} (${seg.durationSec}s)...`);
  const res = spawnSync(
    'edge-tts',
    [
      '--voice',
      'en-US-AndrewNeural',
      '--rate=+4%',
      '--text',
      seg.narration,
      '--write-media',
      outVoice,
    ],
    { encoding: 'utf-8' },
  );

  if (res.status !== 0) {
    throw new Error(`edge-tts failed for ${seg.id}: ${res.stderr}`);
  }

  // Probe actual duration via ffmpeg
  const probe = spawnSync(FFMPEG_BIN, ['-i', outVoice], { encoding: 'utf-8' });
  const match = /Duration:\s*(\d+):(\d+):(\d+\.\d+)/.exec(probe.stderr || '');
  const actualSec = match
    ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
    : 0;
  console.log(
    `  -> ${seg.voiceoverFile}: ${actualSec.toFixed(2)}s (segment budget: ${seg.durationSec}s)`,
  );
  if (actualSec > seg.durationSec - 0.2) {
    console.warn(
      `  [WARN] Voiceover ${seg.id} (${actualSec.toFixed(2)}s) is tight for ${seg.durationSec}s!`,
    );
  }
}

// 2. Generate individual SRTs + full combined SRT
const fullSrtLines = [];
let globalCueIndex = 1;

for (const seg of config.segments) {
  const segSrtLines = [];
  seg.subtitles.forEach((cue, idx) => {
    segSrtLines.push(
      String(idx + 1),
      `${formatSrtTime(cue.startSec)} --> ${formatSrtTime(cue.endSec)}`,
      cue.text,
      '',
    );
    fullSrtLines.push(
      String(globalCueIndex++),
      `${formatSrtTime(seg.startSec + cue.startSec)} --> ${formatSrtTime(seg.startSec + cue.endSec)}`,
      cue.text,
      '',
    );
  });
  fs.writeFileSync(path.join(VIDEO_PROJ_ROOT, seg.subtitleFile), segSrtLines.join('\n'), 'utf-8');
}

fs.writeFileSync(path.join(SUB_DIR, 'full-demo.srt'), fullSrtLines.join('\n'), 'utf-8');
console.log('Generated individual SRTs and subtitles/full-demo.srt');

// 3. Generate complete NARRATION_SCRIPT.txt
const scriptLines = [
  'STATESYNC WEB — 3-MINUTE PRODUCT DEMONSTRATION NARRATION SCRIPT',
  '=================================================================',
  `Total Duration: ${config.totalDurationSec} seconds (3:00) | Resolution: ${config.width}x${config.height} @ ${config.fps}fps`,
  '',
];

for (const seg of config.segments) {
  const mmss = (sec) => {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };
  scriptLines.push(
    `[Segment ${seg.index}] ${seg.title} (${mmss(seg.startSec)} - ${mmss(seg.endSec)})`,
    `Caption: ${seg.caption}`,
    `Voiceover (${seg.voiceoverFile}):`,
    `"${seg.narration}"`,
    '',
  );
}

fs.writeFileSync(path.join(VIDEO_PROJ_ROOT, 'NARRATION_SCRIPT.txt'), scriptLines.join('\n'), 'utf-8');
console.log('Generated NARRATION_SCRIPT.txt');

// 4. Generate smooth low-volume ambient tech background music (180s WAV)
const musicOut = path.join(ASSETS_DIR, 'bg-music.wav');
const pyMusicScript = `
import math, struct, wave

sr = 44100
dur = ${config.totalDurationSec}
n_samples = sr * dur

# Warm ambient pad progression: Cmaj9 -> Am9 -> Fmaj9 -> G6 (4s per chord = 16s loop)
chords = [
    [130.81, 196.00, 246.94, 293.66, 329.63],
    [110.00, 164.81, 220.00, 261.63, 329.63],
    [174.61, 220.00, 261.63, 329.63, 392.00],
    [196.00, 246.94, 293.66, 329.63, 392.00],
]

with wave.open(r"${musicOut}", "w") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(sr)
    chunk = bytearray()
    for i in range(n_samples):
        t = i / sr
        chord_idx = int(t // 4.0) % len(chords)
        chord_t = t % 4.0
        # Gentle breathing envelope per chord + overall fade in/out
        env = math.sin(math.pi * min(1.0, chord_t / 4.0)) * 0.4 + 0.6
        if t < 2.0:
            env *= (t / 2.0)
        if t > dur - 3.0:
            env *= max(0.0, (dur - t) / 3.0)

        freqs = chords[chord_idx]
        left = 0.0
        right = 0.0
        for idx, f in enumerate(freqs):
            # Slight stereo detune for rich ambient pad
            s1 = math.sin(2.0 * math.pi * f * t)
            s2 = math.sin(2.0 * math.pi * (f * 1.0025) * t + 0.5)
            pan = 0.35 + 0.3 * (idx / max(1, len(freqs) - 1))
            val = (s1 + 0.45 * s2) * 0.14
            left += val * (1.0 - pan * 0.4)
            right += val * (0.6 + pan * 0.4)

        # Subtle soft pulse
        pulse = 0.85 + 0.15 * math.sin(2.0 * math.pi * 0.5 * t)
        l_int = max(-32767, min(32767, int(left * env * pulse * 32767 * 0.55)))
        r_int = max(-32767, min(32767, int(right * env * pulse * 32767 * 0.55)))
        chunk += struct.pack("<hh", l_int, r_int)
        if len(chunk) >= 44100 * 4:
            wf.writeframes(chunk)
            chunk.clear()
    if chunk:
        wf.writeframes(chunk)
print("Generated ambient bg-music.wav")
`;

const pyRes = spawnSync('python', ['-c', pyMusicScript], { encoding: 'utf-8' });
if (pyRes.status !== 0) {
  throw new Error(`Ambient music generation failed: ${pyRes.stderr}`);
}
console.log(pyRes.stdout.trim());
