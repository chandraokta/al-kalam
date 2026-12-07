/* =========================================================
   js/downloader.js — antrean unduhan audio offline.
   Aturan:
     - cakupan kecil (halaman / setengah juz / rubu' / rentang)
       diunduh seluruhnya saat cakupan dibuka
     - cakupan besar (juz, per ayat) mengandalkan unduhan
       saat ayat diputar
     - tersedia opsi unduh seluruh Al-Qur'an
   ========================================================= */

import { getAudio, putAudio } from './audiocache.js';

const CONCURRENCY = 2;

export class Downloader {
  constructor({ onUpdate = () => {} } = {}){
    this.onUpdate = onUpdate;
    this.queue = [];
    this.total = 0;
    this.done = 0;
    this.failed = 0;
    this.running = false;
    this.cancelled = false;
    this.label = '';
    this._active = 0;
    this._seen = new Set();
  }

  get busy(){ return this.running; }
  get pending(){ return this.queue.length + this._active; }

  /* tambahkan daftar URL; yang sudah tersimpan dilewati */
  async enqueue(urls, { label = '', keepExisting = false } = {}){
    this.cancelled = false;             // antrean baru boleh berjalan lagi
    if(!keepExisting){
      this.queue = [];
      this._seen.clear();
      this.done = 0;
      this.failed = 0;
    }
    this.label = label || this.label;

    let added = 0;
    const bulk = urls.length > 60;   // daftar besar: cek cache saat diunduh saja
    for(const url of urls){
      if(!url || this._seen.has(url)) continue;
      this._seen.add(url);
      if(!bulk && await getAudio(url)){ this.done += 1; continue; }
      this.queue.push(url);
      added += 1;
    }
    this.total = this.done + this.queue.length + this.failed;
    this._emit();
    if(added && !this.running) this._run();
    return added;
  }

  cancel(){
    this.cancelled = true;
    this.queue = [];
    this._emit();
  }

  async _run(){
    if(this.running) return;
    this.running = true;
    this.cancelled = false;
    this._emit();

    const worker = async () => {
      while(!this.cancelled){
        const url = this.queue.shift();
        if(!url) break;
        this._active += 1;
        try{
          if(!(await getAudio(url))){
            const res = await fetch(url, { mode: 'cors' });
            if(!res.ok) throw new Error('HTTP ' + res.status);
            const blob = await res.blob();
            const ok = await putAudio(url, blob);
            if(!ok) throw new Error('gagal menyimpan');
          }
          this.done += 1;
        }catch{
          this.failed += 1;
        }finally{
          this._active -= 1;
          this._emit();
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    this.running = false;
    this._emit();
    this.onUpdate(this.snapshot(), true);

    // ada sisa (mis. enqueue saat pembatalan) -> lanjutkan
    if(!this.cancelled && this.queue.length) this._run();
  }

  snapshot(){
    return {
      label: this.label,
      total: this.total,
      done: this.done,
      failed: this.failed,
      pending: this.pending,
      running: this.running,
      cancelled: this.cancelled,
    };
  }

  _emit(){
    this.onUpdate(this.snapshot(), false);
  }
}
