// Makes a long still picture of one whole history on the sheet, from the top of the real past down to its ending,
// with headless Chrome. No motion: the history is complete and the view is fixed on the full stretch.
// Usage: node qa/long-scroll.mjs <history number, 1 or 2 ...> <output.png> [pixels per sheet unit, default 1.5]
//        [traces | traces-to-ending] [paper=#rrggbb]
import childProcess from 'node:child_process';
import filesystem from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const historyNumber = Number(process.argv[2]);
const outputPath = path.resolve(process.argv[3]);
const pixelsPerSheetUnit = Number(process.argv[4]) || 1.5;
const projectDirectory = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const pageUrl = url.pathToFileURL(path.join(projectDirectory, 'index.html')).href + '?panels=hidden&beat=60';
const browserPath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const DEBUGGING_PORT = 9340 + historyNumber;
const SIDE_MARGIN_SHEET_UNITS = 50;

function sleep(milliseconds) { return new Promise(function (resolve) { setTimeout(resolve, milliseconds); }); }
const browserProcess = childProcess.spawn(browserPath, [
  '--headless=new', '--hide-scrollbars', '--window-size=1600,1000', '--remote-debugging-port=' + DEBUGGING_PORT,
  '--user-data-dir=' + path.join(projectDirectory, 'qa', 'shots', '.long-scroll-profile-' + historyNumber), '--allow-file-access-from-files', 'about:blank',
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
socket.addEventListener('message', function (messageEvent) {
  const message = JSON.parse(messageEvent.data);
  if (message.id && pendingReplies[message.id]) { pendingReplies[message.id](message); delete pendingReplies[message.id]; }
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
await send('Page.navigate', { url: pageUrl });
for (let attempt = 0; attempt < 150; attempt++) {
  if (await evaluate('typeof window.historyStill === "function" && document.fonts.status === "loaded"')) break;
  await sleep(200);
}
await sleep(1500);
// Only the sheet: every floating panel is taken away.
await evaluate('(function () { var style = document.createElement("style"); style.textContent = "body > *:not(#stage) { display: none !important; }"; document.head.appendChild(style); })()');
const stretch = await evaluate('window.historyStill(' + (historyNumber - 1) + ')');
const viewWidthSheetUnits = stretch.right - stretch.left + 2 * SIDE_MARGIN_SHEET_UNITS;
// With "traces" as an argument, every history's faint trace lies under this one, and the scroll runs to the sheet's end.
// With "traces-to-ending", the traces lie under it but the scroll still ends at this history's ending (the deck's cover).
const runsToSheetEnd = process.argv.indexOf('traces') >= 0;
const showsEveryTrace = runsToSheetEnd || process.argv.indexOf('traces-to-ending') >= 0;
// With "paper=#f2ede2" as an argument, the sheet is drawn on that flat colour instead of its own grained paper.
const paperArgument = process.argv.filter(function (argument) { return /^paper=#[0-9a-fA-F]{6}$/.test(argument); })[0];
if (paperArgument) {
  const paperColour = paperArgument.slice('paper='.length);
  await evaluate('(function () { var style = document.createElement("style"); style.textContent = ".sheet-fill { fill: ' + paperColour + ' !important; } rect[fill=\\"url(#grain)\\"] { display: none; } html, body { background: ' + paperColour + ' !important; }"; document.head.appendChild(style); })()');
}
const viewHeightSheetUnits = (runsToSheetEnd ? stretch.sheetBottom : stretch.bottom) - stretch.top;
await send('Emulation.setDeviceMetricsOverride', { width: Math.round(viewWidthSheetUnits), height: Math.round(viewHeightSheetUnits), deviceScaleFactor: pixelsPerSheetUnit, mobile: false });
await sleep(800);
await evaluate('window.historyStillView(' + JSON.stringify({ x: stretch.left - SIDE_MARGIN_SHEET_UNITS, y: stretch.top, width: viewWidthSheetUnits, height: viewHeightSheetUnits }) + ', ' + showsEveryTrace + ')');
await sleep(2500);
await evaluate('window.historyStillView(' + JSON.stringify({ x: stretch.left - SIDE_MARGIN_SHEET_UNITS, y: stretch.top, width: viewWidthSheetUnits, height: viewHeightSheetUnits }) + ', ' + showsEveryTrace + ')');
await sleep(1500);
const screenshot = await send('Page.captureScreenshot', { format: 'png' });
filesystem.writeFileSync(outputPath, Buffer.from(screenshot.data, 'base64'));
console.log('wrote ' + outputPath + ': history ' + historyNumber + ' (seed ' + stretch.seed + ', ' + stretch.ending + '), ' + Math.round(viewWidthSheetUnits * pixelsPerSheetUnit) + ' × ' + Math.round(viewHeightSheetUnits * pixelsPerSheetUnit) + ' pixels');
socket.close();
browserProcess.kill();
process.exit(0);
