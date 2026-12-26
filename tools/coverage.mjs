#!/usr/bin/env node
// Measures what the trip page runs in a real browser.
//
//     node tools/coverage.mjs
//
// index.html is the whole page: it fetches data/trips.json, renders the trip
// picker, the direction chips, the leg table and the sortable headers from one
// inline script. The harness serves the repository at /singgah/, waits for the
// table to fill, switches direction, sorts by a column, and opens another trip
// from the picker.
//
// Prints the ranges V8 executed per document. Exits non-zero when a check fails,
// so a run that breaks the page is red.
//
// Needs Node 22 or newer (the CDP client is the global WebSocket) and a
// Chrome/Chromium binary (CHROME_PATH overrides the search).

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { collect } = require('./v8-coverage.cjs');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PREFIX = '/singgah/';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (request, response) => {
  let path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (!path.startsWith(PREFIX)) {
    response.writeHead(404);
    response.end('not found');
    return;
  }
  path = path.slice(PREFIX.length - 1);
  if (path === '/' || path.endsWith('/')) path += 'index.html';
  const file = join(ROOT, path);
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}${PREFIX}`;

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok, detail });
}

async function evaluate(cdp, sessionId, expression) {
  const result = await cdp.send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    sessionId
  );
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }
  return result.result.value;
}

let result;
try {
  result = await collect({
    url: base,
    settleMs: 800,
    setup: async ({ cdp, sessionId, sleep }) => {
      // The page fills itself from data/trips.json, so nothing is there until the
      // fetch resolves.
      for (let i = 0; i < 40; i++) {
        const ready = await evaluate(cdp, sessionId, 'document.querySelectorAll("#pick-list button").length > 0');
        if (ready) break;
        await sleep(150);
      }
      // The page opens on the picker; a trip is chosen the way a visitor chooses one.
      await evaluate(cdp, sessionId, 'document.querySelector("#pick-list button").click()');
      for (let i = 0; i < 40; i++) {
        const ready = await evaluate(cdp, sessionId, 'document.querySelectorAll("#rows tr").length > 0');
        if (ready) break;
        await sleep(150);
      }
      const first = JSON.parse(
        await evaluate(
          cdp,
          sessionId,
          `JSON.stringify({
            trips: document.querySelectorAll("#pick-list button").length,
            rows: document.querySelectorAll("#rows tr").length,
            count: document.getElementById("count").textContent,
            chips: document.querySelectorAll("#chips button").length,
            sorts: document.getElementById("hr").querySelectorAll("th[data-k]").length,
          })`
        )
      );
      check('the picker offers the trips', first.trips > 0, JSON.stringify(first.trips));
      check('the table renders the legs of the first trip', first.rows > 0, JSON.stringify(first.rows));
      check('the direction chips and sortable headers are there', first.chips > 0 && first.sorts > 0, JSON.stringify([first.chips, first.sorts]));

      const sorted = JSON.parse(
        await evaluate(
          cdp,
          sessionId,
          `(function () {
            const rows = () => [...document.querySelectorAll("#rows tr")].map((r) => r.textContent.trim().slice(0, 40));
            const before = rows();
            const head = document.getElementById("hr").querySelector("th[data-k]");
            head.click();
            const afterFirst = rows();
            head.click();
            const afterSecond = rows();
            return JSON.stringify({before, afterFirst, afterSecond});
          })()`
        )
      );
      check(
        'sorting a column reorders the rows, and a second click reorders them the other way',
        sorted.before.length > 0 &&
          JSON.stringify(sorted.before) !== JSON.stringify(sorted.afterFirst) &&
          JSON.stringify(sorted.afterFirst) !== JSON.stringify(sorted.afterSecond),
        JSON.stringify({first: sorted.before.slice(0, 2), second: sorted.afterFirst.slice(0, 2)})
      );

      const chip = JSON.parse(
        await evaluate(
          cdp,
          sessionId,
          `(function () {
            const buttons = [...document.querySelectorAll("#chips button")];
            const target = buttons.find((b) => !b.classList.contains("on")) || buttons[0];
            const before = document.getElementById("count").textContent;
            target.click();
            // The page re-renders the chips, so the pressed state is read from the new ones.
            const now = [...document.querySelectorAll("#chips button")].find((b) => b.dataset.v === target.dataset.v);
            return JSON.stringify({pressed: now ? now.classList.contains("on") : false, changed: document.getElementById("count").textContent !== before, before, after: document.getElementById("count").textContent});
          })()`
        )
      );
      check('a direction chip changes what the page counts', chip.changed === true, JSON.stringify({before: chip.before.slice(0, 40), after: chip.after.slice(0, 40)}));

      const other = JSON.parse(
        await evaluate(
          cdp,
          sessionId,
          `(async function () {
            const buttons = [...document.querySelectorAll("#pick-list button")];
            if (buttons.length < 2) return JSON.stringify({skipped: true});
            const head = document.getElementById("head").textContent;
            buttons[1].click();
            await new Promise((r) => setTimeout(r, 300));
            return JSON.stringify({skipped: false, changed: document.getElementById("head").textContent !== head, rows: document.querySelectorAll("#rows tr").length});
          })()`
        )
      );
      check(
        'opening another trip renders its own legs',
        other.skipped || (other.changed && other.rows > 0),
        JSON.stringify(other)
      );
      await sleep(50);
    },
  });
} finally {
  server.close();
}

for (const { name, ok, detail } of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ' :: got ' + detail}`);
}

const totals = new Map();
for (const entry of result.scripts) {
  if (!entry.url) continue;
  let covered = 0;
  let total = 0;
  for (const fn of entry.functions) {
    for (const range of fn.ranges) {
      total += 1;
      if (range.count > 0) covered += 1;
    }
  }
  const previous = totals.get(entry.url) || { covered: 0, total: 0 };
  totals.set(entry.url, { covered: previous.covered + covered, total: previous.total + total });
}
const files = [...totals.entries()]
  .map(([url, counts]) => ({ url, ...counts }))
  .sort((a, b) => a.url.localeCompare(b.url));
const covered = files.reduce((n, f) => n + f.covered, 0);
const total = files.reduce((n, f) => n + f.total, 0);
console.log(`browser coverage (singgah): ${files.length} documents, ranges ${covered}/${total}`);
for (const f of files) console.log(`  ${new URL(f.url).pathname} ${f.covered}/${f.total}`);
for (const error of result.consoleErrors) console.error(`page error: ${error}`);

process.exit(checks.every((c) => c.ok) ? 0 : 1);
