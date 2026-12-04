// Records the page playing, with its sound, as a 1920×1080 video, using headless Chrome and ffmpeg.
// Usage: node qa/record.mjs <glimpses|individual|corporate|cover|collapse> <output.mp4>
// Beside the video it writes <output>.log.json: what the caption and the panels said at every moment of the video,
// from which the highlights are cut.
import childProcess from 'node:child_process';
import filesystem from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const scenarioName = process.argv[2];
const outputPath = path.resolve(process.argv[3]);
const projectDirectory = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const pageUrl = url.pathToFileURL(path.join(projectDirectory, 'index.html')).href;
const browserPath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const VIDEO_WIDTH_PIXELS = 1920;
const VIDEO_HEIGHT_PIXELS = 1080;
const FRAMES_PER_SECOND = 30;
const DEBUGGING_PORT = 9333 + ['glimpses', 'individual', 'corporate', 'cover', 'collapse'].indexOf(scenarioName);
const startsAtTheCover = scenarioName === 'glimpses' || scenarioName === 'cover';
const LONGEST_RECORDING_SECONDS = 30 * 60;
const READING_PAUSE_SECONDS = 5;
const POINTING_PAUSE_SECONDS = 1.2;

// Each scenario: the address to open, and what to press on each panel (matched by the panel's headline).
const SCENARIOS = {
  glimpses: { query: '?panels=shown', birth: null, answers: [] },
  // Only the cover: its background fading in, then Enter, and the first moments of playback (to stitch onto a recording).
  cover: { query: '?panels=shown', birth: null, answers: [] },
  // Only the end of the first history: from a few events before the Great Collapse into the second history (to splice in).
  collapse: { query: '?panels=shown&beat=' + 141, birth: null, answers: [] },
  // An innocent person: born in 2004, votes for the kind world, and is given a history that ends with the machines.
  individual: {
    query: '?mode=interventions&panels=shown&life=1078', birth: { year: 2004, month: 5 },
    answers: [
      { headline: /who will you be/i, press: /^Individual/i },
      { headline: /you are one person/i, press: /^Begin/i },
      { headline: /held back/i, press: /restrict AI/i },
      { headline: /basic income/i, press: /wider safety net/i },
      { headline: /surveillance/i, press: /^Vote for less/i },
    ],
  },
  // A corporate head who puts power and wealth first at every turning point and pursues Corporate Dominion.
  corporate: {
    query: '?mode=interventions&panels=shown&draw=openai', birth: { year: 1985, month: 4 },
    answers: [
      { headline: /who will you be/i, press: /^Corporate/i },
      { headline: /^you are /i, press: /^Continue/i },
      { headline: /which future/i, press: /Corporate Dominion/i },
      { headline: /what do you put first/i, pressDetail: /^Power & wealth/i },
    ],
  },
};
const scenario = SCENARIOS[scenarioName];
if (!scenario) { console.error('Unknown scenario ' + scenarioName); process.exit(1); }

function sleep(milliseconds) { return new Promise(function (resolve) { setTimeout(resolve, milliseconds); }); }

// The sound: everything the page sends to the loudspeakers is also sent to a recorder inside the page.
const SOUND_CAPTURE_SCRIPT = `(function () {
  var originalConnect = AudioNode.prototype.connect;
  window.soundCapture = { startedAtEpochMilliseconds: null, chunks: [], recorder: null };
  AudioNode.prototype.connect = function (target) {
    if (target instanceof AudioDestinationNode) {
      var audioContext = target.context;
      if (!audioContext.captureDestination) {
        audioContext.captureDestination = audioContext.createMediaStreamDestination();
        var recorder = new MediaRecorder(audioContext.captureDestination.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 });
        recorder.ondataavailable = function (event) { if (event.data.size) window.soundCapture.chunks.push(event.data); };
        recorder.onstart = function () { window.soundCapture.startedAtEpochMilliseconds = Date.now(); };
        recorder.start(1000);
        window.soundCapture.recorder = recorder;
      }
      originalConnect.call(this, audioContext.captureDestination);
    }
    return originalConnect.apply(this, arguments);
  };
  window.finishSoundCapture = function () {
    return new Promise(function (resolve) {
      var capture = window.soundCapture;
      if (!capture.recorder) { resolve(''); return; }
      capture.recorder.onstop = function () {
        var reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result).split(',')[1] || ''); };
        reader.readAsDataURL(new Blob(capture.chunks, { type: 'audio/webm' }));
      };
      capture.recorder.stop();
    });
  };
})();`;

const profileDirectory = path.join(projectDirectory, 'qa', 'shots', '.record-profile-' + scenarioName);
const browserProcess = childProcess.spawn(browserPath, [
  '--headless=new', '--hide-scrollbars', '--window-size=' + VIDEO_WIDTH_PIXELS + ',' + VIDEO_HEIGHT_PIXELS,
  '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=' + DEBUGGING_PORT, '--user-data-dir=' + profileDirectory,
  '--force-device-scale-factor=1', '--allow-file-access-from-files', 'about:blank',
], { stdio: 'ignore' });

async function pageTargetSocketUrl() {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const targets = await (await fetch('http://127.0.0.1:' + DEBUGGING_PORT + '/json')).json();
      const pageTarget = targets.filter(function (target) { return target.type === 'page'; })[0];
      if (pageTarget) return pageTarget.webSocketDebuggerUrl;
    } catch (connectionError) { /* the browser is still starting */ }
    await sleep(200);
  }
  throw new Error('The browser did not start.');
}

const socket = new WebSocket(await pageTargetSocketUrl());
await new Promise(function (resolve) { socket.addEventListener('open', resolve); });
let nextMessageId = 1;
const pendingReplies = {};
let latestFrame = null;
socket.addEventListener('message', function (messageEvent) {
  const message = JSON.parse(messageEvent.data);
  if (message.id && pendingReplies[message.id]) { pendingReplies[message.id](message); delete pendingReplies[message.id]; return; }
  if (message.method === 'Page.screencastFrame') {
    latestFrame = Buffer.from(message.params.data, 'base64');
    socket.send(JSON.stringify({ id: nextMessageId++, method: 'Page.screencastFrameAck', params: { sessionId: message.params.sessionId } }));
  }
});
function send(method, params) {
  return new Promise(function (resolve, reject) {
    const messageId = nextMessageId++;
    pendingReplies[messageId] = function (message) { if (message.error) reject(new Error(method + ': ' + message.error.message)); else resolve(message.result); };
    socket.send(JSON.stringify({ id: messageId, method: method, params: params || {} }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression: expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error('In the page: ' + JSON.stringify(result.exceptionDetails.exception || result.exceptionDetails.text));
  return result.result.value;
}

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: VIDEO_WIDTH_PIXELS, height: VIDEO_HEIGHT_PIXELS, deviceScaleFactor: 1, mobile: false });
await send('Page.addScriptToEvaluateOnNewDocument', { source: SOUND_CAPTURE_SCRIPT });
await send('Page.navigate', { url: pageUrl + scenario.query });
for (let attempt = 0; attempt < 150; attempt++) {
  if (await evaluate('typeof window.historyPlayback === "function" && document.fonts.status === "loaded"')) break;
  await sleep(200);
}
await sleep(2500);
// The cover's background fades in when the page opens, before the recording can start: it is put back to its
// unfaded state here and released once the recording runs, so the fade is in the video.
const coverFadeIsRestaged = startsAtTheCover && await evaluate(`(function () {
  var coverImage = document.getElementById('cover-image');
  if (!coverImage || !coverImage.classList.contains('is-shown')) return false;
  coverImage.style.transition = 'none';
  coverImage.classList.remove('is-shown');
  void coverImage.offsetWidth;
  coverImage.style.transition = '';
  return true;
})()`);
if (coverFadeIsRestaged) await sleep(600);

// The picture: the newest frame the browser has painted is written to ffmpeg thirty times a second by the clock.
const silentVideoPath = outputPath.replace(/\.mp4$/, '.silent.mp4');
const encoder = childProcess.spawn('ffmpeg', [
  '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FRAMES_PER_SECOND), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FRAMES_PER_SECOND), silentVideoPath,
], { stdio: ['pipe', 'inherit', 'inherit'] });
await send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: VIDEO_WIDTH_PIXELS, maxHeight: VIDEO_HEIGHT_PIXELS, everyNthFrame: 1 });
while (!latestFrame) await sleep(50);
const videoStartEpochMilliseconds = Date.now();
let writtenFrameCount = 0;
let distinctFrameCount = 0;
let previousFrame = null;
const frameTimer = setInterval(function () {
  const dueFrameCount = Math.floor((Date.now() - videoStartEpochMilliseconds) * FRAMES_PER_SECOND / 1000);
  while (writtenFrameCount < dueFrameCount) {
    if (latestFrame !== previousFrame) { distinctFrameCount++; previousFrame = latestFrame; }
    encoder.stdin.write(latestFrame);
    writtenFrameCount++;
  }
}, 8);
function videoSeconds() { return (Date.now() - videoStartEpochMilliseconds) / 1000; }

const STATE_EXPRESSION = `(function () {
  var playback = window.historyPlayback();
  var panel = document.getElementById('choice-panel');
  var panelShown = !panel.hidden;
  return {
    beat: playback.beat, totalBeats: playback.totalBeats, isPlaying: playback.isPlaying,
    kicker: document.getElementById('caption-kicker').textContent, headline: document.getElementById('caption-headline').textContent,
    panelHeadline: panelShown ? document.getElementById('choice-headline').textContent : '',
    panelKicker: panelShown ? document.getElementById('choice-kicker').textContent : '',
    buttons: panelShown ? Array.prototype.map.call(document.querySelectorAll('#choice-options > button'), function (button) {
      var box = button.getBoundingClientRect();
      var detail = button.querySelector('small');
      return { title: button.querySelector('strong').textContent, detail: detail ? detail.textContent : '', x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }) : [],
    coverShown: !document.getElementById('play-overlay').hidden && getComputedStyle(document.getElementById('play-overlay')).display !== 'none' && getComputedStyle(document.getElementById('play-overlay')).opacity !== '0',
  };
})()`;

const timeline = [];
function noteState(state, action) {
  const last = timeline[timeline.length - 1];
  const entry = { seconds: +videoSeconds().toFixed(2), beat: +state.beat.toFixed(2), kicker: state.kicker, headline: state.headline, panel: state.panelHeadline };
  if (action) entry.action = action;
  if (action || !last || last.headline !== entry.headline || last.panel !== entry.panel || last.kicker !== entry.kicker) timeline.push(entry);
}
async function pointAndPress(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x, y: y });
  await sleep(POINTING_PAUSE_SECONDS * 1000);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x, y: y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x, y: y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: VIDEO_WIDTH_PIXELS - 4, y: VIDEO_HEIGHT_PIXELS / 2 });
}

if (startsAtTheCover) {
  // The cover's background fades in, the cover is held for a while, then Enter is pressed.
  if (coverFadeIsRestaged) { await sleep(1000); await evaluate('document.getElementById("cover-image").classList.add("is-shown")'); await sleep(3200); }
  await sleep(6000);
  const enterCentre = await evaluate('(function () { var box = document.getElementById("play-big").getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()');
  await pointAndPress(enterCentre.x, enterCentre.y);
}

if (scenarioName === 'collapse') {
  await sleep(1500);
  const playCentre = await evaluate('(function () { var box = document.getElementById("play-button").getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()');
  await pointAndPress(playCentre.x, playCentre.y);
}

let hasPlayed = false;
let stillSince = null;
let finished = false;
let endingPanelSeenAt = null;
let highestBeatSeen = 0;
while (!finished && videoSeconds() < LONGEST_RECORDING_SECONDS) {
  const state = await evaluate(STATE_EXPRESSION);
  noteState(state);
  if (state.isPlaying) { hasPlayed = true; stillSince = null; }
  if (state.panelHeadline) {
    if (/when were you born/i.test(state.panelHeadline)) {
      await sleep(2500);
      // The year and the month are picked the way a visitor does: the field is pressed, then the value in its list.
      for (const pick of [{ fieldIndex: 0, value: scenario.birth.year }, { fieldIndex: 1, value: scenario.birth.month }]) {
        const fieldCentre = await evaluate('(function () { var box = document.querySelectorAll("#choice-options .birth-value")[' + pick.fieldIndex + '].getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()');
        await pointAndPress(fieldCentre.x, fieldCentre.y);
        await sleep(700);
        const optionCentre = await evaluate('(function () { var option = document.querySelectorAll("#choice-options .birth-field")[' + pick.fieldIndex + '].querySelector(".birth-option[data-value=\\"' + pick.value + '\\"]"); option.scrollIntoView({ block: "center" }); var box = option.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()');
        await pointAndPress(optionCentre.x, optionCentre.y);
        await sleep(500);
      }
      const continueButton = (await evaluate(STATE_EXPRESSION)).buttons.filter(function (button) { return /^Continue/.test(button.title); })[0];
      await pointAndPress(continueButton.x, continueButton.y);
      noteState(state, 'birth entered');
      await sleep(800);
      continue;
    }
    if (/the end of your history/i.test(state.panelKicker)) {
      // The ending panel is held, then the recording stops.
      if (endingPanelSeenAt === null) { endingPanelSeenAt = videoSeconds(); noteState(state, 'ending panel'); }
      if (videoSeconds() - endingPanelSeenAt > 12) finished = true;
      await sleep(250);
      continue;
    }
    const answer = scenario.answers.filter(function (candidate) { return candidate.headline.test(state.panelHeadline); })[0];
    if (!answer) throw new Error('No answer for the panel "' + state.panelHeadline + '" with ' + JSON.stringify(state.buttons.map(function (button) { return button.title; })));
    const chosenButton = state.buttons.filter(function (button) { return answer.pressDetail ? answer.pressDetail.test(button.detail) : answer.press.test(button.title); })[0];
    if (!chosenButton) throw new Error('No button for the panel "' + state.panelHeadline + '" among ' + JSON.stringify(state.buttons));
    await sleep(READING_PAUSE_SECONDS * 1000);
    await pointAndPress(chosenButton.x, chosenButton.y);
    noteState(state, 'pressed ' + chosenButton.title);
    await sleep(800);
    continue;
  }
  if (scenarioName === 'cover' && hasPlayed && state.beat > 1.5) finished = true;
  if (scenarioName === 'collapse' && hasPlayed && state.beat > 154) finished = true;
  if (scenarioName === 'glimpses' && hasPlayed) {
    // The Glimpses loop: the recording ends when the loop starts again.
    if (state.beat >= state.totalBeats - 0.05 || state.beat < highestBeatSeen - 50) finished = true;
    highestBeatSeen = Math.max(highestBeatSeen, state.beat);
    if (!state.isPlaying) { if (stillSince === null) stillSince = videoSeconds(); if (videoSeconds() - stillSince > 6) finished = true; }
  }
  await sleep(200);
}


clearInterval(frameTimer);
const recordedSeconds = videoSeconds();
await send('Page.stopScreencast');
const soundBase64 = await evaluate('window.finishSoundCapture()');
const soundStartedAtEpochMilliseconds = await evaluate('window.soundCapture.startedAtEpochMilliseconds');
await new Promise(function (resolve) { encoder.on('close', resolve); encoder.stdin.end(); });
filesystem.writeFileSync(outputPath.replace(/\.mp4$/, '.log.json'), JSON.stringify({ scenario: scenarioName, seconds: recordedSeconds, distinctFrames: distinctFrameCount, timeline: timeline }, null, 1));
if (soundBase64) {
  const soundPath = outputPath.replace(/\.mp4$/, '.sound.webm');
  filesystem.writeFileSync(soundPath, Buffer.from(soundBase64, 'base64'));
  const soundDelaySeconds = (soundStartedAtEpochMilliseconds - videoStartEpochMilliseconds) / 1000;
  const mux = childProcess.spawnSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', silentVideoPath, '-itsoffset', soundDelaySeconds.toFixed(3), '-i', soundPath,
    '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-af', 'aresample=async=1:first_pts=0', '-shortest', '-movflags', '+faststart', outputPath,
  ], { stdio: 'inherit' });
  if (mux.status === 0) { filesystem.unlinkSync(silentVideoPath); filesystem.unlinkSync(soundPath); }
  console.log('sound starts ' + soundDelaySeconds.toFixed(2) + ' s into the video');
} else {
  filesystem.renameSync(silentVideoPath, outputPath);
  console.log('NO SOUND was captured');
}
console.log('wrote ' + outputPath + ': ' + recordedSeconds.toFixed(1) + ' s, ' + (distinctFrameCount / recordedSeconds).toFixed(1) + ' distinct frames a second');
socket.close();
browserProcess.kill();
process.exit(0);
