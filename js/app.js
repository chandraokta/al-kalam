/* =========================================================
   js/app.js — state, pemuatan data, kontrol player, keyboard
   ========================================================= */

import {
  getChapters, getByPage, getByJuz, getByHizb, getByRub, getByAyah, getAyahRange,
  audioUrlFor, RECITERS, formatTime, TOTAL_PAGES, TOTAL_JUZ, TOTAL_HIZB, TOTAL_RUB,
} from './api.js';
import { Player } from './player.js';
import { renderQueue, markCurrent, setDuration, renderWordsStrip, markWord } from './render.js';
import { LyricView } from './lyric.js';
import {
  Hafalan, GROUP_OPTIONS, REPEAT_OPTIONS, DEFAULT_GROUP, DEFAULT_REPEAT,
  buildSegments, buildSteps, stepLabel, estimateTotalMs, formatDuration,
} from './hafalan.js';

/* ----------------------------- DOM ----------------------------- */
const $ = s => document.querySelector(s);
const dom = {
  surahSelect: $('#surahSelect'),
  unitLabel: $('#unitLabel'),
  unitKind: $('#unitKind'),
  unitSelect: $('#unitSelect'),
  unitTotal: $('#unitTotal'),
  prevLabel: $('#prevLabel'),
  nextLabel: $('#nextLabel'),
  btnPrevUnit: $('#btnPrevUnit'),
  btnNextUnit: $('#btnNextUnit'),
  btnLyric: $('#btnLyric'),
  cover: $('#cover'),
  coverArabic: $('#coverArabic'),
  coverNum: $('#coverNum'),
  coverCaption: $('#coverCaption'),
  nowTitle: $('#nowTitle'),
  nowSub: $('#nowSub'),
  wordsStrip: $('#wordsStrip'),
  queueList: $('#queueList'),
  queueMeta: $('#queueMeta'),
  reciterSelect: $('#reciterSelect'),
  timeNow: $('#timeNow'),
  timeTotal: $('#timeTotal'),
  seek: $('#seek'),
  volume: $('#volume'),
  btnPlay: $('#btnPlay'),
  btnPrev: $('#btnPrev'),
  btnNext: $('#btnNext'),
  btnRepeat: $('#btnRepeat'),
  repeatLabel: $('#repeatLabel'),
  btnSpeed: $('#btnSpeed'),
  btnAb: $('#btnAb'),

  btnHafalan: $('#btnHafalan'),
  hafChip: $('#hafChip'),
  hafSheet: $('#hafalanSheet'),
  hafClose: $('#hafClose'),
  hafTarget: $('#hafTarget'),
  hafTargetBox: $('.haf-target-box'),
  hafModes: $('#hafModes'),
  hafParams: $('#hafParams'),
  hafSettings: $('#hafSettings'),
  hafGroup: $('#hafGroup'),
  hafRepeat: $('#hafRepeat'),
  hafPreview: $('#hafPreview'),
  hafSteps: $('#hafSteps'),
  hafStepsCount: $('#hafStepsCount'),
  hafEstimate: $('#hafEstimate'),
  hafRun: $('#hafRun'),
  hafStepCounter: $('#hafStepCounter'),
  hafListenCounter: $('#hafListenCounter'),
  hafBar: $('#hafBar'),
  hafNow: $('#hafNow'),
  hafToggle: $('#hafToggle'),
  hafRestart: $('#hafRestart'),
  hafNext: $('#hafNext'),
  hafStop: $('#hafStop'),
  hafStart: $('#hafStart'),
  hafResume: $('#hafResume'),
};

const lyric = new LyricView({
  overlay: $('#lyricOverlay'),
  label: $('#lyricLabel'),
  prev: $('#lyricPrev'),
  current: $('#lyricCurrent'),
  sub: $('#lyricSub'),
  words: $('#lyricWords'),
  next: $('#lyricNext'),
  progress: $('#lyricProgress'),
  modeBtn: $('#lyricMode'),
  closeBtn: $('#lyricClose'),
});

const player = new Player();

/* ---------------------------- state ---------------------------- */
const saved = (() => {
  try{ return JSON.parse(localStorage.getItem('alkalam:state') || '{}'); }catch{ return {}; }
})();

const state = {
  scope: saved.scope || 'page',
  mode: saved.mode || 'arab',
  page: saved.page || 1,
  juz: saved.juz || 1,
  hizb: saved.hizb || 1,
  rub: saved.rub || 1,
  surah: saved.surah || 1,
  ayah: saved.ayah || 1,
  reciter: saved.reciter || 'alafasy',
  volume: typeof saved.volume === 'number' ? saved.volume : 1,
  verses: [],
  chapters: [],
  loading: false,
};

function persist(){
  const { scope, mode, page, juz, hizb, rub, surah, ayah, reciter, volume } = state;
  try{
    localStorage.setItem('alkalam:state', JSON.stringify({ scope, mode, page, juz, hizb, rub, surah, ayah, reciter, volume }));
  }catch{ /* abaikan */ }
}

/* ---------------------- metode hafalan ---------------------- */
const hafalan = new Hafalan(player, {
  verses: state.verses,
  onUpdate: snap => renderHafalan(snap),
  onFinish: () => toast('Program hafalan selesai. Alhamdulillah.'),
});

/* ------------------------- util tampilan ------------------------- */
function toast(msg, ms = 3800){
  let t = document.getElementById('toast');
  if(!t){
    t = document.createElement('div');
    t.id = 'toast';
    t.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#1B2A20;color:#E9F2EA;border:1px solid #2C4033;padding:10px 16px;border-radius:10px;font:13px/1.4 Inter,sans-serif;z-index:200;box-shadow:0 10px 30px rgba(0,0,0,.4);max-width:min(560px,90vw)';
    document.body.append(t);
  }
  t.textContent = msg;
  clearTimeout(t._t);
  t._t = setTimeout(() => t.remove(), ms);
}

const chapterOf = id => state.chapters.find(c => c.id === id);
const chapterName = id => chapterOf(id)?.name || `Surah ${id}`;
const surahVerseCount = id => chapterOf(id)?.verses || 286;
const reciterLabel = () => (RECITERS.find(r => r.id === state.reciter) || RECITERS[0]).label;

function scopeLabel(){
  switch(state.scope){
    case 'page': return `Halaman ${state.page} / ${TOTAL_PAGES}`;
    case 'juz' : return `Juz ${state.juz} / ${TOTAL_JUZ}`;
    case 'half': return `Hizb ${state.hizb} / ${TOTAL_HIZB} (setengah juz)`;
    case 'rub' : return `Rubu' ${state.rub} / ${TOTAL_RUB}`;
    default    : return `${chapterName(state.surah)} · ayat ${state.ayah}`;
  }
}

/* ------------------- pemilih satuan + label tombol ------------------- */
const UNIT_TEXT = {
  page: { kind: 'Halaman', prev: 'Halaman sebelumnya', next: 'Halaman berikutnya' },
  juz : { kind: 'Juz',     prev: 'Juz sebelumnya',     next: 'Juz berikutnya' },
  half: { kind: 'Setengah juz', prev: 'Setengah juz sebelumnya', next: 'Setengah juz berikutnya' },
  rub : { kind: "Rubu'", prev: "Rubu' sebelumnya", next: "Rubu' berikutnya" },
  ayah: { kind: 'Ayat',    prev: 'Ayat sebelumnya',    next: 'Ayat berikutnya' },
};

let unitSig = '';

function unitTotal(){
  if(state.scope === 'page') return TOTAL_PAGES;
  if(state.scope === 'juz')  return TOTAL_JUZ;
  if(state.scope === 'half') return TOTAL_HIZB;
  if(state.scope === 'rub')  return TOTAL_RUB;
  return surahVerseCount(state.surah);
}

function unitValue(){
  if(state.scope === 'page') return state.page;
  if(state.scope === 'juz')  return state.juz;
  if(state.scope === 'half') return state.hizb;
  if(state.scope === 'rub')  return state.rub;
  return player.current?.ayah ?? state.ayah;
}

/* Membangun ulang daftar pilihan hanya saat cakupan/jumlah berubah. */
function syncUnitControls(){
  const text = UNIT_TEXT[state.scope] || UNIT_TEXT.page;
  const total = Math.max(1, unitTotal());
  const value = Math.min(total, Math.max(1, Number(unitValue()) || 1));
  const sig = `${state.scope}|${total}`;

  if(sig !== unitSig){
    unitSig = sig;
    dom.unitKind.textContent = text.kind;
    dom.unitTotal.textContent = `dari ${total}`;
    dom.unitSelect.textContent = '';
    for(let i = 1; i <= total; i++){
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = String(i);
      dom.unitSelect.append(o);
    }
  }

  dom.unitSelect.value = String(value);
  dom.prevLabel.textContent = text.prev;
  dom.nextLabel.textContent = text.next;
  dom.btnPrevUnit.title = `${text.prev} (←)`;
  dom.btnNextUnit.title = `${text.next} (→)`;
  dom.unitLabel.textContent = `${text.kind} ${value} / ${total}`;
}

/* ----------------------- cache durasi audio ----------------------- */
const DUR_KEY = (rec, key) => `alkalam:dur:${rec}:${key}`;
function cachedDuration(key){
  try{
    const raw = localStorage.getItem(DUR_KEY(state.reciter, key));
    return raw ? Number(raw) || null : null;
  }catch{ return null; }
}
function storeDuration(key, sec){
  try{ localStorage.setItem(DUR_KEY(state.reciter, key), String(Math.round(sec))); }catch{}
}
const durationOf = key => cachedDuration(key);

/* Durasi trek: ambil dari metadata audio (preload=metadata) — satu permintaan
   ringan per baris yang terlihat, tanpa masalah CORS seperti header Range. */
const durQueue = [];
const durSeen = new Set();
let durActive = 0;
function requestDuration(verse){
  if(!verse) return;
  const key = verse.key;
  if(cachedDuration(key) || durSeen.has(key) || durQueue.some(v => v.key === key)) return;
  durQueue.push(verse);
  pumpDurations();
}
function pumpDurations(){
  while(durActive < 3 && durQueue.length){
    const v = durQueue.shift();
    const key = v.key;
    if(cachedDuration(key) || durSeen.has(key)) continue;   // sudah ada / sudah dicoba
    durSeen.add(key);
    durActive += 1;

    const audio = new Audio();
    let settled = false;
    const finish = sec => {
      if(settled) return;
      settled = true;
      audio.src = '';
      if(Number.isFinite(sec) && sec > 0){
        storeDuration(key, sec);
        setDuration(dom.queueList, key, sec);
      }
      durActive -= 1;
      pumpDurations();
    };
    audio.preload = 'metadata';
    audio.addEventListener('loadedmetadata', () => finish(audio.duration));
    audio.addEventListener('error', () => finish(null));
    setTimeout(() => finish(null), 9000);
    audio.src = audioUrlFor(v, state.reciter);
  }
}

let observer = null;
function watchDurations(){
  if(observer) observer.disconnect();
  observer = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if(en.isIntersecting){
        const key = en.target.dataset.key;
        const v = state.verses.find(x => x.key === key);
        if(v) requestDuration(v);
      }
    });
  }, { root: dom.queueList, rootMargin: '120px' });

  dom.queueList.querySelectorAll('.track').forEach(t => observer.observe(t));
}

/* ------------------------- muat data ------------------------- */
let loadToken = 0;

async function loadUnit({ autoplay = false, startKey = null } = {}){
  const token = ++loadToken;
  state.loading = true;
  dom.queueList.innerHTML = '<div class="queue-empty">Memuat ayat…</div>';

  try{
    let verses = [];
    if(state.scope === 'page')      verses = await getByPage(state.page);
    else if(state.scope === 'juz')  verses = await getByJuz(state.juz);
    else if(state.scope === 'half') verses = await getByHizb(state.hizb);
    else if(state.scope === 'rub')  verses = await getByRub(state.rub);
    else                            verses = await getAyahRange(state.surah, state.ayah, Math.min(state.ayah + 19, surahVerseCount(state.surah)));

    if(token !== loadToken) return;

    if(!verses.length){
      dom.queueList.innerHTML = '<div class="queue-empty">Tidak ada ayat pada cakupan ini.</div>';
      return;
    }

    state.verses = verses;
    if(hafalan.active) hafalan.stop();      // program lama tidak berlaku untuk cakupan baru
    hafalan.verses = verses;
    let startIndex = 0;
    if(startKey){
      const i = verses.findIndex(v => v.key === startKey);
      if(i >= 0) startIndex = i;
    }else if(state.scope === 'ayah'){
      const i = verses.findIndex(v => v.surah === state.surah && v.ayah === state.ayah);
      if(i >= 0) startIndex = i;
    }

    drawQueue();
    player.load(verses, startIndex, { autoplay });
    updateNowPlaying(verses[startIndex] || verses[0]);
    writeHash();
  }catch(err){
    if(token !== loadToken) return;
    console.error(err);
    dom.queueList.innerHTML = `<div class="queue-empty">Gagal memuat: ${String(err.message || err)}</div>`;
    toast('Gagal memuat data Qur\'an. Periksa koneksi lalu coba lagi.');
  }finally{
    if(token === loadToken) state.loading = false;
  }
}

function drawQueue(){
  renderQueue(dom.queueList, state.verses, {
    mode: state.mode,
    currentKey: player.current?.key,
    durationOf,
    onPick: v => { if(hafalan.active) hafalan.stop(); player.goToKey(v.key); player.play(); },
  });
  watchDurations();
  dom.queueMeta.textContent = `${state.verses.length} ayat · ${scopeLabel()}`;
  dom.unitLabel.textContent = scopeLabel();
}

/* ---------------------- now playing + cover ---------------------- */
function updateNowPlaying(v){
  if(!v) return;
  const ch = chapterOf(v.surah);
  const name = chapterName(v.surah);

  // dropdown surah mengikuti ayat yang sedang tampil (satu halaman bisa beda surah)
  if(dom.surahSelect.value !== String(v.surah)) dom.surahSelect.value = String(v.surah);

  dom.nowTitle.textContent = `${name} · Ayat ${v.ayah}`;
  dom.nowSub.textContent = [reciterLabel(), `Juz ${v.juz ?? '—'}`, `Hal. ${v.page ?? '—'}`].join(' · ');

  dom.cover.style.setProperty('--hue', String(100 + ((v.surah * 37) % 120)));
  dom.coverArabic.textContent = ch?.arabic || '';
  dom.coverNum.textContent = `${v.surah}:${v.ayah}`;
  dom.coverCaption.textContent = `${name}${v.juz ? ` · Juz ${v.juz}` : ''}`;

  if(state.mode === 'perkata'){
    dom.wordsStrip.hidden = false;
    renderWordsStrip(dom.wordsStrip, v, player.activeWordIndex());
  }else{
    dom.wordsStrip.hidden = true;
    dom.wordsStrip.textContent = '';
  }
  dom.queueMeta.textContent = `${state.verses.length} ayat · ${scopeLabel()}`;
  syncUnitControls();
}

/* ---------------------- panel metode hafalan ---------------------- */
/* Target hafalan bisa berbeda dari cakupan beranda. */
const hafTarget = {
  mode: 'page',
  page: 1, juz: 1, rub: 1, surah: 1, ayah: 1, from: 1, to: 3,
  verses: [],
  loading: false,
};

const hv = () => (hafTarget.verses.length ? hafTarget.verses : state.verses);

function hafTargetLabel(){
  switch(hafTarget.mode){
    case 'ayah': return `Ayat ${hafTarget.surah}:${hafTarget.ayah}`;
    case 'page': return `Halaman ${hafTarget.page}`;
    case 'juz' : return `Juz ${hafTarget.juz}`;
    case 'rub' : return `Rubu' ${hafTarget.rub}`;
    default    : return `${chapterName(hafTarget.surah)} ayat ${hafTarget.from}–${hafTarget.to}`;
  }
}

async function loadHafTarget(){
  if(hafTarget.loading) return;
  hafTarget.loading = true;
  dom.hafTarget.textContent = `Memuat ${hafTargetLabel()}…`;
  try{
    let verses = [];
    const m = hafTarget.mode;
    if(m === 'ayah')      verses = await getAyahRange(hafTarget.surah, hafTarget.ayah, hafTarget.ayah, 1);
    else if(m === 'page') verses = await getByPage(hafTarget.page);
    else if(m === 'juz')  verses = await getByJuz(hafTarget.juz);
    else if(m === 'rub')  verses = await getByRub(hafTarget.rub);
    else                  verses = await getAyahRange(hafTarget.surah, hafTarget.from, hafTarget.to, 100);

    hafTarget.verses = verses;
    hafalan.verses = verses;

    dom.hafTarget.textContent = verses.length
      ? `${hafTargetLabel()} · ${verses.length} ayat (${verses[0].key}${verses.length > 1 ? ' – ' + verses[verses.length - 1].key : ''})`
      : `${hafTargetLabel()} · tidak ada ayat`;

    hafRefreshPreview();
    hafCheckResume();
  }catch(err){
    console.error(err);
    dom.hafTarget.textContent = `Gagal memuat ${hafTargetLabel()}. Coba lagi.`;
  }finally{
    hafTarget.loading = false;
  }
}

/* Kontrol parameter mengikuti mode target yang dipilih. */
function renderHafParams(){
  dom.hafModes.querySelectorAll('[data-hscope]').forEach(b =>
    b.classList.toggle('is-active', b.dataset.hscope === hafTarget.mode));

  const box = dom.hafParams;
  box.textContent = '';

  const mkField = (label, node) => {
    const w = document.createElement('label');
    w.className = 'haf-field';
    w.textContent = label;
    w.append(node);
    return w;
  };
  const mkNum = (max, value, onPick) => {
    const s = document.createElement('select');
    s.className = 'select';
    for(let i = 1; i <= max; i++){
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = String(i);
      s.append(o);
    }
    s.value = String(Math.min(max, Math.max(1, value)));
    s.addEventListener('change', () => onPick(Number(s.value)));
    return s;
  };
  const mkSurah = (value, onPick) => {
    const s = document.createElement('select');
    s.className = 'select';
    state.chapters.forEach(c => {
      const o = document.createElement('option');
      o.value = String(c.id);
      o.textContent = `${c.id}. ${c.name}`;
      s.append(o);
    });
    s.value = String(value);
    s.addEventListener('change', () => onPick(Number(s.value)));
    return s;
  };

  if(hafTarget.mode === 'ayah'){
    box.append(mkField('Surah', mkSurah(hafTarget.surah, v => {
      hafTarget.surah = v; hafTarget.ayah = 1; renderHafParams(); loadHafTarget();
    })));
    box.append(mkField('Ayat', mkNum(surahVerseCount(hafTarget.surah), hafTarget.ayah, v => {
      hafTarget.ayah = v; loadHafTarget();
    })));
  }else if(hafTarget.mode === 'page'){
    box.append(mkField('Halaman', mkNum(TOTAL_PAGES, hafTarget.page, v => {
      hafTarget.page = v; loadHafTarget();
    })));
  }else if(hafTarget.mode === 'juz'){
    box.append(mkField('Juz', mkNum(TOTAL_JUZ, hafTarget.juz, v => {
      hafTarget.juz = v; loadHafTarget();
    })));
  }else if(hafTarget.mode === 'rub'){
    box.append(mkField("Rubu'", mkNum(TOTAL_RUB, hafTarget.rub, v => {
      hafTarget.rub = v; loadHafTarget();
    })));
  }else{
    const count = surahVerseCount(hafTarget.surah);
    box.append(mkField('Surah', mkSurah(hafTarget.surah, v => {
      hafTarget.surah = v;
      hafTarget.from = 1;
      hafTarget.to = Math.min(3, surahVerseCount(v));
      renderHafParams();
      loadHafTarget();
    })));
    box.append(mkField('Dari ayat', mkNum(count, hafTarget.from, v => {
      hafTarget.from = v;
      if(hafTarget.to < v) hafTarget.to = v;
      renderHafParams();
      loadHafTarget();
    })));
    box.append(mkField('Sampai ayat', mkNum(count, Math.max(hafTarget.to, hafTarget.from), v => {
      hafTarget.to = v;
      if(hafTarget.from > v) hafTarget.from = v;
      renderHafParams();
      loadHafTarget();
    })));
  }
}

function hafBuild(){
  const verses = hv();
  const segments = buildSegments(verses);
  const group = Number(dom.hafGroup.value) || DEFAULT_GROUP;
  const repeat = Number(dom.hafRepeat.value) || DEFAULT_REPEAT;
  return { segments, steps: buildSteps(segments, group, repeat) };
}

function hafRefreshTarget(){
  const v = hv();
  if(!v.length){ dom.hafTarget.textContent = 'Belum ada ayat yang dimuat.'; return; }
}

function hafRefreshPreview(){
  const verses = hv();
  const { steps } = hafBuild();
  dom.hafSteps.textContent = '';

  steps.forEach((st, i) => {
    const li = document.createElement('li');
    li.dataset.i = String(i);
    const n = document.createElement('span'); n.className = 'n'; n.textContent = String(i + 1);
    const label = document.createElement('span');
    label.textContent = stepLabel(st, verses);
    const kind = document.createElement('span'); kind.className = 'kind';
    kind.textContent = st.kind === 'all' ? 'seluruh' : st.kind === 'group' ? 'gabungan' : '';
    const rep = document.createElement('span'); rep.className = 'rep'; rep.textContent = `×${st.repeat}`;
    li.append(n, label, kind, rep);
    li.addEventListener('click', () => { if(hafalan.active) hafalan.goTo(i); });
    dom.hafSteps.append(li);
  });

  dom.hafStepsCount.textContent = `${steps.length} langkah`;
  dom.hafEstimate.textContent = steps.length
    ? `≈ ${formatDuration(estimateTotalMs(steps, verses, durationOf))}`
    : '—';
  dom.hafStart.disabled = steps.length === 0;
}

function hafCheckResume(){
  const verses = hv();
  hafalan.verses = verses;
  const saved = Hafalan.loadSaved();
  const ok = !!(saved && verses.length && hafalan.signature() === saved.sig);
  dom.hafResume.hidden = !ok;
  if(ok){
    dom.hafResume.textContent = `Lanjutkan sesi (langkah ${(saved.step ?? 0) + 1}, putaran ${saved.listens ?? 0}/${saved.repeat ?? DEFAULT_REPEAT})`;
  }
}

function renderHafalan(snap){
  // chip status di topbar
  if(snap.active && snap.step < snap.totalSteps){
    dom.hafChip.hidden = false;
    dom.hafChip.textContent = `Hafalan ${snap.step + 1}/${snap.totalSteps} · ${snap.listens}/${snap.repeat}`;
  }else if(snap.active){
    dom.hafChip.hidden = false;
    dom.hafChip.textContent = 'Hafalan selesai';
  }else{
    dom.hafChip.hidden = true;
  }

  // tampilan panel
  dom.hafRun.hidden = !snap.active;
  dom.hafPreview.hidden = snap.active;
  dom.hafTargetBox.hidden = snap.active;
  dom.hafSettings.style.display = snap.active ? 'none' : '';
  dom.hafStart.hidden = snap.active;
  dom.hafResume.hidden = true;

  if(snap.active){
    dom.hafStepCounter.textContent = `Langkah ${Math.min(snap.step + 1, snap.totalSteps)} / ${snap.totalSteps}`;
    dom.hafListenCounter.textContent = `putaran ${snap.listens} / ${snap.repeat}`;
    dom.hafBar.style.width = `${snap.repeat ? Math.round((snap.listens / snap.repeat) * 100) : 0}%`;
    dom.hafNow.textContent = snap.stepLabel || '—';
    dom.hafToggle.textContent = snap.paused ? 'Lanjut' : 'Jeda';

    dom.hafSteps.querySelectorAll('li').forEach(li => {
      const i = Number(li.dataset.i);
      li.classList.toggle('is-current', i === snap.step);
      li.classList.toggle('is-done', i < snap.step);
    });
  }else{
    hafCheckResume();
  }
}

function openHafalan(){
  // target awal mengikuti cakupan beranda (setengah juz tidak punya mode sendiri)
  if(!hafTarget.verses.length){
    hafTarget.mode = ['page', 'juz', 'rub', 'ayah'].includes(state.scope) ? state.scope : 'page';
    hafTarget.page = state.page;
    hafTarget.juz = state.juz;
    hafTarget.rub = state.rub;
    hafTarget.surah = state.surah;
    hafTarget.ayah = state.ayah;
    hafTarget.from = state.ayah;
    hafTarget.to = Math.min(state.ayah + 2, surahVerseCount(state.surah));
  }

  if(!dom.hafGroup.options.length){
    GROUP_OPTIONS.forEach(g => {
      const o = document.createElement('option');
      o.value = String(g); o.textContent = `${g} ayat`;
      dom.hafGroup.append(o);
    });
    REPEAT_OPTIONS.forEach(r => {
      const o = document.createElement('option');
      o.value = String(r); o.textContent = `${r}×`;
      dom.hafRepeat.append(o);
    });
  }
  dom.hafGroup.value = String(hafalan.group ?? DEFAULT_GROUP);
  dom.hafRepeat.value = String(hafalan.repeat ?? DEFAULT_REPEAT);

  renderHafParams();
  dom.hafSheet.hidden = false;
  renderHafalan(hafalan.snapshot());
  loadHafTarget();
}

function closeHafalan(){ dom.hafSheet.hidden = true; }

function startHafalan(){
  const verses = hv();
  if(!verses.length){ toast('Tidak ada ayat untuk target ini.'); return; }

  // jadikan target sebagai antrean aktif agar pemutar & sorotan sinkron
  if(state.verses !== verses){
    state.verses = verses;
    drawQueue();
  }
  player.load(verses, 0, { autoplay: false });

  hafalan.verses = verses;
  hafalan.configure({ group: Number(dom.hafGroup.value), repeat: Number(dom.hafRepeat.value) });
  if(!hafalan.steps.length){ toast('Tidak ada langkah untuk target ini.'); return; }
  hafalan.start();
  toast(`Hafalan dimulai: ${hafalan.totalSteps} langkah × ${hafalan.repeat} putaran.`);
}

function resumeHafalan(){
  const saved = Hafalan.loadSaved();
  if(!saved) return;
  const verses = hv();
  if(state.verses !== verses){
    state.verses = verses;
    drawQueue();
  }
  player.load(verses, 0, { autoplay: false });
  hafalan.verses = verses;
  hafalan.configure({ group: saved.group, repeat: saved.repeat });
  if(!hafalan.restore(saved)){ toast('Sesi tersimpan bukan untuk target ini.'); return; }
  hafalan.start({ keepListens: true });
  toast(`Melanjutkan: langkah ${hafalan.step + 1}/${hafalan.totalSteps}, putaran ${hafalan.listens + 1}.`);
}

/* --------------------------- kontrol UI --------------------------- */
function setScope(scope){
  state.scope = scope;
  document.querySelectorAll('[data-scope]').forEach(b => b.classList.toggle('is-active', b.dataset.scope === scope));
  persist();
  syncUnitControls();
  loadUnit();
}

function setMode(mode){
  state.mode = mode;
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('is-active', b.dataset.mode === mode));
  persist();
  lyric.setMode(mode);
  drawQueue();
  if(player.current) updateNowPlaying(player.current);
}

function cycleRepeat(){
  const order = [1, 2, 3, Infinity];
  const i = order.indexOf(player.repeat);
  player.setRepeat(order[(i + 1) % order.length]);
  dom.repeatLabel.textContent = player.repeat === Infinity ? '∞' : `${player.repeat}×`;
  dom.btnRepeat.classList.toggle('is-on', player.repeat > 1);
}
function cycleSpeed(){
  const order = [0.75, 1, 1.25, 1.5];
  const i = order.indexOf(player.speed);
  player.setSpeed(order[(i + 1) % order.length]);
  dom.btnSpeed.textContent = `${player.speed}×`;
  dom.btnSpeed.classList.toggle('is-on', player.speed !== 1);
}

/* ---------------------------- pemutaran ---------------------------- */
function onVerseChange(v){
  if(!v) return;
  updateNowPlaying(v);
  markCurrent(dom.queueList, v.key, true);
  const idx = state.verses.findIndex(x => x.key === v.key);
  const prev = idx > 0 ? state.verses[idx - 1] : null;
  const next = idx >= 0 && idx + 1 < state.verses.length ? state.verses[idx + 1] : null;
  lyric.update({ ...v, surahName: chapterName(v.surah) }, { prevVerse: prev, nextVerse: next });
  if(state.scope === 'ayah') maybeExtend(idx);
}

async function maybeExtend(idx){
  if(idx < state.verses.length - 3) return;
  const last = state.verses[state.verses.length - 1];
  if(last.ayah >= surahVerseCount(last.surah)) return;
  try{
    const more = await getAyahRange(last.surah, last.ayah + 1, Math.min(last.ayah + 20, surahVerseCount(last.surah)));
    if(more.length){
      const queue = state.verses.concat(more);
      state.verses = queue;
      player.load(queue, player.index, { autoplay: false });
      drawQueue();
    }
  }catch{ /* abaikan */ }
}

/* ------------------------------ event ------------------------------ */
player.on('verse', onVerseChange);
player.on('state', s => {
  dom.btnPlay.textContent = s === 'playing' ? '❚❚' : '▶';
  dom.btnPlay.setAttribute('aria-label', s === 'playing' ? 'Jeda' : 'Putar');
  if(s === 'ended' && !hafalan.active) dom.nowSub.textContent = 'Selesai — tekan putar untuk mengulang';
});
player.on('progress', p => {
  dom.seek.value = String(Math.round(p.ratio * 1000));
  dom.timeNow.textContent = formatTime(p.currentTime);
  dom.timeTotal.textContent = formatTime(p.duration);
  lyric.setProgress(p.ratio);
  const wi = player.activeWordIndex();
  if(state.mode === 'perkata') markWord(dom.wordsStrip, wi);
  lyric.setWord(wi);
  // durasi pasti dari metadata audio ayat aktif
  if(p.duration > 0 && player.current){
    const k = player.current.key;
    if(!cachedDuration(k)) storeDuration(k, p.duration);
  }
});
player.on('ab', ab => {
  dom.btnAb.classList.toggle('is-on', ab.on);
  dom.btnAb.textContent = ab.start == null ? 'A–B' : (ab.end == null ? 'A…' : 'A–B ✓');
});

document.querySelectorAll('[data-scope]').forEach(b => b.addEventListener('click', () => setScope(b.dataset.scope)));
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

dom.btnPlay.addEventListener('click', () => player.toggle());
dom.btnPrev.addEventListener('click', () => player.prev());
dom.btnNext.addEventListener('click', () => player.next());
dom.btnRepeat.addEventListener('click', cycleRepeat);
dom.btnSpeed.addEventListener('click', cycleSpeed);
dom.btnAb.addEventListener('click', () => player.markAb());
dom.seek.addEventListener('input', e => player.seekRatio(Number(e.target.value) / 1000));
dom.volume.addEventListener('input', e => {
  state.volume = Number(e.target.value) / 100;
  player.setVolume(state.volume);
  persist();
});

dom.btnPrevUnit.addEventListener('click', () => {
  if(state.scope === 'page'){ state.page = Math.max(1, state.page - 1); loadUnit(); }
  else if(state.scope === 'juz'){ state.juz = state.juz - 1 < 1 ? TOTAL_JUZ : state.juz - 1; loadUnit(); }
  else if(state.scope === 'half'){ state.hizb = state.hizb - 1 < 1 ? TOTAL_HIZB : state.hizb - 1; loadUnit(); }
  else if(state.scope === 'rub'){ state.rub = state.rub - 1 < 1 ? TOTAL_RUB : state.rub - 1; loadUnit(); }
  else player.prev();
});
dom.btnNextUnit.addEventListener('click', () => {
  if(state.scope === 'page'){ state.page = Math.min(TOTAL_PAGES, state.page + 1); loadUnit(); }
  else if(state.scope === 'juz'){ state.juz = state.juz + 1 > TOTAL_JUZ ? 1 : state.juz + 1; loadUnit(); }
  else if(state.scope === 'half'){ state.hizb = state.hizb + 1 > TOTAL_HIZB ? 1 : state.hizb + 1; loadUnit(); }
  else if(state.scope === 'rub'){ state.rub = state.rub + 1 > TOTAL_RUB ? 1 : state.rub + 1; loadUnit(); }
  else player.next();
});

dom.unitSelect.addEventListener('change', () => {
  const n = Number(dom.unitSelect.value) || 1;
  if(state.scope === 'page'){ state.page = n; loadUnit(); }
  else if(state.scope === 'juz'){ state.juz = n; loadUnit(); }
  else if(state.scope === 'half'){ state.hizb = n; loadUnit(); }
  else if(state.scope === 'rub'){ state.rub = n; loadUnit(); }
  else { state.ayah = n; loadUnit({ autoplay: true }); }
  persist();
});

dom.surahSelect.addEventListener('change', () => {
  state.surah = Number(dom.surahSelect.value);
  state.ayah = 1;
  state.scope = 'ayah';
  document.querySelectorAll('[data-scope]').forEach(b => b.classList.toggle('is-active', b.dataset.scope === 'ayah'));
  persist();
  loadUnit({ autoplay: true });
});

dom.reciterSelect.addEventListener('change', () => {
  state.reciter = dom.reciterSelect.value;
  player.setReciter(state.reciter);
  durSeen.clear();                   // durasi bisa berbeda per qari
  persist();
  drawQueue();
  if(player.current) updateNowPlaying(player.current);
});

const toggleLyric = () => lyric.toggle();
dom.btnLyric.addEventListener('click', toggleLyric);

/* panel hafalan */
dom.btnHafalan.addEventListener('click', openHafalan);
dom.hafChip.addEventListener('click', openHafalan);
dom.hafClose.addEventListener('click', closeHafalan);
dom.hafSheet.addEventListener('click', e => { if(e.target === dom.hafSheet) closeHafalan(); });
dom.hafStart.addEventListener('click', startHafalan);
dom.hafResume.addEventListener('click', resumeHafalan);
dom.hafToggle.addEventListener('click', () => hafalan.toggle());
dom.hafRestart.addEventListener('click', () => hafalan.restart());
dom.hafNext.addEventListener('click', () => hafalan.next());
dom.hafStop.addEventListener('click', () => { hafalan.stop(); toast('Mode hafalan dihentikan.'); });
dom.hafGroup.addEventListener('change', hafRefreshPreview);
dom.hafRepeat.addEventListener('change', hafRefreshPreview);
dom.hafModes.addEventListener('click', e => {
  const btn = e.target.closest('[data-hscope]');
  if(!btn || hafalan.active) return;
  hafTarget.mode = btn.dataset.hscope;
  renderHafParams();
  loadHafTarget();
});

/* keyboard */
document.addEventListener('keydown', e => {
  const tag = (e.target.tagName || '').toLowerCase();
  if(tag === 'input' || tag === 'select' || tag === 'textarea') return;

  if(e.code === 'Space'){
    e.preventDefault();
    if(hafalan.active && e.shiftKey) hafalan.next();
    else if(hafalan.active) hafalan.toggle();
    else player.toggle();
    return;
  }
  if(e.key === 'ArrowRight'){ e.preventDefault(); player.next(); return; }
  if(e.key === 'ArrowLeft'){ e.preventDefault(); player.prev(); return; }
  if(e.key === 'f' || e.key === 'F' || e.key === 'l' || e.key === 'L'){ e.preventDefault(); toggleLyric(); return; }
  if(e.key === 't' || e.key === 'T'){
    e.preventDefault();
    if(lyric.isOpen){ state.mode = lyric.cycleMode(); }
    else {
      const order = ['arab', 'arti', 'translit', 'perkata'];
      setMode(order[(order.indexOf(state.mode) + 1) % order.length]);
    }
  }
  if(e.key === 'Escape'){
    if(!dom.hafSheet.hidden){ closeHafalan(); return; }
    if(lyric.isOpen) lyric.hide();
  }
});

/* ------------------------------ hash ------------------------------ */
function writeHash(){
  let h = '';
  if(state.scope === 'page') h = `#p=${state.page}`;
  else if(state.scope === 'juz') h = `#j=${state.juz}`;
  else if(state.scope === 'half') h = `#h=${state.hizb}`;
  else if(state.scope === 'rub') h = `#u=${state.rub}`;
  else h = `#a=${state.surah}:${state.ayah}`;
  history.replaceState(null, '', h);
}
function readHash(){
  const m = location.hash.match(/^#(p|j|h|u|a)=(.+)$/);
  if(!m) return;
  const [, k, val] = m;
  if(k === 'p'){ state.scope = 'page'; state.page = Math.min(TOTAL_PAGES, Math.max(1, Number(val) || 1)); }
  if(k === 'j'){ state.scope = 'juz';  state.juz  = Math.min(TOTAL_JUZ, Math.max(1, Number(val) || 1)); }
  if(k === 'h'){ state.scope = 'half'; state.hizb = Math.min(TOTAL_HIZB, Math.max(1, Number(val) || 1)); }
  if(k === 'u'){ state.scope = 'rub';  state.rub  = Math.min(TOTAL_RUB, Math.max(1, Number(val) || 1)); }
  if(k === 'a'){ const [s, a] = String(val).split(':').map(Number); state.scope = 'ayah'; state.surah = s || 1; state.ayah = a || 1; }
}

/* ------------------------------ init ------------------------------ */
async function init(){
  const qp = new URLSearchParams(location.search);
  if(['arab', 'arti', 'translit', 'perkata'].includes(qp.get('mode'))) state.mode = qp.get('mode');
  if(['ayah', 'page', 'juz', 'half', 'rub'].includes(qp.get('scope'))) state.scope = qp.get('scope');
  if(qp.get('page')) state.page = Math.min(TOTAL_PAGES, Math.max(1, Number(qp.get('page')) || 1));
  if(qp.get('juz'))  state.juz  = Math.min(TOTAL_JUZ, Math.max(1, Number(qp.get('juz')) || 1));
  if(qp.get('half')) state.hizb = Math.min(TOTAL_HIZB, Math.max(1, Number(qp.get('half')) || 1));
  if(qp.get('rub'))  state.rub  = Math.min(TOTAL_RUB, Math.max(1, Number(qp.get('rub')) || 1));

  document.querySelectorAll('[data-scope]').forEach(b => b.classList.toggle('is-active', b.dataset.scope === state.scope));
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('is-active', b.dataset.mode === state.mode));

  // qari
  RECITERS.forEach(r => {
    const o = document.createElement('option');
    o.value = r.id; o.textContent = r.label;
    dom.reciterSelect.append(o);
  });
  dom.reciterSelect.value = state.reciter;
  player.setReciter(state.reciter);

  // volume
  dom.volume.value = String(Math.round(state.volume * 100));
  player.setVolume(state.volume);

  dom.repeatLabel.textContent = '1×';
  dom.btnSpeed.textContent = '1×';
  dom.btnAb.textContent = 'A–B';

  readHash();
  syncUnitControls();

  try{
    state.chapters = await getChapters();
    state.chapters.forEach(c => {
      const o = document.createElement('option');
      o.value = String(c.id);
      o.textContent = `${c.id}. ${c.name}`;
      dom.surahSelect.append(o);
    });
    dom.surahSelect.value = String(state.surah);
  }catch{ toast('Daftar surah gagal dimuat; navigasi per surah dinonaktifkan.'); }

  await loadUnit();

  if(location.hash.includes('lirik')) lyric.show();
  if(qp.get('hafalan')) openHafalan();      // tautan langsung: ?hafalan=1
}

init();

/* PWA: cache shell agar bisa dibuka offline */
if('serviceWorker' in navigator && location.protocol.startsWith('http')){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* opsional */ });
  });
}

/* handle diagnosa/uji */
window.__alkalam = {
  player, state, lyric, setScope, setMode, loadUnit, hafalan,
  hafalanApi: { buildSegments, buildSteps, stepLabel, estimateTotalMs, formatDuration, openHafalan },
};
