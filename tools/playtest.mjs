// Scripted play-tests in headless Chrome: load the game with ?test, run a list of steps
// (hold controls for N simulation steps, move the mouse, evaluate checks), and save frames.
//   node tools/playtest.mjs <scenario-file.mjs> [--port 8123]
// A scenario exports `query` and `async run(t)`, where t has hold(controls, steps), mouse(dx, dy),
// eval(expr), shot(name), log(...), check(label, ok, detail), key(code, ms) and wait(ms).
// Every check prints one verdict line, `PASS: label` or `FAIL: label`; the run ends with a
// `verdict:` count and exits 1 if any check failed, the page threw, the scenario stopped on an
// error, or it made no check at all, so a batch can count real results.
import { openBrowser } from './cdp-browser.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// Windows virtual-key codes for the keys the tests press for real.
const VK = { Enter: 13, Escape: 27, KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, KeyF: 70, KeyE: 69, KeyM: 77, KeyP: 80, KeyQ: 81, KeyT: 84, KeyC: 67, ShiftLeft: 16, Space: 32 };

const file = process.argv[2];
const port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '8123';
const outDir = process.env.PLAYTEST_OUT ?? '.';
const scenario = await import(pathToFileURL(resolve(file)).href);
const b = await openBrowser({ width: 1280, height: 720 });
const tally = { pass: 0, fail: 0 };
const log = (...a) => {
  if (typeof a[0] === 'string' && a[0].startsWith('PASS:')) tally.pass++;
  if (typeof a[0] === 'string' && a[0].startsWith('FAIL:')) tally.fail++;
  console.log(...a);
};
let stopped = null;
try {
  await b.goto(`http://127.0.0.1:${port}/${scenario.query ?? '?test'}`);
  await b.waitFor('window.__ditbury && window.__ditbury.ready', 90000);
  // a real key press through the browser's own input, held for `ms` of real time
  const key = async (code, ms = 80) => {
    const k = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
    await b.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k, windowsVirtualKeyCode: VK[code] ?? 0 });
    await new Promise((r) => setTimeout(r, ms));
    await b.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k, windowsVirtualKeyCode: VK[code] ?? 0 });
  };
  const t = {
    eval: (expr) => b.evaluate(expr),
    hold: (controls, steps) => b.evaluate(`(() => { const g = window.__ditbury; g.input.script = ${JSON.stringify(controls)}; g.steps(${steps}); g.input.script = null; return true; })()`),
    mouse: (dx, dy) => b.evaluate(`(() => { const g = window.__ditbury; g.input.mouseDX += ${dx}; g.input.mouseDY += ${dy}; g.steps(1); return true; })()`),
    shot: async (name) => console.log('shot', name, await b.screenshot(`${outDir}/${name}`, 80)),
    log,
    check: (label, ok, detail) => {
      log(`${ok ? 'PASS' : 'FAIL'}: ${label}`, ...(detail === undefined ? [] : [typeof detail === 'string' ? detail : JSON.stringify(detail)]));
      return !!ok;
    },
    key,
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    logs: b.logs,
  };
  await scenario.run(t);
} catch (e) {
  stopped = e.message;
  console.log('error:', e.message);
} finally {
  for (const l of b.logs.filter((x) => !x.includes('favicon'))) console.log(l);
  await b.close();
}
const thrown = b.logs.filter((l) => l.startsWith('[exception]')).length;
if (thrown) log(`FAIL: the page threw ${thrown} exception${thrown === 1 ? '' : 's'}`);
if (stopped) log(`FAIL: the scenario stopped: ${stopped}`);
if (!tally.pass && !tally.fail) log('FAIL: the scenario made no check');
console.log(`verdict: ${tally.pass} pass, ${tally.fail} fail`);
process.exitCode = tally.fail ? 1 : 0;
