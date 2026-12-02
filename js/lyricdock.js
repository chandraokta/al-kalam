/* =========================================================
   js/lyricdock.js — lirik otomatis: panel lebar, transparan,
   bisa digulir. Tetap mengikuti ayat aktif, tapi pengguna boleh
   menggulir untuk membaca ayat lain; auto-follow menyala lagi
   setelah 4 detik.
   ========================================================= */

import { translitOf } from './api.js';

const WINDOW_BEFORE = 2;
const WINDOW_AFTER = 5;

export class LyricDock {
  constructor(refs){
    this.refs = refs;              // { root, title, body, follow, modeBtn, closeBtn, fullBtn }
    this.visible = false;
    this.follow = true;
    this._modes = { arab: true };
    this._scheme = 'id';
    this._verses = [];
    this._currentKey = null;
    this._programmatic = false;
    this._resumeTimer = null;

    refs.body.addEventListener('scroll', () => {
      if(this._programmatic) return;
      this.follow = false;
      this._paintFollow();
      clearTimeout(this._resumeTimer);
      this._resumeTimer = setTimeout(() => {
        this.follow = true;
        this._paintFollow();
        this.scrollToCurrent();
      }, 4000);
    }, { passive: true });
  }

  show(){
    this.visible = true;
    this.refs.root.hidden = false;
    this.render();
    this.scrollToCurrent();
  }

  hide(){
    this.visible = false;
    this.refs.root.hidden = true;
  }

  toggle(){ this.visible ? this.hide() : this.show(); }

  setFollow(on){
    this.follow = on;
    this._paintFollow();
    if(on) this.scrollToCurrent();
  }

  _paintFollow(){
    this.refs.follow.classList.toggle('is-on', this.follow);
    this.refs.follow.textContent = this.follow ? 'Ikuti' : 'Bebas';
    this.refs.follow.title = this.follow ? 'Mengikuti ayat aktif' : 'Menggulir bebas';
  }

  setScheme(scheme){
    this._scheme = scheme || 'id';
    if(this.visible) this.render();
  }

  setModes(modes){
    this._modes = { ...this._modes, ...(modes || {}) };
    if(this.visible) this.render();
  }

  update(verses, currentKey){
    const changed = currentKey !== this._currentKey;
    this._verses = Array.isArray(verses) ? verses : [];
    this._currentKey = currentKey;
    if(!this.visible) return;
    this.render();
    if(changed && this.follow) this.scrollToCurrent();
  }

  setWord(index){
    if(!this.visible) return;
    const cur = this.refs.body.querySelector('.dock-verse.is-current');
    if(!cur) return;
    const spans = cur.querySelectorAll('.lw');
    spans.forEach((el, i) => {
      el.classList.toggle('is-active', i === index);
      el.classList.toggle('is-past', index >= 0 && i < index);
    });
  }

  render(){
    const body = this.refs.body;
    const verses = this._verses;
    const m = this._modes;

    if(!verses.length){
      body.textContent = '';
      const empty = document.createElement('div');
      empty.className = 'dock-meta';
      empty.textContent = 'Belum ada ayat yang dimuat.';
      body.append(empty);
      return;
    }

    const idx = verses.findIndex(v => v.key === this._currentKey);
    const center = idx < 0 ? 0 : idx;
    const from = Math.max(0, center - WINDOW_BEFORE);
    const to = Math.min(verses.length - 1, center + WINDOW_AFTER);

    const cur = verses[center];
    this.refs.title.textContent = `${cur.surahName || `Surah ${cur.surah}`} · ayat ${cur.ayah}${cur.juz ? ` · Juz ${cur.juz}` : ''}`;

    body.textContent = '';
    const frag = document.createDocumentFragment();

    for(let i = from; i <= to; i++){
      const v = verses[i];
      const block = document.createElement('div');
      block.className = 'dock-verse' + (v.key === this._currentKey ? ' is-current' : '');
      block.dataset.key = v.key;

      const meta = document.createElement('div');
      meta.className = 'dock-meta';
      meta.textContent = `${v.surah}:${v.ayah}${v.page ? ` · hal. ${v.page}` : ''}`;
      block.append(meta);

      if(m.arab){
        const ar = document.createElement('div');
        ar.className = 'dock-ar';
        ar.dir = 'rtl';
        (v.words && v.words.length ? v.words : [{ arabic: v.arabic }]).forEach(w => {
          const s = document.createElement('span');
          s.className = 'lw';
          s.textContent = (w.arabic || '') + ' ';
          ar.append(s);
        });
        block.append(ar);
      }

      if(m.arti && v.translation){
        const p = document.createElement('div');
        p.className = 'dock-arti';
        p.textContent = v.translation;
        block.append(p);
      }

      if(m.translit && v.transliteration){
        const p = document.createElement('div');
        p.className = 'dock-tl';
        p.textContent = translitOf(v, this._scheme);
        block.append(p);
      }

      if(m.perkata && v.words && v.words.length){
        const p = document.createElement('div');
        p.className = 'dock-arti';
        p.textContent = v.words
          .filter(w => w.id)
          .map(w => `${w.arabic} ${w.id}`)
          .slice(0, 14)
          .join(' · ');
        block.append(p);
      }

      frag.append(block);
    }

    body.append(frag);
    this._paintFollow();
  }

  scrollToCurrent(){
    if(!this.visible) return;
    const el = this.refs.body.querySelector('.dock-verse.is-current');
    if(!el) return;
    const body = this.refs.body;
    this._programmatic = true;
    const top = el.offsetTop - body.clientHeight / 3;
    body.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    setTimeout(() => { this._programmatic = false; }, 500);
  }
}
