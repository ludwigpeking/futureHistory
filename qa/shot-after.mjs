// Opens the page, runs a few expressions in it (each followed by a short wait), then writes a screenshot.
// Usage: node qa/shot-after.mjs "<query>" <output.png> [<expression> ...]
import childProcess from 'node:child_process';
import filesystem from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const query = process.argv[2];
const outputPath = path.resolve(process.argv[3]);
const expressions = process.argv.slice(4);
const projectDirectory = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const pageUrl = url.pathToFileURL(path.join(projectDirectory, 'index.html')).href + (query ? '?' + query : '');
const DEBUGGING_PORT = 9360;
function sleep(milliseconds) { return new Promise(function (resolve) { setTimeout(resolve, milliseconds); }); }
const browserProcess = childProcess.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--hide-scrollbars', '--window-size=1920,1080', '--remote-debugging-port=' + DEBUGGING_PORT,
  '--user-data-dir=' + path.join(projectDirectory, 'qa', 'shots', '.shot-after-profile'), '--allow-file-access-from-files', 'about:blank',
], { stdio: 'ignore' });
let socketUrl = null;
for (let attempt = 0; attempt < 100 && !socketUrl; attempt++) {
  try {
    const targets = await (await fetch('http://127.0.0.1:' + DEBUGGING_PORT + '/json')).json();
    const pageTarget = targets.filter(function (target) { return target.type === 'page'; })[0];
    if (pageTarget) socketUrl = pageTarget.webSocketDebuggerUrl;
  } catch (connectionError) { await sleep(200); }
}
const socket = new WebSocket(socketUrl);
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
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: pageUrl });
await sleep(6000);
for (const expression of expressions) {
  const result = await send('Runtime.evaluate', { expression: expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) console.log('In the page: ' + JSON.stringify(result.exceptionDetails.exception || result.exceptionDetails.text));
  await sleep(900);
}
const screenshot = await send('Page.captureScreenshot', { format: 'png' });
filesystem.writeFileSync(outputPath, Buffer.from(screenshot.data, 'base64'));
console.log('wrote ' + outputPath);
socket.close();
browserProcess.kill();
process.exit(0);
