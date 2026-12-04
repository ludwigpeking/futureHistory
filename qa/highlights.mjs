// Cuts the highlight reel from the recordings made by qa/record.mjs. An edit only: nothing is recorded here.
// Usage: node qa/highlights.mjs   (writes recordings/highlights.mp4)
import childProcess from 'node:child_process';
import filesystem from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const projectDirectory = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const recordingsDirectory = path.join(projectDirectory, 'recordings');
const FADE_SECONDS = 0.4;
const TIMELINE = 'recordings/glimpses_full.mp4';
// The end of the first history, recorded again after the blackout was made to wait a second (node qa/record.mjs collapse).
const COLLAPSE = 'recordings/collapse_new.mp4';
const INTERVENTION = 'recordings/recorded intervention.mp4';
// Each cut: the recording, where it starts and ends in that recording (seconds), how many times faster it plays,
// and whether it fades in from black and out to black. Cuts that follow each other without a fade join directly.
const CUTS = [
  // The timeline, about 1:19 on screen.
  { file: TIMELINE, start: 0, end: 11, speed: 2, fadeIn: true, fadeOut: false, shows: 'The cover, twice as fast' },
  { file: TIMELINE, start: 11, end: 25, speed: 1, fadeIn: false, fadeOut: true, shows: 'Enter; the real past begins' },
  { file: TIMELINE, start: 118, end: 127, speed: 3, fadeIn: true, fadeOut: true, shows: 'We are here; a new future, three times as fast' },
  { file: TIMELINE, start: 183.4, end: 188.4, speed: 1, fadeIn: true, fadeOut: true, shows: 'Monumental event: AGI Arrives' },
  { file: TIMELINE, start: 291.3, end: 296.3, speed: 1, fadeIn: true, fadeOut: true, shows: 'Monumental event: The Singularity' },
  { file: COLLAPSE, start: 17.1, end: 27.1, speed: 1, fadeIn: true, fadeOut: true, shows: 'The dark end: The Great Collapse, with the later blackout' },
  { file: TIMELINE, start: 347, end: 349, speed: 1, fadeIn: true, fadeOut: true, shows: 'The turning points end: The Butlerian Accord' },
  // The intervention, 0:19 on screen, twice as fast.
  { file: INTERVENTION, start: 1, end: 19, speed: 2, fadeIn: true, fadeOut: true, shows: 'Intervention, 0:01 to 0:19, twice as fast' },
  { file: INTERVENTION, start: 26, end: 46, speed: 2, fadeIn: true, fadeOut: true, shows: 'Intervention, 0:26 to 0:46, twice as fast' },
  // The landscape closes the reel.
  { file: TIMELINE, start: 349, end: 383, speed: 1, fadeIn: true, fadeOut: true, shows: 'The landscape, to the end' },
];

const partPaths = [];
let reelSeconds = 0;
CUTS.forEach(function (cut, cutIndex) {
  const sourceSeconds = cut.end - cut.start;
  const shownSeconds = sourceSeconds / cut.speed;
  const partPath = path.join(recordingsDirectory, 'highlight-part-' + String(cutIndex).padStart(2, '0') + '.mp4');
  const fadeOutStart = (shownSeconds - FADE_SECONDS).toFixed(3);
  const videoFilters = ['setpts=PTS/' + cut.speed, 'fps=30'];
  // A hold: the picture stands still for a while at one moment of the cut and then goes on; the cut keeps its length
  // (its last moments fall away) and its sound is not touched.
  if (cut.holdSeconds) {
    videoFilters.push('split[beforeHold][afterHold];[beforeHold]trim=end=' + cut.holdAt + ',setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=' + cut.holdSeconds + '[heldPart];'
      + '[afterHold]trim=start=' + cut.holdAt + ',setpts=PTS-STARTPTS[restPart];[heldPart][restPart]concat=n=2:v=1:a=0');
  }
  const audioFilters = ['atempo=' + cut.speed];
  if (cut.fadeIn) { videoFilters.push('fade=t=in:st=0:d=' + FADE_SECONDS); audioFilters.push('afade=t=in:st=0:d=' + FADE_SECONDS); }
  if (cut.fadeOut) { videoFilters.push('fade=t=out:st=' + fadeOutStart + ':d=' + FADE_SECONDS); audioFilters.push('afade=t=out:st=' + fadeOutStart + ':d=' + FADE_SECONDS); }
  const result = childProcess.spawnSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-ss', String(cut.start), '-t', sourceSeconds.toFixed(3), '-i', path.join(projectDirectory, cut.file),
    '-vf', videoFilters.join(','), '-af', audioFilters.join(','), '-t', shownSeconds.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', partPath,
  ], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error('Could not cut: ' + cut.shows);
  const minutes = Math.floor(reelSeconds / 60);
  console.log(minutes + ':' + (reelSeconds - 60 * minutes).toFixed(1).padStart(4, '0') + '  ' + shownSeconds.toFixed(1).padStart(4) + ' s  ' + cut.shows);
  reelSeconds += shownSeconds;
  partPaths.push(partPath);
});
const listPath = path.join(recordingsDirectory, 'highlight-parts.txt');
filesystem.writeFileSync(listPath, partPaths.map(function (partPath) { return "file '" + partPath.split(path.sep).join('/') + "'"; }).join('\n'));
const reelPath = path.join(recordingsDirectory, 'highlights.mp4');
const joined = childProcess.spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', '-movflags', '+faststart', reelPath], { stdio: 'inherit' });
if (joined.status !== 0) throw new Error('Could not join the parts');
partPaths.concat([listPath]).forEach(function (temporaryPath) { filesystem.unlinkSync(temporaryPath); });
console.log('wrote ' + reelPath + ', ' + reelSeconds.toFixed(1) + ' s planned');
