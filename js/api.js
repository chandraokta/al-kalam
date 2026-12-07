/* =========================================================
   js/api.js — lapisan data Qur'an
   Sumber: api.quran.com v4 (teks Arab, terjemahan Kemenag,
   arti perkata bahasa Indonesia, transliterasi per kata)
   Audio : everyayah.com (per ayat: SSSAAA.mp3)
   ========================================================= */

const BASE = 'https://api.quran.com/api/v4';
const AUDIO_BASE = 'https://everyayah.com/data';
const TTL_MS = 0;   // 0 = cache ayat tidak kedaluwarsa (buka ulang tanpa internet)
const CACHE_PREFIX = 'alkalam:v3:';   // versi cache dinaikkan saat bentuk data berubah

/* ---- qari yang sudah diverifikasi tersedia di everyayah ---- */
export const RECITERS = [
  { id: 'alafasy',   label: 'Mishary Alafasy',      folder: 'Alafasy_128kbps',              qdc: 7 },
  { id: 'husary',    label: 'Mahmoud Al-Husary',    folder: 'Husary_128kbps',               qdc: 6 },
  { id: 'minshawy',  label: 'Al-Minshawi (murattal)', folder: 'Minshawy_Murattal_128kbps',  qdc: 9 },
  { id: 'abdulbasit',label: 'Abdul Basit (murattal)', folder: 'Abdul_Basit_Murattal_192kbps', qdc: 2 },
  { id: 'shatri',    label: 'Abu Bakr Al-Shatri',   folder: 'Abu_Bakr_Ash-Shaatree_128kbps', qdc: 4 },
];

/* ------------------------- cache ------------------------- */
function cacheGet(key){
  try{
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if(!raw) return null;
    const obj = JSON.parse(raw);
    if(!obj || !('v' in obj)) return null;
    if(TTL_MS > 0 && (Date.now() - obj.t) > TTL_MS){ localStorage.removeItem(CACHE_PREFIX + key); return null; }
    return obj.v;
  }catch{ return null; }
}
function cacheSet(key, value){
  try{
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ t: Date.now(), v: value }));
  }catch{
    // kuota penuh: buang sepertiga entri paling lama, lalu coba lagi
    try{
      const rows = Object.keys(localStorage)
        .filter(k => k.startsWith(CACHE_PREFIX))
        .map(k => {
          let t = 0;
          try{ t = JSON.parse(localStorage.getItem(k)).t || 0; }catch{}
          return { k, t };
        })
        .sort((a, b) => a.t - b.t);
      rows.slice(0, Math.max(1, Math.ceil(rows.length / 3)))
        .forEach(r => localStorage.removeItem(r.k));
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ t: Date.now(), v: value }));
    }catch{ /* abaikan: tetap jalan tanpa cache */ }
  }
}

async function getJSON(url, tries = 3){
  let lastErr = null;
  for(let attempt = 0; attempt < tries; attempt++){
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);   // jangan menggantung
    try{
      const res = await fetch(url, { headers: { accept: 'application/json' }, signal: ctrl.signal });
      if(!res.ok){ throw Object.assign(new Error('HTTP ' + res.status), { status: res.status }); }
      return await res.json();
    }catch(err){
      lastErr = err;
      if(err && err.status && err.status < 500) throw err;
      await new Promise(r => setTimeout(r, 400));
    }finally{
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('gagal mengambil ' + url);
}

/* Ambil semua halaman hasil (API membatasi per_page). */
async function collect(pathWithQuery){
  let page = 1, out = [], guard = 0;
  while(guard++ < 40){
    const sep = pathWithQuery.includes('?') ? '&' : '?';
    const data = await getJSON(`${BASE}${pathWithQuery}${sep}per_page=50&page=${page}`);
    out = out.concat(data.verses || []);
    const next = data.pagination && data.pagination.next_page;
    if(!next) break;
    page = next;
  }
  return out;
}

/* ---------------- varian transliterasi ----------------
   Sumber dasar: transliterasi per kata quran.com (gaya akademik: dh, ā).
   Dua varian diturunkan dengan aturan ejaan yang umum dipakai:
   - id    : ejaan Indonesia (ذ=dz, ث=ts, ش=sy, vokal panjang aa/ii/uu)
   - plain : tanpa tanda diakritik sama sekali
   Perbedaan "innaladhi" vs "innaladzi" adalah ejaan huruf ذ:
   akademik menulis "dh", Indonesia menulis "dz". */
export const TRANSLIT_SCHEMES = [
  { id: 'id',       label: 'Indonesia (dz)' },
  { id: 'academic', label: 'Akademik (dh)' },
  { id: 'plain',    label: 'Sederhana (tanpa diakritik)' },
];

function toIndonesian(s){
  return String(s || '')
    .replace(/dh/g, 'dz')
    .replace(/th/g, 'ts')
    .replace(/sh/g, 'sy')
    .replace(/ā/g, 'aa').replace(/ī/g, 'ii').replace(/ū/g, 'uu')
    .replace(/ḥ/g, 'h').replace(/ṣ/g, 'sh').replace(/ṭ/g, 'th').replace(/ẓ/g, 'zh')
    .replace(/[ʿʾ']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toPlain(s){
  return toIndonesian(s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function translitOf(verse, scheme){
  if(!verse) return '';
  const v = verse.translitVariants;
  if(v && v[scheme]) return v[scheme];
  // data lama dari cache mungkin belum punya varian: turunkan saat dipakai
  const base = verse.transliteration || '';
  if(scheme === 'academic') return base;
  if(scheme === 'plain') return toPlain(base);
  return toIndonesian(base);
}
/* --------------------- normalisasi ayat --------------------- */
export function normalizeVerse(v){
  const [surah, ayah] = String(v.verse_key).split(':').map(Number);
  const words = (v.words || []).map(w => ({
    arabic : w.text_uthmani || w.text || '',
    id     : (w.translation && w.translation.text) || '',
    tr     : (w.transliteration && w.transliteration.text) || '',
    line   : w.line_number ?? null,
    page   : w.page_number ?? null,
    charType: w.char_type_name || 'word',
  }))
  // buang penanda akhir ayat (char_type "end"): nomor ayat sudah tampil sebagai badge
  .filter(w => w.arabic && w.charType !== 'end');

  // buang penanda catatan kaki (<sup ...>1</sup>) lalu sisa tag HTML
  const translation = (v.translations || [])
    .map(t => (t.text || '')
      .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim())
    .filter(Boolean)
    .join(' ');

  const tr = words.map(w => w.tr).filter(Boolean).join(' ');

  return {
    key: v.verse_key,
    surah, ayah,
    arabic: (v.text_uthmani || words.map(w => w.arabic).join(' ')).trim(),
    translation,
    transliteration: tr,
    translitVariants: {
      academic: tr,
      id: toIndonesian(tr),
      plain: toPlain(tr),
    },
    words,
    page: v.page_number ?? null,
    juz : v.juz_number ?? null,
    hizb: v.hizb_number ?? null,
    rub : v.rub_el_hizb_number ?? null,
    sajdah: v.sajdah_number ?? null,
  };
}

const COMMON = 'fields=text_uthmani&words=true&word_fields=text_uthmani,translation&translations=33&language=id';

/* ------------------------ publik ------------------------ */
export async function getChapters(){
  const hit = cacheGet('chapters');
  if(hit) return hit;
  const data = await getJSON(`${BASE}/chapters?language=id`);
  const list = (data.chapters || []).map(c => ({
    id: c.id,
    name: c.name_simple,
    arabic: c.name_arabic,
    translated: (c.translated_name && c.translated_name.name) || c.name_simple,
    verses: c.verses_count,
    pages: c.pages,
  }));
  cacheSet('chapters', list);
  return list;
}

export async function getByPage(page){
  const key = `page:${page}`;
  const hit = cacheGet(key);
  if(hit) return hit;
  const raw = await collect(`/verses/by_page/${page}?${COMMON}`);
  const list = raw.map(normalizeVerse);
  cacheSet(key, list);
  return list;
}

export async function getByJuz(juz){
  const key = `juz:${juz}`;
  const hit = cacheGet(key);
  if(hit) return hit;
  const raw = await collect(`/verses/by_juz/${juz}?${COMMON}`);
  const list = raw.map(normalizeVerse);
  cacheSet(key, list);
  return list;
}

/* setengah juz = 1 hizb (juz = 2 hizb) */
export async function getByHizb(hizb){
  const key = `hizb:${hizb}`;
  const hit = cacheGet(key);
  if(hit) return hit;
  const juz = Math.ceil(hizb / 2);
  const all = await getByJuz(juz);
  const list = all.filter(v => v.hizb === hizb);
  cacheSet(key, list);
  return list;
}

/* rubu' (rub' el hizb) = 1/4 hizb; 240 rubu' dalam Qur'an, 4 per juz */
export async function getByRub(rub){
  const key = `rub:${rub}`;
  const hit = cacheGet(key);
  if(hit) return hit;
  const juz = Math.ceil(rub / 8);   // 8 rubu' per juz (240 rubu' / 30 juz)
  const all = await getByJuz(juz);
  const list = all.filter(v => v.rub === rub);
  cacheSet(key, list);
  return list;
}

export async function getByAyah(surah, ayah){
  const key = `ayah:${surah}:${ayah}`;
  const hit = cacheGet(key);
  if(hit) return hit;
  const data = await getJSON(`${BASE}/verses/by_key/${surah}:${ayah}?${COMMON}`);
  const list = [normalizeVerse(data.verse)];
  cacheSet(key, list);
  return list;
}

/* Beberapa ayat sekaligus (untuk mode "per ayat" tanpa memuat 1 halaman penuh). */
export async function getAyahRange(surah, from, to, limit = 20){
  const list = [];
  for(let a = from; a <= Math.min(to, from + limit - 1); a++){
    try{ list.push(...await getByAyah(surah, a)); }catch{ /* lewati ayat gagal */ }
  }
  return list;
}

/* ---------------- timing kata resmi (QDC / QUL) ----------------
   Satu file audio per surah + `verse_timings` berisi segments
   [kataKe, mulaiMs, selesaiMs] yang ABSOLUT di dalam file surah.
   Sumber ini yang dipakai quran.com sendiri, jadi sorotan kata
   mengikuti waktu asli, bukan perkiraan panjang kata. */
const QDC_BASE = 'https://api.qurancdn.com/api/qdc';

export async function getSurahTimings(reciterId, surah){
  if(!reciterId) return null;
  const key = `timings:${reciterId}:${surah}`;
  const hit = cacheGet(key);
  if(hit) return hit;

  const data = await getJSON(`${QDC_BASE}/audio/reciters/${reciterId}/audio_files?chapter=${surah}&segments=true`);
  const file = (data.audio_files || [])[0];
  if(!file || !file.audio_url) return null;

  const verses = {};
  (file.verse_timings || []).forEach(vt => {
    if(!vt || !vt.verse_key) return;
    verses[vt.verse_key] = {
      from: Number(vt.timestamp_from) || 0,
      to: Number(vt.timestamp_to) || 0,
      segments: Array.isArray(vt.segments)
        ? vt.segments.map(s => [Number(s[0]), Number(s[1]), Number(s[2])])
        : [],
    };
  });

  const out = {
    surah: Number(surah),
    audioUrl: file.audio_url,
    durationMs: Number(file.duration) || null,
    verses,
    source: 'qdc',
  };
  cacheSet(key, out);
  return out;
}
/* -------------------------- audio -------------------------- */
const pad3 = n => String(n).padStart(3, '0');

export function audioUrlFor(verse, reciterId){
  const rec = RECITERS.find(r => r.id === reciterId) || RECITERS[0];
  return `${AUDIO_BASE}/${rec.folder}/${pad3(verse.surah)}${pad3(verse.ayah)}.mp3`;
}

/* ------------------------ utilitas ------------------------ */
export function formatTime(sec){
  if(!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TOTAL_PAGES = 604;
export const TOTAL_JUZ = 30;
export const TOTAL_HIZB = 60;
export const TOTAL_RUB = 240;
