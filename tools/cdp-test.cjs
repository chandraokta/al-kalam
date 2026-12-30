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
  let cdp = null;
  const waitTracks = async (min = 1) => {
    for (let i = 0; i < 45; i++) {
      const n = await cdp.eval(`((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length`).catch(() => 0);
      if (n >= min) return n;
      await sleep(700);
    }
    return 0;
  };

  const check = (name, pass, detail) => {
    results.push({ name, pass: !!pass, detail });
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  };

  try {
    await waitHttp(`http://127.0.0.1:${PORT}/json/version`);

    // buka halaman lewat endpoint /json/new
    const pageResp = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL_)}`, { method: 'PUT' });
    const page = await pageResp.json();
    cdp = await Cdp.connect(page.webSocketDebuggerUrl);

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }).catch(() => {});
    await cdp.send('Log.enable').catch(() => {});
    await sleep(600);

    // onboarding: tandai sudah dilihat agar tur tidak menutupi pengujian
    await cdp.eval(`localStorage.setItem('alkalam:onboard:v1','1')`).catch(() => {});
    await cdp.send('Page.reload', { ignoreCache: false });
    await sleep(1500);

    // tunggu antrean terender
    let verseCount = 0;
    for (let i = 0; i < 60; i++) {
      verseCount = await cdp.eval(`((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length`).catch(() => 0);
      if (verseCount > 0) break;
      await sleep(400);
    }
    // sidebar: judul baru + item ke-6 bertipe 1
    const libInfo = await cdp.eval(`(() => {
      const title = document.querySelector('.lib-title');
      const items = [...document.querySelectorAll('.lib-item')];
      const first = items[0];
      return {
        title: title ? title.textContent.trim() : null,
        n: items.length,
        scope: first ? first.dataset.scope : null,
        type: first ? first.dataset.type : null,
        styled: first ? first.classList.contains('is-type-1') : false,
        order: items.map(b => b.dataset.scope).join(','),
      };
    })()`);
    check('judul Pilihan Menghafal & Pilih ayat di paling atas', libInfo
      && /Pilihan Menghafal/i.test(libInfo.title) && libInfo.n === 5
      && libInfo.scope === 'range' && libInfo.type === '1' && libInfo.styled === true
      && /^range,page,juz,half,rub$/.test(libInfo.order),
      JSON.stringify(libInfo));

    check('ayat termuat', verseCount > 0, `${verseCount} ayat`);
    // skin tampilan: klasik, vinyl, kaset
    const skins = await cdp.eval(`(async () => {
      const vis = sel => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== 'none'; };
      const out = {};
      for (const s of ['vinyl', 'kaset', 'classic']) {
        document.querySelector('[data-skin="' + s + '"]').click();
        await new Promise(r => setTimeout(r, 200));
        out[s] = {
          cls: document.body.classList.contains('skin-' + s),
          vinyl: vis('.vinyl'),
          kaset: vis('.cassette'),
          saved: window.__alkalam.state.skin,
        };
      }
      return out;
    })()`);
    check('skin vinyl & kaset bisa dipilih', skins
      && skins.vinyl.cls && skins.vinyl.vinyl && !skins.vinyl.kaset
      && skins.kaset.cls && skins.kaset.kaset && !skins.kaset.vinyl
      && skins.classic.cls && !skins.classic.vinyl, JSON.stringify(skins));

    // animasi berhenti saat jeda, berjalan saat diputar
    const anim = await cdp.eval(`(async () => {
      document.querySelector('[data-skin="vinyl"]').click();
      document.body.classList.remove('is-playing');
      await new Promise(r => setTimeout(r, 100));
      const el = document.querySelector('.vinyl-disc');
      const paused = getComputedStyle(el).animationPlayState;
      document.body.classList.add('is-playing');
      await new Promise(r => setTimeout(r, 100));
      const running = getComputedStyle(el).animationPlayState;
      document.querySelector('[data-skin="classic"]').click();
      return { paused, running };
    })()`);
    check('vinyl berputar hanya saat diputar', anim
      && anim.paused === 'paused' && anim.running === 'running', JSON.stringify(anim));

    // panel lirik berjalan (kolom kanan)
    const lp = await cdp.eval(`(() => {
      const cur = document.querySelector('.lp-verse.is-current');
      return {
        rows: document.querySelectorAll('.lp-verse').length,
        key: cur && cur.dataset.key,
        words: cur ? cur.querySelectorAll('.lw').length : 0,
      };
    })()`);
    check('panel lirik berjalan menampilkan ayat aktif', lp && lp.rows > 1
      && lp.key && lp.words > 0, JSON.stringify(lp));

    // antrean ayat sudah dihapus (digantikan halaman mushaf)
    const queueGone = await cdp.eval(`({
      list: !!document.getElementById('queueList'),
      toggle: !!document.getElementById('queueToggle'),
      body: !!document.querySelector('.queue-body'),
      cards: document.querySelectorAll('#queueBox .q-haf').length,
      methods: [...document.querySelectorAll('.method-card')].map(b => b.dataset.method).join(','),
    })`);
    check('antrean ayat dihapus, kartu metode tetap', queueGone
      && !queueGone.list && !queueGone.toggle && !queueGone.body
      && queueGone.cards >= 1 && queueGone.methods === 'kitab,agenda,ulang', JSON.stringify(queueGone));

    // info perulangan + estimasi waktu di atas antrean
    const qh = await cdp.eval(`(() => {
      const box = document.getElementById('qHaf');
      if (!box) return null;
      return {
        visible: !box.hidden,
        status: document.getElementById('qhStatus').textContent,
        plan: document.getElementById('qhPlan').textContent,
        meta: document.getElementById('qhMeta').textContent,
      };
    })()`);
    check('info perulangan tampil di antrean', qh && qh.visible === true
      && /langkah/.test(qh.plan) && /≈/.test(qh.meta), JSON.stringify(qh));

    check('durasi memakai kata menit/detik', qh && /(menit|detik)/.test(qh.meta)
      && !/\d\s*m\b/.test(qh.meta), qh && qh.meta);

    const bar = await cdp.eval(`(() => {
      const b = document.getElementById('btnPlay').getBoundingClientRect();
      const bar = document.getElementById('playerbar').getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: innerHeight, barTop: Math.round(bar.top) };
    })()`);
    check('tombol putar terlihat di layar', bar && bar.top >= 0 && bar.bottom <= bar.h, JSON.stringify(bar));

    const pb = await cdp.eval(`({ title: document.getElementById('pbTitle').textContent, sub: document.getElementById('pbSub').textContent })`);
    check('judul bar pemutar terisi', pb && !/—/.test(pb.title) && pb.title.length > 3, JSON.stringify(pb));

    // fitur utama: tombol Hafalan harus terlihat walau layar pendek
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 700, deviceScaleFactor: 1, mobile: false });
    await sleep(700);
    const hafVisible = await cdp.eval(`(() => {
      const el = document.getElementById('btnHafalan');
      const b = el.getBoundingClientRect();
      return {
        top: Math.round(b.top), bottom: Math.round(b.bottom), h: innerHeight,
        inTopbar: !!el.closest('.topbar'),
      };
    })()`);
    check('tombol Menghafal terlihat di topbar', hafVisible && hafVisible.top >= 0
      && hafVisible.bottom <= hafVisible.h && hafVisible.inTopbar === true, JSON.stringify(hafVisible));

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await sleep(400);

    // arabic benar-benar Arab
    const arabic = await cdp.eval(`document.querySelector('.lp-verse.is-current .lp-ar')?.textContent?.slice(0,40) || ''`);
    check('teks Arab terisi', /[\u0600-\u06FF]/.test(arabic), arabic);
    await cdp.shot(path.join(OUT, 'preview-main.png'));

    // lirik tampil di panel kanan (dock melayang tidak lagi otomatis menutupi)
    let dockInfo = null;
    for (let i = 0; i < 12; i++) {
      dockInfo = await cdp.eval(`(() => {
        const body = document.getElementById('lpBody');
        const cur = document.querySelector('.lp-verse.is-current');
        return {
          hidden: document.getElementById('lyricDock').hidden,
          dockCur: document.querySelectorAll('#dockBody .dock-verse.is-current').length,
          cur: cur ? 1 : 0,
          verses: document.querySelectorAll('.lp-verse').length,
          scrollable: body ? body.scrollHeight >= body.clientHeight - 2 : false,
        };
      })()`);
      if (dockInfo && dockInfo.cur === 1 && dockInfo.verses > 1) break;
      await sleep(500);
    }
    check('lirik tampil di panel (tanpa dock menutupi)', dockInfo
      && dockInfo.hidden === true && dockInfo.cur === 1
      && dockInfo.verses > 1 && dockInfo.scrollable === true, JSON.stringify(dockInfo));

    // label tombol + pemilih halaman (mode halaman)
    const pageUI = await cdp.eval(`(() => ({
      prev: document.getElementById('prevLabel').textContent,
      next: document.getElementById('nextLabel').textContent,
      max: Number(document.getElementById('unitSelect').max),
      kind: document.getElementById('unitKind').textContent,
    }))()`);
    check('label tombol & pemilih halaman', pageUI && /Halaman sebelumnya/.test(pageUI.prev)
      && /Halaman berikutnya/.test(pageUI.next) && pageUI.max === 604, JSON.stringify(pageUI));

    // audio src sesuai qari + koordinat surah:ayat (bisa berupa blob dari cache)
    let src = '';
    for (let i = 0; i < 15; i++) {
      src = await cdp.eval(`window.__alkalam?.player?._loadedUrl || window.__alkalam?.player?.audio?.src || ''`);
      if (/everyayah\.com/.test(src)) break;
      await sleep(800);
    }
    check('sumber audio benar (per ayat)', /everyayah\.com\/data\/Alafasy_128kbps\/002\d{3}\.mp3$/.test(src), src);

    // mainkan audio (tunggu adaptif: jaringan ke everyayah bisa lambat)
    await cdp.eval(`document.querySelector('#btnPlay').click()`);
    let st = null;
    for (let i = 0; i < 45; i++) {
      st = await cdp.eval(`(() => {
        const a = window.__alkalam.player.audio;
        const p = window.__alkalam.player;
        if (p.state !== 'playing') { try { document.getElementById('btnPlay').click(); } catch {} }
        return { t: a.currentTime, paused: a.paused, dur: a.duration, state: p.state };
      })()`);
      if (st && st.t > 0.5) break;
      await sleep(900);
    }
    check('audio benar-benar berjalan', st && st.t > 0.5, JSON.stringify(st));

    // durasi audio tersimpan di cache lokal setelah diputar
    let durOk = false, durSample = '';
    for (let i = 0; i < 25; i++) {
      const d = await cdp.eval(`Object.keys(localStorage).filter(k => k.startsWith('alkalam:dur:')).length`);
      if (d > 0) { durOk = true; durSample = d + ' durasi tersimpan'; break; }
      await sleep(800);
    }
    check('durasi audio tersimpan', durOk, durSample || 'belum ada');

    // pemilihan halaman langsung (604 pilihan) → lompat ke halaman 3
    await cdp.eval(`(() => {
      const s = document.getElementById('unitSelect');
      s.value = '3';
      s.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(1200);
    await waitTracks();
    const jumped = await cdp.eval(`({ label: document.getElementById('unitLabel').textContent, tracks: ((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length })`);
    check('pemilihan halaman melompat ke halaman 3', /Halaman 3/.test(jumped.label) && jumped.tracks > 0, JSON.stringify(jumped));

    await cdp.shot(path.join(OUT, 'preview-playing.png'));

    // mode perkata: strip kata di panel now playing
    await cdp.eval(`document.querySelector('[data-tm="perkata"]').click()`);
    await sleep(900);
    const words = await cdp.eval(`(() => { const s = document.getElementById('wordsStrip'); return { hidden: s.hidden, n: s.querySelectorAll('.word').length }; })()`);
    check('arti perkata tampil', words && words.n > 0 && words.hidden === false, JSON.stringify(words));
    const stripRtl = await cdp.eval(`(() => {
      const strip = document.getElementById('wordsStrip');
      const chips = [...strip.querySelectorAll('.word')];
      if (chips.length < 2) return null;
      const cs = getComputedStyle(strip);
      return {
        dir: cs.direction,
        n: chips.length,
        first: Math.round(chips[0].getBoundingClientRect().left),
        second: Math.round(chips[1].getBoundingClientRect().left),
      };
    })()`);
    check('strip kata mengalir kanan ke kiri', stripRtl && stripRtl.dir === 'rtl'
      && stripRtl.n > 2 && stripRtl.first > stripRtl.second, JSON.stringify(stripRtl));

    await cdp.shot(path.join(OUT, 'preview-perkata.png'));

    // mode teks multi-pilih: arti + transliterasi aktif bersamaan
    await cdp.eval(`document.querySelector('[data-tm="arti"]').click(); document.querySelector('[data-tm="translit"]').click()`);
    await sleep(800);
    const multi = await cdp.eval(`(() => ({
      arab: document.querySelector('[data-tm="arab"]').classList.contains('is-active'),
      arti: document.querySelector('[data-tm="arti"]').classList.contains('is-active'),
      tl: document.querySelector('[data-tm="translit"]').classList.contains('is-active'),
      subLines: document.querySelectorAll('.lp-verse .lp-sub').length,
      tlLines: document.querySelectorAll('.lp-verse .lp-tl').length,
    }))()`);
    check('mode teks bisa aktif bersamaan', multi && multi.arab && multi.arti && multi.tl
      && multi.subLines > 0 && multi.tlLines > 0, JSON.stringify(multi));

    // varian transliterasi: default Indonesia (dz), bisa ganti ke akademik (dh)
    const schemeInfo = await cdp.eval(`(() => {
      const vs = window.__alkalam.state.verses;
      const v = vs.find(x => x.translitVariants && /dh/.test(x.translitVariants.academic)) || vs[0];
      return {
        scheme: window.__alkalam.state.translitScheme,
        key: v && v.key,
        id: v && v.translitVariants ? v.translitVariants.id.slice(0, 44) : null,
        ak: v && v.translitVariants ? v.translitVariants.academic.slice(0, 44) : null,
      };
    })()`);
    check('transliterasi default Indonesia (dz)', schemeInfo && schemeInfo.scheme === 'id'
      && schemeInfo.id && schemeInfo.ak
      && /dz/.test(schemeInfo.id) && /dh/.test(schemeInfo.ak) && !/dh/.test(schemeInfo.id),
      JSON.stringify(schemeInfo));

    await cdp.eval(`(() => {
      const s = document.getElementById('translitScheme');
      s.value = 'academic';
      s.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(800);
    const akShown = await cdp.eval(`(() => ({
      scheme: window.__alkalam.state.translitScheme,
      rows: [...document.querySelectorAll('.lp-verse .lp-tl')].map(e => e.textContent).join(' ').slice(0, 160),
    }))()`);
    check('pilihan ejaan akademik (dh) berlaku', akShown && akShown.scheme === 'academic'
      && /dh/.test(akShown.rows), JSON.stringify(akShown));

    // gaya font lirik: ukuran, tebal, warna
    await cdp.eval(`document.getElementById('dockStyle').click()`);
    await sleep(500);
    const styleOpen = await cdp.eval(`!document.getElementById('lyricStyleSheet').hidden`);
    check('panel gaya lirik terbuka', styleOpen === true, String(styleOpen));

    await cdp.eval(`(() => {
      const s = document.getElementById('lsSize');
      s.value = '150';
      s.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await cdp.eval(`document.getElementById('lsBold').click()`);
    await cdp.eval(`document.querySelector('.ls-color[data-color="gold"]').click()`);
    await sleep(500);
    const styleState = await cdp.eval(`(() => {
      const cs = getComputedStyle(document.documentElement);
      return {
        scale: cs.getPropertyValue('--lyric-scale').trim(),
        weight: cs.getPropertyValue('--lyric-weight').trim(),
        color: cs.getPropertyValue('--lyric-color').trim(),
      };
    })()`);
    check('ukuran/tebal/warna lirik bisa diubah', styleState && styleState.scale === '1.5'
      && styleState.weight === '700' && /#F0D48A/i.test(styleState.color), JSON.stringify(styleState));
    await cdp.eval(`document.getElementById('lsClose').click()`);


    // pilih ayat panjang agar sorotan kata teruji, lalu buka lirik
    await cdp.eval(`(() => {
      const h = window.__alkalam;
      const idx = h.state.verses.findIndex(v => v.words.length > 5);
      if(idx >= 0) h.player.goToIndex(idx, true);
    })()`);
    await sleep(1500);

    // buka lirik layar penuh dengan tombol F
    await cdp.eval(`document.body.focus()`);
    await cdp.key('f', 'KeyF', 70);
    await sleep(900);
    const overlay = await cdp.eval(`(() => { const o = document.getElementById('lyricOverlay'); return { hidden: o.hidden, cur: document.getElementById('lyricCurrent').textContent.slice(0,30) }; })()`);
    check('lirik layar penuh terbuka', overlay && overlay.hidden === false && overlay.cur.length > 0, JSON.stringify(overlay));

    // sorotan tiap kata yang diucapkan (deterministik: setel kata aktif lewat API)
    await cdp.eval(`(() => { document.getElementById('btnPlay').click(); window.__alkalam.player.play(); })()`);
    for (let i = 0; i < 12; i++) {
      const playing = await cdp.eval(`(() => { const p = window.__alkalam.player; if (p.state !== 'playing') { try { document.getElementById('btnPlay').click(); } catch {} } return p.state; })()`);
      if (playing === 'playing') break;
      await sleep(700);
    }
    let wordHl = null;
    for (let i = 0; i < 26; i++) {
      wordHl = await cdp.eval(`(() => {
        const p = window.__alkalam.player;
        const lyric = window.__alkalam.lyric;
        const wi = p.activeWordIndex();
        if (wi >= 0) lyric.setWord(wi);
        const spans = document.querySelectorAll('#lyricCurrent .lw');
        return {
          total: spans.length,
          active: document.querySelectorAll('#lyricCurrent .lw.is-active').length,
          past: document.querySelectorAll('#lyricCurrent .lw.is-past').length,
          wi: wi,
          t: Number(p.audio.currentTime || 0).toFixed(2),
        };
      })()`);
      if (wordHl && wordHl.active === 1) break;
      await sleep(700);
    }
    check('sorotan kata di lirik', wordHl && wordHl.total > 5 && wordHl.active === 1, JSON.stringify(wordHl));

    // sorotan memakai timing resmi QUL/QDC (segments absolut per kata)
    const timingInfo = await cdp.eval(`(() => {
      const p = window.__alkalam.player;
      const t = p.timings;
      if(!t) return { ok: false, reason: 'timing tidak dimuat' };
      const v = p.current;
      const vt = t.verses && t.verses[v.key];
      if(!vt) return { ok: false, reason: 'ayat tidak ada di timing' };
      const real = p.audio;
      const checks = [];
      const span = Math.max(1, vt.to - vt.from);
      for(const seg of vt.segments){
        const dur = span / 1000;
        const mid = ((seg[1] + seg[2]) / 2 - vt.from) / 1000;
        p.audio = { currentTime: mid, duration: dur };
        checks.push([seg[0], p.activeWordIndex() + 1]);
      }
      p.audio = real;
      return {
        ok: checks.every(([w, got]) => w === got),
        audio: t.audioUrl,
        words: vt.segments.length,
        bad: checks.filter(([w, got]) => w !== got).slice(0, 3),
      };
    })()`);
    check('sorotan kata memakai timing QUL', timingInfo && timingInfo.ok === true
      && /quranicaudio\.com/.test(timingInfo.audio || ''), JSON.stringify(timingInfo));

    const srcNow = await cdp.eval(`window.__alkalam.player.audio.src`);
    check('audio memakai berkas per ayat', /everyayah\.com/.test(srcNow || '') || /^blob:/.test(srcNow || ''), srcNow);
    await sleep(400);
    await cdp.shot(path.join(OUT, 'preview-lyric.png'));

    // tombol mode di lirik mengganti preset
    const beforeMode = await cdp.eval(`document.getElementById('lyricMode').textContent`);
    await cdp.eval(`document.getElementById('lyricMode').click()`);
    await sleep(500);
    const afterBtn = await cdp.eval(`({ label: document.getElementById('lyricMode').textContent, sub: document.getElementById('lyricSub').textContent.slice(0,40) })`);
    check('tombol mode lirik bergilir', afterBtn && afterBtn.label !== beforeMode, JSON.stringify({ beforeMode, afterBtn }));

    // keyboard T juga mengganti preset
    const beforeKey = afterBtn.label;
    await cdp.key('t', 'KeyT', 84);
    await sleep(600);
    const subInfo = await cdp.eval(`(() => {
      const s = document.getElementById('lyricSub'), w = document.getElementById('lyricWords'), c = document.getElementById('lyricCurrent');
      return { label: document.getElementById('lyricMode').textContent, subHidden: s.hidden, wordsHidden: w.hidden, curHidden: c.hidden, open: window.__alkalam.lyric.isOpen };
    })()`);
    const visible = subInfo && (!subInfo.subHidden || !subInfo.wordsHidden || !subInfo.curHidden);
    check('tombol T mengganti mode lirik', subInfo && subInfo.label !== beforeKey && visible, JSON.stringify(subInfo));

    await cdp.shot(path.join(OUT, 'preview-lyric-translit.png'));

    // tutup lirik
    await cdp.key('Escape', 'Escape', 27);
    await sleep(600);
    const closed = await cdp.eval(`document.getElementById('lyricOverlay').hidden`);
    check('lirik bisa ditutup', closed === true, String(closed));

    // juz, setengah juz & rubu' kembali di sidebar (untuk mendengar / murajaah)
    const bigScopes = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      const out = {};
      for (const s of ['juz', 'half', 'rub']) {
        document.querySelector('[data-scope="' + s + '"]').click();
        for (let i = 0; i < 80; i++) {
          if (a.state.scope === s && a.state.verses.length > 0 && !a.state.loading) break;
          await sleep(300);
        }
        await sleep(400);
        out[s] = {
          scope: a.state.scope,
          verses: a.state.verses.length,
          label: document.getElementById('unitLabel').textContent,
          max: document.getElementById('unitSelect').max,
          repeat: document.getElementById('repeatLabel').textContent,
        };
      }
      return out;
    })()`);
    check('sidebar: Per juz, Setengah juz & Per rubu\' kembali + terhubung tombol ulang', bigScopes
      && bigScopes.juz.scope === 'juz' && bigScopes.juz.verses > 0 && /Juz/.test(bigScopes.juz.label) && bigScopes.juz.max === '30' && bigScopes.juz.repeat === 'Ulangi per juz'
      && bigScopes.half.scope === 'half' && bigScopes.half.verses > 0 && bigScopes.half.max === '60' && bigScopes.half.repeat === 'Ulangi setengah juz'
      && bigScopes.rub.scope === 'rub' && bigScopes.rub.verses > 0 && /Rubu'/.test(bigScopes.rub.label) && bigScopes.rub.max === '240' && bigScopes.rub.repeat === "Ulangi per rubu'", JSON.stringify(bigScopes));

    const rubCombo = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      document.getElementById('unitSelectBtn').click(); await sleep(300);
      const menu = document.getElementById('comboMenu');
      const opts = [...menu.querySelectorAll('.combo-opt')];
      const out = { n: opts.length, first: opts[0].textContent, ninth: opts[8].textContent, total: document.getElementById('unitTotal').textContent };
      opts.find(b => b.textContent.includes("Juz 2 · Rubu' 3/8")).click();
      await sleep(1300);
      out.after = { rub: a.state.rub, label: document.getElementById('unitLabel').textContent };
      return out;
    })()`);
    check('dropdown rubu\' berlabel per juz & memilih dengan benar', rubCombo && rubCombo.n === 240
      && rubCombo.first === "Juz 1 · Rubu' 1/8" && rubCombo.ninth === "Juz 2 · Rubu' 1/8"
      && rubCombo.total.includes("Juz 1 · Rubu' 1/8")
      && rubCombo.after.rub === 11 && rubCombo.after.label.includes("Juz 2 · Rubu' 3/8"), JSON.stringify(rubCombo));

    // cakupan "pilih ayat & surat" (range) di beranda
    await cdp.eval(`document.querySelector('[data-scope="range"]').click()`);
    await waitTracks();
    const rangeInfo = await cdp.eval(`(() => ({
      label: document.getElementById('unitLabel').textContent,
      twoSelects: !document.getElementById('unitSelect2').hidden,
      tracks: ((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length,
      navHidden: document.getElementById('btnNextUnit').hidden,
    }))()`);
    check('cakupan pilih ayat & surat', rangeInfo && /Ayat \d+ – \d+/.test(rangeInfo.label)
      && rangeInfo.twoSelects === true && rangeInfo.tracks > 0 && rangeInfo.navHidden === true, JSON.stringify(rangeInfo));

    /* ---------------- metode hafalan ---------------- */

    // 1) algoritma langkah sesuai spesifikasi (2 ayat, kelompok 2 → 3 langkah)
    const algo = await cdp.eval(`(() => {
      const { buildSteps } = window.__alkalam.hafalanApi;
      const three = buildSteps([{ surah: 2, fromIdx: 0, toIdx: 1, fromAyah: 6, toAyah: 7 }], 2, 20)
        .map(s => s.kind);
      const eight = buildSteps([{ surah: 2, fromIdx: 0, toIdx: 4, fromAyah: 6, toAyah: 10 }], 2, 20);
      return { three, eightCount: eight.length, eightKinds: eight.map(s => s.kind) };
    })()`);
    const algoOk = algo && algo.three.join(',') === 'ayah,ayah,group'
      && algo.eightCount === 8 && algo.eightKinds[algo.eightKinds.length - 1] === 'all';
    check('algoritma langkah sesuai spesifikasi', algoOk, JSON.stringify(algo));

    // 2) panel hafalan: buka, pratinjau langkah + estimasi
    await cdp.eval(`document.getElementById('btnHafalan').click()`);
    await sleep(700);
    const panel = await cdp.eval(`(() => {
      const s = document.getElementById('hafalanSheet');
      return {
        open: !s.hidden,
        steps: document.querySelectorAll('#hafSteps li').length,
        estimate: document.getElementById('hafEstimate').textContent,
        count: document.getElementById('hafStepsCount').textContent,
      };
    })()`);
    check('panel hafalan menampilkan langkah + estimasi', panel && panel.open && panel.steps > 0 && /≈/.test(panel.estimate), JSON.stringify(panel));

    // chip cakupan panel hafalan: hanya Per halaman & Pilih ayat & surat
    const hafChips = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const chips = [...document.querySelectorAll('#hafalanSheet [data-hscope]')].map(b => b.dataset.hscope).join(',');
      document.querySelector('#hafalanSheet [data-hscope="page"]').click();
      await sleep(1500);
      return { chips, scope: window.__alkalam.state.scope, mode: document.querySelector('#hafalanSheet .haf-mode.is-active')?.dataset.hscope, target: document.getElementById('hafTarget').textContent };
    })()`);
    check('panel hafalan: chip Per halaman / Pilih ayat & surat saja', hafChips && hafChips.chips === 'page,range'
      && hafChips.scope === 'page' && hafChips.mode === 'page' && /Halaman/.test(hafChips.target), JSON.stringify(hafChips));

    // target pilih ayat & surat
    await cdp.eval(`document.querySelector('[data-hscope="range"]').click()`);
    await sleep(2500);
    const hafRange = await cdp.eval(`({
      mode: document.querySelector('.haf-mode.is-active')?.dataset.hscope,
      fields: document.querySelectorAll('#hafParams .haf-field').length,
    })`);
    check('target hafalan pilih ayat & surat', hafRange && hafRange.mode === 'range' && hafRange.fields === 3, JSON.stringify(hafRange));
    await cdp.shot(path.join(OUT, 'preview-hafalan.png'));

    // 3) jalankan sesi pendek: 1 langkah, 1 putaran → harus selesai sendiri
    const ran = await cdp.eval(`(() => {
      const h = window.__alkalam.hafalan;
      const verses = window.__alkalam.state.verses;
      window.__alkalam.player.load(verses, 0, { autoplay: false });
      h.verses = verses;
      h.configure({ group: 2, repeat: 1 });
      h.steps = h.steps.slice(0, 1);      // satu langkah saja agar uji cepat
      h.steps[0].repeat = 1;
      window.__hafStarted = Date.now();
      h.start();
      return { active: h.active, steps: h.steps.length, kind: h.steps[0].kind };
    })()`);
    check('sesi hafalan dimulai', ran && ran.active === true && ran.steps === 1, JSON.stringify(ran));

    let hafDone = null;
    for (let i = 0; i < 45; i++) {
      hafDone = await cdp.eval(`(() => {
        const p = window.__alkalam.player;
        if (window.__alkalam.hafalan.active && p.state !== 'playing') {
          try { document.getElementById('btnPlay').click(); } catch {}
        }
        return { active: window.__alkalam.hafalan.active, elapsed: Math.round((Date.now() - window.__hafStarted) / 1000) };
      })()`);
      if (hafDone && hafDone.active === false) break;
      await sleep(1000);
    }
    check('sesi hafalan selesai otomatis', hafDone && hafDone.active === false, JSON.stringify(hafDone));

    // mulai hafalan menutup popup; kontrol pindah ke kartu perulangan
    const popup = await cdp.eval(`(() => {
      const h = window.__alkalam.hafalan;
      h.verses = window.__alkalam.state.verses;
      h.configure({ group: 2, repeat: 5 });
      document.getElementById('hafalanSheet').hidden = false;
      window.__alkalam.hafalanApi.openHafalan && 0;
      document.getElementById('hafStart').click();
      return {
        sheet: document.getElementById('hafalanSheet').hidden,
        actions: !document.getElementById('qhActions').hidden,
        active: h.active,
      };
    })()`);
    check('mulai hafalan menutup popup & aksi di kartu', popup
      && popup.sheet === true && popup.actions === true && popup.active === true,
      JSON.stringify(popup));
    await cdp.eval(`window.__alkalam.hafalan.stop()`);

    // konfirmasi saat keluar mode hafalan
    const guard = await cdp.eval(`(() => {
      const h = window.__alkalam.hafalan;
      h.verses = window.__alkalam.state.verses;
      h.configure({ group: 2, repeat: 20 });
      h.start();
      return { active: h.active };
    })()`);
    check('sesi hafalan aktif untuk uji konfirmasi', guard && guard.active === true, JSON.stringify(guard));

    const scopeBefore = await cdp.eval(`document.getElementById('unitLabel').textContent`);
    await cdp.eval(`document.querySelector('[data-scope="range"]').click()`);
    await sleep(600);
    const asked = await cdp.eval(`({
      sheet: !document.getElementById('exitSheet').hidden,
      label: document.getElementById('unitLabel').textContent,
      active: window.__alkalam.hafalan.active,
    })`);
    check('pindah cakupan saat hafalan minta konfirmasi', asked && asked.sheet === true
      && asked.active === true && asked.label === scopeBefore, JSON.stringify({ scopeBefore, asked }));

    // pilih "Tetap di hafalan" → tidak pindah
    await cdp.eval(`document.getElementById('exitStay').click()`);
    await sleep(500);
    const stayed = await cdp.eval(`({
      sheet: !document.getElementById('exitSheet').hidden,
      label: document.getElementById('unitLabel').textContent,
      active: window.__alkalam.hafalan.active,
    })`);
    check('menolak keluar: tetap di hafalan', stayed && stayed.sheet === false
      && stayed.active === true && stayed.label === scopeBefore, JSON.stringify(stayed));

    // coba lagi lalu pilih "Ya, keluar" → cakupan pindah, hafalan berhenti
    await cdp.eval(`document.querySelector('[data-scope="range"]').click()`);
    await sleep(500);
    await cdp.eval(`document.getElementById('exitLeave').click()`);
    await sleep(4500);
    const left = await cdp.eval(`({
      sheet: !document.getElementById('exitSheet').hidden,
      label: document.getElementById('unitLabel').textContent,
      active: window.__alkalam.hafalan.active,
    })`);
    check('setuju keluar: cakupan berganti & hafalan berhenti', left && left.sheet === false
      && left.active === false && /Ayat/.test(left.label), JSON.stringify(left));
    // satu ayat lewat "Pilih ayat & surat" (Per ayat sudah dihapus)
    await cdp.eval(`window.__alkalam.setScope('range')`);
    await sleep(900);
    await cdp.eval(`(() => { const s = document.getElementById('unitSelect'); s.value = '1'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(900);
    await cdp.eval(`(() => { const s = document.getElementById('unitSelect2'); s.value = '1'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(1200);
    await cdp.eval(`document.getElementById('btnHafalan').click()`);
    await sleep(900);
    const oneAyah = await cdp.eval(`(() => {
      const a = window.__alkalam;
      const h = a.hafalan;
      return { scope: a.state.scope, verses: a.state.verses.length, steps: h.steps ? h.steps.length : -1, kinds: h.steps ? h.steps.map(s => s.kind) : [], target: document.getElementById('hafTarget').textContent };
    })()`);
    check('rentang 1 ayat: hafalan hanya satu ayat', oneAyah && oneAyah.scope === 'range' && oneAyah.verses === 1
      && oneAyah.steps === 1 && oneAyah.kinds[0] === 'ayah', JSON.stringify(oneAyah));
    await cdp.eval(`window.__alkalam.hafalan.stop()`);
    await sleep(300);

    // tutup panel
    await cdp.eval(`document.getElementById('hafClose').click()`);
    await sleep(300);
    const sheetClosed = await cdp.eval(`document.getElementById('hafalanSheet').hidden`);
    check('panel hafalan bisa ditutup', sheetClosed === true, String(sheetClosed));

    // label tombol Menghafal mengikuti cakupan aktif
    const hafLabels = await cdp.eval(`(async () => {
      const out = {};
      for (const s of ['range', 'page']) {
        const btn = document.querySelector('[data-scope="' + s + '"]');
        if (btn) btn.click();
        await new Promise(r => setTimeout(r, 2200));
        out[s] = document.getElementById('hafLabel').textContent;
      }
      return out;
    })()`);
    check('label Menghafal mengikuti cakupan', hafLabels
      && /Halaman/.test(hafLabels.page) && /Rentang/.test(hafLabels.range)
      && !hafLabels.juz && !hafLabels.half && !hafLabels.rub,
      JSON.stringify(hafLabels));

    // ---------- panel lirik: lebar dinamis + kata aktif selalu terlihat ----------
    const lpGeom = await cdp.eval(`(() => {
      const col = document.querySelector('.right-col').getBoundingClientRect();
      return { width: Math.round(col.width) };
    })()`);
    check('kolom lirik lebih lebar', lpGeom && lpGeom.width >= 400, JSON.stringify(lpGeom));

    const wordVis = await cdp.eval(`(() => {
      const body = document.getElementById('lpBody');
      const cur = document.querySelector('.lp-verse.is-current');
      if (!body || !cur) return { ok: false, reason: 'tidak ada ayat' };
      body.scrollTop = 0;
      const spans = cur.querySelectorAll('.lw');
      const last = spans.length - 1;
      window.__alkalam.lyric;
      const panel = window.__alkalam.panel;
      if (panel && panel.setWord) panel.setWord(last);
      const br = body.getBoundingClientRect();
      const wr = spans[last].getBoundingClientRect();
      return {
        total: spans.length,
        inside: wr.top >= br.top - 1 && wr.bottom <= br.bottom + 1,
        top: Math.round(wr.top - br.top), bottom: Math.round(wr.bottom - br.top),
        h: Math.round(br.height),
      };
    })()`);
    check('kata aktif tetap terlihat', wordVis && wordVis.total > 3 && wordVis.inside === true,
      JSON.stringify(wordVis));
    const wobble = await cdp.eval(`(() => {
      const panel = window.__alkalam.panel;
      const body = document.getElementById('lpBody');
      const long = window.__alkalam.state.verses.find(v => v.words.length > 8);
      if (long) panel.update(window.__alkalam.state.verses, long.key);
      const cur = document.querySelector('.lp-verse.is-current');
      const n = cur ? cur.querySelectorAll('.lw').length : 0;
      if (!body || !panel || n < 4) return null;
      body.scrollTop = 0;
      const tops = [];
      for (let i = 0; i < n; i++) { panel.setWord(i); tops.push(Math.round(body.scrollTop)); }
      let back = 0;
      for (let i = 1; i < tops.length; i++) if (tops[i] < tops[i - 1] - 1) back++;
      return { n, tops, back };
    })()`);
    check('gulir lirik tidak bergoyang', wobble && wobble.back === 0, JSON.stringify(wobble));


    // ---------- tampilan smartphone ----------
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(1200);

    const phone = await cdp.eval(`(() => {
      const de = document.documentElement;
      const rect = id => { const el = document.getElementById(id); return el ? el.getBoundingClientRect() : null; };
      const play = rect('btnPlay'), haf = rect('btnHafalan'), menu = rect('btnMenu');
      const dock = rect('lyricDock');
      return {
        overflowX: de.scrollWidth - de.clientWidth,
        playVisible: !!play && play.top >= 0 && play.bottom <= innerHeight,
        hafVisible: !!haf && haf.top >= 0 && haf.bottom <= innerHeight,
        menuVisible: !!menu && menu.width > 0,
        dockInside: !dock || dock.bottom <= innerHeight + 1,
        mobileCss: getComputedStyle(document.querySelector('.menu-btn')).display !== 'none',
      };
    })()`);
    check('ponsel: tanpa geser samping & kontrol terlihat', phone
      && phone.overflowX <= 1 && phone.playVisible && phone.hafVisible
      && phone.menuVisible && phone.mobileCss, JSON.stringify(phone));

    await cdp.eval(`document.getElementById('btnMenu').click()`);
    await sleep(600);
    const drawerOpen = await cdp.eval(`(() => {
      const sb = document.querySelector('.sidebar');
      const bd = document.getElementById('sidebarBackdrop');
      return { open: sb.classList.contains('open'), backdrop: !bd.hidden, x: Math.round(sb.getBoundingClientRect().left) };
    })()`);
    check('ponsel: menu membuka laci pustaka', drawerOpen && drawerOpen.open === true
      && drawerOpen.backdrop === true && drawerOpen.x >= -2, JSON.stringify(drawerOpen));

    await cdp.eval(`document.getElementById('sidebarBackdrop').click()`);
    await sleep(600);
    const drawerClosed = await cdp.eval(`(() => {
      const sb = document.querySelector('.sidebar');
      return { open: sb.classList.contains('open'), x: Math.round(sb.getBoundingClientRect().left) };
    })()`);
    check('ponsel: laci bisa ditutup', drawerClosed && drawerClosed.open === false, JSON.stringify(drawerClosed));

    // lirik penuh bisa dibuka dari panel (penting di HP: laci tertutup)
    const lpBtn = await cdp.eval(`(() => {
      const b = document.getElementById('lpFull');
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) };
    })()`);
    await cdp.eval(`document.getElementById('lpFull').click()`);
    await sleep(800);
    const lyrOpen = await cdp.eval(`(() => {
      const o = document.getElementById('lyricOverlay');
      const cur = document.getElementById('lyricCurrent');
      const fs = cur ? getComputedStyle(cur).fontSize : null;
      return { open: !o.hidden, fontSize: fs, chars: cur ? cur.textContent.trim().length : 0 };
    })()`);
    check('tombol lirik penuh di panel membuka layar penuh', lpBtn && lpBtn.w > 10 && lpBtn.h > 10
      && lyrOpen && lyrOpen.open === true && lyrOpen.chars > 0, JSON.stringify({ lpBtn, lyrOpen }));
    const lyrFont = parseFloat(String(lyrOpen && lyrOpen.fontSize).replace('px', '')) || 0;
    check('lirik penuh ponsel berukuran besar', lyrFont >= 40, String(lyrFont));
    await cdp.eval(`window.__alkalam.lyric.hide()`);
    await sleep(400);


    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await sleep(800);

    // halaman tidak boleh ikut tergulir saat ayat berganti (topbar tetap terlihat)
    await cdp.eval(`window.scrollTo(0, 0)`);
    await cdp.eval(`(() => {
      const p = window.__alkalam.player;
      p.goToIndex(Math.min(p.index + 1, p.queue.length - 1), true);
    })()`);
    await sleep(1500);
    const scrollInfo = await cdp.eval(`(() => {
      const tb = document.querySelector('.topbar').getBoundingClientRect();
      return {
        y: Math.round(window.scrollY),
        topbarTop: Math.round(tb.top),
        topbarBottom: Math.round(tb.bottom),
        h: innerHeight,
      };
    })()`);
    check('halaman tidak ikut tergulir (topbar terlihat)', scrollInfo
      && scrollInfo.y === 0 && scrollInfo.topbarTop >= 0
      && scrollInfo.topbarBottom <= scrollInfo.h, JSON.stringify(scrollInfo));

    // ---------- simpan audio + buka ulang tanpa internet ----------
    await cdp.send('Network.enable');
    await cdp.send('Page.navigate', { url: URL_.replace(/page=\d+/, 'page=1').replace(/#.*$/, '') });
    await waitTracks();

    // cakupan kecil (halaman) diunduh seluruhnya secara otomatis
    const autoDl = await cdp.eval(`(async () => {
      const a = window.__alkalam;
      const urls = a.download.scopeAudioUrls();
      let st = null;
      for (let i = 0; i < 30; i++) {
        st = await a.media.audioStats();
        if (st.count >= urls.length) break;
        await new Promise(r => setTimeout(r, 1000));
      }
      return { urls: urls.length, count: st.count, mb: Math.round(st.bytes / 1024 / 1024) };
    })()`);
    check('unduh otomatis cakupan halaman', autoDl && autoDl.urls >= 5
      && autoDl.count >= autoDl.urls, JSON.stringify(autoDl));

    await cdp.eval(`document.getElementById('btnPlay').click()`);
    let saved = null;
    for (let i = 0; i < 30; i++) {
      saved = await cdp.eval(`(async () => {
        const p = window.__alkalam.player;
        const url = p._loadedUrl || (String(p.audio.src || '').startsWith('blob:') ? '' : p.audio.src);
        if (!url || url.startsWith('blob:')) return null;
        const has = await window.__alkalam.media.hasAudio(url);
        const st = await window.__alkalam.media.audioStats();
        return { tail: url.slice(-30), has, count: st.count, kb: Math.round(st.bytes / 1024) };
      })()`);
      if (saved && saved.has) break;
      await sleep(1000);
    }
    check('audio tersimpan di perangkat', saved && saved.has === true, JSON.stringify(saved));

    await cdp.send('Network.emulateNetworkConditions', {
      offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
    });
    await cdp.send('Page.reload', { ignoreCache: false });
    await sleep(7000);
    const offline = await cdp.eval(`(() => {
      const p = window.__alkalam && window.__alkalam.player;
      return {
        tracks: ((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length,
        src: p && p.audio ? String(p.audio.src).slice(0, 12) : '',
        verse: p && p.current ? p.current.key : null,
      };
    })()`);
    check('buka ulang tanpa internet tetap jalan', offline
      && offline.tracks > 0 && offline.src.startsWith('blob:') && !!offline.verse,
      JSON.stringify(offline));

    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
    });

    // ---------- kasus pinggir ----------
    await cdp.send('Page.navigate', { url: URL_.replace(/page=\d+/, 'page=48').replace(/#.*$/, '') });
    await waitTracks();
    const p48 = await cdp.eval(`(() => {
      const a = window.__alkalam;
      const steps = a.hafalanApi.buildSteps(a.hafalanApi.buildSegments(a.state.verses), 4, 20);
      return { tracks: ((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length, first: a.state.verses[0] && a.state.verses[0].key, steps: steps.length };
    })()`);
    check('halaman 1 ayat termuat & rencananya 1 langkah', p48
      && p48.tracks === 1 && p48.steps === 1, JSON.stringify(p48));

    await cdp.send('Page.navigate', { url: URL_.replace(/page=\d+/, 'page=604').replace(/#.*$/, '') });
    await waitTracks();
    const p604 = await cdp.eval(`(() => {
      const a = window.__alkalam;
      return { tracks: ((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length, first: a.state.verses[0] && a.state.verses[0].key };
    })()`);
    check('halaman terakhir (604) termuat', p604
      && p604.tracks > 5 && p604.first === '112:1', JSON.stringify(p604));

    // antrean 6.236 ayat harus tersusun cepat (tidak memeriksa cache satu per satu)
    const bulk = await cdp.eval(`(async () => {
      const a = window.__alkalam;
      const urls = [];
      for (let i = 0; i < 6236; i++) urls.push('https://127.0.0.1:8787/__uji__/' + i + '.mp3');
      const t0 = performance.now();
      await a.download.dl.enqueue(urls, { label: 'uji besar' });
      const ms = Math.round(performance.now() - t0);
      const snap = a.download.dl.snapshot();
      a.download.dl.cancel();
      return { ms, total: snap.total };
    })()`);
    check('antrean 6.236 ayat disiapkan cepat', bulk
      && bulk.total === 6236 && bulk.ms < 5000, JSON.stringify(bulk));

    const stats = await cdp.eval(`(async () => window.__alkalam.media.audioStats())()`);
    check('statistik cache masuk akal', stats
      && typeof stats.count === 'number' && stats.count >= 0 && stats.bytes >= 0, JSON.stringify(stats));

    // rubu' jauh (240 & 121) kembali bisa dimuat lewat URL
    const rubURES = {};
    for (const n of [240, 121]) {
      await cdp.send('Page.navigate', { url: URL_.replace(/\?.*$/, '') + '?scope=rub&rub=' + n });
      await waitTracks();
      rubURES[n] = await cdp.eval(`(() => { const a = window.__alkalam; return { scope: a.state.scope, tracks: a.state.verses.length, first: a.state.verses[0] && a.state.verses[0].key }; })()`);
    }
    check('rubu 240 & 121 termuat lewat URL', rubURES[240].scope === 'rub' && rubURES[240].tracks > 0 && rubURES[121].scope === 'rub' && rubURES[121].tracks > 0, JSON.stringify(rubURES));

    // parameter tautan: surah/ayah/to
    await cdp.send('Page.navigate', { url: URL_.replace(/\?.*$/, '') + '?scope=range&surah=114&ayah=1&to=6' });
    await waitTracks();
    const link = await cdp.eval(`(() => ({
      tracks: ((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length,
      first: window.__alkalam.state.verses[0] && window.__alkalam.state.verses[0].key,
    }))()`);
    check('tautan rentang lewat parameter URL', link && link.tracks === 6 && link.first === '114:1',
      JSON.stringify(link));

    // ---------- metode 2: agenda 3 waktu (porsi harian, sesi identik) ----------
    await cdp.send('Page.navigate', { url: URL_.split('?')[0] + '?scope=page&page=3' });
    await waitTracks();
    await cdp.eval(`window.__alkalam.agenda.runner.clear()`);
    await sleep(300);

    const agSheet = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      document.querySelector('[data-method="agenda"]').click();
      await sleep(600);
      return {
        open: !document.getElementById('agendaSheet').hidden,
        hafSheet: !document.getElementById('hafalanSheet').hidden,
        rows: [...document.querySelectorAll('#agSessions li')].map(li => li.textContent),
        times: document.querySelectorAll('.ag-time').length,
        summary: document.getElementById('agSummary').textContent,
        target: document.getElementById('agTarget').textContent,
        scopes: [...document.querySelectorAll('.lib-item[data-scope]')].filter(b => getComputedStyle(b).display !== 'none').map(b => b.dataset.scope).join(','),
      };
    })()`);
    check('agenda 3 waktu: panel baru — 3 sesi identik 1 putaran', agSheet
      && agSheet.open && !agSheet.hafSheet && agSheet.rows.length === 3
      && agSheet.rows.every(r => /putaran/.test(r)) && agSheet.times === 3
      && /1 putaran tiap sesi/.test(agSheet.summary) && /Halaman 3/.test(agSheet.target)
      && agSheet.scopes === 'range,page,juz,half,rub', JSON.stringify(agSheet));

    // chip cakupan di panel Agenda: sama — Per halaman / Pilih ayat & surat
    const agChips = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      const chips = [...document.querySelectorAll('#agendaSheet [data-hscope]')].map(b => b.dataset.hscope).join(',');
      document.querySelector('#agendaSheet [data-hscope="range"]').click();
      await sleep(2200);
      const r1 = { scope: a.state.scope, target: document.getElementById('agTarget').textContent, active: document.querySelector('#agendaSheet .haf-mode.is-active')?.dataset.hscope };
      document.querySelector('#agendaSheet [data-hscope="page"]').click();
      await sleep(2200);
      const r2 = { scope: a.state.scope, target: document.getElementById('agTarget').textContent };
      return { chips, r1, r2 };
    })()`);
    check('agenda: chip Per halaman / Pilih ayat & surat di panel', agChips && agChips.chips === 'page,range'
      && agChips.r1.scope === 'range' && /ayat/i.test(agChips.r1.target) && agChips.r1.active === 'range'
      && agChips.r2.scope === 'page' && /Halaman/.test(agChips.r2.target), JSON.stringify(agChips));

    const agPlan = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      document.getElementById('agMake').click();
      await sleep(700);
      const a = window.__alkalam;
      const plan = a.agenda.runner.plan;
      return {
        card: !document.getElementById('qAgenda').hidden,
        hafCard: !document.getElementById('qHaf').hidden,
        stored: !!localStorage.getItem('alkalam:agenda:v3'),
        kind: plan && plan.target && plan.target.kind,
        page: plan && plan.target && plan.target.page,
        count: plan && plan.count,
        total: a.state.verses.length,
        statePage: a.state.page,
      };
    })()`);
    check('agenda: porsi hari ini = satu halaman', agPlan && agPlan.card && !agPlan.hafCard && agPlan.stored
      && agPlan.kind === 'page' && agPlan.page === agPlan.statePage
      && agPlan.count === agPlan.total && agPlan.total > 0, JSON.stringify(agPlan));

    const agRun = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      document.getElementById('agRun').click();
      await sleep(1800);
      const s = a.agenda.runner.snapshot();
      return {
        running: s.running,
        passes: s.session && s.session.passes,
        passesDone: s.passesDone,
        queue: a.player.queue.map(v => v.key),
        want: (a.state.verses || []).map(v => v.key),
      };
    })()`);
    check('agenda: satu sesi = satu putaran halaman', agRun && agRun.running && agRun.passes === 1
      && agRun.queue.length === agRun.want.length && agRun.queue.join(',') === agRun.want.join(','), JSON.stringify(agRun));

    const agAdvance = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      for (let i = 0; i < 50; i++) {
        if (a.player.index > 0) break;
        await sleep(600);
      }
      return { index: a.player.index, state: a.player.state, running: a.agenda.runner.snapshot().running };
    })()`);
    check('agenda: ayat berlanjut otomatis', agAdvance
      && agAdvance.index > 0 && (agAdvance.state === 'playing' || agAdvance.state === 'loading'), JSON.stringify(agAdvance));

    const agPass = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      const before = a.agenda.runner.snapshot();
      a.agenda.runner._onPass(); await sleep(300);
      const s = a.agenda.runner.snapshot();
      const ui = {
        status: document.getElementById('agStatus').textContent,
        plan: document.getElementById('agPlan').textContent,
        meta: document.getElementById('agMeta').textContent,
        run: document.getElementById('agRun').textContent,
      };
      a.agenda.runner.clear();
      return { before: before.session && before.session.label, done: s.done, current: s.current, finished: s.finished, running: s.running, ui };
    })()`);
    check('agenda: sesi selesai setelah satu putaran → ✓ & lanjut sesi berikutnya', agPass
      && agPass.before === 'Malam' && agPass.done.length === 1 && agPass.done[0] === 'malam'
      && agPass.current === 1 && !agPass.finished && !agPass.running
      && /✓ Malam/.test(agPass.ui.plan) && /Subuh/.test(agPass.ui.meta), JSON.stringify(agPass));

    // selesai 3 sesi -> besok porsi maju satu halaman; hari kosong tidak memajukan
    const agRoll = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam; const r = a.agenda.runner;
      document.querySelector('[data-method="agenda"]').click(); await sleep(500);
      document.getElementById('agMakeStart').click(); await sleep(1200);
      r.finishSession(); await sleep(80);
      r.finishSession(); await sleep(80);
      r.finishSession(); await sleep(150);
      const fin = r.snapshot();
      const pageBefore = fin.target.page;
      const uiFin = { status: document.getElementById('agStatus').textContent, run: document.getElementById('agRun').textContent, disabled: document.getElementById('agRun').disabled, plan: document.getElementById('agPlan').textContent };
      r.plan.dayDate = '2020-01-01';
      r.syncDay();
      await r.ensureVerses(); await sleep(500);
      const nx = r.snapshot();
      const idxNow = r.plan.dayIndex;
      r.plan.dayDate = '2020-01-02';
      r.syncDay();
      r.plan.dayDate = '2020-01-03';
      r.syncDay();
      const same = r.snapshot();
      r.clear(); await sleep(200);
      return { fin: { done: fin.done.length, finished: fin.finished }, uiFin, pageBefore,
        nx: { page: nx.target.page, dayIndex: nx.target.dayIndex, done: nx.done.length, count: nx.count, streak: nx.streak, finished: nx.finished },
        idxNow, same: { dayIndex: same.target.dayIndex, page: same.target.page } };
    })()`);
    check('agenda: selesai 3 sesi → besok maju satu halaman', agRoll && agRoll.fin.finished && agRoll.fin.done === 3
      && agRoll.uiFin.disabled === true && agRoll.uiFin.run === 'Selesai' && /✓ Malam/.test(agRoll.uiFin.plan)
      && agRoll.nx.dayIndex === 1 && agRoll.nx.page === agRoll.pageBefore + 1 && agRoll.nx.done === 0 && !agRoll.nx.finished
      && agRoll.nx.streak >= 1 && agRoll.same.dayIndex === agRoll.idxNow, JSON.stringify(agRoll));

    // ---------- agenda: jeda & lanjut tanpa kehilangan data ----------
    const pauseAg = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      document.querySelector('[data-method="agenda"]').click();
      await sleep(500);
      document.getElementById('agMakeStart').click();
      await sleep(1500);
      for (let i = 0; i < 40 && a.player.index === 0; i++) await sleep(500);
      await sleep(3000);

      const idx = a.player.index;
      const t = Number(a.player.audio.currentTime.toFixed(1));
      a.agenda.runner.pause();
      await sleep(250);
      const snap = a.agenda.runner.snapshot();
      const btnAfterPause = document.getElementById('agRun').textContent;

      document.getElementById('agRun').click();
      await sleep(1800);
      return {
        idx, t,
        posIndex: snap.posIndex, posTime: snap.posTime, passesDone: snap.passesDone,
        btnAfterPause,
        after: { index: a.player.index, t: Number(a.player.audio.currentTime.toFixed(1)), running: a.agenda.runner.running },
      };
    })()`);
    check('agenda: jeda menyimpan posisi & lanjut melanjutkan', pauseAg
      && pauseAg.idx > 0 && pauseAg.posIndex === pauseAg.idx && pauseAg.posTime > 1
      && pauseAg.btnAfterPause === 'Lanjutkan'
      && pauseAg.after.index === pauseAg.posIndex
      && pauseAg.after.t >= pauseAg.posTime - 1 && pauseAg.after.running, JSON.stringify(pauseAg));

    // setelah muat ulang, posisi & porsi tetap tersimpan
    await cdp.send('Page.reload', { ignoreCache: false });
    await sleep(4500);
    for (let i = 0; i < 30; i++) {
      const n = await cdp.eval(`((window.__alkalam && window.__alkalam.state && window.__alkalam.state.verses) || []).length`).catch(() => 0);
      if (n > 0) break;
      await sleep(600);
    }
    const restored = await cdp.eval(`(() => {
      const a = window.__alkalam;
      const s = a.agenda.runner.snapshot();
      return {
        hasPlan: s.hasPlan, hasProgress: s.hasProgress, posIndex: s.posIndex,
        card: !document.getElementById('qAgenda').hidden,
        btn: document.getElementById('agRun').textContent,
        count: s.count,
      };
    })()`);
    check('agenda: posisi & porsi bertahan setelah muat ulang', restored
      && restored.hasPlan && restored.hasProgress && restored.card
      && restored.btn === 'Lanjutkan' && restored.count > 0, JSON.stringify(restored));

    const resumeAfterReload = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      const want = a.agenda.runner.snapshot().posIndex;
      document.getElementById('agRun').click();
      await sleep(1800);
      const s = a.agenda.runner.snapshot();
      a.agenda.runner.pause();
      a.agenda.runner.clear();
      return { want, got: a.player.index, running: s.running };
    })()`);
    check('agenda: lanjut setelah muat ulang tepat di ayat terakhir', resumeAfterReload
      && resumeAfterReload.got === resumeAfterReload.want && resumeAfterReload.running, JSON.stringify(resumeAfterReload));

    // ---------- routing metode: Kitab tetap Kitab ----------
    const route = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      document.querySelector('[data-method="agenda"]').click();
      await sleep(450);
      document.getElementById('agMake').click();
      await sleep(450);
      const plan = !!a.agenda.runner.plan;
      document.getElementById('btnHafalan').click();
      await sleep(450);
      const kitab = {
        plan,
        hafSheet: !document.getElementById('hafalanSheet').hidden,
        agSheet: !document.getElementById('agendaSheet').hidden,
        cardKitab: document.querySelector('[data-method="kitab"]').classList.contains('is-active'),
      };
      return kitab;
    })()`);
    check('Hafal membuka Kitab walau rencana agenda ada', route
      && route.plan && route.hafSheet && !route.agSheet && route.cardKitab, JSON.stringify(route));

    const bothCards = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      document.getElementById('hafStart').click();
      await sleep(1800);
      const running = {
        active: a.hafalan.active,
        hafCard: !document.getElementById('qHaf').hidden,
        agCard: !document.getElementById('qAgenda').hidden,
      };
      a.hafalan.stop();
      await sleep(500);
      const afterStop = {
        hafCard: !document.getElementById('qHaf').hidden,
        agCard: !document.getElementById('qAgenda').hidden,
      };
      return { running, afterStop };
    })()`);
    check('kartu metode tidak tampil bersamaan', bothCards
      && bothCards.running.active && bothCards.running.hafCard && !bothCards.running.agCard
      && bothCards.afterStop.agCard, JSON.stringify(bothCards));

    const blocked = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      document.querySelector('[data-method="agenda"]').click();
      await sleep(300);
      document.getElementById('agRun').click();
      await sleep(1200);
      const running = a.agenda.runner.running;
      document.getElementById('btnHafalan').click();
      await sleep(400);
      const hafSheet = !document.getElementById('hafalanSheet').hidden;
      a.agenda.runner.pause();
      a.agenda.runner.clear();
      await sleep(200);
      return { running, hafSheet };
    })()`);
    check('sesi agenda berjalan memblokir Kitab', blocked
      && blocked.running && !blocked.hafSheet, JSON.stringify(blocked));

    // ---------- panggung mushaf: halaman penuh + sorotan kata ----------
    await cdp.send('Page.navigate', { url: URL_.split('?')[0] + '?scope=page&page=3' });
    await waitTracks();
    const mushafInfo = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      const sheet = document.getElementById('mushafSheet');
      for (let i = 0; i < 60 && !sheet.querySelector('.mw'); i++) await sleep(500);
      return {
        stageShown: !document.getElementById('mushafStage').hidden,
        coverHidden: getComputedStyle(document.getElementById('cover')).display === 'none',
        lines: sheet.querySelectorAll('.mline').length,
        words: sheet.querySelectorAll('.mw').length,
        label: document.getElementById('mushafPage').textContent,
        firstV: sheet.querySelector('.mw') && sheet.querySelector('.mw').dataset.v,
        font: getComputedStyle(sheet.querySelector('.mushaf-lines') || sheet).fontFamily,
      };
    })()`);
    check('mushaf: halaman penuh tampil di panggung', mushafInfo
      && mushafInfo.stageShown && mushafInfo.coverHidden
      && mushafInfo.lines >= 7 && mushafInfo.words > 40
      && /Halaman 3/.test(mushafInfo.label) && /qcf-p3/.test(mushafInfo.font), JSON.stringify(mushafInfo));

    const qulSize = await cdp.eval(`(() => {
      const sheet = document.getElementById('mushafSheet');
      const r = sheet.getBoundingClientRect();
      const m = sheet.querySelector('.mline');
      const fs = parseFloat(getComputedStyle(m).fontSize);
      return { ratio: +(r.width / r.height).toFixed(3), want: +(20.6 / 29.25).toFixed(3), w: Math.round(r.width), h: Math.round(r.height), fs: +fs.toFixed(1), em: +(r.width / fs).toFixed(1) };
    })()`);
    check('mushaf: rasio & ukuran huruf mengikuti QUL', qulSize
      && Math.abs(qulSize.ratio - qulSize.want) < 0.01
      && Math.abs(qulSize.em - 22.1) < 0.8
      && qulSize.h <= 900 && qulSize.w <= 720, JSON.stringify(qulSize));

    const mushafHl = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      document.getElementById('btnPlay').click();
      let hl = null;
      for (let i = 0; i < 30; i++) {
        await sleep(500);
        hl = document.querySelector('#mushafSheet .mw.mushaf-hl');
        if (hl) break;
      }
      return {
        found: !!hl,
        v: hl && hl.dataset.v,
        w: hl && hl.dataset.w,
        current: a.player.current && a.player.current.key,
        wi: a.player.activeWordIndex() + 1,
      };
    })()`);
    check('mushaf: kata yang dibaca tersorot', mushafHl
      && mushafHl.found && mushafHl.v === mushafHl.current
      && Number(mushafHl.w) === mushafHl.wi, JSON.stringify(mushafHl));

    const stageSwitch = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      document.querySelector('[data-stage="cover"]').click();
      await sleep(250);
      const cover = { mushafHidden: document.getElementById('mushafStage').hidden, coverShown: getComputedStyle(document.getElementById('cover')).display !== 'none' };
      document.querySelector('[data-stage="mushaf"]').click();
      await sleep(900);
      const again = { mushafShown: !document.getElementById('mushafStage').hidden, words: document.querySelectorAll('#mushafSheet .mw').length };
      return { cover, again };
    })()`);
    check('mushaf: bisa kembali ke sampul & ke mushaf lagi', stageSwitch
      && stageSwitch.cover.mushafHidden && stageSwitch.cover.coverShown
      && stageSwitch.again.mushafShown && stageSwitch.again.words > 40, JSON.stringify(stageSwitch));

    // penanda halaman mushaf ala QUL: surah kiri · nomor halaman (pil) tengah · juz kanan
    const pageHead = await cdp.eval(`(() => {
      const sheet = document.getElementById('mushafSheet');
      const head = sheet.querySelector('.mushaf-pagehead');
      if(!head) return null;
      const hr = head.getBoundingClientRect();
      const sr = sheet.getBoundingClientRect();
      const firstLine = sheet.querySelector('.mline');
      const lr = firstLine ? firstLine.getBoundingClientRect() : null;
      const pr = head.querySelector('.mph-page').getBoundingClientRect();
      return {
        surah: head.querySelector('.mph-surah').textContent,
        page: head.querySelector('.mph-page').textContent,
        juz: head.querySelector('.mph-juz').textContent,
        inside: hr.left >= sr.left && hr.right <= sr.right && hr.top >= sr.top,
        aboveLines: lr ? hr.bottom <= lr.top + 1 : false,
        centered: Math.abs((pr.left + pr.right) / 2 - (sr.left + sr.right) / 2) < 4,
        pagePill: getComputedStyle(head.querySelector('.mph-page')).borderRadius,
      };
    })()`);
    check('mushaf: penanda halaman ala QUL — surah kiri, nomor (٣) tengah, juz kanan', pageHead
      && pageHead.surah === '2. Al-Baqarah' && pageHead.page === '٣' && pageHead.juz === 'Juz 1'
      && pageHead.inside && pageHead.aboveLines && pageHead.centered && /999px/.test(pageHead.pagePill), JSON.stringify(pageHead));

    // ---------- strip latin selalu terlihat ----------

    const latinBar = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      a.state.modes = { ...a.state.modes, translit: true };
      a.panel.setModes(a.state.modes);
      await sleep(350);
      const el = document.getElementById('lpLatin');
      const r = el.getBoundingClientRect();
      const p = document.getElementById('lyricPanel').getBoundingClientRect();
      // pastikan antrean berisi >1 ayat (setelah uji hafalan bisa tinggal 1 langkah)
      if(a.state.verses.length < 2){ a.setScope('page'); for(let i = 0; i < 40 && a.state.verses.length < 2; i++) await sleep(500); await sleep(900); }
      if(a.player.queue.length < 2) a.player.load(a.state.verses, 0, { autoplay: false });
      await sleep(900);
      const first = document.getElementById('lpLatin').textContent;
      const beforeIdx = a.player.index;
      const target = beforeIdx === 0 ? 1 : 0;
      a.player.goToIndex(target);
      await sleep(1200);
      const second = el.textContent;
      return {
        hidden: el.hidden, len: first.length,
        inside: r.bottom <= p.bottom + 1 && r.top >= p.top,
        inView: r.bottom <= innerHeight + 1,
        changed: first !== second, moved: a.player.index !== beforeIdx,
        bottomGap: Math.round(p.bottom - r.bottom),
        q: a.player.queue.length, verses: a.state.verses.length,
      };
    })()`);
    check('latin ayat selalu terlihat di panel', latinBar
      && !latinBar.hidden && latinBar.len > 5 && latinBar.inside && latinBar.inView
      && latinBar.changed, JSON.stringify(latinBar));

    // ---------- menu pengulangan di transport (mengikuti Pilihan Menghafal) ----------
    const repMenu = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      const btn = document.getElementById('btnRepeat');
      btn.click();
      await sleep(250);
      const menu = document.getElementById('repeatMenu');
      const opts = [...menu.querySelectorAll('.rm-opt')].map(b => b.dataset.repeat);
      const open = !menu.hidden;
      const tr = document.querySelector('.transport').getBoundingClientRect();
      const r = menu.getBoundingClientRect();
      menu.querySelector('.rm-opt[data-repeat="15"]').click();
      await sleep(200);
      const s15 = { count: a.state.repeatCount, label: document.getElementById('repeatLabel').textContent, n: document.getElementById('repeatCount').textContent, hidden: menu.hidden, playerRepeat: a.player.repeat };
      btn.click(); await sleep(150);
      menu.querySelector('.rm-opt[data-repeat="inf"]').click();
      await sleep(200);
      const sinf = { inf: a.state.repeatCount === 'inf', label: document.getElementById('repeatLabel').textContent, n: document.getElementById('repeatCount').textContent };
      btn.click(); await sleep(150);
      menu.querySelector('.rm-opt[data-repeat="1"]').click();
      await sleep(150);
      return { inTransport: !!btn.closest('.transport').querySelector('#repeatMenu'), open, opts, above: r.bottom <= tr.top + 1, s15, sinf, reset: a.state.repeatCount, scope: a.state.scope };
    })()`);
    check('transport: semua opsi ulangan 1–25 & ∞', repMenu
      && repMenu.inTransport && repMenu.open
      && ['1','2','3','4','5','10','15','20','25','inf'].every(v => repMenu.opts.includes(v))
      && repMenu.above && repMenu.s15.count === 15 && repMenu.s15.label === 'Ulangi per halaman' && repMenu.s15.n === '15×' && repMenu.s15.hidden
      && repMenu.sinf.inf && repMenu.sinf.label === 'Ulangi per halaman' && repMenu.sinf.n === '∞' && repMenu.reset === 1, JSON.stringify(repMenu));

    // per halaman -> seluruh halaman diulang 3x; rentang terpilih juga satu unit
    const scopeRep = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      if(a.state.scope !== 'page'){ a.setScope('page'); await sleep(1500); }
      const btn = document.getElementById('btnRepeat');
      btn.click(); await sleep(180);
      document.querySelector('.rm-opt[data-repeat="3"]').click();
      await sleep(300);
      const page0 = a.repeatInfo();
      a.player._emit('state', 'ended'); await sleep(500);
      const p1 = a.repeatInfo();
      a.player._emit('state', 'ended'); await sleep(500);
      const p2 = a.repeatInfo();
      a.player._emit('state', 'ended'); await sleep(400);
      const p3 = a.repeatInfo();
      const pageOK = { count: page0.count, passes0: page0.passes, enabled: page0.enabled, unit: page0.unit, playerRepeat: a.player.repeat, p1: p1.passes, p2: p2.passes, after: p3.passes };

      a.setScope('range'); await sleep(1500);
      const rangeScope = a.state.scope;
      const rangeInfo = a.repeatInfo();
      const rangeCount = a.state.verses.length;
      btn.click(); await sleep(150);
      document.querySelector('.rm-opt[data-repeat="1"]').click();
      await sleep(200);
      const resetAfter = a.repeatInfo().count;
      a.setScope('page'); await sleep(1200);
      return { pageOK, rangeScope, rangeUnit: rangeInfo.unit, rangeEnabled: rangeInfo.enabled, rangeCount, resetAfter, afterBack: a.player.repeat };
    })()`);
    check('repeat: per halaman mengulang seluruh halaman 3×', scopeRep
      && scopeRep.pageOK.count === 3 && scopeRep.pageOK.enabled && scopeRep.pageOK.unit === 'per halaman'
      && scopeRep.pageOK.playerRepeat === 1 && scopeRep.pageOK.p1 === 1 && scopeRep.pageOK.p2 === 2 && scopeRep.pageOK.after === 0, JSON.stringify(scopeRep));
    check('repeat: rentang terpilih ikut diulang sebagai unit', scopeRep
      && scopeRep.rangeScope === 'range' && scopeRep.rangeUnit === 'rentang terpilih' && scopeRep.rangeEnabled
      && scopeRep.rangeCount > 0 && scopeRep.resetAfter === 1 && scopeRep.afterBack === 1, JSON.stringify(scopeRep));

    // ---------- metode ketiga: Ulangi bebas ----------
    const ulSheet = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      document.querySelector('[data-method="ulang"]').click();
      await sleep(350);
      const choices = [...document.querySelectorAll('.ul-choice')].map(b => b.dataset.times);
      const chips = [...document.querySelectorAll('#ulangSheet [data-hscope]')].map(b => b.dataset.hscope).join(',');
      document.querySelector('.ul-choice[data-times="inf"]').click();
      await sleep(150);
      const inf = document.getElementById('ulSummary').textContent + ' | ' + document.getElementById('ulEstimate').textContent;
      document.querySelector('.ul-choice[data-times="25"]').click();
      await sleep(150);
      const s25 = document.getElementById('ulSummary').textContent;
      return { open: !document.getElementById('ulangSheet').hidden, choices, chips, inf, s25 };
    })()`);
    check('metode ketiga: pilihan ulangan 1–25 & tak hingga', ulSheet
      && ulSheet.open && ['1','2','3','4','5','10','15','20','25','inf'].every(v => ulSheet.choices.includes(v))
      && ulSheet.chips === 'page,range' && /tak hingga/.test(ulSheet.inf) && /25×/.test(ulSheet.s25), JSON.stringify(ulSheet));

    const ulRun = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      document.querySelector('.ul-choice[data-times="3"]').click();
      await sleep(120);
      document.getElementById('ulMakeStart').click();
      await sleep(1200);
      const s1 = a.ulang.runner.snapshot();
      for (let i = 0; i < 3; i++) { a.ulang.runner._onPass(); await sleep(80); }
      const s2 = a.ulang.runner.snapshot();
      const card = { shown: !document.getElementById('qUlang').hidden, hafHidden: document.getElementById('qHaf').hidden };
      a.ulang.runner.clear();
      return { s1, s2, card };
    })()`);
    check('metode ketiga: berhenti setelah N putaran', ulRun
      && ulRun.s1.hasPlan && ulRun.s1.times === 3 && ulRun.s1.count === (await cdp.eval('window.__alkalam.state.verses.length'))
      && ulRun.s2.passes === 3 && ulRun.s2.finished === true && ulRun.card.shown && ulRun.card.hafHidden, JSON.stringify(ulRun));

    const typedPage = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      a.setScope('page'); await sleep(1200);
      document.querySelector('[data-method="agenda"]').click(); await sleep(600);
      const inp = document.querySelector('#agParams input[type="number"]');
      const before = { value: inp && inp.value, page: a.state.page, max: inp && inp.max, tag: inp && inp.tagName, type: inp && inp.type };
      inp.value = '12';
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(1600);
      const after = { page: a.state.page, target: document.getElementById('agTarget').textContent, top: document.getElementById('unitSelect').value };
      const inp2 = document.querySelector('#agParams input[type="number"]');
      inp2.value = String(before.page);
      inp2.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(1500);
      document.getElementById('agClose').click(); await sleep(250);
      return { before, after, back: a.state.page };
    })()`);
    check('ketik nomor halaman di panel → target & topbar ikut', typedPage
      && typedPage.before.tag === 'INPUT' && typedPage.before.type === 'number' && typedPage.before.max === '604'
      && typedPage.after.page === 12 && /Halaman 12/.test(typedPage.after.target) && typedPage.after.top === '12'
      && typedPage.back === typedPage.before.page, JSON.stringify(typedPage));
    const typedRange = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      a.setScope('range'); await sleep(1400);
      document.querySelector('[data-method="agenda"]').click(); await sleep(700);
      const inputs = [...document.querySelectorAll('#agParams input[type="number"]')];
      const surah = document.querySelector('#agParams select');
      const fields = { n: inputs.length, surah: !!surah, total: inputs.map(i => i.max).join('|'), values: inputs.map(i => i.value).join('|') };
      // ketik "Sampai ayat" (input kedua)
      const tot = Number(inputs[1].max);
      const want = Math.min(tot, Number(a.state.ayah) + 1);
      inputs[1].value = String(want);
      inputs[1].dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(1500);
      const after = { ayah: a.state.ayah, ayahTo: a.state.ayahTo, want, target: document.getElementById('agTarget').textContent, count: a.state.verses.length };
      document.getElementById('agClose').click(); await sleep(250);
      a.setScope('page'); await sleep(1200);
      return { fields, after, topInputs: document.getElementById('unitSelect2').tagName };
    })()`);
    check('ketik nomor ayat di Pilih ayat & surat → rentang ikut', typedRange
      && typedRange.fields.n === 2 && typedRange.fields.surah === true && typedRange.topInputs === 'INPUT'
      && typedRange.after.ayahTo === typedRange.after.want && typedRange.after.count > 0
      && (typedRange.after.target.includes('ayat ' + typedRange.after.ayah + '–' + typedRange.after.ayahTo)
          || typedRange.after.target.includes('ayat ' + typedRange.after.ayahTo)), JSON.stringify(typedRange));

    // dropdown pilihan di samping input angka
    const comboPick = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const a = window.__alkalam;
      a.setScope('page'); await sleep(1200);
      const btn = document.getElementById('unitSelectBtn');
      const menu = document.getElementById('comboMenu');
      btn.click(); await sleep(250);
      const openTop = { open: !menu.hidden, n: menu.querySelectorAll('.combo-opt').length, active: menu.querySelector('.combo-opt.is-active')?.textContent };
      [...menu.querySelectorAll('.combo-opt')].find(b => b.textContent === '9').click();
      await sleep(1300);
      const topPicked = { page: a.state.page, value: document.getElementById('unitSelect').value, hidden: menu.hidden };
      document.querySelector('[data-method="agenda"]').click(); await sleep(700);
      const agBtn = document.querySelector('#agParams .combo-btn');
      agBtn.click(); await sleep(300);
      const openAg = { open: !menu.hidden, n: menu.querySelectorAll('.combo-opt').length, onScreen: menu.getBoundingClientRect().bottom <= window.innerHeight + 1 };
      [...menu.querySelectorAll('.combo-opt')].find(b => b.textContent === '4').click();
      await sleep(1300);
      const agPicked = { page: a.state.page, target: document.getElementById('agTarget').textContent };
      document.querySelector('#agParams .combo-btn').click(); await sleep(200);
      const reopened = !menu.hidden;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await sleep(200);
      const escClosed = menu.hidden;
      const sheetStill = !document.getElementById('agendaSheet').hidden;
      document.getElementById('agClose').click(); await sleep(250);
      const us = document.getElementById('unitSelect');
      us.value = '3'; us.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(1000);
      return { openTop, topPicked, openAg, agPicked, reopened, escClosed, sheetStill, back: a.state.page };
    })()`);
    check('dropdown: halaman bisa dipilih dari daftar (topbar & panel)', comboPick
      && comboPick.openTop.open && comboPick.openTop.n === 604 && comboPick.openTop.active === '3'
      && comboPick.topPicked.page === 9 && comboPick.topPicked.value === '9' && comboPick.topPicked.hidden
      && comboPick.openAg.open && comboPick.openAg.n === 604 && comboPick.openAg.onScreen
      && comboPick.agPicked.page === 4 && /Halaman 4/.test(comboPick.agPicked.target)
      && comboPick.reopened && comboPick.escClosed && comboPick.sheetStill && comboPick.back === 3, JSON.stringify(comboPick));

    // ---------- header: lirik layar penuh & setelan ----------
    const headUI = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const ly = document.getElementById('btnLyric');
      const st = document.getElementById('btnSettings');
      const out = {
        lyricInTopbar: !!ly && !!ly.closest('.topbar'),
        lyricInSidebar: !!document.querySelector('.sidebar #btnLyric'),
        settingsInTopbar: !!st && !!st.closest('.topbar'),
        sidebarFoot: !!document.querySelector('.sidebar-foot'),
        sidebarHelp: !!document.querySelector('.sidebar #btnHelpSide'),
      };
      st.click(); await sleep(250);
      const sh = document.getElementById('settingsSheet');
      out.settingsOpen = !sh.hidden;
      out.settingsHasHelp = !!sh.querySelector('#btnHelpSide');
      out.settingsHasVersion = /^v[0-9]+[.][0-9]+[.][0-9]+$/.test(((sh.querySelector('#buildTag') || {}).textContent || '').trim());
      document.getElementById('setClose').click(); await sleep(150);
      out.closed = sh.hidden;
      st.click(); await sleep(150);
      sh.querySelector('#btnHelpSide').click(); await sleep(300);
      out.settingsClosedByHelp = sh.hidden;
      out.tourOpened = !document.getElementById('onboardSheet').hidden;
      if(out.tourOpened) document.getElementById('obSkip').click();
      await sleep(150);
      return out;
    })()`);
    check('lirik layar penuh & setelan di header; blok bawah sidebar pindah ke Setelan', headUI
      && headUI.lyricInTopbar && !headUI.lyricInSidebar && headUI.settingsInTopbar && !headUI.sidebarFoot
      && !headUI.sidebarHelp && headUI.settingsOpen && headUI.settingsHasHelp && headUI.settingsHasVersion
      && headUI.closed && headUI.settingsClosedByHelp && headUI.tourOpened, JSON.stringify(headUI));

    // ---------- tur cara memakai ----------
    const obTour = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      document.getElementById('btnSettings').click(); await sleep(200);
      document.getElementById('btnHelpSide').click();
      await sleep(250);
      const s1 = { open: !document.getElementById('onboardSheet').hidden, step: document.getElementById('obStep').textContent, title: document.getElementById('obTitle').textContent };
      document.getElementById('obNext').click();
      await sleep(150);
      const s2 = { step: document.getElementById('obStep').textContent, title: document.getElementById('obTitle').textContent };
      document.getElementById('obNext').click();
      await sleep(150);
      const s3 = { step: document.getElementById('obStep').textContent, title: document.getElementById('obTitle').textContent, btn: document.getElementById('obNext').textContent };
      document.getElementById('obNext').click();
      await sleep(200);
      return { s1, s2, s3, hidden: document.getElementById('onboardSheet').hidden, flag: localStorage.getItem('alkalam:onboard:v1') };
    })()`);
    check('tur cara memakai: 3 langkah berganti', obTour && obTour.s1.open
      && obTour.s1.step === '1' && obTour.s2.step === '2' && obTour.s3.step === '3'
      && /Selesai/.test(obTour.s3.btn || '') && obTour.hidden && obTour.flag === '1', JSON.stringify(obTour));

    await cdp.eval(`localStorage.removeItem('alkalam:onboard:v1')`);
    await cdp.send('Page.reload', { ignoreCache: false });
    await sleep(3500);
    const obFirst = await cdp.eval(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      for (let i = 0; i < 20 && document.getElementById('onboardSheet').hidden; i++) await sleep(300);
      const open = !document.getElementById('onboardSheet').hidden;
      if (open) document.getElementById('obSkip').click();
      await sleep(150);
      return { open, after: document.getElementById('onboardSheet').hidden, flag: localStorage.getItem('alkalam:onboard:v1') };
    })()`);
    check('tur tampil otomatis sekali di kunjungan pertama', obFirst
      && obFirst.open && obFirst.after && obFirst.flag === '1', JSON.stringify(obFirst));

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
