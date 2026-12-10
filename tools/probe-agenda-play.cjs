/* tools/probe-agenda-play.cjs — rekam perilaku sesi agenda */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9347;
const URL_ = process.argv[2] || 'http://127.0.0.1:8787/?page=3';
const sleep = ms => new Promise(r => setTimeout(r, ms));

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.logs = []; }
  static async connect(u) {
    const ws = new WebSocket(u);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new Cdp(ws);
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && c.pending.has(m.id)) {
        const { resolve, reject } = c.pending.get(m.id);
        c.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        c.logs.push('EXC: ' + (m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text));
      } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        c.logs.push('ERR: ' + (m.params.args || []).map(a => a.value ?? a.description).join(' '));
      }
    };
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }
  async click(sel) {
    const box = await this.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if(!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (!box) throw new Error('tidak ada ' + sel);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
    }
  }
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'alkalam-agp-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1440,900', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });

  try {
    for (let i = 0; i < 60; i++) {
      try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {}
      await sleep(250);
    }
    const page = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL_)}`, { method: 'PUT' })).json();
    const cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1 }).catch(() => {});

    for (let i = 0; i < 45; i++) {
      const n = await cdp.eval(`document.querySelectorAll('.track').length`).catch(() => 0);
      if (n > 0) break;
      await sleep(600);
    }

    await cdp.eval(`window.__alkalam.agenda.runner.clear()`).catch(() => {});
    await cdp.click('[data-method="agenda"]');
    await sleep(600);
    await cdp.click('#agMakeStart');
    await sleep(1500);

    const samples = [];
    for (let i = 0; i < 14; i++) {
      samples.push(await cdp.eval(`(() => {
        const a = window.__alkalam, p = a.player, s = a.agenda.runner.snapshot();
        return {
          state: p.state, idx: p.index, qlen: p.queue.length,
          key: p.current && p.current.key, repeat: p.repeat,
          passesDone: s.passesDone, passes: s.session && s.session.passes,
          t: Number(p.audio.currentTime.toFixed(1)), dur: Number((p.audio.duration || 0).toFixed(1)),
        };
      })()`));
      await sleep(2500);
    }
    console.log(JSON.stringify({ plan: await cdp.eval(`(() => { const s = window.__alkalam.agenda.runner.plan; return s && { total: s.totalVerses, sessions: s.sessions.map(x => ({ id: x.id, passes: x.passes, count: x.count })) }; })()`), samples, logs: cdp.logs.slice(0, 6) }, null, 2));
  } catch (e) {
    console.log('GAGAL: ' + e.message);
  } finally {
    chrome.kill();
  }
})();
