/* =========================================================
   js/audiocache.js — simpan audio yang pernah diputar ke
   IndexedDB, supaya pembukaan berikutnya bisa tanpa internet.
   Menyimpan waktu simpan agar bisa dibatasi ukurannya.
   ========================================================= */

const DB_NAME = 'alkalam-media';
const STORE = 'audio';
const VERSION = 1;
const MAX_BYTES = 200 * 1024 * 1024;       // batas satu berkas
const BUDGET_BYTES = 2 * 1024 * 1024 * 1024;   // batas total di perangkat (2 GB)

let dbPromise = null;
let totals = null;                  // { count, bytes } dihitung sekali, lalu dijaga

function openDB(){
  if(dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if(!('indexedDB' in window)){ reject(new Error('indexedDB tidak tersedia')); return; }
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if(!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch(err => { dbPromise = null; throw err; });
  return dbPromise;
}

function store(mode){
  return openDB().then(db => db.transaction(STORE, mode).objectStore(STORE));
}

export async function getAudio(url){
  try{
    const st = await store('readonly');
    const rec = await new Promise((resolve, reject) => {
      const g = st.get(url);
      g.onsuccess = () => resolve(g.result || null);
      g.onerror = () => reject(g.error);
    });
    if(!rec) return null;
    return rec.b || rec;                 // dukung bentuk lama (blob langsung)
  }catch{ return null; }
}

export async function hasAudio(url){
  return !!(await getAudio(url));
}

/* semua entri + waktu simpan */
async function entries(){
  const st = await store('readonly');
  return await new Promise((resolve, reject) => {
    const keysReq = st.getAllKeys();
    keysReq.onerror = () => reject(keysReq.error);
    keysReq.onsuccess = async () => {
      const keys = keysReq.result || [];
      const out = [];
      for(const k of keys){
        const rec = await new Promise((res, rej) => {
          const g = st.get(k);
          g.onsuccess = () => res(g.result || null);
          g.onerror = () => rej(g.error);
        });
        if(rec) out.push({ key: k, t: rec.t || 0, size: (rec.b || rec).size || 0 });
      }
      resolve(out);
    };
  });
}

export async function putAudio(url, blob){
  if(!blob || !blob.size || blob.size > MAX_BYTES) return false;
  try{
    const st = await store('readwrite');
    await new Promise((resolve, reject) => {
      const p = st.put({ b: blob, t: Date.now(), size: blob.size }, url);
      p.onsuccess = () => resolve();
      p.onerror = () => reject(p.error);
    });
    await prune();
    if(!totals) totals = await computeTotals();
    totals = { count: totals.count + 1, bytes: totals.bytes + blob.size };
    if(totals.bytes > BUDGET_BYTES) await prune();
    return true;
  }catch{ return false; }
}

/* buang berkas paling lama bila melebihi anggaran */
export async function prune(){
  try{
    if(!totals) totals = await computeTotals();
    if(totals.bytes <= BUDGET_BYTES) return 0;
    const rows = await entries();
    rows.sort((a, b) => a.t - b.t);
    let total = totals.bytes;
    let removed = 0;
    for(const r of rows){
      if(total <= BUDGET_BYTES * 0.8) break;
      await removeAudio(r.key);
      total -= r.size;
      removed += 1;
    }
    return removed;
  }catch{ return 0; }
}

async function computeTotals(){
  try{
    const rows = await entries();
    return { count: rows.length, bytes: rows.reduce((s, r) => s + r.size, 0) };
  }catch{ return { count: 0, bytes: 0 }; }
}

export async function removeAudio(url){
  try{
    const st = await store('readwrite');
    await new Promise((resolve, reject) => {
      const d = st.delete(url);
      d.onsuccess = () => resolve();
      d.onerror = () => reject(d.error);
    });
    if(totals) totals = { count: Math.max(0, totals.count - 1), bytes: 0 };
    totals = null;                      // dihitung ulang saat dibutuhkan
    return true;
  }catch{ return false; }
}

export async function audioStats(){
  try{
    if(!totals) totals = await computeTotals();
    return { count: totals.count, bytes: totals.bytes, budget: BUDGET_BYTES };
  }catch{ return { count: 0, bytes: 0, budget: BUDGET_BYTES }; }
}

export async function clearAudio(){
  try{
    const st = await store('readwrite');
    await new Promise((resolve, reject) => {
      const c = st.clear();
      c.onsuccess = () => resolve();
      c.onerror = () => reject(c.error);
    });
    totals = { count: 0, bytes: 0 };
    return true;
  }catch{ return false; }
}

/* bersihkan berkas lama (audio satu-surah) yang tidak dipakai lagi */
export async function cleanupLegacy(){
  try{
    const rows = await entries();
    let removed = 0;
    for(const r of rows){
      if(String(r.key).includes('/qdc/') || String(r.key).includes('quranicaudio.com')){
        await removeAudio(r.key);
        removed += 1;
      }
    }
    return removed;
  }catch{ return 0; }
}
