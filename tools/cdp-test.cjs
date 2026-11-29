/* =========================================================
   tools/cdp-test.cjs — uji fungsional Al-Kalam lewat Chrome DevTools Protocol
   Pakai: node tools/cdp-test.cjs [url]
   Menjalankan Chrome headless, memeriksa perilaku nyata, lalu menyimpan screenshot.
   ========================================================= */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const URL_ = process.argv[2] || 'http://127.0.0.1:8787/?page=2';
const OUT = path.resolve(__dirname, '..');

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitHttp(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json().catch(() => ({}));
    } catch {}
    await sleep(250);
  }
  throw new Error('Chrome DevTools tidak siap: ' + url);
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.logs = []; }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new Cdp(ws);
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && c.pending.has(msg.id)) {
        const { resolve, reject } = c.pending.get(msg.id);
        c.pending.delete(msg.id);
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        c.logs.push({ type: msg.params.type, text: (msg.params.args || []).map(a => a.value ?? a.description).join(' ') });
      } else if (msg.method === 'Runtime.exceptionThrown') {
        c.logs.push({ type: 'exception', text: msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text });
      }
    };
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }
  async shot(file) {
    const r = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  }
  async key(key, code, vk) {
    await this.send('Page.bringToFront').catch(() => {});
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: key.length === 1 ? key : undefined });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  }
}

async function main() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'alkalam-cdp-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--autoplay-policy=no-user-gesture-required',
    '--window-size=1440,900',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdio: 'ignore' });

  const results = [];
  const check = (name, pass, detail) => {
    results.push({ name, pass: !!pass, detail });
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  };

  try {
    await waitHttp(`http://127.0.0.1:${PORT}/json/version`);

    // buka halaman lewat endpoint /json/new
    const pageResp = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL_)}`, { method: 'PUT' });
    const page = await pageResp.json();
    const cdp = await Cdp.connect(page.webSocketDebuggerUrl);

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }).catch(() => {});
    await cdp.send('Log.enable').catch(() => {});
    await sleep(600);

    // tunggu antrean terender
    let verseCount = 0;
    for (let i = 0; i < 60; i++) {
      verseCount = await cdp.eval(`document.querySelectorAll('.track').length`).catch(() => 0);
      if (verseCount > 0) break;
      await sleep(400);
    }
    check('ayat terender di antrean', verseCount > 0, `${verseCount} baris`);

    // arabic benar-benar Arab
    const arabic = await cdp.eval(`document.querySelector('.t-ar')?.textContent?.slice(0,40) || ''`);
    check('teks Arab terisi', /[\u0600-\u06FF]/.test(arabic), arabic);
    await cdp.shot(path.join(OUT, 'preview-main.png'));

    // audio src sesuai qari + koordinat surah:ayat
    const src = await cdp.eval(`window.__alkalam?.player?.audio?.src || ''`);
    check('sumber audio benar', /everyayah\.com\/data\/Alafasy_128kbps\/002001\.mp3$/.test(src), src);

    // mainkan audio (tunggu adaptif: jaringan ke everyayah bisa lambat)
    await cdp.eval(`document.querySelector('#btnPlay').click()`);
    let st = null;
    for (let i = 0; i < 20; i++) {
      st = await cdp.eval(`(() => {
        const a = window.__alkalam.player.audio;
        return { t: a.currentTime, paused: a.paused, dur: a.duration, state: window.__alkalam.player.state };
      })()`);
      if (st && st.t > 0.5) break;
      await sleep(600);
    }
    check('audio benar-benar berjalan', st && st.t > 0.5, JSON.stringify(st));

    // durasi baris antrean muncul (dari Range request) untuk baris yang terlihat
    let durOk = false, durSample = '';
    for (let i = 0; i < 12; i++) {
      const d = await cdp.eval(`[...document.querySelectorAll('.t-dur')].map(e => e.textContent).filter(t => t !== '—').slice(0,4)`);
      if (d && d.length) { durOk = true; durSample = d.join(','); break; }
      await sleep(500);
    }
    check('durasi trek terisi', durOk, durSample || 'semua "—"');

    await cdp.shot(path.join(OUT, 'preview-playing.png'));

    // mode perkata: strip kata di panel now playing
    await cdp.eval(`document.querySelector('[data-mode="perkata"]').click()`);
    await sleep(900);
    const words = await cdp.eval(`(() => { const s = document.getElementById('wordsStrip'); return { hidden: s.hidden, n: s.querySelectorAll('.word').length }; })()`);
    check('arti perkata tampil', words && words.n > 0 && words.hidden === false, JSON.stringify(words));
    await cdp.shot(path.join(OUT, 'preview-perkata.png'));

    // buka lirik layar penuh dengan tombol F
    await cdp.eval(`document.body.focus()`);
    await cdp.key('f', 'KeyF', 70);
    await sleep(900);
    const overlay = await cdp.eval(`(() => { const o = document.getElementById('lyricOverlay'); return { hidden: o.hidden, cur: document.getElementById('lyricCurrent').textContent.slice(0,30) }; })()`);
    check('lirik layar penuh terbuka', overlay && overlay.hidden === false && overlay.cur.length > 0, JSON.stringify(overlay));

    await sleep(400);
    await cdp.shot(path.join(OUT, 'preview-lyric.png'));

    // ganti mode teks di lirik: tombol/mode harus bergilir
    const beforeMode = await cdp.eval(`document.getElementById('lyricMode').textContent`);
    const direct = await cdp.eval(`window.__alkalam.lyric.cycleMode()`);
    const afterDirect = await cdp.eval(`({ label: document.getElementById('lyricMode').textContent, sub: document.getElementById('lyricSub').textContent.slice(0,50) })`);
    check('cycleMode langsung bergilir', direct && afterDirect.label !== beforeMode, JSON.stringify({ beforeMode, direct, afterDirect }));

    // keyboard T juga harus mengganti mode
    const beforeKey = await cdp.eval(`document.getElementById('lyricMode').textContent`);
    await cdp.key('t', 'KeyT', 84);
    await sleep(600);
    const subInfo = await cdp.eval(`(() => {
      const s = document.getElementById('lyricSub'), w = document.getElementById('lyricWords');
      return { label: document.getElementById('lyricMode').textContent, subHidden: s.hidden, sub: s.textContent.slice(0,60), wordsHidden: w.hidden, open: window.__alkalam.lyric.isOpen, fs: !!document.fullscreenElement };
    })()`);
    const visible = subInfo && (!subInfo.subHidden || !subInfo.wordsHidden);
    check('tombol T mengganti mode lirik', subInfo && subInfo.label !== beforeKey && visible, JSON.stringify(subInfo));

    await cdp.shot(path.join(OUT, 'preview-lyric-translit.png'));

    // tutup lirik
    await cdp.key('Escape', 'Escape', 27);
    await sleep(600);
    const closed = await cdp.eval(`document.getElementById('lyricOverlay').hidden`);
    check('lirik bisa ditutup', closed === true, String(closed));

    // scope: juz
    await cdp.eval(`document.querySelector('[data-scope="juz"]').click()`);
    await sleep(2500);
    const juzInfo = await cdp.eval(`({ label: document.getElementById('unitLabel').textContent, verses: document.querySelectorAll('.track').length })`);
    check('cakupan per juz', juzInfo && juzInfo.verses > 0 && /Juz/.test(juzInfo.label), JSON.stringify(juzInfo));

    // scope: setengah juz (hizb)
    await cdp.eval(`document.querySelector('[data-scope="half"]').click()`);
    await sleep(2500);
    const halfInfo = await cdp.eval(`({ label: document.getElementById('unitLabel').textContent, verses: document.querySelectorAll('.track').length })`);
    check('cakupan setengah juz', halfInfo && halfInfo.verses > 0 && /Hizb/i.test(halfInfo.label), JSON.stringify(halfInfo));

    // scope: per ayat
    await cdp.eval(`document.querySelector('[data-scope="ayah"]').click()`);
    await sleep(4000);
    const ayahInfo = await cdp.eval(`({ label: document.getElementById('unitLabel').textContent, verses: document.querySelectorAll('.track').length, audio: window.__alkalam.player.audio.src })`);
    check('cakupan per ayat', ayahInfo && ayahInfo.verses > 0 && /ayat/.test(ayahInfo.label), JSON.stringify(ayahInfo));

    // error konsol?
    const errs = cdp.logs.filter(l => l.type === 'exception' || l.type === 'error');
    check('tanpa error konsol', errs.length === 0, errs.map(e => e.text).join(' | ').slice(0, 300));

    console.log('\nRINGKASAN: ' + results.filter(r => r.pass).length + '/' + results.length + ' lulus');
    fs.writeFileSync(path.join(__dirname, 'cdp-result.json'), JSON.stringify({ url: URL_, results, logs: cdp.logs }, null, 2));
  } finally {
    chrome.kill();
  }
}

main().catch(err => { console.error('HARNESS ERROR:', err); process.exitCode = 1; });
