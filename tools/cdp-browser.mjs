// Headless Chrome over the DevTools protocol, for play-testing and screenshots without a visible
// window (Node 22: built-in fetch and WebSocket, nothing to install). Not part of the game.
//
//   node tools/cdp-browser.mjs --url "http://127.0.0.1:8123/?seed=3" [--wait "expr"] [--eval "expr"]
//                              [--shot out.jpg] [--quality 82] [--size 1280x720] [--timeout 60000]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openBrowser({ width = 1280, height = 720, port = 9300 + Math.floor(Math.random() * 400) } = {}) {
  const chrome = CHROME_PATHS.find((p) => existsSync(p));
  if (!chrome) throw new Error('Chrome not found; set CHROME_PATH');
  // The profile lives in the OS temp folder, never inside the repository being recorded.
  const profile = mkdtempSync(join(tmpdir(), 'ditbury-chrome-'));
  const proc = spawn(chrome, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required', // audio runs (muted) without a click, so tests can check it
    'about:blank',
  ], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 100 && !targets; i++) {
    await sleep(150);
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { targets = null; }
  }
  if (!targets) throw new Error('Chrome did not open its debugging port');
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let nextId = 1;
  const pending = new Map();
  const logs = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      logs.push(`[${msg.params.type}] ` + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      logs.push(`[exception] ${d.exception?.description ?? d.text} @${d.url ?? ''}:${d.lineNumber}`);
    } else if (msg.method === 'Log.entryAdded') {
      logs.push(`[${msg.params.entry.level}] ${msg.params.entry.text} ${msg.params.entry.url ?? ''}`);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    logs,
    send,
    evaluate,
    async goto(url) { await send('Page.navigate', { url }); },
    async waitFor(expression, timeout = 60000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        try { if (await evaluate(`!!(${expression})`)) return true; } catch { /* page still loading */ }
        await sleep(200);
      }
      throw new Error(`timed out waiting for ${expression}`);
    },
    async screenshot(file, quality = 82) {
      const r = await send('Page.captureScreenshot', { format: file.endsWith('.png') ? 'png' : 'jpeg', quality, fromSurface: true });
      const buf = Buffer.from(r.data, 'base64');
      writeFileSync(file, buf);
      return buf.length;
    },
    async close() {
      try { await send('Browser.close'); } catch { /* already gone */ }
      ws.close();
      await sleep(400);
      try { proc.kill(); } catch { /* exited */ }
      for (let i = 0; i < 10; i++) {
        try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(300); }
      }
    },
  };
}

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('cdp-browser.mjs')) {
  const url = arg('url');
  if (url) {
    const [w, h] = arg('size', '1280x720').split('x').map(Number);
    const b = await openBrowser({ width: w, height: h });
    try {
      await b.goto(url);
      await b.waitFor(arg('wait', 'window.__ditbury && window.__ditbury.ready'), Number(arg('timeout', 60000)));
      const ev = arg('eval');
      if (ev) console.log('eval:', JSON.stringify(await b.evaluate(ev), null, 1));
      const shot = arg('shot');
      if (shot) console.log('shot:', shot, await b.screenshot(shot, Number(arg('quality', 82))), 'bytes');
    } catch (e) {
      console.log('error:', e.message);
    } finally {
      for (const l of b.logs) console.log(l);
      await b.close();
    }
  }
}
