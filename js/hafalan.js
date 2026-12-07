/* =========================================================
   js/hafalan.js — metode hafalan (program pengulangan)
   Mengikuti docs/LOGIKA-PEMUTAR-QURAN.md:
   segmen → langkah (ayat tunggal ×N, gabungan, seluruh rentang)
   → putaran → jeda 800 ms → langkah berikutnya, plus resume.
   ========================================================= */

export const GROUP_OPTIONS = [2, 4, 6, 8];
export const REPEAT_OPTIONS = [5, 10, 15, 20, 30];
export const DEFAULT_GROUP = 4;   // kitab: kelompok 4 ayat
export const DEFAULT_REPEAT = 20;
const TRANSITION_MS = 800;

/* Segmen = rentang ayat berurutan dalam satu surah. */
export function buildSegments(verses){
  const segs = [];
  verses.forEach((v, i) => {
    const last = segs[segs.length - 1];
    if(last && last.surah === v.surah && last.toIdx === i - 1){
      last.toIdx = i;
      last.toAyah = v.ayah;
    }else{
      segs.push({ surah: v.surah, fromIdx: i, toIdx: i, fromAyah: v.ayah, toAyah: v.ayah });
    }
  });
  return segs;
}

/* Algoritma §5: untuk tiap kelompok → ayat satu-satu, lalu gabungan;
   bila segmen punya >1 kelompok, tambah langkah "seluruh segmen". */
export function buildSteps(segments, group = DEFAULT_GROUP, repeat = DEFAULT_REPEAT){
  const g = Math.max(2, Number(group) || DEFAULT_GROUP);
  const steps = [];

  for(const seg of segments){
    const groups = [];
    for(let i = seg.fromIdx; i <= seg.toIdx; i += g){
      groups.push({ fromIdx: i, toIdx: Math.min(seg.toIdx, i + g - 1) });
    }

    for(const grp of groups){
      for(let i = grp.fromIdx; i <= grp.toIdx; i++){
        steps.push(stepOf('ayah', seg.surah, i, i, repeat));
      }
      if(grp.toIdx > grp.fromIdx){
        steps.push(stepOf('group', seg.surah, grp.fromIdx, grp.toIdx, repeat));
      }
    }

    if(groups.length > 1){
      steps.push(stepOf('all', seg.surah, seg.fromIdx, seg.toIdx, repeat));
    }
  }
  return steps;
}

function stepOf(kind, surah, fromIdx, toIdx, repeat){
  return { kind, surah, fromIdx, toIdx, repeat };
}

export const stepLabel = (step, verses) => {
  const a = verses[step.fromIdx], b = verses[step.toIdx];
  if(!a || !b) return '—';
  const range = step.fromIdx === step.toIdx ? `${a.surah}:${a.ayah}` : `${a.surah}:${a.ayah}–${b.ayah}`;
  const kindText = step.kind === 'all' ? 'seluruh' : step.kind === 'group' ? 'gabungan' : '';
  return `${range}${kindText ? ' · ' + kindText : ''}`;
};

/* Perkiraan durasi satu langkah (ms). Pakai durasi audio yang sudah diketahui;
   bila belum ada, pakai 8,5 s per ayat sebagai perkiraan wajar. */
export function estimateStepMs(step, verses, durationOf){
  const FALLBACK = 8.5;
  let sec = 0;
  for(let i = step.fromIdx; i <= step.toIdx; i++){
    const v = verses[i];
    const d = durationOf ? durationOf(v.key) : null;
    sec += (d && Number.isFinite(d) && d > 0) ? d : FALLBACK;
  }
  return Math.round(sec * step.repeat * 1000);
}

export function estimateTotalMs(steps, verses, durationOf){
  return steps.reduce((sum, s) => sum + estimateStepMs(s, verses, durationOf), 0);
}

export function formatDuration(ms){
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  if(h > 0) return m > 0 ? `${h} jam ${m} menit` : `${h} jam`;
  if(m > 0) return s > 0 ? `${m} menit ${s} detik` : `${m} menit`;
  return `${s} detik`;
}

/* =========================================================
   Mesin sesi
   ========================================================= */
const STORE_KEY = 'alkalam:hafalan:v1';

export class Hafalan {
  constructor(player, { verses, onUpdate = () => {}, onFinish = () => {} }){
    this.player = player;
    this.verses = verses;
    this.onUpdate = onUpdate;
    this.onFinish = onFinish;

    this.active = false;
    this.steps = [];
    this.step = 0;
    this.listens = 0;
    this.paused = false;
    this._transition = null;
    this._prev = { repeat: 1, ab: null };

    this._onRangeEnd = () => this._handleRangeEnd();
    player.on('range-end', this._onRangeEnd);
    player.on('state', s => {
      if(!this.active) return;
      if(s === 'playing' && this.paused) { this.paused = false; this._emit(); }
    });
    player.on('verse', () => { if(this.active) this._emit(); });
  }

  /* ---------------- penyiapan ---------------- */
  configure({ group, repeat }){
    const g = Number(group), r = Number(repeat);
    this.group = Number.isFinite(g) && g >= 2 ? g : DEFAULT_GROUP;
    this.repeat = Number.isFinite(r) && r >= 1 ? r : DEFAULT_REPEAT;
    this.segments = buildSegments(this.verses);
    this.steps = buildSteps(this.segments, this.group, this.repeat);
    this.step = 0;
    this.listens = 0;
    this._emit();
    return this.steps;
  }

  get currentStep(){ return this.steps[this.step] || null; }
  get totalSteps(){ return this.steps.length; }

  snapshot(){
    const st = this.currentStep;
    return {
      active: this.active,
      paused: this.paused,
      step: this.step,
      totalSteps: this.steps.length,
      listens: this.listens,
      repeat: this.repeat,
      group: this.group,
      stepLabel: st ? stepLabel(st, this.verses) : '—',
      verseKey: this.player.current ? this.player.current.key : null,
      finished: this.active && this.steps.length > 0 && this.step >= this.steps.length,
    };
  }

  _emit(){ this.onUpdate(this.snapshot()); }

  /* ---------------- kontrol ---------------- */
  start({ keepListens = false } = {}){
    if(!this.steps.length) return;
    this.active = true;
    this.paused = false;
    this.step = Math.min(this.step, this.steps.length - 1);
    if(!keepListens) this.listens = 0;

    // simpan setelan pemutar lalu netralkan agar tidak bentrok dengan program
    this._prev = { repeat: this.player.repeat, ab: { ...this.player.ab } };
    this.player.setRepeat(1);
    this.player._resetAb();

    this._playStep();
  }

  pause(){
    if(!this.active) return;
    this.paused = true;
    this.player.pause();
    this._save();
    this._emit();
  }

  resume(){
    if(!this.active) return;
    this.paused = false;
    this.player.play();
    this._emit();
  }

  toggle(){
    this.paused ? this.resume() : this.pause();
  }

  /* langkah berikutnya (Shift+Spasi) */
  next(){
    if(!this.active) return;
    this._clearTransition();
    this.step += 1;
    this.listens = 0;
    if(this.step >= this.steps.length){ this._finish(); return; }
    this._save();
    this._playStep();
  }

  /* ulang langkah dari putaran pertama */
  restart(){
    if(!this.active) return;
    this._clearTransition();
    this.listens = 0;
    this._save();
    this._playStep();
  }

  goTo(index){
    if(!this.active) return;
    this._clearTransition();
    this.step = Math.max(0, Math.min(index, this.steps.length - 1));
    this.listens = 0;
    this._save();
    this._playStep();
  }

  stop(){
    this.active = false;
    this.paused = false;
    this._clearTransition();
    this.player.clearRange();
    this.player.pause();
    this.player.setRepeat(this._prev.repeat ?? 1);
    this._save();
    this._emit();
  }

  /* ---------------- inti ---------------- */
  _playStep(){
    const st = this.currentStep;
    if(!st) return;
    this.player.setRange(st.fromIdx, st.toIdx);
    this.player.goToIndex(st.fromIdx, true);
    this._save();
    this._emit();
  }

  _handleRangeEnd(){
    if(!this.active || this.paused) return;
    const st = this.currentStep;
    if(!st) return;

    this.listens += 1;

    if(this.listens >= st.repeat){
      // langkah selesai → jeda 800 ms lalu lanjut (kalau belum dijeda pengguna)
      this.listens = 0;
      this.step += 1;
      this._save();
      this._emit();

      if(this.step >= this.steps.length){ this._finish(); return; }

      this._clearTransition();
      this._transition = setTimeout(() => {
        this._transition = null;
        if(!this.active || this.paused) return;
        this._playStep();
      }, TRANSITION_MS);
      return;
    }

    // ulangi langkah yang sama dari awal
    this._save();
    this._emit();
    this.player.goToIndex(st.fromIdx, true);
  }

  _finish(){
    this.active = false;
    this.player.clearRange();
    this.player.pause();
    this.player.setRepeat(this._prev.repeat ?? 1);
    this._save();
    this._emit();
    this.onFinish(this.snapshot());
  }

  _clearTransition(){
    if(this._transition){
      clearTimeout(this._transition);
      this._transition = null;
    }
  }

  /* ---------------- simpan / pulihkan ---------------- */
  signature(){
    const first = this.verses[0], last = this.verses[this.verses.length - 1];
    return `${this.player.reciter}|${this.verses.length}|${first?.key}|${last?.key}`;
  }

  _save(){
    try{
      localStorage.setItem(STORE_KEY, JSON.stringify({
        version: 1,
        sig: this.signature(),
        group: this.group,
        repeat: this.repeat,
        step: this.step,
        listens: this.listens,
        active: false,          // sesi tidak pernah dipulihkan dalam keadaan berjalan
      }));
    }catch{ /* abaikan */ }
  }

  static loadSaved(){
    try{
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    }catch{ return null; }
  }

  /* pulihkan posisi langkah dari sesi tersimpan (audio tetap mulai dari interaksi) */
  restore(saved){
    if(!saved || !this.steps.length) return false;
    if(saved.sig !== this.signature()) return false;
    this.group = saved.group ?? this.group;
    this.repeat = saved.repeat ?? this.repeat;
    this.steps = buildSteps(this.segments, this.group, this.repeat);
    this.step = Math.max(0, Math.min(saved.step ?? 0, this.steps.length - 1));
    this.listens = Math.max(0, saved.listens ?? 0);
    this._emit();
    return true;
  }

  static clearSaved(){
    try{ localStorage.removeItem(STORE_KEY); }catch{}
  }
}
