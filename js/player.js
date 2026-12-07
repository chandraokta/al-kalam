/* =========================================================
   js/player.js — mesin pemutaran
   Antrean = daftar ayat. Mendukung: ulang ayat (1x/2x/3x/∞),
   kecepatan, rentang A–B, dan prefetch ayat berikutnya.
   ========================================================= */

import { audioUrlFor } from './api.js';
import { getAudio, putAudio } from './audiocache.js';

export class Player {
  constructor(){
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.queue = [];
    this.index = 0;
    this.reciter = 'alafasy';
    this.repeat = 1;            // 1 = tanpa ulang, 2 = dua kali, Infinity = terus
    this._played = 0;           // berapa kali ayat aktif sudah diputar
    this.speed = 1;
    this.ab = { start: null, end: null, on: false };
    this.range = null;           // { start, end } — dipakai mode hafalan
    this.state = 'idle';        // idle | loading | playing | paused | ended
    this._prefetch = new Map();
    this._listeners = new Map();

    this.audio.addEventListener('ended', () => this._onEnded());
    this.audio.addEventListener('timeupdate', () => {
      const t = this._verseTiming(this.current);
      if(t && t.to > 0 && this.audio.currentTime * 1000 >= t.to - 60){
        if(!this._ending){
          this._ending = true;
          this.audio.pause();
          this._onEnded();
        }
        return;
      }
      this._emit('progress', this.progress());
    });
    this.audio.addEventListener('loadedmetadata', () => {
      if(this._pendingSeek != null){
        try{ this.audio.currentTime = this._pendingSeek; }catch{}
        this._pendingSeek = null;
      }
      this._emit('progress', this.progress());
    });
    this.audio.addEventListener('play',  () => this._setState('playing'));
    this.audio.addEventListener('pause', () => { if(!this.audio.ended) this._setState('paused'); });
    this.audio.addEventListener('waiting', () => this._setState('loading'));
    this.audio.addEventListener('playing', () => this._setState('playing'));
    this.audio.addEventListener('error', () => {
      // lewati ayat yang audionya gagal dimuat
      this._setState('loading');
      setTimeout(() => this._safeNext(), 350);
    });
    this.audio.playbackRate = 1;
    this.audio.volume = 1;

    this.timings = null;        // timing resmi QDC untuk surah aktif
    this._pendingSeek = null;   // seek yang menunggu metadata
    this._ending = false;       // penjaga agar akhir ayat tidak dobel

    this._loadedUrl = null;     // URL logis yang sedang terpasang
    this._blobUrl = null;       // object URL dari cache (jika ada)
    this._srcToken = 0;         // penjaga balapan pemuatan
    this._caching = new Set();  // URL yang sedang diunduh ke cache
  }

  /* ---------------- timing resmi (QDC) ---------------- */
  setTimings(t){
    this.timings = (t && t.audioUrl && t.verses) ? t : null;
  }
  _verseTiming(v){
    const t = this.timings;
    if(!t || !t.verses || !v) return null;
    return t.verses[v.key] || null;
  }
  hasTimingFor(v){ return !!this._verseTiming(v); }

  /* --------------------- event sederhana --------------------- */
  on(evt, cb){
    if(!this._listeners.has(evt)) this._listeners.set(evt, new Set());
    this._listeners.get(evt).add(cb);
    return () => this._listeners.get(evt).delete(cb);
  }
  _emit(evt, payload){
    const set = this._listeners.get(evt);
    if(set) set.forEach(cb => { try{ cb(payload); }catch(e){ console.error(e); } });
  }
  _setState(s){
    this.state = s;
    this._emit('state', s);
  }

  /* ------------------------- antrean ------------------------- */
  load(queue, startIndex = 0, { autoplay = false } = {}){
    this.queue = Array.isArray(queue) ? queue.slice() : [];
    this.index = Math.max(0, Math.min(startIndex, this.queue.length - 1));
    this._played = 0;
    this._resetAb();
    this._syncSource();
    this._emit('queue', { queue: this.queue, index: this.index });
    this._emit('verse', this.current);
    if(autoplay) this.play(); else this._setState('paused');
  }

  get current(){ return this.queue[this.index] || null; }
  get hasQueue(){ return this.queue.length > 0; }

  async _syncSource(){
    const v = this.current;
    if(!v){ this.audio.removeAttribute('src'); return; }
    this._ending = false;

    const t = this._verseTiming(v);
    const timed = !!t;
    const url = timed ? this.timings.audioUrl : audioUrlFor(v, this.reciter);
    const seek = timed ? (t.from / 1000) + 0.02 : null;

    const token = ++this._srcToken;

    // pakai salinan di perangkat bila sudah pernah diputar
    let src = url;
    let fromCache = false;
    try{
      const blob = await getAudio(url);
      if(blob){
        src = URL.createObjectURL(blob);
        fromCache = true;
      }
    }catch{ /* tanpa cache */ }

    if(token !== this._srcToken) return;      // sudah ganti ayat

    if(!fromCache) this._cacheAudio(url);

    if(this._loadedUrl !== url || !this.audio.src){
      this._loadedUrl = url;
      if(this._blobUrl){ try{ URL.revokeObjectURL(this._blobUrl); }catch{} this._blobUrl = null; }
      if(fromCache) this._blobUrl = src;

      this.audio.src = src;
      this.audio.load();
      this.audio.playbackRate = this.speed;
      if(seek != null) this._pendingSeek = seek;
    }else if(seek != null){
      this.audio.currentTime = seek;
    }

    this._emit('source', { url, cached: fromCache });
    if(!timed) this._prefetchNext();
  }

  /* simpan berkas audio ke IndexedDB setelah berhasil diputar */
  _cacheAudio(url){
    if(this._caching.has(url)) return;
    this._caching.add(url);
    fetch(url, { mode: 'cors' })
      .then(r => { if(!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
      .then(blob => putAudio(url, blob))
      .then(saved => { if(saved) this._emit('cached', { url }); })
      .catch(() => { /* offline/size: abaikan */ })
      .finally(() => this._caching.delete(url));
  }

  _prefetchNext(){
    const next = this._nextIndex();
    if(next == null) return;
    const v = this.queue[next];
    const url = audioUrlFor(v, this.reciter);
    if(this._prefetch.has(url)) return;
    try{
      const a = new Audio();
      a.preload = 'auto';
      a.src = url;
      this._prefetch.set(url, a);
      // batasi memori prefetch
      if(this._prefetch.size > 4){
        const firstKey = this._prefetch.keys().next().value;
        this._prefetch.get(firstKey).src = '';
        this._prefetch.delete(firstKey);
      }
    }catch{ /* abaikan */ }
  }

  /* ------------------------ transport ------------------------ */
  async play(){
    if(!this.current) return;
    try{
      await this.audio.play();
      this._setState('playing');
    }catch{
      this._setState('paused');
    }
  }
  pause(){ this.audio.pause(); }
  toggle(){ (this.state === 'playing') ? this.pause() : this.play(); }

  next(){ this._safeNext(); }
  prev(){ this._safePrev(); }

  _nextIndex(){
    if(!this.queue.length) return null;
    if(this.index + 1 < this.queue.length) return this.index + 1;
    return null;
  }

  _safeNext(){
    // batas langkah hafalan: berhenti di ujung rentang, jangan lanjut
    if(this.range && this.index >= this.range.end){
      this._setState('ended');
      this._emit('range-end', { index: this.index });
      return;
    }
    if(this.ab.on && this.ab.start != null && this.ab.end != null && this.index >= this.ab.end){
      this._goTo(this.ab.start);
      return;
    }
    const nx = this._nextIndex();
    if(nx == null){
      this._setState('ended');
      this._emit('progress', this.progress());
      return;
    }
    this._goTo(nx);
  }

  /* ---------------- rentang langkah (mode hafalan) ---------------- */
  setRange(start, end){
    this.range = { start: Math.max(0, start), end: Math.max(start, end) };
  }
  clearRange(){ this.range = null; }

  /* lompat ke indeks tertentu dan (opsional) putar */
  goToIndex(i, autoplay = true){
    if(!this.queue.length) return;
    let target = Math.max(0, Math.min(i, this.queue.length - 1));
    if(this.range) target = Math.max(this.range.start, Math.min(target, this.range.end));
    this._goTo(target, autoplay);
  }

  _safePrev(){
    if(this.ab.on && this.ab.start != null && this.ab.end != null && this.index <= this.ab.start){
      this._goTo(this.ab.end);
      return;
    }
    this._goTo(Math.max(0, this.index - 1));
  }

  _goTo(i, autoplay = true){
    if(!this.queue.length) return;
    let target = Math.max(0, Math.min(i, this.queue.length - 1));
    if(this.range) target = Math.max(this.range.start, Math.min(target, this.range.end));
    this.index = target;
    this._played = 0;
    this._syncSource();
    this._emit('verse', this.current);
    if(autoplay) this.play();
  }

  /* pindah ke ayat tertentu berdasarkan key (mis. dari klik ayat) */
  goToKey(key){
    const i = this.queue.findIndex(v => v.key === key);
    if(i >= 0) this._goTo(i);
  }

  /* -------------------------- ulang -------------------------- */
  _onEnded(){
    this._played += 1;
    if(this.repeat === Infinity || this._played < this.repeat){
      const t = this._verseTiming(this.current);
      this.audio.currentTime = t ? (t.from / 1000) + 0.02 : 0;
      this.play();
      return;
    }
    this._played = 0;
    this._safeNext();
  }

  setRepeat(n){
    this.repeat = n;
    this._played = 0;
    this._emit('repeat', n);
  }

  setSpeed(rate){
    this.speed = rate;
    this.audio.playbackRate = rate;
    this._emit('speed', rate);
  }

  setVolume(v){
    const vol = Math.max(0, Math.min(1, Number(v)));
    this.audio.volume = vol;
    this._emit('volume', vol);
    return vol;
  }

  setReciter(id){
    if(this.reciter === id) return;
    this.reciter = id;
    this._prefetch.clear();
    const wasPlaying = this.state === 'playing';
    const t = this.audio.currentTime;
    this._syncSource();
    this.audio.addEventListener('loadedmetadata', () => {
      try{ this.audio.currentTime = Math.min(t, this.audio.duration || t); }catch{}
    }, { once: true });
    if(wasPlaying) this.play();
    this._emit('reciter', id);
  }

  /* -------------------------- A–B -------------------------- */
  _resetAb(){ this.ab = { start: null, end: null, on: false }; this._emit('ab', this.ab); }

  markAb(){
    const a = this.ab;
    if(a.start == null){ a.start = this.index; a.end = null; a.on = true; }
    else if(a.end == null && this.index !== a.start){ a.end = Math.max(a.start, this.index); a.on = true; }
    else { this._resetAb(); }
    this._emit('ab', { ...a });
    return { ...a };
  }

  setAb(on){
    if(!on) return this._resetAb();
    this.ab.on = true;
    this._emit('ab', { ...this.ab });
  }

  /* ------------------------- lompat ------------------------- */
  seekTo(sec){
    if(!Number.isFinite(this.audio.duration)) return;
    this.audio.currentTime = Math.max(0, Math.min(sec, this.audio.duration));
  }
  seekRatio(r){
    const t = this._verseTiming(this.current);
    if(t && t.to > t.from){
      this.audio.currentTime = (t.from + r * (t.to - t.from)) / 1000;
      return;
    }
    if(!Number.isFinite(this.audio.duration)) return;
    this.audio.currentTime = r * this.audio.duration;
  }

  progress(){
    const t = this._verseTiming(this.current);
    if(t && t.to > t.from){
      const ms = this.audio.currentTime * 1000;
      const dur = (t.to - t.from) / 1000;
      const cur = Math.min(dur, Math.max(0, (ms - t.from) / 1000));
      return { currentTime: cur, duration: dur, ratio: dur > 0 ? Math.min(1, cur / dur) : 0 };
    }
    const d = this.audio.duration;
    const c = this.audio.currentTime;
    return {
      currentTime: Number.isFinite(c) ? c : 0,
      duration: Number.isFinite(d) ? d : 0,
      ratio: Number.isFinite(d) && d > 0 ? Math.min(1, c / d) : 0,
    };
  }

  /* estimasi kata aktif berdasarkan panjang tiap kata (bukan timing asli) */
  /* kata aktif: timing resmi QDC bila tersedia, jika tidak proporsi panjang kata */
  activeWordIndex(){
    const v = this.current;
    if(!v || !v.words.length) return -1;

    const t = this._verseTiming(v);
    if(t && t.segments.length){
      const ms = this.audio.currentTime * 1000;
      let idx = -1;
      for(const seg of t.segments){
        if(ms >= seg[1] - 40) idx = seg[0] - 1;   // seg[0] 1-based
        else break;
      }
      return Math.min(idx, v.words.length - 1);
    }

    const { ratio } = this.progress();
    if(ratio <= 0) return -1;
    const weights = v.words.map(w => Math.max(1, w.arabic.replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '').length));
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    for(let i = 0; i < weights.length; i++){
      acc += weights[i] / total;
      if(ratio <= acc) return i;
    }
    return weights.length - 1;
  }
}
