/* =========================================================
   js/agenda.js — Metode "Agenda 3 waktu" (versi 2)
   "Menghafal tanpa harus menghafal — cukup ikuti saja."

   Tiga sesi sehari (Malam · Subuh · Ashar), masing-masing SATU
   putaran atas PORSI HARI INI. Tidak ada ujian, tidak ada nilai.
   Porsi = satu halaman (otomatis maju satu halaman setiap hari
   yang terpakai) atau rentang pilihan (tetap).

   "Hari agenda" dimulai pukul 18.00 waktu lokal supaya Malam
   (20.30) → Subuh (04.30) → Ashar (16.00) tetap satu hari.
   ========================================================= */

export const AGENDA_SESSIONS = [
  { id: 'malam', label: 'Malam', hint: 'sebelum tidur', time: '20.30' },
  { id: 'subuh', label: 'Subuh', hint: 'setelah Subuh', time: '04.30' },
  { id: 'ashar', label: 'Ashar', hint: 'setelah Ashar', time: '16.00' },
];

export const AGENDA_DAY_START_HOUR = 18;
const STORE_KEY = 'alkalam:agenda:v3';
const OLD_KEY = 'alkalam:agenda:v2';
const FALLBACK_VERSE_MS = 8500;
const LAST_PAGE = 604;

const pad2 = n => String(n).padStart(2, '0');

/* kunci "hari agenda" waktu lokal (hari berganti pukul 18.00) */
export function agendaDayKey(d = new Date()){
  const x = new Date(d.getTime() - AGENDA_DAY_START_HOUR * 3600 * 1000);
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`;
}

/* sesi yang paling cocok dengan jam sekarang (hanya penanda, bukan aturan) */
export function suggestedSession(d = new Date()){
  const h = d.getHours();
  if(h >= 18 || h < 4) return 'malam';
  if(h < 12) return 'subuh';
  return 'ashar';
}

export function buildAgenda({ target, verses = [], rangeMs = 0, now = new Date() } = {}){
  if(!target) return null;
  const vs = verses || [];
  return {
    version: 3,
    createdAt: Date.now(),
    target: { ...target },
    dayDate: agendaDayKey(now),
    dayIndex: 0,
    doneToday: [],
    passesDone: 0,
    history: [],
    count: vs.length,
    fromKey: vs.length ? vs[0].key : null,
    toKey: vs.length ? vs[vs.length - 1].key : null,
    rangeMs: rangeMs || vs.length * FALLBACK_VERSE_MS,
  };
}

export function agendaSummary(plan){
  if(!plan) return '';
  return `3 sesi · 1 putaran tiap sesi · ${plan.count || 0} ayat`;
}

/* ================= mesin pelaksana ================= */
export class AgendaRunner {
  constructor(player, { onChange = () => {}, resolve = async () => [] } = {}){
    this.player = player;
    this.onChange = onChange;
    this.resolve = resolve;          // async (plan) => verses porsi hari ini
    this.plan = null;
    this.running = false;
    this._loopBound = false;
    this._timer = null;
    this._elapsed = 0;
    this._posIndex = 0;
    this._posTime = 0;
    this.verses = [];
    this._versesKey = '';
    this._resolving = null;
    if(typeof window !== 'undefined'){
      window.addEventListener('pagehide', () => this._save());
    }
    this._restore();
  }

  get hasPlan(){ return !!this.plan; }
  get active(){ return !!this.plan && !this.finished; }
  get finished(){ return !!this.plan && (this.plan.doneToday || []).length >= AGENDA_SESSIONS.length; }
  get currentIndex(){
    if(!this.plan) return -1;
    const done = this.plan.doneToday || [];
    return AGENDA_SESSIONS.findIndex(s => !done.includes(s.id));
  }
  get session(){ const i = this.currentIndex; return i < 0 ? null : AGENDA_SESSIONS[i]; }
  get remainingPasses(){ return this.session ? Math.max(0, 1 - (this.plan.passesDone || 0)) : 0; }

  _todayPage(){
    const t = this.plan.target || {};
    return Math.min(LAST_PAGE, Math.max(1, (Number(t.page) || 1) + (this.plan.dayIndex || 0)));
  }

  _porsiSig(){
    if(!this.plan) return '';
    const t = this.plan.target || {};
    return t.kind === 'range'
      ? `range|${t.surah}|${t.ayah}|${t.ayahTo}`
      : `page|${this._todayPage()}`;
  }

  _emit(){ try{ this.onChange(this.snapshot()); }catch(e){} }

  snapshot(){
    const t = this.plan ? this.plan.target : null;
    const sess = this.session;
    const count = this.verses.length || (this.plan ? this.plan.count : 0) || 0;
    return {
      hasPlan: !!this.plan,
      running: this.running,
      finished: this.finished,
      current: this.currentIndex,
      done: this.plan ? (this.plan.doneToday || []).slice() : [],
      passesDone: this.plan ? (this.plan.passesDone || 0) : 0,
      elapsed: Math.round(this._elapsed),
      posIndex: this._posIndex,
      posTime: Math.round(this._posTime),
      hasProgress: !!(this.plan && ((this.plan.passesDone || 0) > 0 || this._posIndex > 0 || this._elapsed > 0)),
      session: sess ? {
        id: sess.id, label: sess.label, time: sess.time, hint: sess.hint,
        passes: 1, count,
        fromKey: this.plan.fromKey, toKey: this.plan.toKey,
        estSec: Math.round((this.plan.rangeMs || count * FALLBACK_VERSE_MS) / 1000),
      } : null,
      total: AGENDA_SESSIONS.length,
      count,
      fromKey: this.plan ? this.plan.fromKey : null,
      toKey: this.plan ? this.plan.toKey : null,
      streak: this._streak(),
      suggested: suggestedSession(),
      target: t ? {
        ...t,
        page: t.kind === 'page' ? this._todayPage() : undefined,
        dayIndex: this.plan.dayIndex || 0,
      } : null,
    };
  }

  _streak(){
    if(!this.plan) return 0;
    let n = 0;
    if((this.plan.doneToday || []).length > 0) n = 1;
    const hist = this.plan.history || [];
    for(const h of hist){
      if((h.done || 0) > 0) n += 1; else break;
    }
    return n;
  }

  _save(){
    try{
      if(!this.plan){ localStorage.removeItem(STORE_KEY); return; }
      localStorage.setItem(STORE_KEY, JSON.stringify({
        plan: this.plan, elapsed: this._elapsed,
        posIndex: this._posIndex, posTime: this._posTime,
      }));
    }catch{}
  }

  _restore(){
    try{
      const raw = localStorage.getItem(STORE_KEY);
      if(!raw){ try{ localStorage.removeItem(OLD_KEY); }catch{} return; }
      const saved = JSON.parse(raw);
      if(!saved || !saved.plan || saved.plan.version !== 3) return;
      this.plan = saved.plan;
      if(!Array.isArray(this.plan.doneToday)) this.plan.doneToday = [];
      if(!Array.isArray(this.plan.history)) this.plan.history = [];
      this._elapsed = Number(saved.elapsed) || 0;
      this._posIndex = Number(saved.posIndex) || 0;
      this._posTime = Number(saved.posTime) || 0;
      this.syncDay();
    }catch{}
  }

  /* ganti hari agenda (18.00 lokal): tutup hari lama, majukan porsi bila
     hari itu minimal satu sesi sempat diselesaikan. */
  syncDay(){
    if(!this.plan) return false;
    const key = agendaDayKey();
    if(key === this.plan.dayDate) return false;

    const done = (this.plan.doneToday || []).length;
    this.plan.history = this.plan.history || [];
    this.plan.history.unshift({ date: this.plan.dayDate, done, total: AGENDA_SESSIONS.length });
    this.plan.history = this.plan.history.slice(0, 60);
    if(done > 0) this.plan.dayIndex = (this.plan.dayIndex || 0) + 1;

    this.plan.dayDate = key;
    this.plan.doneToday = [];
    this.plan.passesDone = 0;
    this._elapsed = 0;
    this._posIndex = 0;
    this._posTime = 0;
    this.verses = [];
    this._versesKey = '';
    if(this.running){
      this.running = false;
      this._stopClock();
      try{ this.player.pause(); }catch{}
    }
    this._save();
    return true;
  }

  checkDay(){
    if(this.syncDay()){ this._emit(); return true; }
    return false;
  }

  async ensureVerses(force = false){
    if(!this.plan) return [];
    if(this._resolving) return this._resolving;
    if(!force && this.verses.length && this._versesKey === this._porsiSig()) return this.verses;
    this._resolving = (async () => {
      try{
        const vs = await this.resolve({ ...this.plan, todayPage: this._todayPage() });
        this.verses = Array.isArray(vs) ? vs : [];
        this._versesKey = this._porsiSig();
        this.plan.count = this.verses.length;
        this.plan.fromKey = this.verses.length ? this.verses[0].key : null;
        this.plan.toKey = this.verses.length ? this.verses[this.verses.length - 1].key : null;
        this._save();
      }catch{ this.verses = []; }
      finally{ this._resolving = null; }
      this._emit();
      return this.verses;
    })();
    return this._resolving;
  }

  setPlan(plan){
    this.running = false;
    this._stopClock();
    this.plan = plan;
    this.verses = [];
    this._versesKey = '';
    this._elapsed = 0;
    this._posIndex = 0;
    this._posTime = 0;
    this._save();
    this._emit();
  }

  clear(){
    this.running = false;
    this._stopClock();
    this.plan = null;
    this.verses = [];
    this._versesKey = '';
    this._elapsed = 0;
    this._posIndex = 0;
    this._posTime = 0;
    try{ localStorage.removeItem(STORE_KEY); }catch{}
    this._emit();
  }

  /* mulai sesi yang belum selesai hari ini */
  async start(){
    if(!this.plan) return false;
    if(this.syncDay()) this._emit();
    if(this.finished) return false;
    await this.ensureVerses();
    if(!this.verses.length) return false;
    this._bindLoop();
    this.running = true;
    this._posIndex = 0;
    this._posTime = 0;
    this._elapsed = 0;
    this.player.setRepeat(1);
    this.player.load(this.verses.slice(), 0, { autoplay: true });
    this._startClock();
    this._emit();
    return true;
  }

  pause(){
    if(!this.running) return;
    this._capturePos();
    this.running = false;
    this.player.pause();
    this._stopClock();
    this._save();
    this._emit();
  }

  resume(){
    if(!this.plan || this.running || this.finished) return;
    if(!this.verses.length){ this.ensureVerses().then(() => this.resume()); return; }
    this._bindLoop();
    this.running = true;
    this.player.setRepeat(1);

    const want = this.verses.map(v => v.key).join(',');
    const now = this.player.queue.map(v => v.key).join(',');
    const idx = Math.min(this._posIndex, Math.max(0, this.verses.length - 1));

    if(want !== now || this.player.index !== idx){
      this.player.load(this.verses.slice(), idx, { autoplay: true }).then(() => {
        if(this._posTime > 0.5){ try{ this.player.seekTo(this._posTime); }catch{} }
      });
    }else{
      this.player.play().then(() => {
        if(this._posTime > 0.5){ try{ this.player.seekTo(this._posTime); }catch{} }
      });
    }
    setTimeout(() => {
      if(this.running && this.player.state !== 'playing') this.player.play();
    }, 800);
    this._startClock();
    this._emit();
  }

  /* satu putaran selesai → sesi ini selesai, berhenti (tidak lanjut sendiri) */
  _onPass(){
    if(!this.running || !this.plan) return;
    this.finishSession();
  }

  /* tandai sesi sekarang selesai (juga dipakai tombol "Selesai sesi") */
  finishSession(){
    if(!this.plan) return;
    const s = this.session;
    if(s && !this.plan.doneToday.includes(s.id)) this.plan.doneToday.push(s.id);
    this.running = false;
    this._stopClock();
    try{ this.player.pause(); }catch{}
    this.plan.passesDone = 0;
    this._posIndex = 0;
    this._posTime = 0;
    this._elapsed = 0;
    this._save();
    this._emit();
  }

  stop(){
    this.running = false;
    this._stopClock();
    this._save();
    this._emit();
  }

  _capturePos(){
    if(!this.plan || !this.session || !this.verses.length) return;
    const n = this.verses.length;
    if(this.player.index < n){
      this._posIndex = this.player.index;
      this._posTime = Number(this.player.audio.currentTime) || 0;
    }
  }

  _startClock(){
    this._stopClock();
    this._timer = setInterval(() => {
      if(this.running && this.player.state === 'playing'){
        this._elapsed += 1;
        if(this._elapsed % 5 === 0){ this._capturePos(); this._save(); }
        this._emit();
      }
    }, 1000);
  }

  _stopClock(){
    if(this._timer){ clearInterval(this._timer); this._timer = null; }
  }

  /* antrean habis = satu putaran selesai */
  _bindLoop(){
    if(this._loopBound) return;
    this._loopBound = true;
    this.player.on('state', s => {
      if(s !== 'ended' || !this.running) return;
      this._onPass();
    });
    this.player.on('verse', v => {
      if(!this.running || !v) return;
      this._posIndex = this.player.index;
      this._posTime = 0;
    });
  }
}
