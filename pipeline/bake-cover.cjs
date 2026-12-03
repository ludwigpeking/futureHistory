'use strict';
// Bakes the cover's texture: opens index.html?bake=cover in headless Chrome or Edge, where the page lays out every
// history, paints all their arrows, dots and ending marks onto one canvas and hands it back as a WebP image; writes it
// to cover.webp beside index.html. The page shows that image on the cover at once and fades it in over three seconds;
// without it, the page paints the cover live (slower). Re-run after story-data.js changes.
// Usage: node pipeline/bake-cover.cjs
const childProcess = require('node:child_process');
const filesystem = require('node:fs');
const path = require('node:path');
const url = require('node:url');

const projectDirectory = path.join(__dirname, '..');
const browserCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
];
const browserPath = browserCandidates.find(function (candidate) { return filesystem.existsSync(candidate); });
if (!browserPath) { console.error('No Chrome or Edge found.'); process.exit(1); }

const profileDirectory = path.join(projectDirectory, 'qa', 'shots', '.profile');
filesystem.mkdirSync(profileDirectory, { recursive: true });
const pageUrl = url.pathToFileURL(path.join(projectDirectory, 'index.html')).href + '?bake=cover';
const result = childProcess.spawnSync(browserPath, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1500,1150', '--virtual-time-budget=120000',
  '--user-data-dir=' + profileDirectory, '--dump-dom', pageUrl,
], { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 30 });
const match = /<textarea id="baked-cover"[^>]*>data:image\/webp;base64,([A-Za-z0-9+/=]+)<\/textarea>/.exec(result.stdout || '');
if (!match) { console.error('The page did not return a baked cover.'); process.exit(1); }
const imageBytes = Buffer.from(match[1], 'base64');
filesystem.writeFileSync(path.join(projectDirectory, 'cover.webp'), imageBytes);
console.log('Wrote cover.webp (' + (imageBytes.length / 1024).toFixed(0) + ' KB).');
