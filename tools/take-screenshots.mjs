// Takes the entry's screenshots: for each row of shots.json, open the game in headless Chrome at
// 1280x720 with the row's query (screenshot mode replays a seeded scene for a fixed number of
// steps), wait until the game says the frame is ready, and save a JPEG under screenshots/.
// Lowers the JPEG quality until the file fits the gate's 256 KiB.
//   node serve.ts --port 8123 &   node tools/take-screenshots.mjs [--only name] [--port 8123]
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { openBrowser } from './cdp-browser.mjs';

const MAX_BYTES = 256 * 1024 - 2048;
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d);
const port = opt('port', '8123');
const only = opt('only', null);
const outDir = opt('out', 'screenshots');
const shots = JSON.parse(readFileSync('shots.json', 'utf8')).filter((s) => !only || s.name.includes(only));

mkdirSync(outDir, { recursive: true });
const browser = await openBrowser({ width: 1280, height: 720 });
try {
  for (const shot of shots) {
    await browser.goto(`http://127.0.0.1:${port}/${shot.query}`);
    await browser.waitFor('window.__ditbury && window.__ditbury.shotReady', 120000);
    let quality = 88;
    let bytes = Infinity;
    while (quality >= 40) {
      bytes = await browser.screenshot(`${outDir}/${shot.name}`, quality);
      if (bytes <= MAX_BYTES) break;
      quality -= 6;
    }
    console.log(`${shot.name}: ${bytes} bytes at q${quality} (${statSync(`${outDir}/${shot.name}`).size})`);
  }
} finally {
  const errors = browser.logs.filter((l) => /exception|error/i.test(l) && !l.includes('favicon'));
  for (const l of errors) console.log(l);
  await browser.close();
}
