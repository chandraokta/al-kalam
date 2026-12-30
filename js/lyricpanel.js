/* =========================================================
   js/lyricpanel.js — lirik berjalan di dalam tata letak
   (bukan overlay): ayat aktif besar + kata menyala, ayat
   tetangga samar, menggulir sendiri mengikuti pemutaran.
   ========================================================= */

import { translitOf } from './api.js';

const BEFORE = 1;
const AFTER = 3;

export class LyricPanel {
  constructor(refs){
    this.refs = refs;                 // { root, body, mode, style, modeLabel }
    this._modes = { arab: true };
    this._scheme = 'id';
    this._verses = [];
    this._key = null;
    this._follow = true;
    this._programmatic = false;
    this._timer = null;
    this._latin = refs.latin || (refs.root && refs.root.querySelector('.lp-latin')) || null;

    refs.body.addEventListener('scroll', () => {
      if(this._programmatic) return;
      this._follow = false;
      this._paintFollow();
      clearTimeout(this._timer);
      this._timer = setTimeout(() => {
        this._follow = true;
        this._paintFollow();
        this.scrollToCurrent();
      }, 4000);
    }, { passive: true });
  }

  get follow(){ return this._follow; }

  _paintFollow(){
    if(!this.refs.root) return;
    this.refs.root.classList.toggle('is-follow', this._follow);
  }

  setModes(modes){
    this._modes = { ...(modes || { arab: true }) };
    this._paint();
  }

  setScheme(scheme){
    this._scheme = scheme || 'id';
    this._paint();
  }

  update(verses, key){
    this._verses = verses || [];
    this._key = key || null;
    this._paint();
    if(this._follow) this.scrollToCurrent();
  }

  /* kata aktif di ayat yang sedang tampil */
  setWord(index){
    const cur = this.refs.body.querySelector('.lp-verse.is-current');
    if(!cur) return;
    let active = null;
    cur.querySelectorAll('.lw').forEach((el, i) => {
      const on = i === index;
      el.classList.toggle('is-active', on);
      el.classList.toggle('is-past', index >= 0 && i < index);
      if(on) active = el;
    });
    if(active) this._keepWordVisible(active);
    else this._paintBand();
  }

  /* pastikan kata yang sedang dibaca berada di "zona aman" (28%-72% tinggi panel).
     Hanya bergeser bila kata keluar dari zona itu, dan tanpa animasi supaya
     tidak terlihat bergoyang saat mengikuti bacaan. */
  _keepWordVisible(el){
    if(!this._follow) return;
    const body = this.refs.body;
    if(!body) return;
    const br = body.getBoundingClientRect();
    const wr = el.getBoundingClientRect();
    const safeTop = br.top + br.height * 0.28;
    const safeBottom = br.top + br.height * 0.72;
    if(wr.top >= safeTop && wr.bottom <= safeBottom) return;

    let delta = wr.top < safeTop
      ? wr.top - safeTop - 8
      : wr.bottom - safeBottom + 8;

    this._programmatic = true;
    body.scrollTop = Math.max(0, body.scrollTop + delta);
    clearTimeout(this._wordTimer);
    this._wordTimer = setTimeout(() => { this._programmatic = false; }, 260);
  }

  /* penanda zona aman (opsional, untuk debug/keterbacaan) */
  _paintBand(){
    const body = this.refs.body;
    if(!body) return;
    body.classList.toggle('is-following', this._follow);
  }

  _index(){
    if(!this._verses.length) return -1;
    const i = this._verses.findIndex(v => v.key === this._key);
    return i < 0 ? 0 : i;
  }

  _paint(){
    const body = this.refs.body;
    if(!body) return;

    if(!this._verses.length){
      body.innerHTML = '<div class="lp-empty">Pilih cakupan lalu tekan putar untuk melihat lirik berjalan.</div>';
      return;
    }

    const idx = this._index();
    const from = Math.max(0, idx - BEFORE);
    const to = Math.min(this._verses.length - 1, idx + AFTER);
    const frag = document.createDocumentFragment();

    for(let i = from; i <= to; i++){
      const v = this._verses[i];
      const row = document.createElement('div');
      row.className = 'lp-verse' + (i === idx ? ' is-current' : '');
      row.dataset.key = v.key;

      const ar = document.createElement('div');
      ar.className = 'lp-ar';
      ar.dir = 'rtl';
      (v.words && v.words.length ? v.words : [{ arabic: v.arabic }]).forEach(w => {
        const s = document.createElement('span');
        s.className = 'lw';
        s.textContent = (w.arabic || '').trim();
        ar.append(s);
        ar.append(document.createTextNode(' '));
      });
      row.append(ar);

      if(this._modes.arti && v.translation){
        const t = document.createElement('div');
        t.className = 'lp-sub';
        t.textContent = v.translation;
        row.append(t);
      }
      if(this._modes.translit && v.transliteration && i !== idx){
        const t = document.createElement('div');
        t.className = 'lp-tl';
        t.textContent = translitOf(v, this._scheme);
        row.append(t);
      }
      frag.append(row);
    }

    body.textContent = '';
    body.append(frag);
    this._paintLatin();
  }

  /* strip latin tetap: selalu menampilkan transliterasi ayat aktif */
  _paintLatin(){
    const el = this._latin;
    if(!el) return;
    const v = this._verses[this._index()];
    const on = !!(this._modes.translit && v);
    el.hidden = !on;
    if(!on){ el.textContent = ''; return; }
    const text = translitOf(v, this._scheme) || v.transliteration || '';
    el.textContent = text;
  }

  scrollToCurrent(){
    const body = this.refs.body;
    const cur = body && body.querySelector('.lp-verse.is-current');
    if(!body || !cur) return;
    this._programmatic = true;
    const br = body.getBoundingClientRect();
    const cr = cur.getBoundingClientRect();
    const curTop = cr.top - br.top + body.scrollTop;   // posisi ayat dalam isi gulir
    const view = body.clientHeight;
    // Ayat panjang (lebih tinggi dari panel) JANGAN ditengahkan: mulai dari AWAL
    // ayat supaya tidak terpotong di atas. Kata yang sedang dibaca nanti digeser
    // oleh _keepWordVisible.
    let top;
    if(cr.height >= view - 24) top = curTop - 6;
    else top = curTop - view / 2 + cr.height / 2;
    body.scrollTop = Math.max(0, top);
    clearTimeout(this._wordTimer);
    this._wordTimer = setTimeout(() => { this._programmatic = false; }, 260);
  }
}
