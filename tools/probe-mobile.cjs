/* tools/probe-mobile.cjs — periksa elemen lirik pada ukuran ponsel */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9788;
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-'));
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
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await send('Page.navigate', { url: 'http://127.0.0.1:8787/?page=2' });

    for (let i = 0; i < 60; i++) {
      await sleep(500);
      const n = await evaluate(`document.querySelectorAll('.track').length`).catch(() => 0);
      if (n > 0) break;
    }
    await evaluate(`document.getElementById('btnLyric').click()`);
    await sleep(1500);

    const out = await evaluate(`(() => {
      const cur = document.getElementById('lyricCurrent');
      const cs = getComputedStyle(cur);
      const body = document.querySelector('.lyric-body');
      const range = document.createRange();
      range.selectNodeContents(cur);
      const r = range.getBoundingClientRect();
      return {
        text: cur.textContent.slice(0, 40),
        html: cur.innerHTML.slice(0, 120),
        fontSize: cs.fontSize,
        lineHeight: cs.lineHeight,
        width: Math.round(r.width), height: Math.round(r.height),
        bodyFont: getComputedStyle(body).fontSize,
        scaleVar: getComputedStyle(document.documentElement).getPropertyValue('--lyric-scale'),
        viewport: innerWidth,
        mediaMatches: matchMedia('(max-width: 760px)').matches,
        rules: [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch { return []; } })
          .filter(r => r.selectorText && r.selectorText.includes('lyric-current'))
          .map(r => r.cssText.slice(0, 160)),
      };
    })()`);
    console.log(JSON.stringify(out, null, 2));
  } finally {
    chrome.kill();
  }
})();
