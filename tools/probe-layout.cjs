/* tools/probe-layout.cjs — cek tumpang tindih header & isi pada desktop */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9790;
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'probe2-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });
  try {
    let ok = false;
    for (let i = 0; i < 80 && !ok; i++) {
      await sleep(250);
      try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); ok = true; } catch {}
    }
    const page = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0; const pending = new Map();
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const { resolve, reject } = pending.get(m.id); pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const mid = ++id; pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) return { error: r.exceptionDetails.exception?.description };
      return r.result ? r.result.value : null;
    };

    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:8787/?page=2' });
    for (let i = 0; i < 60; i++) {
      await sleep(500);
      const n = await evaluate(`document.querySelectorAll('.track').length`).catch(() => 0);
      if (n > 0) break;
    }
    await sleep(1000);

    const out = await evaluate(`(() => {
      const R = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; };
      const card = document.querySelector('.lp-verse.is-current');
      const body = document.querySelector('.lp-body');
      return {
        topbar: R('.topbar'),
        main: R('.main'),
        lpHead: R('.lp-head'),
        lpBody: R('.lp-body'),
        card: card ? (() => { const r = card.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; })() : null,
        bodyScroll: body ? { top: Math.round(body.scrollTop), sh: body.scrollHeight, ch: body.clientHeight } : null,
        stage: R('.stage'),
        queueBar: R('.queue-toggle'),
        bar: R('.playerbar'),
        overlapHeader: (() => {
          const h = document.querySelector('.lp-head').getBoundingClientRect();
          const c = card && card.getBoundingClientRect();
          return c ? Math.round(h.bottom - c.top) : null;
        })(),
      };
    })()`);
    console.log(JSON.stringify(out, null, 2));
  } finally {
    chrome.kill();
  }
})();
