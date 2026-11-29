/* =========================================================
   js/lyric.js — tampilan lirik layar penuh (gaya MiniLyrics)
   Menampilkan ayat aktif besar di tengah, ayat sebelumnya/berikut
   redup, plus terjemahan / transliterasi / arti perkata.
   ========================================================= */

const MODE_LABEL = {
  arab: 'Arab',
  arti: 'Terjemahan',
  translit: 'Transliterasi',
  perkata: 'Arti perkata',
};

export class LyricView {
  constructor(refs){
    this.refs = refs;          // { overlay, label, prev, current, sub, words, next, progress, modeBtn, closeBtn }
    this.open = false;
    this.mode = 'arab';
    this._key = null;          // ayat yang sedang dirender sebagai span kata
    this._spans = [];
    this._onFullscreenChange = () => {
      // pengguna keluar fullscreen lewat Esc/F11 → tutup overlay
      if(this.open && !document.fullscreenElement) this.hide();
    };
    document.addEventListener('fullscreenchange', this._onFullscreenChange);
    refs.closeBtn.addEventListener('click', () => this.hide());
    refs.modeBtn.addEventListener('click', () => this.cycleMode());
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
    this._applyMode();
  }

  async hide(){
    this.open = false;
    this.refs.overlay.hidden = true;
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
    }catch{ /* abaikan */ }
  }

  toggle(){ this.open ? this.hide() : this.show(); }

  cycleMode(){
    const order = ['arab', 'arti', 'translit', 'perkata'];
    const i = order.indexOf(this.mode);
    this.mode = order[(i + 1) % order.length];
    this._applyMode();
    if(this.last) this.update(this.last, { force: true });
    return this.mode;
  }

  setMode(mode){
    this.mode = mode;
    this._applyMode();
    if(this.last) this.update(this.last, { force: true });
  }

  _applyMode(){
    this.refs.modeBtn.textContent = MODE_LABEL[this.mode] || 'Arab';
    const showWords = this.mode === 'perkata';
    this.refs.words.hidden = !showWords;
    this.refs.sub.hidden = showWords || this.mode === 'arab';
  }

  async update(verse, opts = {}){
    if(!verse) return;
    this.last = verse;

    this.refs.label.textContent = `${verse.surahName || `Surah ${verse.surah}`} · ayat ${verse.ayah}${verse.juz ? ` · Juz ${verse.juz}` : ''}`;

    // ayat aktif — dipecah per kata agar bisa disorot satu-satu
    if(opts.force || this._key !== verse.key){
      this._renderCurrent(verse);
      this._key = verse.key;
    }

    // ayat sebelum / sesudah
    this.refs.prev.textContent = opts.prevVerse ? opts.prevVerse.arabic : '';
    this.refs.next.textContent = opts.nextVerse ? opts.nextVerse.arabic : '';

    // sub-teks sesuai mode
    if(this.mode === 'arti'){
      this.refs.sub.textContent = verse.translation || '';
      this.refs.sub.dir = 'ltr';
    }else if(this.mode === 'translit'){
      this.refs.sub.textContent = verse.transliteration || '';
      this.refs.sub.dir = 'ltr';
    }else{
      this.refs.sub.textContent = '';
    }

    // arti perkata
    if(this.mode === 'perkata'){
      this._renderWords(verse);
    }
  }

  _renderWords(verse){
    const box = this.refs.words;
    box.textContent = '';
    verse.words.forEach((w, i) => {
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

  /* Pecah ayat menjadi span per kata (dasar sorotan kata). */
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
    if(!this.open) return;

    // sorotan kata pada baris Arab (semua mode)
    if(this._spans.length){
      this._spans.forEach((el, i) => {
        el.classList.toggle('is-active', i === index);
        el.classList.toggle('is-past', index >= 0 && i < index);
      });
    }

    // chip arti perkata
    if(this.mode === 'perkata') this._markChip(index);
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

export { MODE_LABEL };
