/* =========================================================
   js/ulang.js — Metode "Ulangi bebas"
   Seluruh cakupan diputar ulang N kali: 1–5, 10, 15, 20, 25,
   atau tak hingga. Sederhana: tidak ada sesi waktu / langkah.
   ========================================================= */

export const ULANG_CHOICES = [1, 2, 3, 4, 5, 10, 15, 20, 25, Infinity];
const STORE_KEY = 'alkalam:ulang:v1';

export const ulangLabel = times => (times === Infinity ? 'tak hingga' : times + '×');

export class UlangRunner {
  constructor(player, { onChange = () => {} } = {}){
    this.player = player;
    this.onChange = onChange;
    this.verses = [];
    this.times = 5;
    this.passes = 0;
    this.running = false;
    this.finished = false;
    this._loopBound = false;
    this._restore();
  }

  get hasPlan(){ return this.verses.length > 0; }
  get active(){ return this.hasPlan && !this.finished; }

  snapshot(){
    const first = this.verses[0], last = this.verses[this.verses.length - 1];
    return {
      hasPlan: this.hasPlan,
      running: this.running,
      finished: this.finished,
      passes: this.passes,
      times: this.times === Infinity ? 'inf' : this.times,
      timesText: ulangLabel(this.times),
      count: this.verses.length,
      fromKey: first ? first.key : null,
      toKey: last ? last.key : null,
      remaining: Number.isFinite(this.times) ? Math.max(0, this.times - this.passes) : null,
    };
  }

  _emit(){ this.onChange(this.snapshot()); }

  _save(){
    try{
      localStorage.setItem(STORE_KEY, JSON.stringify({
        verses: this.verses, times: this.times === Infinity ? 'inf' : this.times,
        passes: this.passes, finished: this.finished,
      }));
    }catch{}
  }

  _restore(){
    try{
      const raw = localStorage.getItem(STORE_KEY);
      if(!raw) return;
      const saved = JSON.parse(raw);
      if(!saved || !Array.isArray(saved.verses) || !saved.verses.length) return;
      this.verses = saved.verses;
      this.times = saved.times === 'inf' ? Infinity : (Number(saved.times) || 5);
      this.passes = Number(saved.passes) || 0;
      this.finished = !!saved.finished;
    }catch{ /* data rusak: abaikan */ }
  }

  setPlan(verses, times){
    this.stop();
    this.verses = (verses || []).slice();
    this.times = times === Infinity ? Infinity : Math.max(1, Number(times) || 5);
    this.passes = 0;
    this.finished = false;
    this._save();
    this._emit();
  }

  clear(){
    this.running = false;
    this.finished = false;
    this.verses = [];
    this.passes = 0;
    try{ localStorage.removeItem(STORE_KEY); }catch{}
    this._emit();
  }

  start(){
    if(!this.verses.length) return false;
    if(this.finished){ this.passes = 0; this.finished = false; }
    this._bindLoop();
    this.running = true;
    this.player.setRepeat(1);
    this.player.load(this.verses.slice(), 0, { autoplay: true });
    setTimeout(() => {
      if(this.running && this.player.state !== 'playing') this.player.play();
    }, 800);
    this._save();
    this._emit();
    return true;
  }

  pause(){
    if(!this.running) return;
    this.running = false;
    this.player.pause();
    this._save();
    this._emit();
  }

  resume(){
    if(!this.hasPlan || this.running || this.finished) return;
    this._bindLoop();
    this.running = true;
    this.player.setRepeat(1);
    const want = this.verses.map(v => v.key).join(',');
    const now = this.player.queue.map(v => v.key).join(',');
    if(want !== now) this.player.load(this.verses.slice(), 0, { autoplay: true });
    else this.player.play();
    setTimeout(() => {
      if(this.running && this.player.state !== 'playing') this.player.play();
    }, 800);
    this._emit();
  }

  /* hentikan dan anggap selesai (bisa dimulai ulang dari awal) */
  stop(){
    if(!this.hasPlan) { this.running = false; return; }
    this.running = false;
    this.player.pause();
    this.finished = true;
    this._save();
    this._emit();
  }

  _onPass(){
    if(!this.running) return;
    this.passes += 1;
    this._save();
    if(Number.isFinite(this.times) && this.passes >= this.times){
      this.finished = true;
      this.running = false;
      this.player.pause();
      this._emit();
      return;
    }
    this.player.load(this.verses.slice(), 0, { autoplay: true });
    this._emit();
  }

  _bindLoop(){
    if(this._loopBound) return;
    this._loopBound = true;
    this.player.on('state', s => {
      if(s !== 'ended' || !this.running) return;
      this._onPass();
    });
  }
}
