// Builds the mock lesson video (apps/web/public/mock-media/lesson-video.webm): a 5-minute, low-frame-rate
// "counting apples" clip, so the real player, resume and progress events can be exercised without any provider.
// Uses Playwright's bundled ffmpeg (VP9). Usage: node scripts/make-mock-video.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ffmpeg = path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright');
const dir = fs.readdirSync(ffmpeg).find((d) => d.startsWith('ffmpeg-'));
if (!dir) throw new Error('Playwright ffmpeg not found: run `npx playwright install ffmpeg`');
const exe = path.join(ffmpeg, dir, process.platform === 'win32' ? 'ffmpeg-win64.exe' : 'ffmpeg-linux');
const OUT = path.resolve('apps/web/public/mock-media/lesson-video.webm');
const FPS = 2;
const SECONDS = 300;
const W = 640;
const H = 360;

const SCENES = [
  { until: 40, title: 'What is Addition?', line: 'Addition means putting numbers together.' },
  { until: 100, title: '2 + 1 = 3', line: 'Two apples and one apple make three apples.' },
  { until: 160, title: '3 + 2 = 5', line: 'Count on from the bigger number: 3… 4, 5!' },
  { until: 220, title: '4 + 2 = 6', line: 'Four and two more make six.' },
  { until: 280, title: '7 + 3 = 10', line: 'Seven and three make ten. Well done!' },
  { until: 301, title: 'Great job! 🎉', line: 'Now try the Game Practice.' },
];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function frame(t) {
  const scene = SCENES.find((s) => t < s.until);
  const apples = Math.min(10, 1 + Math.floor((t % 20) / 2));
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  const dots = Array.from({ length: apples }, (_, i) => `<circle cx="${140 + i * 40}" cy="250" r="15" fill="#ef4444"/><rect x="${138 + i * 40}" y="228" width="4" height="9" fill="#65a30d"/>`).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#312e81"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    <text x="320" y="110" font-family="Arial, sans-serif" font-weight="700" font-size="46" fill="#fde047" text-anchor="middle">${esc(scene.title)}</text>
    <text x="320" y="165" font-family="Arial, sans-serif" font-size="24" fill="#ffffff" text-anchor="middle">${esc(scene.line)}</text>
    ${dots}
    <text x="320" y="320" font-family="Arial, sans-serif" font-size="18" fill="#c7d2fe" text-anchor="middle">ALS sample lesson video · ${mm}:${ss}</text>
  </svg>`);
}

const proc = spawn(exe, [
  '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', 'pipe:0',
  '-an', '-c:v', 'libvpx-vp9', '-b:v', '45k', '-g', String(FPS * 10), '-deadline', 'good', '-cpu-used', '5', '-row-mt', '1', OUT,
], { stdio: ['pipe', 'inherit', 'pipe'] });
let errLog = '';
proc.stderr.on('data', (d) => (errLog += d));
for (let i = 0; i < SECONDS * FPS; i++) {
  const jpg = await sharp(frame(i / FPS)).jpeg({ quality: 80 }).toBuffer();
  if (!proc.stdin.write(jpg)) await new Promise((r) => proc.stdin.once('drain', r));
}
proc.stdin.end();
const code = await new Promise((r) => proc.on('close', r));
if (code !== 0) {
  console.error(errLog.slice(-2000));
  process.exit(code);
}
console.log('wrote', OUT, `${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
