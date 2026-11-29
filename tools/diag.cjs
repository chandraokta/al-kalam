/* tools/diag.cjs — muat halaman, cetak error konsol/exception. */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9555;
const URL_ = process.argv[2] || 'http://127.0.0.1:8787/?page=2';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'diag-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });

  try {
    let ver = null;
    for (let i = 0; i < 60 && !ver; i++) {
      await sleep(250);
      try { ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch {}
    }
    const page = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL_)}`, { method: 'PUT' })).json();
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0;
    const logs = [];
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails;
        logs.push('EXC: ' + (d.exception?.description || d.text));
      }
      if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
        logs.push(m.params.type.toUpperCase() + ': ' + (m.params.args || []).map(a => a.value ?? a.description).join(' '));
      }
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
        logs.push('LOG: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
      }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const mid = ++id;
      const h = ev => { const m = JSON.parse(ev.data); if (m.id === mid) { ws.removeEventListener('message', h); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } };
      ws.addEventListener('message', h);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');
    await send('Page.navigate', { url: URL_ });
    await sleep(7000);

    const state = await send('Runtime.evaluate', {
      expression: `JSON.stringify({ tracks: document.querySelectorAll('.track').length, err: document.querySelector('.queue-empty')?.textContent || null })`,
      returnByValue: true,
    });
    console.log('STATE:', state.result?.value);
    console.log('LOGS:');
    console.log(logs.length ? logs.join('\n') : '(tidak ada error)');
  } finally {
    chrome.kill();
  }
})();
