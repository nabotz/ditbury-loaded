// Scripted play-tests in headless Chrome: load the game with ?test, run a list of steps
// (hold controls for N simulation steps, move the mouse, evaluate checks), and save frames.
//   node tools/playtest.mjs <scenario-file.mjs> [--port 8123]
// A scenario exports `query` and `async run(t)`, where t has hold(controls, steps), mouse(dx, dy),
// eval(expr), shot(name) and log(...).
import { openBrowser } from './cdp-browser.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const file = process.argv[2];
const port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '8123';
const outDir = process.env.PLAYTEST_OUT ?? '.';
const scenario = await import(pathToFileURL(resolve(file)).href);
const b = await openBrowser({ width: 1280, height: 720 });
try {
  await b.goto(`http://127.0.0.1:${port}/${scenario.query ?? '?test'}`);
  await b.waitFor('window.__ditbury && window.__ditbury.ready', 90000);
  const t = {
    eval: (expr) => b.evaluate(expr),
    hold: (controls, steps) => b.evaluate(`(() => { const g = window.__ditbury; g.input.script = ${JSON.stringify(controls)}; g.steps(${steps}); g.input.script = null; return true; })()`),
    mouse: (dx, dy) => b.evaluate(`(() => { const g = window.__ditbury; g.input.mouseDX += ${dx}; g.input.mouseDY += ${dy}; g.steps(1); return true; })()`),
    shot: async (name) => console.log('shot', name, await b.screenshot(`${outDir}/${name}`, 80)),
    log: (...a) => console.log(...a),
  };
  await scenario.run(t);
} catch (e) {
  console.log('error:', e.message);
} finally {
  for (const l of b.logs.filter((x) => !x.includes('favicon'))) console.log(l);
  await b.close();
}
