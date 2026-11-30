/* tools/eval.cjs — buka halaman, jalankan satu ekspresi, cetak hasil.
   Pakai: node tools/eval.cjs <url> "<ekspresi JS>" [tungguMs] */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9666;
const URL_ = process.argv[2] || 'http://127.0.0.1:8787/';
const EXPR = process.argv[3] || '1+1';
const WAIT = Number(process.argv[4] || 8000);
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });

  try {
    let ok = false;
    for (let i = 0; i < 60 && !ok; i++) {
      await sleep(250);
      try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); ok = true; } catch {}
    }
    const page = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0;
    const pending = new Map();
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const { resolve, reject } = pending.get(m.id);
        pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.navigate', { url: URL_ });
    await sleep(WAIT);

    const r = await send('Runtime.evaluate', { expression: EXPR, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      console.log('EXCEPTION:', r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    } else {
      console.log(JSON.stringify(r.result?.value, null, 2));
    }
  } finally {
    chrome.kill();
  }
})();
