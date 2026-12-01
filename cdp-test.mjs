// Real-time headless playtest driver: launches Chrome with CDP, loads the game,
// waits in REAL time, then reads #debug (game state) and any page errors.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const PORT = 9333;
const URL = process.argv[2] ?? 'http://localhost:8080/?shot=test&seed=7';
const WAIT_MS = parseInt(process.argv[3] ?? '45000', 10);

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
await sleep(2500);

const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res) => { ws.onopen = res; });
let id = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result ?? msg.error); pending.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description ?? ''));
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
};
const send = (method, params) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params ?? {} })); });
await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: URL });
console.log(`navigating to ${URL}, waiting ${WAIT_MS / 1000}s real time...`);
await sleep(WAIT_MS);
const r = await send('Runtime.evaluate', { expression: `document.getElementById('debug').textContent`, returnByValue: true });
console.log('DEBUG:', r?.result?.value);
console.log('ERRORS:', consoleErrors.length ? consoleErrors : 'none');
chrome.kill();
process.exit(0);
