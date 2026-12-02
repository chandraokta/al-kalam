/* =========================================================
   js/lyric.js — lirik layar penuh (gaya MiniLyrics)
   Menampilkan ayat aktif besar di tengah, ayat lain redup.
   Mode teks kini multi-pilih: Arab, terjemahan, transliterasi,
   arti perkata — bisa aktif bersamaan.
   ========================================================= */

import { translitOf } from './api.js';

const LABEL = {
  arab: 'Arab',
  arti: 'Terjemahan',
  translit: 'Transliterasi',
  perkata: 'Arti perkata',
};

/* urutan preset untuk tombol cepat (T / tombol mode) */
export const PRESETS = [
  { arab: true },
  { arab: true, arti: true },
  { arab: true, translit: true },
  { arab: true, arti: true, translit: true, perkata: true },
  { arti: true },
];

export function labelOf(modes){
  const on = ['arab', 'arti', 'translit', 'perkata'].filter(k => modes && modes[k]);
  if(!on.length) return 'Tanpa teks';
  return on.map(k => LABEL[k]).join(' + ');
}

export function nextPreset(modes){
  const key = p => ['arab', 'arti', 'translit', 'perkata'].map(k => (p[k] ? 1 : 0)).join('');
  const cur = key(modes || {});
  const i = PRESETS.findIndex(p => key(p) === cur);
  return PRESETS[(i + 1) % PRESETS.length];
}

export class LyricView {
  constructor(refs){
    this.refs = refs;   // { overlay, label, prev, current, sub, translit, words, next, progress, modeBtn, closeBtn }
    this.open = false;
    this.modes = { arab: true };
    this.scheme = 'id';
    this._key = null;
    this._spans = [];
    this.onModesChange = null;

    this._onFullscreenChange = () => {
      if(this.open && !document.fullscreenElement) this.hide();
    };
    document.addEventListener('fullscreenchange', this._onFullscreenChange);
    refs.closeBtn.addEventListener('click', () => this.hide());
    refs.modeBtn.addEventListener('click', () => {
      const next = nextPreset(this.modes);
      this.setModes(next);
      if(this.onModesChange) this.onModesChange(next);
    });
  }

  get isOpen(){ return this.open; }

  async show(){
    this.open = true;
    this.refs.overlay.hidden = false;
    try{
      if(!document.fullscreenElement && this.refs.overlay.requestFullscreen){
        await this.refs.overlay.requestFullscreen({ navigationUI: 'hide' });
      }
    }catch{ /* fullscreen bisa ditolak; overlay tetap menutupi viewport */ }
    this._applyModes();
    if(this.last) this.update(this.last, { force: true });
  }

  async hide(){
    this.open = false;
    this.refs.overlay.hidden = true;
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
    }catch{ /* abaikan */ }
  }

  toggle(){ this.open ? this.hide() : this.show(); }

  setScheme(scheme){
    this.scheme = scheme || 'id';
    if(this.last) this.update(this.last, { force: true });
  }

  setModes(modes){
    // ganti penuh: preset harus bisa mematikan mode yang tidak dipilih
    this.modes = {
      arab: !!(modes && modes.arab),
      arti: !!(modes && modes.arti),
      translit: !!(modes && modes.translit),
      perkata: !!(modes && modes.perkata),
    };
    this._applyModes();
    if(this.last) this.update(this.last, { force: true });
  }

  _applyModes(){
    const m = this.modes;
    this.refs.modeBtn.textContent = labelOf(m);
    this.refs.current.hidden = !m.arab;
    this.refs.sub.hidden = !m.arti;
    this.refs.translit.hidden = !m.translit;
    this.refs.words.hidden = !m.perkata;
  }

  async update(verse, opts = {}){
    if(!verse) return;
    this.last = verse;
    const m = this.modes;

    this.refs.label.textContent = `${verse.surahName || `Surah ${verse.surah}`} · ayat ${verse.ayah}${verse.juz ? ` · Juz ${verse.juz}` : ''}`;

    if(opts.force || this._key !== verse.key){
      this._renderCurrent(verse);
      this._key = verse.key;
    }

    this.refs.prev.textContent = (m.arab && opts.prevVerse) ? opts.prevVerse.arabic : '';
    this.refs.next.textContent = (m.arab && opts.nextVerse) ? opts.nextVerse.arabic : '';

    this.refs.sub.textContent = m.arti ? (verse.translation || '') : '';
    this.refs.sub.dir = 'ltr';

    this.refs.translit.textContent = m.translit ? translitOf(verse, this.scheme) : '';
    this.refs.translit.dir = 'ltr';

    if(m.perkata) this._renderWords(verse);
    else this.refs.words.textContent = '';

    this._applyModes();
  }

  _renderWords(verse){
    const box = this.refs.words;
    box.textContent = '';
    (verse.words || []).forEach((w, i) => {
      const chip = document.createElement('div');
      chip.className = 'word';
      chip.dataset.wordIndex = String(i);

      const ar = document.createElement('span');
      ar.className = 'word-arabic';
      ar.textContent = w.arabic;
      chip.append(ar);

      if(w.id){
        const id = document.createElement('span');
        id.className = 'word-id';
        id.textContent = w.id;
        chip.append(id);
      }
      box.append(chip);
    });
  }

  _renderCurrent(verse){
    const box = this.refs.current;
    box.textContent = '';
    this._spans = [];

    const words = Array.isArray(verse.words) ? verse.words : null;
    if(!words || !words.length){
      box.textContent = verse.arabic;
      return;
    }
    words.forEach(w => {
      const s = document.createElement('span');
      s.className = 'lw';
      s.textContent = w.arabic + ' ';
      box.append(s);
      this._spans.push(s);
    });
  }

  setWord(index){
    if(this._spans.length){
      this._spans.forEach((el, i) => {
        el.classList.toggle('is-active', i === index);
        el.classList.toggle('is-past', index >= 0 && i < index);
      });
    }
    if(this.modes.perkata) this._markChip(index);
  }

  _markChip(index){
    const chips = this.refs.words.querySelectorAll('.word');
    chips.forEach(c => c.classList.remove('is-active'));
    const t = chips[index];
    if(t) t.classList.add('is-active');
  }

  setProgress(ratio){
    this.refs.progress.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
  }
}

export { LABEL };
