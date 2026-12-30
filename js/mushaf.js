/* =========================================================
   js/mushaf.js — halaman mushaf Madani (QCF) di panggung.
   Layout (glyph per kata + baris) diambil dari data/layout.json.gz
   yang sama seperti repo AL KALAM (alkalam-pwa). Font per halaman
   dimuat dari CDN Tarteel (di-cache browser setelah sekali muat).
   ========================================================= */

import { getChapters } from './api.js';

const LAYOUT_URL = 'data/layout.json.gz';
const FONT_BASE = 'https://static-cdn.tarteel.ai/qul/fonts/quran_fonts/v2/woff2/';
const FONT_QUERY = '?v=3.2';
const BASMALAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toArabic = n => String(n).replace(/\d/g, d => AR_DIGITS[+d]);

/* awal tiap juz pada mushaf Madani 604 halaman (sama dgn QUL) */
const JUZ_START_PAGES = [1,22,42,62,82,102,122,142,162,182,202,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
const juzOfPage = page => { let j = 1; for(let i = 0; i < JUZ_START_PAGES.length; i++){ if(page >= JUZ_START_PAGES[i]) j = i + 1; } return j; };

export class MushafStage {
  constructor({ container, sheet, label, getVerses }){
    this.container = container;
    this.sheet = sheet;
    this.label = label;
    this.getVerses = getVerses || (() => []);
    this.layout = null;
    this.page = 0;
    this.renderedPage = 0;
    this.verseKey = null;
    this.wordIdx = -1;
    this._pageOf = null;
    this._fonts = new Map();
    this._fontFails = new Set();
    this._loadingLayout = null;
    this._chapters = null;
    if(window.ResizeObserver && this.container){
      try{ new ResizeObserver(() => this._fit()).observe(this.container.parentElement || this.container); }catch{}
    }
    window.addEventListener('resize', () => this._fit());
  }

  async _layout(){
    if(this.layout) return this.layout;
    if(!this._loadingLayout){
      this._loadingLayout = (async () => {
        const res = await fetch(LAYOUT_URL);
        if(!res.ok) throw new Error('layout HTTP ' + res.status);
        const buf = await res.arrayBuffer();
        let text;
        if(typeof DecompressionStream !== 'undefined'){
          const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
          text = await new Response(stream).text();
        }else{
          throw new Error('DecompressionStream tidak didukung');
        }
        this.layout = JSON.parse(text);
        this._pageOf = new Map();
        for(const [p, pd] of Object.entries(this.layout.pages || {})){
          const lines = pd.lines || pd || [];
          for(const line of lines){
            for(const w of line){
              const k = w[0];
              if(!this._pageOf.has(k)) this._pageOf.set(k, Number(p));
            }
          }
        }
        return this.layout;
      })().catch(err => { this._loadingLayout = null; throw err; });
    }
    return this._loadingLayout;
  }

  async _chaptersList(){
    if(this._chapters) return this._chapters;
    try{ this._chapters = await getChapters(); }catch{ this._chapters = []; }
    return this._chapters;
  }

  pageForVerse(key){ return this._pageOf ? (this._pageOf.get(key) || null) : null; }

  async showForVerse(v, preferPage){
    if(!v) return;
    this.verseKey = v.key;
    try{ await this._layout(); }catch{ this._error(); return; }
    let page = Number(preferPage) || 0;
    if(!page) page = this.pageForVerse(v.key) || 0;
    if(page) await this.show(page);
  }

  async show(page){
    page = Number(page) || 0;
    if(!page) return;
    try{ await this._layout(); }catch{ this._error(); return; }

    if(this.renderedPage === page && this.page === page){
      this.highlight(this.verseKey, this.wordIdx);
      return;
    }
    this.page = page;
    const fam = await this._font(page);
    if(this.page !== page) return;              // sudah pindah halaman saat menunggu
    this._render(page, fam);
    this.renderedPage = page;
    this._fit();
    this.highlight(this.verseKey, this.wordIdx);
    if(this.label) this.label.textContent = 'Halaman ' + page + ' / 604';
  }

  async _font(page){
    const fam = 'qcf-p' + page;
    if(this._fonts.has(page)) return fam;
    if(this._fontFails.has(page)) return null;
    try{
      const url = FONT_BASE + 'p' + page + '.woff2' + FONT_QUERY;
      const face = new FontFace(fam, 'url("' + url + '")', { display: 'swap' });
      await face.load();
      document.fonts.add(face);
      this._fonts.set(page, fam);
      return fam;
    }catch{ this._fontFails.add(page); return null; }
  }

  _error(){
    if(this.sheet) this.sheet.innerHTML = '<div class="mushaf-msg">Halaman mushaf belum bisa dimuat. Coba lagi saat tersambung internet.</div>';
    if(this.label) this.label.textContent = 'Mushaf belum tersedia offline';
  }

  _render(page, fam){
    const layout = this.layout;
    const pd = layout && layout.pages ? layout.pages[String(page)] : null;
    if(!pd){ this._error(); return; }
    const lines = pd.lines || pd || [];
    const surahs = layout.surahs || {};
    const chapters = this._chapters || [];
    const chapterOf = id => chapters.find(c => String(c.id) === String(id)) || null;

    const sheet = this.sheet;
    sheet.textContent = '';
    const box = document.createElement('div');
    box.className = 'mushaf-lines';
    if(fam) box.style.fontFamily = "'" + fam + "', serif";

    /* fallback tanpa font halaman: pakai teks Uthmani ayat (jika ada) */
    if(!fam){
      box.classList.add('is-fallback');
      const verses = (this.getVerses() || []).filter(v => this.pageForVerse(v.key) === page);
      if(verses.length){
        for(const v of verses){
          const p = document.createElement('div');
          p.className = 'mf-verse';
          p.dir = 'rtl';
          p.textContent = v.arabic || (v.words || []).map(w => w.arabic).join(' ');
          box.append(p);
        }
      }else{
        const p = document.createElement('div');
        p.className = 'mushaf-msg';
        p.textContent = 'Font mushaf halaman ' + page + ' belum termuat. Sambungkan internet sekali untuk mengunduhnya.';
        box.append(p);
      }
      sheet.textContent = '';
      sheet.append(this._pageHead(page));
      sheet.append(box);
      return;
    }

    // ── baris-baris mushaf Madani (sama seperti repo AL KALAM) ──
    const surahStartAt = new Map();
    lines.forEach((line, idx) => {
      if(!line.length) return;
      const [vk] = line[0];
      const [sid, ayah] = String(vk).split(':').map(Number);
      const prevFirst = idx > 0 && lines[idx - 1].length ? lines[idx - 1][0][0] : null;
      const prevSid = prevFirst ? Number(String(prevFirst).split(':')[0]) : null;
      if(ayah === 1 && prevSid !== sid) surahStartAt.set(idx, sid);
    });

    const emptyOrder = new Map();
    for(let i = 0; i < lines.length; i++){
      if(lines[i].length) continue;
      let j = i;
      while(j < lines.length && !lines[j].length) j++;
      for(let k = i; k < j; k++) emptyOrder.set(k, k - i + 1);
      i = j - 1;
    }

    const addLine = (cls, el) => { if(el) box.append(el); };
    void addLine;

    lines.forEach((line, idx) => {
      if(!line.length){
        let j = idx;
        while(j < lines.length && !lines[j].length) j++;
        const sid = surahStartAt.get(j);
        const order = emptyOrder.get(idx) || 1;
        const meta = sid ? (surahs[String(sid)] || {}) : null;
        if(sid && order === 1){
          const el = document.createElement('div');
          el.className = 'mline mline-head';
          const band = document.createElement('div');
          band.className = 'msurah-band';
          const n = document.createElement('span'); n.className = 'msurah-name'; n.textContent = meta.name || '';
          const m = document.createElement('span'); m.className = 'msurah-meta'; m.textContent = (meta.name_simple || '') + (meta.ayahs ? ' · ' + meta.ayahs + ' ayat' : '');
          band.append(n, m); el.append(band); box.append(el);
        }else if(sid && order === 2 && meta && meta.bismillah){
          const el = document.createElement('div');
          el.className = 'mline mline-basmalah';
          el.textContent = BASMALAH;
          box.append(el);
        }else{
          const el = document.createElement('div');
          el.className = 'mline mline-empty';
          box.append(el);
        }
        return;
      }

      const sid = surahStartAt.get(idx);
      const prevHadWords = idx > 0 && lines[idx - 1].length > 0;
      if(sid && prevHadWords){
        const meta = surahs[String(sid)] || {};
        const el = document.createElement('div');
        el.className = 'msurah-inline';
        el.textContent = '۞ ' + (meta.name || '') + ' · ' + (meta.name_simple || '');
        box.append(el);
        if(meta.bismillah){
          const b = document.createElement('div');
          b.className = 'mbasmalah-inline';
          b.textContent = BASMALAH;
          box.append(b);
        }
      }

      const row = document.createElement('div');
      const short = line.length < 3 ? ' mline-short' : '';
      let endSurah = '';
      const last = line[line.length - 1];
      if(last && last[3]){
        const [ls, la] = String(last[0]).split(':').map(Number);
        const ch = chapterOf(ls);
        if(ch && la === (ch.verses || ch.verses_count || 0)) endSurah = ' mline-surah-end';
      }
      row.className = 'mline' + short + endSurah;

      for(const [vk, pos, glyph, isEnd] of line){
        const w = document.createElement('span');
        w.className = 'mw' + (isEnd ? ' mw-end' : '');
        w.dataset.v = vk;
        w.dataset.w = String(pos);
        w.textContent = glyph;
        row.append(w);
        row.append(document.createTextNode(' '));
        if(isEnd){
          const [s, a] = String(vk).split(':').map(Number);
          const num = document.createElement('span');
          num.className = 'mushaf-ayah-no';
          num.textContent = toArabic(a);
          row.append(num);
          row.append(document.createTextNode(' '));
        }
      }
      box.append(row);
    });

    sheet.textContent = '';
    sheet.append(this._pageHead(page));
    sheet.append(box);
  }

  /* Penanda halaman ala QUL (.page-head): surah di kiri, NOMOR HALAMAN di
     tengah dalam pil, juz di kanan. Angka halaman memakai digit Arab. */
  _pageHead(page){
    const head = document.createElement('div');
    head.className = 'mushaf-pagehead';
    head.setAttribute('aria-hidden', 'true');
    let surahNo = null;
    const pd = this.layout && this.layout.pages ? this.layout.pages[String(page)] : null;
    if(pd && pd.lines){
      outer: for(const line of pd.lines){
        if(!line) continue;
        for(const w of line){
          const vk = w && w[0];
          if(typeof vk === 'string' && /^\d+:\d+$/.test(vk)){ surahNo = Number(vk.split(':')[0]); break outer; }
        }
      }
    }
    const surahs = (this.layout && this.layout.surahs) || {};
    const meta = surahNo ? surahs[String(surahNo)] : null;
    const s = document.createElement('span');
    s.className = 'mph-surah';
    s.textContent = surahNo ? surahNo + '. ' + (meta && meta.name_simple ? meta.name_simple : '') : '';
    const p = document.createElement('span');
    p.className = 'mph-page';
    p.textContent = toArabic(page);
    const j = document.createElement('span');
    j.className = 'mph-juz';
    j.textContent = 'Juz ' + juzOfPage(page);
    head.append(s, p, j);
    head.title = 'Halaman ' + page + ' · Juz ' + juzOfPage(page) + (meta ? ' · ' + (meta.name_simple || '') : '');
    return head;
  }

  /* Ukuran acuan QUL (sama dengan repo AL KALAM):
     lebar desain 720px, 15 baris, lebar teks 19.1em + padding 3em ->
     font 720 / (19.1 + 3) = 32.55px, tinggi halaman = 720 * 29.25 / 20.6 = 1022px.
     Halaman lalu DISKALAKAN SERAGAM agar muat di panggung; tidak diregangkan
     dan tidak dipaksa mengisi seluruh ruang (boleh ada bagian kosong). */
  _fit(){
    if(!this.sheet) return;
    const stage = this.container ? this.container.parentElement : null;
    let availW = 720, availH = 1022;
    if(stage){
      const cs = getComputedStyle(stage);
      const rect = stage.getBoundingClientRect();
      availW = Math.max(120, stage.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
      const bar = document.querySelector('.playerbar');
      const barH = bar ? bar.getBoundingClientRect().height + 10 : 0;
      // ruang nyata di layar (bukan tinggi kontainer yang bisa ikut memanjang)
      availH = Math.max(160, window.innerHeight - rect.top - barH - (parseFloat(cs.paddingTop) || 0) - 34);
    }
    const DESIGN_W = 720, DESIGN_H = 1022, BASE_EM = 19.1, PAD_EM = 3.0;
    const font = DESIGN_W / (BASE_EM + PAD_EM);          // 32.55px, sama dengan repo QUL
    const scale = Math.max(0.25, Math.min(1, availW / DESIGN_W, availH / DESIGN_H));
    this.sheet.style.width = (DESIGN_W * scale) + 'px';
    this.sheet.style.setProperty('--ms', (font * scale) + 'px');
    this.sheet.style.setProperty('--qul-scale', String(scale));
    this._scale = scale;
    this._avail = { w: Math.round(availW), h: Math.round(availH) };
  }

  highlight(key, index){
    if(key) this.verseKey = key;
    if(typeof index === 'number') this.wordIdx = index;
    if(!this.sheet) return;
    this.sheet.querySelectorAll('.mw.mushaf-hl').forEach(el => el.classList.remove('mushaf-hl'));
    if(!this.verseKey || this.wordIdx == null || this.wordIdx < 0) return;
    const sel = '.mw[data-v="' + this.verseKey + '"][data-w="' + (this.wordIdx + 1) + '"]';
    const el = this.sheet.querySelector(sel);
    if(el) el.classList.add('mushaf-hl');
  }

  clearHighlight(){
    this.wordIdx = -1;
    if(this.sheet) this.sheet.querySelectorAll('.mw.mushaf-hl').forEach(el => el.classList.remove('mushaf-hl'));
  }
}
