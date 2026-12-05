/* tools/probe-half.cjs — uji pemilihan setengah juz lewat UI */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9791;
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'half-'));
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
      if (r.exceptionDetails) return { error: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
      return r.result ? r.result.value : null;
    };

    await send('Page.enable');
    await send('Page.navigate', { url: 'http://127.0.0.1:8787/?page=2' });
    for (let i = 0; i < 60; i++) {
      await sleep(500);
      const n = await evaluate(`document.querySelectorAll('.track').length`).catch(() => 0);
      if (n > 0) break;
    }

    const before = await evaluate(`(() => {
      document.querySelector('[data-scope="half"]').click();
      return true;
    })()`);
    await sleep(3000);

    const info = await evaluate(`(() => {
      const sel = document.getElementById('unitSelect');
      return {
        options: sel.options.length,
        first: sel.options[0] && sel.options[0].value,
        last: sel.options.length ? sel.options[sel.options.length-1].value : null,
        label: document.getElementById('unitLabel').textContent,
        hizb: window.__alkalam.state.hizb,
      };
    })()`);

    await evaluate(`(() => {
      const sel = document.getElementById('unitSelect');
      sel.value = '2';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(5000);

    const after = await evaluate(`(() => {
      const a = window.__alkalam;
      return {
        label: document.getElementById('unitLabel').textContent,
        hizb: a.state.hizb,
        count: a.state.verses.length,
        firstKey: a.state.verses[0] && a.state.verses[0].key,
        rows: document.querySelectorAll('.track').length,
      };
    })()`);

    console.log(JSON.stringify({ before: info, after }, null, 2));
  } finally {
    chrome.kill();
  }
})();
