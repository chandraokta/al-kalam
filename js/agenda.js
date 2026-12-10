/* =========================================================
   js/agenda.js — Metode "Agenda 3 waktu"
   Target (seluruh rentang) diulang penuh beberapa putaran pada
   tiga waktu: sebelum tidur, setelah Subuh, setelah Ashar.
   Sesi berhenti setelah putaran selesai — bukan dipotong di
   tengah berkas. Jumlah putaran dihitung dari perkiraan durasi
   rentang dan jatah menit (boleh lebih/kurang ±5 menit).
   ========================================================= */

export const AGENDA_SESSIONS = [
  { id: 'malam', label: 'Sebelum tidur', short: 'Malam' },
  { id: 'subuh', label: 'Setelah Subuh', short: 'Subuh' },
  { id: 'ashar', label: 'Setelah Ashar', short: 'Ashar' },
];

/* pilihan jatah menit: "20" = 20 menit, "15-30" = rentang */
export const DURATION_OPTIONS = ['15', '20', '30', '45', '60', '15-30', '20-45', '30-60'];

const STORE_KEY = 'alkalam:agenda:v2';
const FALLBACK_VERSE_MS = 8500;      // bila durasi audio belum diketahui

const today = () => new Date().toISOString().slice(0, 10);

/* urutan sesi mulai dari sesi yang dipilih; sesi ketiga = final */
export function sessionOrder(startId = 'malam'){
  const ids = AGENDA_SESSIONS.map(s => s.id);
  const at = Math.max(0, ids.indexOf(startId));
  return ids.slice(at).concat(ids.slice(0, at));
}

function parseDuration(value){
  const raw = String(value || '20').trim();
  const m = raw.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if(!m) return { min: 20, max: 20 };
  const a = Math.max(1, Number(m[1]) || 20);
  const b = m[2] ? Math.max(a, Number(m[2]) || a) : a;
  return { min: a, max: b };
}

const mmss = sec => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Susun agenda: setiap sesi memakai SELURUH rentang, diulang `passes` kali.
 * rangeMs = perkiraan durasi sekali putaran (jumlah durasi ayat).
 */
export function buildAgenda(verses, { start = 'malam', durations = {}, rangeMs = 0 } = {}){
  const order = sessionOrder(start);
  const rangeSec = Math.max(1, (rangeMs || verses.length * FALLBACK_VERSE_MS) / 1000);

  const sessions = order.map((id, i) => {
    const meta = AGENDA_SESSIONS.find(s => s.id === id);
    const { min, max } = parseDuration(durations[id]);
    const passes = Math.max(1, Math.round((max * 60) / rangeSec));
    return {
      id,
      label: meta.label,
      short: meta.short,
      min,
      max,
      passes,
      rangeSec,
      estSec: passes * rangeSec,
      fromKey: verses[0] ? verses[0].key : null,
      toKey: verses[verses.length - 1] ? verses[verses.length - 1].key : null,
      count: verses.length,
      verses: verses.slice(),
      final: i === 2,
    };
  });

  return {
    createdAt: Date.now(),
    date: today(),
    start,
    sessions,
    totalVerses: verses.length,
    rangeMs,
  };
}

export function agendaSummary(plan){
  if(!plan) return '';
  const menit = plan.sessions.map(s => (s.min === s.max ? `${s.max}` : `${s.min}–${s.max}`)).join(' + ');
  const putaran = plan.sessions.map(s => s.passes).join(' + ');
  return `3 sesi · ${menit} menit · ${putaran} putaran · ${plan.totalVerses} ayat`;
}

export function passMinutes(session){
  return session ? session.estSec / 60 : 0;
}

/* ---------------- mesin pelaksana ---------------- */
export class AgendaRunner {
  constructor(player, { onChange = () => {} } = {}){
    this.player = player;
    this.onChange = onChange;
    this.plan = null;
    this.current = 0;
    this.done = [];
    this.passesDone = 0;
    this.running = false;
    this._loopBound = false;
    this._timer = null;
    this._elapsed = 0;         // detik audio berbunyi (informasi)
    this._posIndex = 0;        // ayat terakhir yang diputar
    this._posTime = 0;         // detik terakhir pada ayat itu
    if(typeof window !== 'undefined'){
      window.addEventListener('pagehide', () => this._save());
    }
    this._restore();
  }

  get active(){ return !!this.plan && this.done.length < this.plan.sessions.length; }
  get session(){ return this.plan ? this.plan.sessions[this.current] : null; }
  get finished(){ return !!this.plan && this.done.length >= this.plan.sessions.length; }
  get remainingPasses(){ return this.session ? Math.max(0, this.session.passes - this.passesDone) : 0; }

  _emit(){ this.onChange(this.snapshot()); }

  snapshot(){
    const s = this.session;
    return {
      hasPlan: !!this.plan,
      running: this.running,
      current: this.current,
      done: this.done.slice(),
      finished: this.finished,
      passesDone: this.passesDone,
      elapsed: Math.round(this._elapsed),
      posIndex: this._posIndex,
      posTime: Math.round(this._posTime),
      hasProgress: this.passesDone > 0 || this._posIndex > 0 || this._elapsed > 0,
      session: s ? {
        id: s.id, label: s.label, min: s.min, max: s.max, passes: s.passes,
        count: s.count, fromKey: s.fromKey, toKey: s.toKey, final: s.final,
        estSec: Math.round(s.estSec), remainingSec: Math.round(this.remainingPasses * s.rangeSec),
      } : null,
      total: this.plan ? this.plan.sessions.length : 0,
    };
  }

  _save(){
    try{
      localStorage.setItem(STORE_KEY, JSON.stringify({
        plan: this.plan, current: this.current, done: this.done,
        passesDone: this.passesDone, elapsed: this._elapsed,
        posIndex: this._posIndex, posTime: this._posTime,
      }));
    }catch{}
  }

  _restore(){
    try{
      const raw = localStorage.getItem(STORE_KEY);
      if(!raw) return;
      const saved = JSON.parse(raw);
      if(!saved || !saved.plan) return;
      if(saved.plan.date !== today()){ try{ localStorage.removeItem(STORE_KEY); }catch{} return; }
      this.plan = saved.plan;
      this.current = Math.min(saved.current || 0, this.plan.sessions.length - 1);
      this.done = Array.isArray(saved.done) ? saved.done : [];
      this.passesDone = Number(saved.passesDone) || 0;
      this._elapsed = Number(saved.elapsed) || 0;
      this._posIndex = Number(saved.posIndex) || 0;
      this._posTime = Number(saved.posTime) || 0;
    }catch{}
  }

  setPlan(plan){
    this.stop();
    this.plan = plan;
    this.current = 0;
    this.done = [];
    this.passesDone = 0;
    this._elapsed = 0;
    this._save();
    this._emit();
  }

  clear(){
    this.stop();
    this.plan = null;
    this.done = [];
    this.current = 0;
    this.passesDone = 0;
    this._elapsed = 0;
    try{ localStorage.removeItem(STORE_KEY); }catch{}
    this._emit();
  }

  _advance(){
    const total = this.plan.sessions.length;
    for(let step = 1; step <= total; step++){
      const idx = (this.current + step) % total;
      if(!this.done.includes(this.plan.sessions[idx].id)){
        this.current = idx;
        this.passesDone = 0;
        return true;
      }
    }
    return false;
  }

  /* mulai/ulangi sesi aktif dari putaran pertama yang belum selesai */
  start(){
    if(!this.plan) return false;
    if(this.done.includes(this.session.id) && !this._advance()) return false;

    this._bindLoop();
    this.running = true;
    this._posIndex = 0;
    this._posTime = 0;
    this.player.setRepeat(1);
    this.player.load(this.session.verses.slice(), 0, { autoplay: true });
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
    this._bindLoop();
    this.running = true;
    this.player.setRepeat(1);

    const want = this.session.verses.map(v => v.key).join(',');
    const now = this.player.queue.map(v => v.key).join(',');
    const idx = Math.min(this._posIndex, Math.max(0, this.session.verses.length - 1));

    if(want !== now || this.player.index !== idx){
      this.player.load(this.session.verses.slice(), idx, { autoplay: true }).then(() => {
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

  /* satu putaran penuh selesai */
  _onPass(){
    if(!this.running) return;
    this.passesDone += 1;
    this._posIndex = 0;
    this._posTime = 0;
    this._save();

    if(this.passesDone >= this.session.passes){
      this.finishSession();
      return;
    }
    // ulang seluruh rentang dari awal
    this.player.load(this.session.verses.slice(), 0, { autoplay: true });
    this._emit();
  }

  finishSession(){
    if(!this.plan) return;
    const id = this.session.id;
    if(!this.done.includes(id)) this.done.push(id);
    this.running = false;
    this.player.pause();
    this._stopClock();
    this.passesDone = 0;
    this._posIndex = 0;
    this._posTime = 0;

    if(this.done.length >= this.plan.sessions.length){
      this._save();
      this._emit();
      return;
    }
    this._advance();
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
    if(!this.plan || !this.session) return;
    const n = this.session.verses.length;
    if(n > 0 && this.player.index < n){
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
