/* =========================================================
   js/agenda.js — Metode "Agenda 3 Waktu"
   Target hafalan dibagi ke tiga sesi: sebelum tidur, setelah
   Subuh, dan setelah Ashar. Tiap sesi punya jatah menit sendiri.
   Mesin ini terpisah dari metode Kitab 20× (js/hafalan.js).
   ========================================================= */

export const AGENDA_SESSIONS = [
  { id: 'malam', label: 'Sebelum tidur', short: 'Malam' },
  { id: 'subuh', label: 'Setelah Subuh', short: 'Subuh' },
  { id: 'ashar', label: 'Setelah Ashar', short: 'Ashar' },
];

/* pilihan durasi: "20" = 20 menit, "15-30" = rentang */
export const DURATION_OPTIONS = ['15', '20', '30', '45', '60', '15-30', '20-45', '30-60'];
export const AGENDA_REPEATS = [5, 10, 20];

const STORE_KEY = 'alkalam:agenda:v1';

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

/* bagi ayat menjadi 3 bagian bersambung, sebanding jatah menit */
function splitParts(verses, weights){
  const n = verses.length;
  if(n === 0) return [[], [], []];
  if(n <= 3) return [verses.slice(), verses.slice(), verses.slice()];   // target kecil: diulang di tiap sesi

  const total = weights.reduce((a, b) => a + b, 0) || 3;
  const exact = weights.map(w => (n * w) / total);
  const counts = exact.map(v => Math.floor(v));
  let rest = n - counts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  for(let k = 0; k < rest; k++) counts[order[k % 3].i] += 1;

  // minimal satu ayat per sesi
  for(let i = 0; i < 3; i++){
    if(counts[i] === 0){
      const donor = counts.indexOf(Math.max(...counts));
      if(counts[donor] > 1){ counts[donor] -= 1; counts[i] = 1; }
    }
  }

  const parts = [];
  let at = 0;
  for(const c of counts){
    parts.push(verses.slice(at, at + c));
    at += c;
  }
  return parts;
}

/**
 * Susun agenda dari ayat-ayat target.
 * durations: { malam: '20', subuh: '15-30', ashar: '20' }
 */
export function buildAgenda(verses, { start = 'malam', durations = {}, repeat = 10 } = {}){
  const order = sessionOrder(start);
  const conf = order.map(id => ({ id, ...parseDuration(durations[id]) }));
  const parts = splitParts(verses, conf.map(c => (c.min + c.max) / 2));

  const sessions = order.map((id, i) => {
    const meta = AGENDA_SESSIONS.find(s => s.id === id);
    const part = parts[i];
    return {
      id,
      label: meta.label,
      short: meta.short,
      min: conf[i].min,
      max: conf[i].max,
      fromKey: part[0] ? part[0].key : null,
      toKey: part[part.length - 1] ? part[part.length - 1].key : null,
      count: part.length,
      verses: part,
      final: i === 2,
    };
  });

  return {
    createdAt: Date.now(),
    date: today(),
    start,
    repeat: Math.max(1, Number(repeat) || 10),
    sessions,
    totalVerses: verses.length,
  };
}

export function agendaSummary(plan){
  if(!plan) return '';
  const menit = plan.sessions.map(s => (s.min === s.max ? `${s.max}` : `${s.min}–${s.max}`)).join(' + ');
  const akhir = plan.sessions[plan.sessions.length - 1];
  return `3 sesi · ${menit} menit · ${plan.totalVerses} ayat`;
}

/* ---------------- mesin pelaksana ---------------- */
export class AgendaRunner {
  constructor(player, { onChange = () => {} } = {}){
    this.player = player;
    this.onChange = onChange;
    this.plan = null;
    this.current = 0;
    this.done = [];
    this.running = false;
    this.elapsed = 0;          // detik berjalan pada sesi aktif
    this._timer = null;
    this._loopBound = false;
    this._restore();
  }

  get active(){ return !!this.plan && this.done.length < this.plan.sessions.length; }
  get session(){ return this.plan ? this.plan.sessions[this.current] : null; }
  get budget(){ return this.session ? this.session.max * 60 : 0; }
  get remaining(){ return Math.max(0, this.budget - this.elapsed); }
  get finished(){ return !!this.plan && this.done.length >= this.plan.sessions.length; }

  _emit(){ this.onChange(this.snapshot()); }

  snapshot(){
    const s = this.session;
    return {
      hasPlan: !!this.plan,
      running: this.running,
      current: this.current,
      done: this.done.slice(),
      finished: this.finished,
      session: s ? { id: s.id, label: s.label, min: s.min, max: s.max, count: s.count, fromKey: s.fromKey, toKey: s.toKey, final: s.final } : null,
      elapsed: Math.round(this.elapsed),
      remaining: Math.round(this.remaining),
      budget: this.budget,
      total: this.plan ? this.plan.sessions.length : 0,
    };
  }

  _save(){
    try{
      localStorage.setItem(STORE_KEY, JSON.stringify({
        plan: this.plan,
        current: this.current,
        done: this.done,
        elapsed: this.elapsed,
      }));
    }catch{ /* kuota: abaikan */ }
  }

  _restore(){
    try{
      const raw = localStorage.getItem(STORE_KEY);
      if(!raw) return;
      const saved = JSON.parse(raw);
      if(!saved || !saved.plan) return;
      if(saved.plan.date !== today()){          // agenda kemarin: selesai, mulai baru
        localStorage.removeItem(STORE_KEY);
        return;
      }
      this.plan = saved.plan;
      this.current = Math.min(saved.current || 0, this.plan.sessions.length - 1);
      this.done = Array.isArray(saved.done) ? saved.done : [];
      this.elapsed = Number(saved.elapsed) || 0;
    }catch{ /* data rusak: abaikan */ }
  }

  setPlan(plan){
    this.stop();
    this.plan = plan;
    this.current = 0;
    this.done = [];
    this.elapsed = 0;
    this._save();
    this._emit();
  }

  clear(){
    this.stop();
    this.plan = null;
    this.done = [];
    this.current = 0;
    this.elapsed = 0;
    try{ localStorage.removeItem(STORE_KEY); }catch{}
    this._emit();
  }

  /* pindah ke sesi berikutnya yang belum selesai */
  _advance(){
    const total = this.plan.sessions.length;
    for(let step = 1; step <= total; step++){
      const idx = (this.current + step) % total;
      if(!this.done.includes(this.plan.sessions[idx].id)){
        this.current = idx;
        this.elapsed = 0;
        return true;
      }
    }
    return false;
  }

  start(){
    if(!this.plan) return false;
    if(this.done.includes(this.session.id) && !this._advance()) return false;
    this._bindLoop();
    this.running = true;
    this.player.setRepeat(this.plan.repeat);
    this.player.load(this.session.verses.slice(), 0, { autoplay: true });
    this._startTimer();
    this._emit();
    return true;
  }

  pause(){
    if(!this.running) return;
    this.running = false;
    this.player.pause();
    this._stopTimer();
    this._save();
    this._emit();
  }

  resume(){
    if(!this.plan || this.running) return;
    if(this.finished) return;
    this._bindLoop();
    this.running = true;
    this.player.setRepeat(this.plan.repeat);
    const want = this.session.verses.map(v => v.key).join(',');
    const now = this.player.queue.map(v => v.key).join(',');
    if(want !== now) this.player.load(this.session.verses.slice(), 0, { autoplay: true });
    else this.player.play();

    // jaring pengaman: bila autoplay ditolak, coba sekali lagi setelah sumber siap
    setTimeout(() => {
      if(this.running && this.player.state !== 'playing') this.player.play();
    }, 800);

    this._startTimer();
    this._emit();
  }

  /* tandai sesi aktif selesai lalu pindah ke sesi berikutnya */
  finishSession(){
    if(!this.plan) return;
    const id = this.session.id;
    if(!this.done.includes(id)) this.done.push(id);
    this.running = false;
    this.player.pause();
    this._stopTimer();
    this.elapsed = 0;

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
    this._stopTimer();
    if(this._loopHandlerBound) this._loopHandlerBound = false;
    this._save();
    this._emit();
  }

  _startTimer(){
    this._stopTimer();
    this._timer = setInterval(() => {
      if(!this.running) return;
      if(this.player.state !== 'playing') return;      // hanya menghitung saat benar-benar berbunyi
      this.elapsed += 1;
      if(this.elapsed >= this.budget){
        this.finishSession();
        return;
      }
      if(this.elapsed % 5 === 0){ this._save(); this._emit(); }
      else this._emit();
    }, 1000);
  }

  _stopTimer(){
    if(this._timer){ clearInterval(this._timer); this._timer = null; }
  }

  /* ketika antrean sesi habis, ulangi dari ayat pertama sampai jatah waktu habis */
  _bindLoop(){
    if(this._loopBound) return;
    this._loopBound = true;
    this.player.on('state', s => {
      if(s !== 'ended' || !this.running) return;
      this.player.load(this.session.verses.slice(), 0, { autoplay: true });
    });
  }
}
