/* tools/probe-real.cjs — uji alur dengan klik mouse sungguhan
   pakai: node tools/probe-real.cjs <url> [agenda|hafalan] */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9345;
const URL_ = process.argv[2] || 'http://127.0.0.1:8787/?page=2';
const MODE = process.argv[3] || 'agenda';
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
    if (!box) throw new Error('tidak ada elemen ' + sel);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
    }
  }
}

async function flowAgenda(cdp) {
  await cdp.click('[data-method="agenda"]');
  await sleep(500);
  const sheet = await cdp.eval(`!document.getElementById('agendaSheet').hidden`);
  await cdp.click('#agMake');
  await sleep(500);
  const card = await cdp.eval(`!document.getElementById('qAgenda').hidden`);
  await cdp.click('#agRun');
  await sleep(4000);
  const state = await cdp.eval(`(() => {
    const a = window.__alkalam; const s = a.agenda.runner.snapshot();
    return { playerState: a.player.state, paused: a.player.audio.paused, time: Number(a.player.audio.currentTime.toFixed(2)), elapsed: s.elapsed, running: s.running, queue: a.player.queue.map(v => v.key), err: a.player.audio.error && a.player.audio.error.code };
  })()`);
  await cdp.click('#agFinish');
  await sleep(400);
  const nextSession = await cdp.eval(`window.__alkalam.agenda.runner.snapshot().current`);
  return { sheet, card, state, nextSession };
}

async function flowHafalanResume(cdp) {
  // mulai sekali agar tersimpan
  await cdp.click('#btnHafalan');
  await sleep(500);
  await cdp.click('#hafStart');
  await sleep(1500);
  const first = await cdp.eval(`window.__alkalam.hafalan.active`);

  // muat ulang -> seharusnya ada tombol "Lanjutkan sesi"
  await cdp.send('Page.reload', { ignoreCache: false });
  await sleep(4000);
  for (let i = 0; i < 30; i++) {
    const n = await cdp.eval(`document.querySelectorAll('.track').length`).catch(() => 0);
    if (n > 0) break;
    await sleep(600);
  }
  await cdp.click('#btnHafalan');
  await sleep(700);
  const panel = await cdp.eval(`(() => ({
    open: !document.getElementById('hafalanSheet').hidden,
    resumeShown: !document.getElementById('hafResume').hidden,
    resumeText: document.getElementById('hafResume').textContent,
    steps: document.querySelectorAll('#hafSteps li').length,
  }))()`);

  await cdp.click('#hafStart');
  await sleep(4000);
  const state = await cdp.eval(`(() => {
    const a = window.__alkalam;
    return { sheetClosed: document.getElementById('hafalanSheet').hidden, active: a.hafalan.active, step: a.hafalan.step, listens: a.hafalan.listens, playerState: a.player.state, paused: a.player.audio.paused, queue: a.player.queue.map(v => v.key), err: a.player.audio.error && a.player.audio.error.code };
  })()`);
  return { first, panel, state };
}

async function flowHafalan(cdp) {
  await cdp.click('#btnHafalan');
  await sleep(600);
  const sheet = await cdp.eval(`!document.getElementById('hafalanSheet').hidden`);
  const steps = await cdp.eval(`document.querySelectorAll('#hafSteps li').length`);
  await cdp.click('#hafStart');
  await sleep(5000);
  const state = await cdp.eval(`(() => {
    const a = window.__alkalam;
    return {
      sheetClosed: document.getElementById('hafalanSheet').hidden,
      active: a.hafalan.active,
      step: a.hafalan.step,
      listens: a.hafalan.listens,
      playerState: a.player.state,
      paused: a.player.audio.paused,
      time: Number(a.player.audio.currentTime.toFixed(2)),
      queue: a.player.queue.map(v => v.key),
      repeat: a.player.repeat,
      card: !document.getElementById('qHaf').hidden,
      chip: document.getElementById('hafChip').textContent,
      err: a.player.audio.error && a.player.audio.error.code,
    };
  })()`);
  return { sheet, steps, state };
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'alkalam-real-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run',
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
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }).catch(() => {});

    for (let i = 0; i < 45; i++) {
      const n = await cdp.eval(`document.querySelectorAll('.track').length`).catch(() => 0);
      if (n > 0) break;
      await sleep(600);
    }

    await sleep(7000);              // beri SW baru mengambil kendali (satu reload)
    for (let i = 0; i < 30; i++) {
      const n = await cdp.eval(`document.querySelectorAll('.track').length`).catch(() => 0);
      if (n > 0) break;
      await sleep(600);
    }
    const build = await cdp.eval(`document.getElementById('buildTag') && document.getElementById('buildTag').textContent`);

    const result = MODE === 'hafalan' ? await flowHafalan(cdp) : (MODE === 'hafalan-resume' ? await flowHafalanResume(cdp) : await flowAgenda(cdp));
    console.log(JSON.stringify({ build, mode: MODE, ...result, logs: cdp.logs.slice(0, 10) }, null, 2));
  } catch (e) {
    console.log('GAGAL: ' + e.message);
  } finally {
    chrome.kill();
  }
})();
