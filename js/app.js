/* =========================================================
   js/app.js — state, pemuatan data, kontrol player, keyboard
   ========================================================= */

import {
  getChapters, getByPage, getByJuz, getByHizb, getByRub, getByAyah, getAyahRange, getSurahTimings,
  audioUrlFor, RECITERS, formatTime, TOTAL_PAGES, TOTAL_JUZ, TOTAL_HIZB, TOTAL_RUB,
  TRANSLIT_SCHEMES, translitOf,
} from './api.js';
import { Player } from './player.js';
import { renderQueue, markCurrent, setDuration, renderWordsStrip, markWord } from './render.js';
import { LyricView, labelOf, nextPreset } from './lyric.js';
import { LyricDock } from './lyricdock.js';
import { LyricPanel } from './lyricpanel.js';
import { audioStats, hasAudio, clearAudio, cleanupLegacy } from './audiocache.js';
import { Downloader } from './downloader.js';
import { MushafStage } from './mushaf.js';

const BUILD = '1.5.6';   // tampil di kaki sidebar untuk mendeteksi cache lama
import { buildAgenda, AgendaRunner, AGENDA_SESSIONS, agendaSummary, suggestedSession } from './agenda.js';
import { UlangRunner, ULANG_CHOICES, ulangLabel } from './ulang.js';
import {
  Hafalan, GROUP_OPTIONS, REPEAT_OPTIONS, DEFAULT_GROUP, DEFAULT_REPEAT,
  buildSegments, buildSteps, stepLabel, estimateTotalMs, formatDuration,
} from './hafalan.js';

/* ----------------------------- DOM ----------------------------- */
const $ = s => document.querySelector(s);
const dom = {
  pbTitle: $('#pbTitle'),
  pbSub: $('#pbSub'),
  exitSheet: $('#exitSheet'),
  exitStay: $('#exitStay'),
  exitLeave: $('#exitLeave'),
  surahSelect: $('#surahSelect'),
  unitLabel: $('#unitLabel'),
  unitKind: $('#unitKind'),
  unitSelect: $('#unitSelect'),
  unitSelect2: $('#unitSelect2'),
  unitSelectBtn: $('#unitSelectBtn'),
  unitSelect2Btn: $('#unitSelect2Btn'),
  unitSep: $('#unitSep'),
  unitTotal: $('#unitTotal'),
  modeToggles: $('#modeToggles'),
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
  lyricPanel: $('#lyricPanel'),
  lpBody: $('#lpBody'),
  lpMode: $('#lpMode'),
  lpStyle: $('#lpStyle'),
  lpFull: $('#lpFull'),
  queueBox: $('#queueBox'),
  queueToggle: $('#queueToggle'),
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
  repeatMenu: $('#repeatMenu'),
  repeatCount: $('#repeatCount'),
  btnSettings: $('#btnSettings'),
  settingsSheet: $('#settingsSheet'),
  setClose: $('#setClose'),
  btnSpeed: $('#btnSpeed'),
  btnAb: $('#btnAb'),

  btnHafalan: $('#btnHafalan'),
  hafChip: $('#hafChip'),
  hafSheet: $('#hafalanSheet'),
  hafClose: $('#hafClose'),
  hafLabel: $('#hafLabel'),
  qHaf: $('#qHaf'),
  qhActions: $('#qhActions'),
  qhToggle: $('#qhToggle'),
  qhNext: $('#qhNext'),
  qhStop: $('#qhStop'),
  skinToggles: $('#skinToggles'),
  vinylLabel: $('#vinylLabel'),
  cassetteLabel: $('#cassetteLabel'),
  dlScope: $('#dlScope'),
  mushafStage: $('#mushafStage'),
  mushafSheet: $('#mushafSheet'),
  mushafPage: $('#mushafPage'),
  stageSwitch: $('#stageSwitch'),
  btnHelp: $('#btnHelp'),
  btnHelpSide: $('#btnHelpSide'),
  onboardSheet: $('#onboardSheet'),
  obStep: $('#obStep'),
  obTitle: $('#obTitle'),
  obArt: $('#obArt'),
  obText: $('#obText'),
  obPoints: $('#obPoints'),
  obDots: $('#obDots'),
  obBack: $('#obBack'),
  obNext: $('#obNext'),
  obSkip: $('#obSkip'),
  obClose: $('#obClose'),
  intentSheet: $('#intentSheet'),
  intentClose: $('#intentClose'),
  intentSkip: $('#intentSkip'),
  hafHimbauan: $('#hafHimbauan'),
  hafHimbauanHide: $('#hafHimbauanHide'),
  buildTag: $('#buildTag'),
  methodSwitch: $('#methodSwitch'),
  qAgenda: $('#qAgenda'),
  agStatus: $('#agStatus'),
  agPlan: $('#agPlan'),
  agFill: $('#agFill'),
  agRun: $('#agRun'),
  agFinish: $('#agFinish'),
  agClear: $('#agClear'),
  agendaSheet: $('#agendaSheet'),
  agClose: $('#agClose'),
  agTarget: $('#agTarget'),
  agParams: $('#agParams'),
  agTimes: $('#agTimes'),
  agMeta: $('#agMeta'),
  agSummary: $('#agSummary'),
  agSessions: $('#agSessions'),
  agMake: $('#agMake'),
  agMakeStart: $('#agMakeStart'),
  qUlang: $('#qUlang'),
  ulStatus: $('#ulStatus'),
  ulPlan: $('#ulPlan'),
  ulFill: $('#ulFill'),
  ulRun: $('#ulRun'),
  ulStop: $('#ulStop'),
  ulClear: $('#ulClear'),
  ulangSheet: $('#ulangSheet'),
  ulClose: $('#ulClose'),
  ulTarget: $('#ulTarget'),
  ulParams: $('#ulParams'),
  ulChoices: $('#ulChoices'),
  ulSummary: $('#ulSummary'),
  ulEstimate: $('#ulEstimate'),
  ulMakeStart: $('#ulMakeStart'),
  dlAll: $('#dlAll'),
  dlStats: $('#dlStats'),
  dlBar: $('#dlBar'),
  dlFill: $('#dlFill'),
  dlStatus: $('#dlStatus'),
  qhStatus: $('#qhStatus'),
  qhPlan: $('#qhPlan'),
  qhMeta: $('#qhMeta'),
  btnMenu: $('#btnMenu'),
  sidebar: $('.sidebar'),
  sidebarBackdrop: $('#sidebarBackdrop'),
  translitScheme: $('#translitScheme'),
  dockStyle: $('#dockStyle'),
  lyricStyleBtn: $('#lyricStyleBtn'),
  styleSheet: $('#lyricStyleSheet'),
  lsSize: $('#lsSize'),
  lsBold: $('#lsBold'),
  lsColors: $('#lsColors'),
  lsReset: $('#lsReset'),
  lsClose: $('#lsClose'),
  lsPreview: $('#lsPreview'),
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
  hafStart: $('#hafStart'),
  hafResume: $('#hafResume'),

  dock: $('#lyricDock'),
  dockTitle: $('#dockTitle'),
  dockBody: $('#dockBody'),
  dockMode: $('#dockMode'),
  dockFollow: $('#dockFollow'),
  dockFull: $('#dockFull'),
  dockClose: $('#dockClose'),
};

const lyric = new LyricView({
  overlay: $('#lyricOverlay'),
  label: $('#lyricLabel'),
  prev: $('#lyricPrev'),
  current: $('#lyricCurrent'),
  sub: $('#lyricSub'),
  translit: $('#lyricTranslit'),
  words: $('#lyricWords'),
  next: $('#lyricNext'),
  progress: $('#lyricProgress'),
  modeBtn: $('#lyricMode'),
  closeBtn: $('#lyricClose'),
});

const dock = new LyricDock({
  root: dom.dock,
  title: dom.dockTitle,
  body: dom.dockBody,
  follow: dom.dockFollow,
  modeBtn: dom.dockMode,
  closeBtn: dom.dockClose,
  fullBtn: dom.dockFull,
});

const panel = new LyricPanel({
  root: dom.lyricPanel,
  body: dom.lpBody,
});

const mushaf = new MushafStage({
  container: dom.mushafStage,
  sheet: dom.mushafSheet,
  label: dom.mushafPage,
  getVerses: () => state.verses,
});

function applyStageView(){
  const isMushaf = state.stageView !== 'cover';
  document.body.classList.toggle('stage-mushaf', isMushaf);
  document.body.classList.toggle('stage-cover', !isMushaf);
  if(dom.mushafStage) dom.mushafStage.hidden = !isMushaf;
  if(dom.stageSwitch){
    dom.stageSwitch.querySelectorAll('[data-stage]').forEach(b => {
      const on = (b.dataset.stage === 'mushaf') === isMushaf;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  if(isMushaf && player.current){
    mushaf.showForVerse(player.current, state.scope === 'page' ? state.page : 0);
  }
}

/* pengguna menutup lirik otomatis → jangan munculkan lagi otomatis */
let dockDismissed = false;

/* tombol mode di lirik layar penuh ikut mengubah pilihan global */
lyric.onModesChange = modes => {
  state.modes = {
    arab: !!modes.arab,
    arti: !!modes.arti,
    translit: !!modes.translit,
    perkata: !!modes.perkata,
  };
  persist();
  applyModeButtons();
  dock.setModes(state.modes);
  drawQueue();
  if(player.current) updateNowPlaying(player.current);
};

const player = new Player();

/* ---------------------------- state ---------------------------- */
const saved = (() => {
  try{ return JSON.parse(localStorage.getItem('alkalam:state') || '{}'); }catch{ return {}; }
})();

const state = {
  scope: saved.scope === 'ayah' ? 'range' : (saved.scope || 'page'),
  modes: {
    arab: saved.modes ? saved.modes.arab !== false : true,
    arti: !!(saved.modes && saved.modes.arti),
    translit: !!(saved.modes && saved.modes.translit),
    perkata: !!(saved.modes && saved.modes.perkata),
  },
  page: saved.page || 1,
  juz: saved.juz || 1,
  hizb: saved.hizb || 1,
  rub: saved.rub || 1,
  surah: saved.surah || 1,
  ayah: saved.ayah || 1,
  ayahTo: Math.max(saved.ayahTo || 3, saved.ayah || 1),
  reciter: saved.reciter || 'alafasy',
  translitScheme: saved.translitScheme || 'id',
  lyricStyle: saved.lyricStyle || { scale: 1, bold: false, color: 'default' },
  skin: saved.skin || 'classic',
  stageView: saved.stageView || 'mushaf',
  repeatCount: saved.repeatCount === 'inf' ? 'inf' : (Number(saved.repeatCount) > 1 ? Number(saved.repeatCount) : 1),
  queueOpen: typeof saved.queueOpen === 'boolean' ? saved.queueOpen : false,
  volume: typeof saved.volume === 'number' ? saved.volume : 1,
  verses: [],
  chapters: [],
  loading: false,
};

function persist(){
  const { scope, modes, page, juz, hizb, rub, surah, ayah, ayahTo, reciter, volume, translitScheme, lyricStyle, queueOpen, skin, stageView, repeatCount } = state;
  try{
    localStorage.setItem('alkalam:state', JSON.stringify({
      scope, modes, page, juz, hizb, rub, surah, ayah, ayahTo, reciter, volume, translitScheme, lyricStyle, queueOpen, skin, stageView, repeatCount,
    }));
  }catch{ /* abaikan */ }
}

/* ---------------- timing resmi per surah (QDC/QUL) ----------------
   Satu file audio per surah + segments per kata. Ini yang membuat
   sorotan kata mengikuti waktu asli, bukan perkiraan. */
const TIMED = new Map();
const qdcId = () => (RECITERS.find(r => r.id === state.reciter) || RECITERS[0]).qdc;

async function ensureTimings(surah){
  const id = qdcId();
  const key = `${id}:${surah}`;
  if(TIMED.has(key)) return TIMED.get(key);

  for(let attempt = 0; attempt < 2; attempt++){
    try{
      const t = await getSurahTimings(id, surah);
      if(t && t.verses){
        TIMED.set(key, t);
        return t;
      }
    }catch(err){
      console.warn('timing QDC gagal', surah, 'percobaan', attempt + 1, err);
    }
    await new Promise(r => setTimeout(r, 600));
  }
  return null;                 // tidak di-cache: percobaan berikutnya boleh ulang
}

function ensureTimingsForVerse(v){
  if(!v) return;
  if(player.timings && player.timings.surah === v.surah) return;
  ensureTimings(v.surah).then(t => {
    if(!t) return;
    const same = player.current && player.current.key === v.key;
    player.setTimings(t);
    applyTimingDurations();
    // mulai ulang hanya bila memang sedang diputar — JANGAN mulai playback sendiri
    if(same) player.goToIndex(player.index, player.state === 'playing');   // mulai ulang ayat ini dengan timing asli
  });
}
/* ---------------------- skin tampilan ---------------------- */
const SKINS = [
  { id: 'classic', label: 'Klasik' },
  { id: 'vinyl',   label: 'Vinyl' },
  { id: 'kaset',   label: 'Kaset' },
];

function applySkin(){
  const skin = SKINS.some(s => s.id === state.skin) ? state.skin : 'classic';
  document.body.classList.remove('skin-classic', 'skin-vinyl', 'skin-kaset');
  document.body.classList.add('skin-' + skin);
  if(dom.skinToggles){
    dom.skinToggles.querySelectorAll('[data-skin]').forEach(b => {
      const on = b.dataset.skin === skin;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  paintSkinLabels();
}

function paintSkinLabels(){
  const v = player.current;
  const arabic = v ? (chapterArabic(v.surah) || '') : 'الفاتحة';
  const latin  = v ? chapterName(v.surah) : 'Al-Fatihah';
  if(dom.vinylLabel) dom.vinylLabel.textContent = arabic;
  if(dom.cassetteLabel) dom.cassetteLabel.textContent = latin;
}

/* ---------------------- unduhan audio offline ---------------------- */
const dl = new Downloader({ onUpdate: (snap, finished) => paintDownload(snap, finished) });

/* ---------------------- metode 2: agenda 3 waktu ---------------------- */
// ayat untuk porsi hari ini: halaman berjalan atau rentang pilihan
async function resolveAgendaVerses(plan){
  const t = plan.target || {};
  if(t.kind === 'range') return await getAyahRange(t.surah, t.ayah, t.ayahTo, 100);
  return await getByPage(plan.todayPage || plan.page || 1);
}
const agenda = new AgendaRunner(player, { onChange: snap => renderAgenda(snap), resolve: resolveAgendaVerses });

const ulang = new UlangRunner(player, { onChange: snap => renderUlang(snap) });

function renderUlang(snap){
  if(!dom.qUlang) return;
  const on = !!(snap && snap.hasPlan);
  dom.qUlang.hidden = !on;
  document.body.classList.toggle('ulang-on', on);
  if(!on) return;
  if(dom.qHaf) dom.qHaf.hidden = true;
  if(dom.qAgenda) dom.qAgenda.hidden = true;

  dom.ulStatus.textContent = snap.finished ? 'selesai' : snap.running ? 'berjalan' : (snap.passes > 0 ? 'dijeda' : 'siap');
  const rentang = snap.fromKey === snap.toKey ? snap.fromKey : snap.fromKey + '–' + snap.toKey;
  dom.ulPlan.textContent = snap.count + ' ayat (' + rentang + ') · putaran ' + snap.passes + '/' + (snap.times === 'inf' ? '∞' : snap.times);
  dom.ulFill.style.width = snap.times === 'inf'
    ? (snap.running ? '100%' : '0%')
    : Math.min(100, snap.times ? (snap.passes / snap.times) * 100 : 0) + '%';
  dom.ulRun.textContent = snap.running ? 'Jeda' : snap.finished ? 'Mulai lagi' : (snap.passes > 0 ? 'Lanjutkan' : 'Mulai');
  dom.ulStop.disabled = !snap.running && snap.passes === 0;
}

function fillUlangChoices(){
  if(!dom.ulChoices || dom.ulChoices.children.length) return;
  ULANG_CHOICES.forEach(n => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ul-choice' + (n === 5 ? ' is-active' : '');
    b.dataset.times = n === Infinity ? 'inf' : String(n);
    b.textContent = n === Infinity ? '∞' : String(n);
    b.title = n === Infinity ? 'Tak hingga — ulang terus sampai dihentikan' : 'Ulang ' + n + ' kali';
    dom.ulChoices.append(b);
  });
}

function readUlangTimes(){
  const b = dom.ulChoices ? dom.ulChoices.querySelector('.is-active') : null;
  const v = b ? b.dataset.times : '5';
  return v === 'inf' ? Infinity : Number(v);
}

function paintUlangPreview(){
  if(!dom.ulSummary) return;
  const n = readUlangTimes();
  const count = (state.verses || []).length;
  dom.ulSummary.textContent = count + ' ayat · diulang ' + ulangLabel(n);
  if(Number.isFinite(n)){
    let ms = 0;
    (state.verses || []).forEach(v => { ms += (durationOf(v.key) || 8.5) * 1000; });
    dom.ulEstimate.textContent = '≈ ' + formatDuration(ms * n);
  }else{
    dom.ulEstimate.textContent = 'sampai dihentikan';
  }
}

function openUlangSheet(){
  if(hafalan.active){ toast('Selesaikan hafalan Kitab 20× dulu.'); return; }
  if(agenda.running){ toast('Sesi agenda sedang berjalan — jeda atau selesaikan dulu.'); return; }
  fillUlangChoices();
  const cur = ulang.hasPlan ? (ulang.times === Infinity ? 'inf' : String(ulang.times)) : '5';
  dom.ulChoices.querySelectorAll('.ul-choice').forEach(b => b.classList.toggle('is-active', b.dataset.times === cur));
  refreshUlangSheet();
  syncScopeChips();
  renderHafParams();
  dom.ulangSheet.hidden = false;
  switchMethodUI('ulang');
}

function refreshUlangSheet(){
  if(!dom.ulChoices) return;
  dom.ulTarget.textContent = scopeLabel() + ' · ' + (state.verses || []).length + ' ayat';
  paintUlangPreview();
}

function closeUlangSheet(){ dom.ulangSheet.hidden = true; }



/* ---------------- combo: input angka + dropdown daftar ---------------- */
let comboFor = null;
function comboMenuOpen(){
  const m = document.getElementById('comboMenu');
  return !!(m && !m.hidden);
}
function closeComboMenu(){
  const menu = document.getElementById('comboMenu');
  if(menu){ menu.hidden = true; menu.textContent = ''; }
  comboFor = null;
}
function openComboMenu(input, btn){
  const menu = document.getElementById('comboMenu');
  if(!menu || !input) return;
  if(comboFor === input && !menu.hidden){ closeComboMenu(); return; }
  const max = Math.max(1, Math.floor(Number(input.max) || 1));
  const cur = Number(input.value);
  comboFor = input;
  menu.textContent = '';
  for(let i = 1; i <= max; i++){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'combo-opt' + (i === cur ? ' is-active' : '');
    b.textContent = input._comboLabel ? input._comboLabel(i) : String(i);
    b.addEventListener('click', () => {
      input.value = String(i);
      input.dispatchEvent(new Event('change', { bubbles: true }));
      closeComboMenu();
    });
    menu.append(b);
  }
  menu.hidden = false;
  const r = btn.getBoundingClientRect();
  const mw = Math.min(200, Math.max(96, menu.scrollWidth + 2));
  menu.style.width = mw + 'px';
  const left = Math.min(window.innerWidth - mw - 8, Math.max(8, r.left));
  const mh = Math.min(260, menu.scrollHeight);
  let top = r.bottom + 4;
  if(top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';
  const act = menu.querySelector('.combo-opt.is-active');
  if(act) act.scrollIntoView({ block: 'center' });
}
document.addEventListener('click', e => {
  const btn = e.target.closest('.combo-btn');
  if(btn){
    const inp = btn._comboInput || (btn.dataset.for ? document.getElementById(btn.dataset.for) : null);
    if(inp){ e.preventDefault(); e.stopPropagation(); openComboMenu(inp, btn); }
    return;
  }
  const menu = document.getElementById('comboMenu');
  if(menu && !menu.hidden && !e.target.closest('#comboMenu')) closeComboMenu();
});
window.addEventListener('resize', () => closeComboMenu());

/* ================= pintu masuk "Mulai dari mana?" ================= */
const INTENT_KEY = 'alkalam:intentShown';
const HIMBAUAN_KEY = 'alkalam:himbauan:off';

function maybeFirstOnboard(){
  try{
    if(!localStorage.getItem(ONBOARD_KEY) && !new URLSearchParams(location.search).get('nool')){
      setTimeout(() => openOnboard(0), 600);
    }
  }catch{}
}

function openIntent(){
  if(!dom.intentSheet) return;
  dom.intentSheet.hidden = false;
}
function closeIntent(intent){
  if(dom.intentSheet) dom.intentSheet.hidden = true;
  if(intent === 'murajaah'){
    state.stageView = 'mushaf'; persist(); applyStageView();
    toast('Murajaah — pilih halaman, lalu tekan Putar bila ingin didampingi audio.', 4600);
  }else if(intent === 'menyimak'){
    state.stageView = 'cover'; persist(); applyStageView();
    toast('Menyimak — tekan Putar untuk mulai mendengarkan.', 4600);
  }else if(intent === 'hafalan'){
    state.stageView = 'mushaf'; persist(); applyStageView();
    try{ if(localStorage.getItem(ONBOARD_KEY)) openHafalan(); }catch{}
  }
  maybeFirstOnboard();
}
if(dom.intentSheet){
  dom.intentSheet.addEventListener('click', e => {
    const b = e.target.closest('[data-intent]');
    if(b){ closeIntent(b.dataset.intent); return; }
  });
  if(dom.intentClose) dom.intentClose.addEventListener('click', () => closeIntent(null));
  if(dom.intentSkip) dom.intentSkip.addEventListener('click', () => closeIntent(null));
}

/* ================= himbauan 3 waktu (di panel Kitab 20x) ================= */
function hideHimbauan(){
  if(dom.hafHimbauan) dom.hafHimbauan.hidden = true;
  try{ localStorage.setItem(HIMBAUAN_KEY, '1'); }catch{}
}
if(dom.hafHimbauanHide) dom.hafHimbauanHide.addEventListener('click', hideHimbauan);
if(dom.hafHimbauan) dom.hafHimbauan.hidden = !!localStorage.getItem(HIMBAUAN_KEY);

const fmtClock = sec => {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function renderAgenda(snap){
  if(!dom.qAgenda) return;
  const on = !!(snap && snap.hasPlan) && !hafalan.active;
  dom.qAgenda.hidden = !on;
  document.body.classList.toggle('agenda-on', on);
  if(!on) return;
  if(dom.qHaf) dom.qHaf.hidden = true;

  const done = snap.done || [];
  const total = snap.total || 3;
  dom.agStatus.textContent = snap.running ? 'berjalan' : (snap.finished ? 'selesai hari ini' : done.length + '/' + total + ' ✓');
  dom.agFill.style.width = Math.round((done.length / total) * 100) + '%';

  const t = snap.target || {};
  const tgt = t.kind === 'range'
    ? `${chapterName(t.surah)} ayat ${t.ayah}${t.ayah === t.ayahTo ? '' : '–' + t.ayahTo}`
    : `Halaman ${t.page || '—'}`;

  dom.agPlan.textContent = AGENDA_SESSIONS.map(x => (done.includes(x.id) ? '✓ ' : '○ ') + x.label).join(' · ');

  const s = snap.session;
  if(snap.finished){
    const next = t.kind === 'page' ? 'Halaman ' + Math.min(TOTAL_PAGES, (t.page || 1) + 1) : 'porsi yang sama';
    dom.agMeta.textContent = `${tgt} · ${snap.count} ayat — selesai hari ini. Besok: ${next}.`;
  }else if(s){
    dom.agMeta.textContent = `${tgt} · ${snap.count} ayat — sesi ${s.label} ${s.time} · ${s.hint}`;
  }else{
    dom.agMeta.textContent = `${tgt} · ${snap.count} ayat`;
  }
  if(snap.streak > 1) dom.agMeta.textContent += ` · ${snap.streak} hari beruntun`;

  dom.agRun.textContent = snap.running ? 'Jeda' : snap.finished ? 'Selesai' : (snap.hasProgress ? 'Lanjutkan' : (done.length ? 'Sesi berikutnya' : 'Mulai sesi'));
  dom.agRun.disabled = snap.finished;
  dom.agFinish.disabled = snap.finished || (!snap.running && !snap.hasProgress);
}

function agendaTargetFromState(){
  if(state.scope === 'range'){
    const total = surahVerseCount(state.surah);
    const a = Math.max(1, Math.min(total, state.ayah || 1));
    const b = Math.max(a, Math.min(total, state.ayahTo || a));
    return { kind: 'range', surah: state.surah, ayah: a, ayahTo: b };
  }
  return { kind: 'page', page: Math.min(TOTAL_PAGES, Math.max(1, state.page || 1)) };
}

function agendaTargetLabel(t){
  if(!t) return '—';
  if(t.kind === 'range'){
    const name = chapterName(t.surah);
    return t.ayah === t.ayahTo ? `${name} ayat ${t.ayah}` : `${name} ayat ${t.ayah}–${t.ayahTo}`;
  }
  return `Halaman ${t.page || 1}`;
}

function agendaRangeMs(){
  return (state.verses || []).reduce((sum, v) => sum + ((durationOf(v.key) || 8.5) * 1000), 0);
}

/* pratinjau agenda dari pilihan yang sedang aktif (Per halaman / Pilih ayat & surat) */
function paintAgendaPreview(){
  const verses = state.verses || [];
  const plan = buildAgenda({ target: agendaTargetFromState(), verses, rangeMs: agendaRangeMs() });
  dom.agTarget.textContent = agendaTargetLabel(plan.target) + ' · ' + verses.length + ' ayat — porsi hari ini';
  dom.agSummary.textContent = agendaSummary(plan);
  if(dom.agSessions){
    dom.agSessions.textContent = '';
    AGENDA_SESSIONS.forEach((s, i) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = `${i + 1}. ${s.label}`;
      const ket = document.createElement('span');
      ket.textContent = `${s.time} · ${s.hint} · 1 putaran`;
      li.append(b, ket);
      dom.agSessions.append(li);
    });
  }
  if(dom.agTimes){
    dom.agTimes.textContent = '';
    const nowId = suggestedSession();
    AGENDA_SESSIONS.forEach(s => {
      const d = document.createElement('div');
      d.className = 'ag-time' + (s.id === nowId ? ' is-now' : '');
      const b = document.createElement('b'); b.textContent = s.time;
      const l = document.createElement('span'); l.textContent = s.label;
      const h = document.createElement('small'); h.textContent = s.id === nowId ? 'sekarang' : s.hint;
      d.append(b, l, h);
      dom.agTimes.append(d);
    });
  }
  return plan;
}

function focusAgendaCard(){
  if(!dom.qAgenda) return;
  dom.qAgenda.classList.add('is-flash');
  setTimeout(() => dom.qAgenda.classList.remove('is-flash'), 1600);
  const col = dom.qAgenda.closest('.right-col') || dom.qAgenda.parentElement;
  if(col && col.scrollHeight > col.clientHeight + 4){
    col.scrollTop = Math.max(0, dom.qAgenda.offsetTop - 12);
  }
}

function openAgendaSheet(){
  if(hafalan.active){ toast('Selesaikan hafalan Kitab 20× dulu.'); return; }
  if(ulang.running){ toast('Sesi ulangi sedang berjalan — jeda atau hentikan dulu.'); return; }

  // Agenda 3 waktu hanya memakai porsi kecil: Per halaman atau Pilih ayat & surat.
  switchMethodUI('agenda');
  syncScopeChips();
  renderHafParams();
  if(state.scope !== 'page' && state.scope !== 'range'){
    state.page = Math.min(TOTAL_PAGES, Math.max(1, (player.current && player.current.page) || state.page || 1));
    const pending = applyScope('page');
    if(pending && pending.then) pending.then(() => { if(!dom.agendaSheet.hidden) paintAgendaPreview(); });
  }else{
    paintAgendaPreview();
  }
  dom.agendaSheet.hidden = false;
}

function closeAgendaSheet(){
  dom.agendaSheet.hidden = true;
  switchMethodUI(agenda.plan ? 'agenda' : 'kitab');
}

function switchMethodUI(id){
  if(!dom.methodSwitch) return;
  dom.methodSwitch.querySelectorAll('[data-method]').forEach(b => {
    const on = b.dataset.method === id;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  // Semua pilihan sidebar selalu tampil (Per juz / Setengah juz / Per rubu' untuk
  // mendengar & murajaah). Chip di panel metode tetap Per halaman / Pilih ayat & surat.
  document.querySelectorAll('.lib-item[data-scope]').forEach(b => { if(b.hidden) b.hidden = false; });
}

function makeAgendaFromSheet(startNow){
  if(hafalan.active){ toast('Selesaikan hafalan Kitab 20× dulu.'); return; }
  if(agenda.running){ toast('Sesi agenda sedang berjalan — jeda dulu.'); return; }
  if(ulang.running){ toast('Sesi ulangi sedang berjalan — jeda atau hentikan dulu.'); return; }
  const verses = state.verses || [];
  if(!verses.length){ toast('Cakupan belum siap.'); return; }
  if(ulang.hasPlan) ulang.clear();
  const target = agendaTargetFromState();
  const samePlan = agenda.hasPlan
    && JSON.stringify(agenda.plan.target || null) === JSON.stringify(target);
  if(!samePlan){
    if(agenda.hasPlan) agenda.clear();
    const plan = buildAgenda({ target, verses, rangeMs: agendaRangeMs() });
    agenda.setPlan(plan);
  }
  closeAgendaSheet();
  Promise.resolve(agenda.ensureVerses()).then(() => {
    if(startNow && !agenda.finished) agenda.start();
    focusAgendaCard();
    const ses = agenda.session;
    if(agenda.finished){
      toast('Agenda hari ini sudah selesai — besok lanjut porsi berikutnya.', 4500);
    }else if(startNow){
      toast('Agenda ' + (samePlan ? 'dilanjutkan' : 'aktif') + ' — sesi ' + (ses ? ses.label : '') + ' dimulai. Cukup ikuti.', 5200);
    }else{
      toast('Agenda ' + (samePlan ? 'dilanjutkan' : 'aktif') + '. Buka panel Agenda 3 waktu untuk kontrol sesi.', 5200);
    }
  });
}

function scopeAudioUrls(){
  return (state.verses || []).map(v => audioUrlFor(v, state.reciter));
}

/* cakupan kecil diunduh seluruhnya; juz & per ayat mengandalkan streaming */
function autoDownloadScope(){
  const auto = ['page', 'half', 'rub', 'range'];
  if(!auto.includes(state.scope)) return;
  const urls = scopeAudioUrls();
  if(urls.length) dl.enqueue(urls, { label: scopeLabel() });
}

function fmtMb(bytes){
  if(!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return mb >= 1024 ? (mb / 1024).toFixed(2) + ' GB' : mb.toFixed(1) + ' MB';
}

let lastDlPaint = 0;
async function paintDownload(snap, finished){
  if(!dom.dlStats) return;
  const now = Date.now();
  if(!finished && now - lastDlPaint < 1200) return;   // jangan baca cache tiap berkas
  lastDlPaint = now;
  const st = await audioStats();
  dom.dlStats.textContent = st.count + ' ayat · ' + fmtMb(st.bytes);

  if(snap && snap.total > 0 && (snap.running || snap.done < snap.total)){
    dom.dlBar.hidden = false;
    dom.dlStatus.hidden = false;
    const pct = snap.total ? Math.round((snap.done / snap.total) * 100) : 0;
    dom.dlFill.style.width = pct + '%';
    dom.dlStatus.textContent = (snap.running ? 'Mengunduh ' : 'Siap ') +
      snap.done + '/' + snap.total + ' — ' + snap.label +
      (snap.failed ? ' · ' + snap.failed + ' gagal' : '');
  }else if(finished){
    dom.dlBar.hidden = true;
    dom.dlStatus.hidden = false;
    dom.dlStatus.textContent = snap.cancelled
      ? 'Unduhan dibatalkan (' + snap.done + ' tersimpan).'
      : 'Unduhan selesai: ' + snap.done + ' ayat.';
    setTimeout(() => { dom.dlStatus.hidden = true; }, 5000);
  }else{
    dom.dlBar.hidden = true;
    dom.dlStatus.hidden = true;
  }
}

/* ---------------------- metode hafalan ---------------------- */
const hafalan = new Hafalan(player, {
  verses: state.verses,
  onUpdate: snap => renderHafalan(snap),
  onFinish: () => toast('Sesi selesai. Alangkah baiknya diulang nanti — 3 kali sehari: Subuh, Ashar, Malam.', 6000),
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
const chapterArabic = id => chapterOf(id)?.arabic || '';
const surahVerseCount = id => chapterOf(id)?.verses || 286;
const reciterLabel = () => (RECITERS.find(r => r.id === state.reciter) || RECITERS[0]).label;

/* 60 hizb -> 30 juz x 2 paruh: 1A, 1B, 2A, 2B, ... */
function halfName(hizb){
  const n = Math.max(1, Number(hizb) || 1);
  const jz = Math.ceil(n / 2);
  const part = n % 2 === 1 ? 'A' : 'B';
  return `${jz}${part}`;
}
const halfPartText = hizb => (Number(hizb) % 2 === 1 ? 'paruh pertama' : 'paruh kedua');
const halfJuzOf = hizb => Math.ceil((Number(hizb) || 1) / 2);

/* 240 rubu' = 30 juz x 8 rubu': ditampilkan per juz, mis. 1.1 … 30.8 */
const rubJuzOf = rub => Math.ceil((Number(rub) || 1) / 8);
const rubPartOf = rub => ((Math.max(1, Number(rub) || 1) - 1) % 8) + 1;
const rubName = rub => `${rubJuzOf(rub)}.${rubPartOf(rub)}`;

function scopeLabel(){
  switch(state.scope){
    case 'page': return `Halaman ${state.page} / ${TOTAL_PAGES}`;
    case 'juz' : return `Juz ${state.juz} / ${TOTAL_JUZ}`;
    case 'half':
      return `Juz ${halfName(state.hizb)} — ${halfPartText(state.hizb)} dari Juz ${halfJuzOf(state.hizb)}`;
    case 'rub' : return `Juz ${rubJuzOf(state.rub)} · Rubu' ${rubPartOf(state.rub)}/8 — ${state.rub}/${TOTAL_RUB}`;
    case 'range': return `${chapterName(state.surah)} ayat ${state.ayah}–${state.ayahTo}`;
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
  range: { kind: 'Ayat',   prev: 'Ayat sebelumnya',    next: 'Ayat berikutnya' },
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
  const isRange = state.scope === 'range';
  const sig = `${state.scope}|${total}`;

  if(sig !== unitSig){
    unitSig = sig;
    dom.unitKind.textContent = isRange ? 'Dari ayat' : text.kind;
    dom.unitTotal.hidden = isRange;
    dom.unitSep.hidden = !isRange;
    dom.unitSelect2.hidden = !isRange;
    if(dom.unitSelect2Btn) dom.unitSelect2Btn.hidden = !isRange;

    dom.unitSelect.min = '1';
    dom.unitSelect.max = String(total);
    dom.unitSelect.setAttribute('aria-label', isRange ? 'Dari ayat — ketik nomor' : text.kind + ' — ketik nomor');
    dom.unitSelect.title = (isRange ? 'Dari ayat' : text.kind) + ' — ketik nomor (1–' + total + ')';
    dom.unitSelect2.min = '1';
    dom.unitSelect2.max = String(total);
    dom.unitSelect2.title = 'Sampai ayat — ketik nomor (1–' + total + ')';
    dom.unitSelect._comboLabel = (state.scope === 'rub')
      ? (i => 'Juz ' + rubJuzOf(i) + " · Rubu' " + rubPartOf(i) + '/8')
      : null;
  }

  dom.unitSelect.value = String(value);
  if(isRange){
    const to = Math.min(total, Math.max(value, Number(state.ayahTo) || value));
    dom.unitSelect2.value = String(to);
    dom.unitTotal.textContent = '';
  }else{
    dom.unitTotal.textContent = (state.scope === 'rub')
      ? `Juz ${rubJuzOf(value)} · Rubu' ${rubPartOf(value)}/8 — dari ${total}`
      : `dari ${total}`;
  }

  // tombol sebelumnya/berikutnya hanya untuk cakupan bernomor tunggal
  dom.btnPrevUnit.hidden = isRange;
  dom.btnNextUnit.hidden = isRange;

  dom.prevLabel.textContent = text.prev;
  dom.nextLabel.textContent = text.next;
  dom.btnPrevUnit.title = `${text.prev} (←)`;
  dom.btnNextUnit.title = `${text.next} (→)`;
  if(isRange){
    dom.unitLabel.textContent = `Ayat ${value} – ${Math.min(total, Math.max(value, state.ayahTo || value))} / ${total}`;
  }else if(state.scope === 'half'){
    dom.unitLabel.textContent = `Juz ${halfName(value)} · ${halfPartText(value)} — ${value}/${total}`;
  }else if(state.scope === 'rub'){
    dom.unitLabel.textContent = `Juz ${rubJuzOf(value)} · Rubu' ${rubPartOf(value)}/8 — ${value}/${total}`;
  }else{
    dom.unitLabel.textContent = `${text.kind} ${value} / ${total}`;
  }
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
/* isi durasi dari timing resmi (bila sudah dimuat) tanpa menunggu metadata */
function applyTimingDurations(){
  if(!player.timings || !dom.queueList) return;
  (state.verses || []).forEach(v => {
    const t = player.timings.verses[v.key];
    if(t && t.to > t.from) setDuration(dom.queueList, v.key, Math.round((t.to - t.from) / 1000));
  });
}

/* durasi trek: pakai timing resmi bila ada, lalu cache metadata audio */
const durationOf = key => {
  const own = cachedDuration(key);              // durasi berkas per ayat (utama)
  if(own) return own;
  const t = player.timings && player.timings.verses ? player.timings.verses[key] : null;
  if(t && t.to > t.from) return Math.round((t.to - t.from) / 1000);
  return null;
};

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
        if(dom.queueList) setDuration(dom.queueList, key, sec);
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
  if(!dom.queueList) return;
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
  if(dom.queueList) dom.queueList.innerHTML = '<div class="queue-empty">Memuat ayat…</div>';

  try{
    let verses = [];
    if(state.scope === 'page')      verses = await getByPage(state.page);
    else if(state.scope === 'juz')  verses = await getByJuz(state.juz);
    else if(state.scope === 'half') verses = await getByHizb(state.hizb);
    else if(state.scope === 'rub')  verses = await getByRub(state.rub);
    else if(state.scope === 'range') verses = await getAyahRange(state.surah, state.ayah, state.ayahTo, 100);
    else                            verses = await getAyahRange(state.surah, state.ayah, Math.min(state.ayah + 19, surahVerseCount(state.surah)));

    if(token !== loadToken) return;

    if(!verses.length){
      if(dom.queueList) dom.queueList.innerHTML = '<div class="queue-empty">Tidak ada ayat pada cakupan ini.</div>';
      return;
    }

    state.verses = verses;
    if(hafalan.active) hafalan.stop();      // program lama tidak berlaku untuk cakupan baru
    hafalan.verses = verses;
    hafalan.step = 0;
    hafalan.listens = 0;
    // cakupan/ayat berganti -> langkah hafalan disusun ulang SEBELUM render (syncHafTarget)
    hafalan.configure({
      group: hafalan.group || DEFAULT_GROUP,
      repeat: hafalan.repeat || DEFAULT_REPEAT,
    });
    syncHafTarget();
    let startIndex = 0;
    if(startKey){
      const i = verses.findIndex(v => v.key === startKey);
      if(i >= 0) startIndex = i;
    }else if(state.scope === 'ayah' || state.scope === 'range'){
      const i = verses.findIndex(v => v.surah === state.surah && v.ayah === state.ayah);
      if(i >= 0) startIndex = i;
    }

    drawQueue();
    player.load(verses, startIndex, { autoplay });
    scopePasses = 0;
    applyScopeRepeatSetting();
    updateNowPlaying(verses[startIndex] || verses[0]);
    onVerseChange(verses[startIndex] || verses[0]);
    dock.update(state.verses, player.current ? player.current.key : null);
    panel.update(state.verses, player.current ? player.current.key : null);
    // lirik kini tampil permanen di panel kanan; dock melayang hanya atas permintaan
    if(!dom.hafSheet.hidden){ renderHafParams(); hafRefreshPreview(); hafCheckResume(); }
    writeHash();
    if(dom.agendaSheet && !dom.agendaSheet.hidden){ renderScopeFields(dom.agParams); paintAgendaPreview(); }
    if(dom.ulangSheet && !dom.ulangSheet.hidden){ renderScopeFields(dom.ulParams); refreshUlangSheet(); }
  }catch(err){
    if(token !== loadToken) return;
    if(!(err && err.name === 'AbortError')) console.error(err);
    if(dom.queueList) dom.queueList.innerHTML = `<div class="queue-empty">Gagal memuat: ${String(err.message || err)}</div>`;
    toast('Gagal memuat data Qur\'an. Periksa koneksi lalu coba lagi.');
  }finally{
    if(token === loadToken) state.loading = false;
  }
}

function drawQueue(){
  // unduhan otomatis & label tidak bergantung pada daftar antrean (sudah dihapus)
  autoDownloadScope();
  paintDownload(dl.snapshot(), false);
  dom.unitLabel.textContent = scopeLabel();
  if(!dom.queueList) return;
  renderQueue(dom.queueList, state.verses, {
    modes: state.modes,
    translitScheme: state.translitScheme,
    currentKey: player.current?.key,
    durationOf,
    onPick: v => guardedSwitch(() => { player.goToKey(v.key); player.play(); }),
  });
  applyTimingDurations();
  watchDurations();
  if(dom.queueMeta) dom.queueMeta.textContent = `${state.verses.length} ayat · ${scopeLabel()}`;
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
  if(dom.pbTitle) dom.pbTitle.textContent = `${name} · Ayat ${v.ayah}`;
  paintSkinLabels();
  if(dom.pbSub) dom.pbSub.textContent = dom.nowSub.textContent;

  dom.cover.style.setProperty('--hue', String(100 + ((v.surah * 37) % 120)));
  dom.coverArabic.textContent = ch?.arabic || '';
  dom.coverNum.textContent = `${v.surah}:${v.ayah}`;
  dom.coverCaption.textContent = `${name}${v.juz ? ` · Juz ${v.juz}` : ''}`;

  if(state.modes.perkata){
    dom.wordsStrip.hidden = false;
    renderWordsStrip(dom.wordsStrip, v, player.activeWordIndex());
  }else{
    dom.wordsStrip.hidden = true;
    dom.wordsStrip.textContent = '';
  }
  if(dom.queueMeta) dom.queueMeta.textContent = `${state.verses.length} ayat · ${scopeLabel()}`;
  syncUnitControls();
}

/* ---------------------- panel metode hafalan ---------------------- */
/* Panel hafalan dan antrean memakai SATU sumber: state.verses.
   Mengubah cakupan di panel = mengubah cakupan beranda, dan sebaliknya. */

/* Ayat yang menjadi target hafalan: pada mode "per ayat" hanya ayat aktif,
   pada cakupan lain seluruh ayat yang dimuat. */
function hafalTargetVerses(){
  const all = state.verses || [];
  if(!all.length) return all;
  if(state.scope !== 'ayah') return all;

  const byState = all.find(v => v.surah === state.surah && v.ayah === state.ayah);
  if(byState) return [byState];
  const byPlayer = player.current && all.find(v => v.key === player.current.key);
  return [byPlayer || all[0]];
}

/* samakan target + susun ulang langkah bila target berubah */
function syncHafTarget(){
  const target = hafalTargetVerses();
  if(!target.length) return;
  const a = hafalan.verses || [];
  const same = a.length === target.length
    && a.length > 0
    && a[0].key === target[0].key
    && a[a.length - 1].key === target[target.length - 1].key;

  if(!same){
    hafalan.verses = target;
    hafalan.step = 0;
    hafalan.listens = 0;
    hafalan.configure({
      group: hafalan.group || DEFAULT_GROUP,
      repeat: hafalan.repeat || DEFAULT_REPEAT,
    });
  }else if(!hafalan.steps.length){
    hafalan.configure({
      group: hafalan.group || DEFAULT_GROUP,
      repeat: hafalan.repeat || DEFAULT_REPEAT,
    });
  }
  renderQueueHaf();
}

function hafBuild(){
  const segments = buildSegments(hafalTargetVerses());
  const group = Number(dom.hafGroup.value) || DEFAULT_GROUP;
  const repeat = Number(dom.hafRepeat.value) || DEFAULT_REPEAT;
  return { segments, steps: buildSteps(segments, group, repeat) };
}

function hafDescribe(){
  const v = hafalTargetVerses();
  if(!v.length){ dom.hafTarget.textContent = 'Belum ada ayat yang dimuat.'; return; }
  const first = v[0], last = v[v.length - 1];
  const range = first.key === last.key ? first.key : `${first.key} – ${last.key}`;
  dom.hafTarget.textContent = `${scopeLabel()} · ${v.length} ayat (${range})`;
}

/* Kontrol target di panel = kontrol yang sama dengan beranda (bound ke state). */
function syncScopeChips(){
  document.querySelectorAll('[data-hscope]').forEach(b =>
    b.classList.toggle('is-active', b.dataset.hscope === state.scope));
}

function renderScopeFields(box){
  if(!box) return;
  box.textContent = '';

  const mkField = (label, node) => {
    const w = document.createElement('label');
    w.className = 'haf-field';
    w.textContent = label;
    w.append(node);
    return w;
  };
  const mkNum = (max, value, onPick) => {
    const wrap = document.createElement('span');
    wrap.className = 'num-typed';
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'select num-input';
    inp.min = '1';
    inp.max = String(max);
    inp.step = '1';
    inp.inputMode = 'numeric';
    inp.autocomplete = 'off';
    inp.value = String(Math.min(max, Math.max(1, Number(value) || 1)));
    inp.setAttribute('aria-label', 'Nomor 1 sampai ' + max + ' — bisa diketik');
    inp.title = 'Ketik nomor (1–' + max + ') atau pakai panah ↑↓';
    if(state.scope === 'rub'){
      inp._comboLabel = i => 'Juz ' + rubJuzOf(i) + " · Rubu' " + rubPartOf(i) + '/8';
      inp.title = 'Ketik nomor rubu\' 1–' + max + ' (Juz.Rubu) atau pilih dari daftar';
    }
    const commit = () => {
      const raw = Number(inp.value);
      if(!Number.isFinite(raw) || raw < 1){
        inp.value = String(Math.min(max, Math.max(1, Number(value) || 1)));
        return;
      }
      const v = Math.min(max, Math.max(1, Math.floor(raw)));
      inp.value = String(v);
      if(v !== Number(value)) onPick(v);
    };
    inp.addEventListener('change', commit);
    inp.addEventListener('keydown', e => {
      if(e.key === 'Enter'){ e.preventDefault(); commit(); inp.blur(); }
    });
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'combo-btn';
    btn.title = 'Pilih dari daftar (1–' + max + ')';
    btn.setAttribute('aria-label', 'Buka daftar pilihan 1 sampai ' + max);
    btn.textContent = '▾';
    btn._comboInput = inp;
    const hint = document.createElement('small');
    hint.className = 'num-hint';
    hint.textContent = '1–' + max + ' · bisa diketik / dipilih';
    wrap.append(inp, btn, hint);
    return wrap;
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

  const apply = () => { persist(); syncUnitControls(); loadUnit(); };
  const count = surahVerseCount(state.surah);

  if(state.scope === 'ayah'){
    box.append(mkField('Surah', mkSurah(state.surah, v => {
      state.surah = v; state.ayah = 1; renderHafParams(); apply();
    })));
    box.append(mkField('Mulai ayat', mkNum(count, state.ayah, v => {
      state.ayah = v; apply();
    })));
  }else if(state.scope === 'range'){
    box.append(mkField('Surah', mkSurah(state.surah, v => {
      state.surah = v;
      state.ayah = 1;
      state.ayahTo = Math.min(3, surahVerseCount(v));
      renderHafParams(); apply();
    })));
    box.append(mkField('Dari ayat', mkNum(count, state.ayah, v => {
      state.ayah = v;
      if(state.ayahTo < v) state.ayahTo = v;
      renderHafParams(); apply();
    })));
    box.append(mkField('Sampai ayat', mkNum(count, state.ayahTo, v => {
      state.ayahTo = Math.max(v, state.ayah);
      renderHafParams(); apply();
    })));
  }else if(state.scope === 'page'){
    box.append(mkField('Halaman', mkNum(TOTAL_PAGES, state.page, v => { state.page = v; apply(); })));
  }else if(state.scope === 'juz'){
    box.append(mkField('Juz', mkNum(TOTAL_JUZ, state.juz, v => { state.juz = v; apply(); })));
  }else if(state.scope === 'half'){
    box.append(mkField('Setengah juz', mkNum(TOTAL_HIZB, state.hizb, v => { state.hizb = v; apply(); })));
  }else if(state.scope === 'rub'){
    box.append(mkField("Rubu'", mkNum(TOTAL_RUB, state.rub, v => { state.rub = v; apply(); })));
  }
}

/* semua kotak field cakupan (Kitab 20x, Agenda 3 waktu, Ulangi bebas) memakai isian yang sama */
function renderHafParams(){
  syncScopeChips();
  renderScopeFields(dom.hafParams);
  renderScopeFields(dom.agParams);
  renderScopeFields(dom.ulParams);
}

function hafRefreshPreview(){
  const verses = hafalTargetVerses();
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
  hafDescribe();
}

function hafCheckResume(){
  hafalan.verses = hafalTargetVerses();
  const saved2 = Hafalan.loadSaved();
  const ok = !!(saved2 && state.verses.length && hafalan.signature() === saved2.sig);
  dom.hafResume.hidden = !ok;
  if(ok){
    dom.hafResume.textContent = `Lanjutkan sesi (langkah ${(saved2.step ?? 0) + 1}, putaran ${saved2.listens ?? 0}/${saved2.repeat ?? DEFAULT_REPEAT})`;
  }
}

/* info perulangan + estimasi waktu, tampil di atas antrean */
function renderQueueHaf(){
  if(!dom.qHaf) return;
  const verses = hafalan.verses || state.verses || [];
  const steps = hafalan.steps || [];
  if(!steps.length || !verses.length){ dom.qHaf.hidden = true; return; }

  dom.qHaf.hidden = false;
  const per = steps.filter(s => s.kind === 'ayah').length;
  const grp = steps.filter(s => s.kind === 'group').length;
  const all = steps.filter(s => s.kind === 'all').length;

  const totalMs = estimateTotalMs(steps, verses, durationOf);
  const doneMs = hafalan.step > 0 ? estimateTotalMs(steps.slice(0, hafalan.step), verses, durationOf) : 0;
  const leftMs = Math.max(0, totalMs - doneMs);
  const st = hafalan.currentStep;

  if(dom.qhActions) dom.qhActions.hidden = !hafalan.active;
  if(dom.qhToggle) dom.qhToggle.textContent = hafalan.paused ? 'Lanjut' : 'Jeda';

  dom.qhStatus.textContent = hafalan.active
    ? `langkah ${Math.min(hafalan.step + 1, steps.length)}/${steps.length}`
    : (hafalan.step >= steps.length ? 'selesai' : 'siap');

  const rep = hafalan.repeat || 0;
  dom.qhPlan.textContent = hafalan.active && st
    ? `${stepLabel(st, verses)} · putaran ${Math.min(hafalan.listens + 1, rep)}/${rep}`
    : `${steps.length} langkah · tiap langkah ${rep}× · ${per} ayat + ${grp} grup + ${all} penuh`;

  dom.qhMeta.textContent = `≈ ${formatDuration(totalMs)} total`
    + (hafalan.active && leftMs > 0 ? ` · sisa ≈ ${formatDuration(leftMs)}` : '');
}

function renderHafalan(snap){
  if(snap.active && snap.step < snap.totalSteps){
    dom.hafChip.hidden = false;
    dom.hafChip.textContent = `Hafalan ${snap.step + 1}/${snap.totalSteps} · ${Math.min(snap.listens + 1, snap.repeat)}/${snap.repeat}`;
  }else if(snap.active){
    dom.hafChip.hidden = false;
    dom.hafChip.textContent = 'Hafalan selesai';
  }else{
    dom.hafChip.hidden = true;
  }

  renderQueueHaf();
  if(snap.active && dom.qAgenda) dom.qAgenda.hidden = true;
  if(!snap.active) renderAgenda(agenda.snapshot());

  // panel hanya untuk menyusun program; saat berjalan ia tidak dibuka
  dom.hafPreview.hidden = snap.active;
  dom.hafTargetBox.hidden = snap.active;
  dom.hafSettings.style.display = snap.active ? 'none' : '';
  dom.hafStart.hidden = snap.active;
  dom.hafResume.hidden = true;

  if(!snap.active) hafCheckResume();
}

function openHafalan(){
  if(agenda.running){
    toast('Sesi agenda sedang berjalan — jeda atau selesaikan dulu.');
    if(dom.qAgenda){ dom.qAgenda.classList.add('is-flash'); setTimeout(() => dom.qAgenda.classList.remove('is-flash'), 1200); }
    return;
  }
  if(ulang.running){
    toast('Sesi ulangi sedang berjalan — jeda atau hentikan dulu.');
    if(dom.qUlang){ dom.qUlang.classList.add('is-flash'); setTimeout(() => dom.qUlang.classList.remove('is-flash'), 1200); }
    return;
  }
  switchMethodUI('kitab');
  if(hafalan.active){
    toast('Hafalan berjalan — kontrol ada di kartu Perulangan.');
    if(dom.qHaf){
      dom.qHaf.classList.add('is-flash');
      setTimeout(() => dom.qHaf.classList.remove('is-flash'), 1200);
      // jangan pakai scrollIntoView: itu bisa menggeser seluruh halaman
      const box = dom.qHaf.closest('.right-col') || dom.qHaf.parentElement;
      if(box && box.scrollHeight > box.clientHeight + 4){
        box.scrollTop = Math.max(0, dom.qHaf.offsetTop - 12);
      }
    }
    return;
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
  hafRefreshPreview();
  hafCheckResume();
  dom.hafSheet.hidden = false;
  renderHafalan(hafalan.snapshot());
}

function closeHafalan(){ dom.hafSheet.hidden = true; }

function startHafalan(){
  if(!state.verses.length){ toast('Tidak ada ayat untuk target ini.'); return; }
  hafalan.verses = hafalTargetVerses();
  hafalan.configure({ group: Number(dom.hafGroup.value) || DEFAULT_GROUP, repeat: Number(dom.hafRepeat.value) || DEFAULT_REPEAT });
  if(!hafalan.steps.length){ toast('Tidak ada langkah untuk target ini.'); return; }
  hafalan.start();
  closeHafalan();
  toast(`Hafalan dimulai: ${hafalan.totalSteps} langkah × ${hafalan.repeat} putaran. Kontrol ada di kartu Perulangan.`);
}

function resumeHafalan(){
  const saved2 = Hafalan.loadSaved();
  if(!saved2) return;
  hafalan.verses = hafalTargetVerses();
  hafalan.configure({ group: saved2.group || DEFAULT_GROUP, repeat: saved2.repeat || DEFAULT_REPEAT });
  if(!hafalan.restore(saved2)){ toast('Sesi tersimpan bukan untuk target ini.'); return; }
  hafalan.start({ keepListens: true });
  toast(`Melanjutkan: langkah ${hafalan.step + 1}/${hafalan.totalSteps}, putaran ${hafalan.listens + 1}.`);
}

/* ------------- konfirmasi keluar dari mode hafalan ------------- */
let exitResolve = null;

function confirmExitHafalan(){
  return new Promise(resolve => {
    exitResolve = resolve;
    dom.exitSheet.hidden = false;
  });
}

function settleExit(answer){
  dom.exitSheet.hidden = true;
  const r = exitResolve;
  exitResolve = null;
  if(r) r(answer);
}

/* Jalankan aksi pindah cakupan; bila mode hafalan aktif, tanya dulu.
   Menjawab "Tetap di hafalan" membatalkan perpindahan. */
async function guardedSwitch(action){
  if(!hafalan.active){ action(); return; }
  const leave = await confirmExitHafalan();
  if(!leave) return;
  hafalan.stop();
  action();
}
/* ------------------- gaya font lirik (ala MiniLyrics) ------------------- */
const LYRIC_COLORS = [
  ['default', 'Putih', '#FFFFFF'],
  ['gold',    'Emas',  '#F0D48A'],
  ['green',   'Hijau', '#8FE0A8'],
  ['blue',    'Biru',  '#9CC7FF'],
  ['rose',    'Merah', '#FFB3C1'],
  ['violet',  'Ungu',  '#CDB4FF'],
];

function applyLyricStyle(){
  const st = state.lyricStyle || { scale: 1, bold: false, color: 'default' };
  const hex = (LYRIC_COLORS.find(c => c[0] === st.color) || LYRIC_COLORS[0])[2];
  const root = document.documentElement;
  root.style.setProperty('--lyric-scale', String(st.scale || 1));
  root.style.setProperty('--lyric-weight', st.bold ? '700' : '400');
  root.style.setProperty('--lyric-color', hex);
  root.style.setProperty('--lyric-color-dim', hex + '99');
  if(dom.lsSize) dom.lsSize.value = String(Math.round((st.scale || 1) * 100));
  if(dom.lsPreview) dom.lsPreview.textContent = `${Math.round((st.scale || 1) * 100)}% · ${st.bold ? 'tebal' : 'normal'}`;
  dom.lsBold.classList.toggle('is-on', !!st.bold);
  dom.lsColors.querySelectorAll('[data-color]').forEach(b => {
    b.classList.toggle('is-on', b.dataset.color === (st.color || 'default'));
  });
}

function openLyricStyle(){ dom.styleSheet.hidden = false; applyLyricStyle(); }
function closeLyricStyle(){ dom.styleSheet.hidden = true; }

/* --------------------------- kontrol UI --------------------------- */
const HAF_LABEL = {
  ayah: 'Hafal Ayat Ini',
  page: 'Hafal Halaman Ini',
  juz: 'Hafal Juz Ini',
  half: 'Hafal Setengah Juz Ini',
  rub: "Hafal Rubu' Ini",
  range: 'Hafal Rentang Ini',
};

function updateHafLabel(){
  const text = HAF_LABEL[state.scope] || 'Hafal Halaman Ini';
  if(dom.hafLabel) dom.hafLabel.textContent = text;
  if(dom.btnHafalan) dom.btnHafalan.title = `${text} (program ulangan)`;
}

function applyScope(scope){
  if(scope === 'ayah'){ scope = 'range'; state.ayahTo = Math.max(state.ayahTo || state.ayah, state.ayah); }
  state.scope = scope;
  updateHafLabel();
  document.querySelectorAll('[data-scope]').forEach(b => b.classList.toggle('is-active', b.dataset.scope === scope));
  persist();
  syncUnitControls();
  return loadUnit();
}

function setScope(scope){ guardedSwitch(() => applyScope(scope)); }

function applyModeButtons(){
  dom.modeToggles.querySelectorAll('[data-tm]').forEach(b => {
    const on = !!state.modes[b.dataset.tm];
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  dom.dockMode.textContent = labelOf(state.modes);
}

function pushModes(){
  lyric.setModes(state.modes);
  lyric.setScheme(state.translitScheme);
  dock.setModes(state.modes);
  dock.setScheme(state.translitScheme);
  panel.setModes(state.modes);
  panel.setScheme(state.translitScheme);
  applyModeButtons();
}

/* menyalakan/mematikan satu tampilan teks — boleh lebih dari satu */
function toggleMode(key){
  if(!(key in state.modes)) return;
  state.modes[key] = !state.modes[key];
  persist();
  pushModes();
  drawQueue();
  if(player.current) updateNowPlaying(player.current);
}

/* preset cepat untuk tombol T / tombol mode */
function cycleModes(){
  state.modes = { ...nextPreset(state.modes) };
  persist();
  pushModes();
  drawQueue();
  if(player.current) updateNowPlaying(player.current);
  toast(`Tampilan: ${labelOf(state.modes)}`);
}

function repeatText(n){ return n === Infinity ? '∞' : n + '×'; }

function buildRepeatMenu(){
  if(!dom.repeatMenu || dom.repeatMenu.children.length) return;
  ULANG_CHOICES.forEach(n => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rm-opt';
    b.setAttribute('role', 'menuitemradio');
    b.dataset.repeat = n === Infinity ? 'inf' : String(n);
    b.textContent = repeatText(n);
    b.title = n === Infinity ? 'Ulangi unit cakupan terus-menerus' : 'Ulangi unit cakupan ' + n + ' kali';
    dom.repeatMenu.append(b);
  });
  paintRepeat();
}

function repeatCountValue(){
  return state.repeatCount === 'inf' ? Infinity : (Number(state.repeatCount) || 1);
}

function scopeUnitName(){
  switch(state.scope){
    case 'ayah': return 'per ayat';
    case 'page': return 'per halaman';
    case 'juz': return 'per juz';
    case 'half': return 'setengah juz';
    case 'rub': return 'per rubu\'';
    case 'range': return 'rentang terpilih';
    default: return 'cakupan ini';
  }
}

let scopePasses = 0;

/* pengulangan unit cakupan (halaman/juz/…): aktif bila tidak ada metode hafalan */
function scopeLoopEnabled(){
  return repeatCountValue() > 1 && state.scope !== 'ayah'
    && !hafalan.active && !agenda.running && !ulang.running;
}

function paintRepeat(){
  if(!dom.repeatLabel) return;
  const n = repeatCountValue();
  const ulangTxt = 'Ulangi ' + scopeUnitName();
  dom.repeatLabel.textContent = ulangTxt;
  if(dom.repeatCount){
    dom.repeatCount.hidden = !(n > 1);
    dom.repeatCount.textContent = n > 1 ? repeatText(n) : '';
  }
  dom.btnRepeat.classList.toggle('is-on', n > 1);
  if(dom.btnRepeat){
    dom.btnRepeat.title = ulangTxt + ' — pilih 1–25× atau tak hingga';
    dom.btnRepeat.setAttribute('aria-label', ulangTxt);
  }
  if(dom.repeatMenu) dom.repeatMenu.querySelectorAll('.rm-opt').forEach(b => {
    const v = b.dataset.repeat === 'inf' ? Infinity : Number(b.dataset.repeat);
    const on = v === n;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
  });
}

/* terapkan pilihan ke unit cakupan aktif */
function applyScopeRepeatSetting(){
  scopePasses = 0;
  if(hafalan.active || agenda.running || ulang.running){ paintRepeat(); return; }
  player.setRepeat(state.scope === 'ayah' ? repeatCountValue() : 1);
  paintRepeat();
}

function setScopeRepeat(n){
  state.repeatCount = n === Infinity ? 'inf' : n;
  persist();
  const busy = hafalan.active || agenda.running || ulang.running;
  if(busy){
    paintRepeat();
    closeRepeatMenu();
    toast('Ulangi ' + scopeUnitName() + ' disimpan: ' + repeatText(n) + '. Metode aktif tetap memakai pengaturannya sendiri.', 4200);
    return;
  }
  applyScopeRepeatSetting();
  closeRepeatMenu();
  toast('Ulangi ' + scopeUnitName() + ': ' + repeatText(n) + '.');
}

function closeRepeatMenu(){
  if(!dom.repeatMenu) return;
  dom.repeatMenu.hidden = true;
  dom.btnRepeat.setAttribute('aria-expanded', 'false');
}

function toggleRepeatMenu(){
  if(!dom.repeatMenu) return;
  buildRepeatMenu();
  const open = dom.repeatMenu.hidden;
  dom.repeatMenu.hidden = !open;
  dom.btnRepeat.setAttribute('aria-expanded', open ? 'true' : 'false');
  if(open) paintRepeat();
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
  if(state.scope === 'ayah'){ state.surah = v.surah; state.ayah = v.ayah; }
  updateNowPlaying(v);
  if(dom.queueList) markCurrent(dom.queueList, v.key, true);
  const idx = state.verses.findIndex(x => x.key === v.key);
  const prev = idx > 0 ? state.verses[idx - 1] : null;
  const next = idx >= 0 && idx + 1 < state.verses.length ? state.verses[idx + 1] : null;
  lyric.update({ ...v, surahName: chapterName(v.surah) }, { prevVerse: prev, nextVerse: next });
  dock.update(state.verses, v.key);
  panel.update(state.verses, v.key);
  if(state.stageView !== 'cover') mushaf.showForVerse(v, state.scope === 'page' ? state.page : 0);
  if(state.scope === 'ayah' && !hafalan.active) syncHafTarget();
  ensureTimingsForVerse(v);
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

let offlineNotified = false;
cleanupLegacy().catch(() => {});   // buang cache audio satu-surah versi lama
player.on('cached', () => {
  if(offlineNotified) return;
  offlineNotified = true;
  toast('Audio tersimpan di perangkat — bisa diputar tanpa internet.', 5000);
});
document.body.classList.toggle('is-playing', player.state === 'playing');
player.on('state', s => {
  document.body.classList.toggle('is-playing', s === 'playing');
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
  if(state.modes.perkata) markWord(dom.wordsStrip, wi);
  lyric.setWord(wi);
  dock.setWord(wi);
  panel.setWord(wi);
  if(state.stageView !== 'cover' && player.current) mushaf.highlight(player.current.key, wi);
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

document.querySelectorAll('[data-scope]').forEach(b => b.addEventListener('click', () => {
  setScope(b.dataset.scope);
  if(isPhone()) setDrawer(false);
}));
dom.modeToggles.addEventListener('click', e => {
  const b = e.target.closest('[data-tm]');
  if(b) toggleMode(b.dataset.tm);
});

dom.btnPlay.addEventListener('click', () => player.toggle());
dom.btnPrev.addEventListener('click', () => player.prev());
dom.btnNext.addEventListener('click', () => player.next());
function openSettings(){ if(dom.settingsSheet) dom.settingsSheet.hidden = false; }
function closeSettings(){ if(dom.settingsSheet) dom.settingsSheet.hidden = true; }
if(dom.btnSettings) dom.btnSettings.addEventListener('click', openSettings);
if(dom.setClose) dom.setClose.addEventListener('click', closeSettings);
if(dom.settingsSheet) dom.settingsSheet.addEventListener('click', e => { if(e.target === dom.settingsSheet) closeSettings(); });

dom.btnRepeat.addEventListener('click', toggleRepeatMenu);
buildRepeatMenu();
if(dom.repeatMenu){
  dom.repeatMenu.addEventListener('click', e => {
    const b = e.target.closest('.rm-opt');
    if(!b) return;
    const n = b.dataset.repeat === 'inf' ? Infinity : Number(b.dataset.repeat);
    setScopeRepeat(n);
  });
  document.addEventListener('click', e => {
    if(dom.repeatMenu.hidden) return;
    if(e.target.closest('#repeatMenu') || e.target.closest('#btnRepeat')) return;
    closeRepeatMenu();
  });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closeRepeatMenu(); });
}
player.on('repeat', () => paintRepeat());

/* ulangi unit cakupan (halaman/juz/rubu'/rentang) sesuai pilihan ⟲ */
player.on('state', s => {
  if(s !== 'ended') return;
  if(!scopeLoopEnabled()){ scopePasses = 0; return; }
  scopePasses += 1;
  const n = repeatCountValue();
  if(Number.isFinite(n) && scopePasses >= n){ scopePasses = 0; return; }
  player.load(state.verses.slice(), 0, { autoplay: true });
  toast('Putaran ' + (scopePasses + 1) + (Number.isFinite(n) ? '/' + n : '') + ' — ' + scopeUnitName() + '.', 1800);
});
dom.btnSpeed.addEventListener('click', cycleSpeed);
dom.btnAb.addEventListener('click', () => player.markAb());
dom.seek.addEventListener('input', e => player.seekRatio(Number(e.target.value) / 1000));
dom.volume.addEventListener('input', e => {
  state.volume = Number(e.target.value) / 100;
  player.setVolume(state.volume);
  persist();
});

dom.btnPrevUnit.addEventListener('click', () => guardedSwitch(() => {
  if(state.scope === 'page'){ state.page = Math.max(1, state.page - 1); loadUnit(); }
  else if(state.scope === 'juz'){ state.juz = state.juz - 1 < 1 ? TOTAL_JUZ : state.juz - 1; loadUnit(); }
  else if(state.scope === 'half'){ state.hizb = state.hizb - 1 < 1 ? TOTAL_HIZB : state.hizb - 1; loadUnit(); }
  else if(state.scope === 'rub'){ state.rub = state.rub - 1 < 1 ? TOTAL_RUB : state.rub - 1; loadUnit(); }
  else player.prev();
}));
dom.btnNextUnit.addEventListener('click', () => guardedSwitch(() => {
  if(state.scope === 'page'){ state.page = Math.min(TOTAL_PAGES, state.page + 1); loadUnit(); }
  else if(state.scope === 'juz'){ state.juz = state.juz + 1 > TOTAL_JUZ ? 1 : state.juz + 1; loadUnit(); }
  else if(state.scope === 'half'){ state.hizb = state.hizb + 1 > TOTAL_HIZB ? 1 : state.hizb + 1; loadUnit(); }
  else if(state.scope === 'rub'){ state.rub = state.rub + 1 > TOTAL_RUB ? 1 : state.rub + 1; loadUnit(); }
  else player.next();
}));

dom.unitSelect2.addEventListener('change', () => guardedSwitch(() => {
  if(state.scope !== 'range'){ syncUnitControls(); return; }
  const total = Math.max(1, unitTotal());
  let n = Math.floor(Number(dom.unitSelect2.value));
  if(!Number.isFinite(n) || n < state.ayah) n = state.ayah;
  n = Math.min(total, n);
  dom.unitSelect2.value = String(n);
  state.ayahTo = n;
  persist();
  loadUnit();
}));

dom.unitSelect.addEventListener('change', () => guardedSwitch(() => {
  const total = Math.max(1, unitTotal());
  let n = Math.floor(Number(dom.unitSelect.value));
  if(!Number.isFinite(n) || n < 1) n = Math.min(total, Math.max(1, Number(unitValue()) || 1));
  n = Math.min(total, Math.max(1, n));
  dom.unitSelect.value = String(n);
  if(state.scope === 'page'){ state.page = n; loadUnit(); }
  else if(state.scope === 'juz'){ state.juz = n; loadUnit(); }
  else if(state.scope === 'half'){ state.hizb = n; loadUnit(); }
  else if(state.scope === 'rub'){ state.rub = n; loadUnit(); }
  else { state.ayah = n; loadUnit(); }
  persist();
}));

dom.surahSelect.addEventListener('change', () => guardedSwitch(() => {
  state.surah = Number(dom.surahSelect.value);
  state.ayah = 1;
  state.ayahTo = Math.min(3, surahVerseCount(state.surah));
  state.scope = 'range';
  updateHafLabel();
  document.querySelectorAll('[data-scope]').forEach(b => b.classList.toggle('is-active', b.dataset.scope === 'range'));
  persist();
  syncUnitControls();
  loadUnit();
}));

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

/* lirik otomatis (dock) */
dom.dockClose.addEventListener('click', () => { dockDismissed = true; dock.hide(); });
dom.dockFull.addEventListener('click', () => lyric.show());
dom.dockFollow.addEventListener('click', () => dock.setFollow(!dock.follow));
dom.dockMode.addEventListener('click', () => cycleModes());

/* panel hafalan */
/* panggung utama: sampul atau halaman mushaf */
if(dom.stageSwitch){
  dom.stageSwitch.addEventListener('click', e => {
    const b = e.target.closest('[data-stage]');
    if(!b) return;
    state.stageView = b.dataset.stage === 'cover' ? 'cover' : 'mushaf';
    persist();
    applyStageView();
    toast(state.stageView === 'mushaf' ? 'Panggung: halaman mushaf.' : 'Panggung: sampul.');
  });
}

/* skin */
if(dom.skinToggles){
  dom.skinToggles.addEventListener('click', e => {
    const b = e.target.closest('[data-skin]');
    if(!b) return;
    state.skin = b.dataset.skin;
    persist();
    applySkin();
    toast('Skin: ' + (SKINS.find(s => s.id === state.skin) || SKINS[0]).label);
  });
}

/* unduhan audio */
dom.dlScope.addEventListener('click', () => {
  const urls = scopeAudioUrls();
  if(!urls.length){ toast('Belum ada ayat pada cakupan ini.'); return; }
  dl.enqueue(urls, { label: scopeLabel() });
  toast('Mengunduh ' + urls.length + ' ayat untuk ' + scopeLabel() + '.');
});

dom.dlAll.addEventListener('click', async () => {
  toast('Menyiapkan daftar seluruh Al-Qur\'an…');
  try{
    const chapters = await getChapters();
    const urls = [];
    for(const c of chapters){
      for(let a = 1; a <= c.verses; a++) urls.push(audioUrlFor({ surah: c.id, ayah: a }, state.reciter));
    }
    dl.enqueue(urls, { label: 'Seluruh Al-Qur\'an (' + urls.length + ' ayat)', keepExisting: true });
    toast('Mulai mengunduh ' + urls.length + ' ayat. Bisa dibatalkan dari panel.');
  }catch(err){
    toast('Gagal menyiapkan unduhan: ' + (err.message || err));
  }
});

/* panel lirik berjalan */
dom.lpMode.addEventListener('click', () => cycleModes());
dom.lpStyle.addEventListener('click', openLyricStyle);
dom.lpFull.addEventListener('click', () => lyric.show());

/* kontrol hafalan di kartu perulangan */
dom.qhToggle.addEventListener('click', () => hafalan.toggle());
dom.qhNext.addEventListener('click', () => hafalan.next());
dom.qhStop.addEventListener('click', () => { hafalan.stop(); toast('Mode hafalan dihentikan.'); });

/* antrean bisa dilipat */
function setQueueOpen(open){
  state.queueOpen = open;
  persist();
}
/* antrean ayat sudah dihapus (digantikan halaman mushaf) */

/* gaya font lirik */
dom.dockStyle.addEventListener('click', openLyricStyle);
dom.lyricStyleBtn.addEventListener('click', openLyricStyle);
dom.lsClose.addEventListener('click', closeLyricStyle);
dom.styleSheet.addEventListener('click', e => { if(e.target === dom.styleSheet) closeLyricStyle(); });
dom.lsSize.addEventListener('input', () => {
  state.lyricStyle.scale = Math.max(0.7, Number(dom.lsSize.value) / 100);
  persist(); applyLyricStyle();
});
dom.lsBold.addEventListener('click', () => {
  state.lyricStyle.bold = !state.lyricStyle.bold;
  persist(); applyLyricStyle();
});
dom.lsReset.addEventListener('click', () => {
  state.lyricStyle = { scale: 1, bold: false, color: 'default' };
  persist(); applyLyricStyle();
});

/* menu smartphone: sidebar jadi laci */
function setDrawer(open){
  if(!dom.sidebar || !dom.btnMenu) return;
  dom.sidebar.classList.toggle('open', open);
  if(dom.sidebarBackdrop) dom.sidebarBackdrop.hidden = !open;
  dom.btnMenu.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function isPhone(){ return window.matchMedia('(max-width: 760px)').matches; }

dom.btnMenu.addEventListener('click', () => setDrawer(!dom.sidebar.classList.contains('open')));
if(dom.sidebarBackdrop) dom.sidebarBackdrop.addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', e => { if(e.key === 'Escape') setDrawer(false); });

/* konfirmasi keluar hafalan */
dom.exitStay.addEventListener('click', () => settleExit(false));
dom.exitLeave.addEventListener('click', () => settleExit(true));
dom.exitSheet.addEventListener('click', e => { if(e.target === dom.exitSheet) settleExit(false); });

dom.btnHafalan.addEventListener('click', () => openHafalan());

if(dom.methodSwitch){
  dom.methodSwitch.addEventListener('click', e => {
    const b = e.target.closest('[data-method]');
    if(!b) return;
    if(b.dataset.method === 'agenda') openAgendaSheet();
    else if(b.dataset.method === 'ulang') openUlangSheet();
    else { switchMethodUI('kitab'); openHafalan(); }
  });
}

if(dom.agendaSheet){
  dom.agClose.addEventListener('click', closeAgendaSheet);
  dom.agMake.addEventListener('click', () => makeAgendaFromSheet(false));
  if(dom.agMakeStart) dom.agMakeStart.addEventListener('click', () => makeAgendaFromSheet(true));

  dom.agRun.addEventListener('click', () => {
    if(!agenda.plan){ openAgendaSheet(); return; }
    if(agenda.running){ agenda.pause(); return; }
    if(agenda.finished){ toast('Agenda hari ini sudah selesai — istirahat dulu, besok lanjut.'); return; }
    if(agenda.snapshot().hasProgress) agenda.resume(); else agenda.start();
  });

  dom.agFinish.addEventListener('click', () => {
    if(!agenda.plan) return;
    const wasDone = agenda.finished;
    agenda.finishSession();
    if(!wasDone) toast(agenda.finished ? 'Agenda hari ini selesai. Alhamdulillah.' : 'Sesi ditandai selesai.');
  });

  // (tombol "Tutup" dihapus dari kartu Agenda agar lapang.)
}

if(dom.ulangSheet){
  dom.ulClose.addEventListener('click', closeUlangSheet);
  dom.ulChoices.addEventListener('click', e => {
    const b = e.target.closest('.ul-choice');
    if(!b) return;
    dom.ulChoices.querySelectorAll('.ul-choice').forEach(x => x.classList.toggle('is-active', x === b));
    paintUlangPreview();
  });
  dom.ulMakeStart.addEventListener('click', () => {
    if(hafalan.active){ toast('Selesaikan hafalan Kitab 20× dulu.'); return; }
    if(agenda.running){ toast('Sesi agenda sedang berjalan — jeda atau selesaikan dulu.'); return; }
    const verses = state.verses || [];
    if(!verses.length){ toast('Cakupan belum siap.'); return; }
    if(agenda.hasPlan && !agenda.running) agenda.clear();
    ulang.setPlan(verses, readUlangTimes());
    closeUlangSheet();
    ulang.start();
    toast('Mengulang ' + verses.length + ' ayat — ' + ulangLabel(ulang.times) + '.', 4200);
  });
  dom.ulRun.addEventListener('click', () => {
    if(!ulang.hasPlan) return;
    if(ulang.running){ ulang.pause(); return; }
    if(ulang.finished || ulang.passes === 0) ulang.start(); else ulang.resume();
  });
  dom.ulStop.addEventListener('click', () => {
    if(ulang.hasPlan && (ulang.running || ulang.passes > 0)){ ulang.stop(); toast('Ulangi dihentikan.'); }
  });
  dom.ulClear.addEventListener('click', () => { ulang.clear(); switchMethodUI('kitab'); toast('Ulangi bebas ditutup.'); });
}

dom.hafChip.addEventListener('click', openHafalan);
dom.hafClose.addEventListener('click', closeHafalan);
dom.hafSheet.addEventListener('click', e => { if(e.target === dom.hafSheet) closeHafalan(); });
dom.hafStart.addEventListener('click', startHafalan);
dom.hafResume.addEventListener('click', resumeHafalan);
dom.hafGroup.addEventListener('change', hafRefreshPreview);
dom.hafRepeat.addEventListener('change', hafRefreshPreview);
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-hscope]');
  if(!btn || hafalan.active) return;
  setScope(btn.dataset.hscope);          // cakupan beranda ikut berubah (semua panel)
  renderHafParams();                     // juga sync chip di panel lain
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
    cycleModes();
  }
  if(e.key === 'Escape'){
    if(comboMenuOpen()){ closeComboMenu(); return; }
    if(dom.settingsSheet && !dom.settingsSheet.hidden){ closeSettings(); return; }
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
  const m = location.hash.match(/^#(p|j|h|u|a|r)=(.+)$/);
  if(!m) return;
  const [, k, val] = m;
  if(k === 'p'){ state.scope = 'page'; state.page = Math.min(TOTAL_PAGES, Math.max(1, Number(val) || 1)); }
  if(k === 'j'){ state.scope = 'juz';  state.juz  = Math.min(TOTAL_JUZ, Math.max(1, Number(val) || 1)); }
  if(k === 'h'){ state.scope = 'half'; state.hizb = Math.min(TOTAL_HIZB, Math.max(1, Number(val) || 1)); }
  if(k === 'u'){ state.scope = 'rub';  state.rub  = Math.min(TOTAL_RUB, Math.max(1, Number(val) || 1)); }
  if(k === 'a'){ const [s, a] = String(val).split(':').map(Number); state.scope = 'range'; state.surah = s || 1; state.ayah = a || 1; state.ayahTo = state.ayah; }
  if(k === 'r'){
    const m2 = String(val).match(/^(\d+):(\d+)-(\d+)$/);
    if(m2){ state.scope = 'range'; state.surah = Number(m2[1]) || 1; state.ayah = Number(m2[2]) || 1; state.ayahTo = Number(m2[3]) || state.ayah; }
  }
}

/* ------------------------------ init ------------------------------ */
async function init(){
  try{ if(agenda.plan) agenda.clear(); }catch{}
  try{ localStorage.removeItem('alkalam:agenda:v2'); localStorage.removeItem('alkalam:agenda:v3'); }catch{}
  const qp = new URLSearchParams(location.search);
  // ?modes=arab,arti,translit,perkata  (boleh lebih dari satu)
  if(qp.get('modes')){
    const on = new Set(String(qp.get('modes')).split(',').map(s => s.trim()).filter(Boolean));
    state.modes = { arab: on.has('arab'), arti: on.has('arti'), translit: on.has('translit'), perkata: on.has('perkata') };
  }else if(['arab', 'arti', 'translit', 'perkata'].includes(qp.get('mode'))){
    const m = qp.get('mode');
    state.modes = { arab: true, arti: m === 'arti', translit: m === 'translit', perkata: m === 'perkata' };
  }
  const qs = qp.get('scope');
  if(qs === 'range' || qs === 'ayah') state.scope = 'range';
  else if(['page', 'juz', 'half', 'rub', 'range'].includes(qs)) state.scope = qs;
  if(state.scope === 'range') state.ayahTo = Math.max(state.ayahTo || 1, state.ayah);
  if(qp.get('page')) state.page = Math.min(TOTAL_PAGES, Math.max(1, Number(qp.get('page')) || 1));
  if(qp.get('juz'))  state.juz  = Math.min(TOTAL_JUZ, Math.max(1, Number(qp.get('juz')) || 1));
  if(qp.get('half')) state.hizb = Math.min(TOTAL_HIZB, Math.max(1, Number(qp.get('half')) || 1));
  if(qp.get('rub'))  state.rub  = Math.min(TOTAL_RUB, Math.max(1, Number(qp.get('rub')) || 1));
  if(qp.get('surah')) state.surah = Math.min(114, Math.max(1, Number(qp.get('surah')) || 1));
  if(qp.get('ayah'))  state.ayah  = Math.max(1, Number(qp.get('ayah')) || 1);
  if(qp.get('to'))    state.ayahTo = Math.max(state.ayah, Number(qp.get('to')) || state.ayah);

  document.querySelectorAll('[data-scope]').forEach(b => b.classList.toggle('is-active', b.dataset.scope === state.scope));
  applyModeButtons();
  pushModes();
  updateHafLabel();

  // qari
  RECITERS.forEach(r => {
    const o = document.createElement('option');
    o.value = r.id; o.textContent = r.label;
    dom.reciterSelect.append(o);
  });
  dom.reciterSelect.value = state.reciter;
  player.setReciter(state.reciter);

  // pilihan ejaan transliterasi
  if(dom.translitScheme){
    TRANSLIT_SCHEMES.forEach(sc => {
      const o = document.createElement('option');
      o.value = sc.id; o.textContent = sc.label;
      dom.translitScheme.append(o);
    });
    dom.translitScheme.value = state.translitScheme;
    dom.translitScheme.addEventListener('change', () => {
      state.translitScheme = dom.translitScheme.value;
      persist();
      pushModes();
      drawQueue();
      if(player.current) updateNowPlaying(player.current);
    });
  }

  applySkin();
  applyStageView();
  if(dom.buildTag) dom.buildTag.textContent = 'v' + BUILD;
  renderAgenda(agenda.snapshot());
  renderUlang(ulang.snapshot());

  // agenda: cek pergantian hari agenda (18.00 lokal) & siapkan porsi hari ini
  try{ agenda.checkDay(); }catch{}
  if(agenda.plan) agenda.ensureVerses();
  setInterval(() => { try{ agenda.checkDay(); }catch{} }, 60000);
  document.addEventListener('visibilitychange', () => { if(!document.hidden){ try{ agenda.checkDay(); }catch{} } });

  // kondisi awal antrean (default: terlipat)
  setQueueOpen(state.queueOpen === true);

  // gaya font lirik (ukuran, tebal, warna)
  LYRIC_COLORS.forEach(([id, label, hex]) => {
    const b = document.createElement('button');
    b.className = 'ls-color';
    b.dataset.color = id;
    b.title = label;
    b.style.background = hex;
    b.addEventListener('click', () => {
      state.lyricStyle.color = id;
      persist(); applyLyricStyle();
    });
    dom.lsColors.append(b);
  });
  applyLyricStyle();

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

  // Pintu masuk: user menentukan niat dulu — tidak ada audio yang diputar.
  let intentShown = false;
  try{
    if(!qp.get('nointent') && !sessionStorage.getItem(INTENT_KEY)){
      sessionStorage.setItem(INTENT_KEY, '1');
      intentShown = true;
      setTimeout(openIntent, 280);
    }
  }catch{}
  if(!intentShown) maybeFirstOnboard();
}

init();

/* PWA: cache shell agar bisa dibuka offline */
if('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.search.includes('nosw')){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* opsional */ });

    // shell baru sudah aktif -> muat ulang sekali agar JS baru dipakai
    // periksa pembaruan saat tab kembali aktif (tab lama tidak tertahan versi lama)
    navigator.serviceWorker.getRegistration().then(reg => {
      document.addEventListener('visibilitychange', () => {
        if(!document.hidden && reg) reg.update().catch(() => {});
      });
    });

    // hanya reload saat PEMBARUAN (pemasangan pertama tidak perlu)
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if(!hadController) return;
      if(sessionStorage.getItem('alkalam:sw-reload')) return;
      sessionStorage.setItem('alkalam:sw-reload', '1');
      location.reload();
    });
  });
}

/* ================= tur cara memakai (3 langkah) ================= */
const ONBOARD_KEY = 'alkalam:onboard:v1';
const ONBOARD_STEPS = [
  {
    icon: '◎ ↻',
    title: 'Pilih cara menghafal',
    text: 'Ada dua metode — bisa diganti kapan saja.',
    points: [
      'Kitab 20× — menghafal halaman baru: tiap ayat 20×, lalu digabung (metode kitab).',
      'Ulangi bebas — seluruh cakupan diulang N kali; pilih 1–25× atau tak hingga.',
    ],
  },
  {
    icon: '⌗',
    title: 'Pilih cakupan',
    text: 'Di sidebar kiri, tentukan bagian Qur’an yang mau dihafal atau didengar.',
    points: [
      'Per halaman (604) · Per juz (30) · Setengah juz · Per rubu’ (240) · Pilih ayat & surat.',
      'Mushaf di tengah = patokan posisi halaman. Lirik di kanan = teks diperbesar untuk dibaca; kata yang sedang dibaca disorot.',
    ],
  },
  {
    icon: '◎',
    title: 'Tekan tombol hijau',
    text: 'Tombol di kanan atas mengikuti cakupan, misalnya «Hafal Halaman Ini».',
    points: [
      'Kitab 20×: atur Kelompok & Ulangan, lalu Mulai hafalan. Ulangi bebas: pilih berapa kali, lalu Mulai mengulang.',
      'Kontrol ada di kartu Perulangan / Ulangi bebas di kanan. Jeda boleh — posisi ayat dan detiknya tersimpan.',
      'Alangkah baiknya menghafal dibagi paling sedikit 3 waktu sehari: Subuh, Ashar, Malam.',
    ],
  },
];

let onboardStep = 0;

function paintOnboard(){
  const s = ONBOARD_STEPS[onboardStep] || ONBOARD_STEPS[0];
  dom.obStep.textContent = String(onboardStep + 1);
  dom.obTitle.textContent = s.title;
  dom.obArt.textContent = s.icon;
  dom.obText.textContent = s.text;
  dom.obPoints.textContent = '';
  (s.points || []).forEach(p => {
    const li = document.createElement('li');
    li.textContent = p;
    dom.obPoints.append(li);
  });
  dom.obDots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i === onboardStep));
  dom.obBack.disabled = onboardStep === 0;
  dom.obNext.textContent = onboardStep === ONBOARD_STEPS.length - 1 ? 'Selesai' : 'Lanjut';
}

function openOnboard(step){
  onboardStep = Math.max(0, Math.min(ONBOARD_STEPS.length - 1, Number(step) || 0));
  paintOnboard();
  dom.onboardSheet.hidden = false;
}

function closeOnboard(markSeen){
  dom.onboardSheet.hidden = true;
  if(markSeen){ try{ localStorage.setItem(ONBOARD_KEY, '1'); }catch{} }
}

function onboardNext(){
  if(onboardStep >= ONBOARD_STEPS.length - 1){ closeOnboard(true); return; }
  onboardStep += 1;
  paintOnboard();
}

dom.obNext.addEventListener('click', onboardNext);
dom.obBack.addEventListener('click', () => { if(onboardStep > 0){ onboardStep -= 1; paintOnboard(); } });
dom.obSkip.addEventListener('click', () => closeOnboard(true));
dom.obClose.addEventListener('click', () => closeOnboard(true));
if(dom.btnHelp) dom.btnHelp.addEventListener('click', () => openOnboard(0));
if(dom.btnHelpSide) dom.btnHelpSide.addEventListener('click', () => { closeSettings(); openOnboard(0); });

/* handle diagnosa/uji */
window.__alkalam = {
  player, state, lyric, dock, panel, setScope, toggleMode, cycleModes, loadUnit, hafalan,
  media: { audioStats, hasAudio, clearAudio },
  mushaf,
  onboard: { open: openOnboard, close: closeOnboard },
  intent: { open: openIntent, choose: closeIntent },
  himbauan: { hide: hideHimbauan },
  download: { dl, scopeAudioUrls, autoDownloadScope },
  agenda: { runner: agenda, buildAgenda, agendaSummary, openSheet: openAgendaSheet },
  ulang: { runner: ulang, choices: ULANG_CHOICES },
  repeatInfo: () => ({ count: state.repeatCount, passes: scopePasses, enabled: scopeLoopEnabled(), unit: scopeUnitName() }),
  hafalanApi: { buildSegments, buildSteps, stepLabel, estimateTotalMs, formatDuration, openHafalan },
};
