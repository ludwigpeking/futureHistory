// Plays the simulated futures as ordinary games: every actor, the player's seat included, is run by the
// game's own smart bot, with no scripted choices. Each seed is one complete history. The player's seat rotates
// through every role the game lets a player take (game-roles.mjs), one role per seed in the picker's order.
// Usage: node run-histories.mjs <projectDirectory> <outputDirectory> [historyCount] [firstSeed]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { playableRoles } from './game-roles.mjs';

const [projectDirectory, outputDirectory, historyCountText, firstSeedText] = process.argv.slice(2);
const historyCount = Number(historyCountText || 115);
const firstSeed = Number(firstSeedText || 1001);
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
// fork-run.mjs with the bot's own policy and a fork year past the end plays one uninterrupted game.
const NO_FORK_YEAR = '9999';
mkdirSync(outputDirectory, { recursive: true });
const roles = await playableRoles(projectDirectory);
function seatOfSeed(seed) { return roles[(seed - firstSeed) % roles.length].id; }

function runHistoryProcess(seed) {
  return new Promise(function (resolve, reject) {
    const outputPath = join(outputDirectory, 'history-' + seed + '.json');
    const child = spawn(process.execPath, [join(scriptDirectory, 'fork-run.mjs'), projectDirectory, String(seed), NO_FORK_YEAR, 'status_quo', '0', outputPath, seatOfSeed(seed)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let summary = '';
    child.stdout.on('data', function (chunk) { summary += chunk; });
    child.on('exit', function (exitCode) {
      if (exitCode !== 0) { reject(new Error('seed ' + seed + ' exited ' + exitCode)); return; }
      writeFileSync(outputPath.replace('.json', '.log'), summary);
      process.stdout.write(summary);
      resolve();
    });
  });
}

const seeds = [];
for (let seedIndex = 0; seedIndex < historyCount; seedIndex++) seeds.push(firstSeed + seedIndex);

// At most 14 processes at a time.
const startTime = Date.now();
let nextSeedIndex = 0;
function runNext() {
  if (nextSeedIndex >= seeds.length) return Promise.resolve();
  const seed = seeds[nextSeedIndex++];
  return runHistoryProcess(seed).then(runNext);
}
const lanes = [];
for (let laneIndex = 0; laneIndex < Math.min(14, seeds.length); laneIndex++) lanes.push(runNext());
await Promise.all(lanes);
console.log(seeds.length + ' histories finished in ' + ((Date.now() - startTime) / 1000).toFixed(0) + ' s');
