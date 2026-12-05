/* =========================================================
   js/render.js — daftar antrean (track) + strip arti perkata
   ========================================================= */

import { translitOf } from './api.js';

function el(tag, cls, text){
  const n = document.createElement(tag);
  if(cls) n.className = cls;
  if(text != null) n.textContent = text;
  return n;
}


/**
 * Render seluruh antrean.
 * @param {HTMLElement} container
 * @param {Array} verses
 * @param {Object} opts { mode, currentKey, durationOf(key)->number|null, onPick }
 */
export function renderQueue(container, verses, opts = {}){
  container.textContent = '';
  if(!verses.length){
    container.append(el('div', 'queue-empty', 'Tidak ada ayat untuk cakupan ini.'));
    return;
  }
  const frag = document.createDocumentFragment();
  verses.forEach((v, i) => frag.append(trackRow(v, i, opts)));
  container.append(frag);
  markCurrent(container, opts.currentKey, false);
}

/* Baris antrean mengikuti tampilan teks yang aktif (boleh lebih dari satu) */
function trackRow(v, i, opts){
  const m = opts.modes || { arab: true };
  const row = el('div', 'track');
  row.dataset.key = v.key;
  row.tabIndex = 0;
  row.setAttribute('role', 'option');
  row.setAttribute('aria-label', `Ayat ${v.ayah}`);

  const num = el('span', 't-num', String(v.ayah));
  const main = el('div', 't-main');

  if(m.arab) main.append(el('div', 't-ar', v.arabic));
  if(m.arti && v.translation) main.append(el('div', 't-sub', v.translation));
  if(m.translit && v.transliteration) main.append(el('div', 't-tl', translitOf(v, opts.translitScheme)));
  if(m.perkata && v.words && v.words.length){
    const words = v.words.filter(w => w.id).slice(0, 8).map(w => `${w.arabic} ${w.id}`).join(' · ');
    if(words) main.append(el('div', 't-sub t-perkata', words));
  }
  if(!main.childNodes.length) main.append(el('div', 't-sub', ''));

  const dur = el('span', 't-dur', '—');
  const known = opts.durationOf ? opts.durationOf(v.key) : null;
  if(known) dur.textContent = fmt(known);
  row.dataset.durKey = v.key;

  row.append(num, main, dur);

  const pick = () => opts.onPick && opts.onPick(v);
  row.addEventListener('click', pick);
  row.addEventListener('keydown', e => {
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); pick(); }
  });
  return row;
}

const fmt = s => {
  const m = Math.floor(s / 60), x = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`;
};

/* Tandai ayat aktif + (opsional) gulirkan ke tampilan */
export function markCurrent(container, key, scroll = true){
  const prev = container.querySelector('.track.is-current');
  if(prev){
    prev.classList.remove('is-current');
    prev.setAttribute('aria-selected', 'false');
  }
  if(!key) return;
  const node = container.querySelector(`.track[data-key="${key}"]`);
  if(!node) return;
  node.classList.add('is-current');
  node.setAttribute('aria-selected', 'true');
  if(scroll){
    // gulir HANYA di dalam daftar antrean (jangan pernah menggulir halaman,
    // karena itu membuat topbar ikut hilang)
    const list = container.closest('.queue-body') || container;
    if(!list || list === container) return;
    const box = list.getBoundingClientRect();
    const r = node.getBoundingClientRect();
    const above = r.top < box.top + 8;
    const below = r.bottom > box.bottom - 8;
    if(above || below){
      list.scrollTop += r.top - box.top - 8;
    }
  }
}

/* Perbarui label durasi setelah metadata diketahui */
export function setDuration(container, key, seconds){
  const node = container.querySelector(`.track[data-key="${key}"] .t-dur`);
  if(node && seconds) node.textContent = fmt(seconds);
}

/* Strip arti perkata pada panel now playing */
export function renderWordsStrip(container, verse, activeIndex = -1){
  container.textContent = '';
  if(!verse || !verse.words.length) return;
  verse.words.forEach((w, i) => {
    const chip = el('div', 'word');
    chip.dataset.wordIndex = String(i);
    chip.append(el('span', 'word-arabic', w.arabic));
    if(w.id) chip.append(el('span', 'word-id', w.id));
    if(i === activeIndex) chip.classList.add('is-active');
    container.append(chip);
  });
}

export function markWord(container, index){
  const chips = container.querySelectorAll('.word');
  chips.forEach(c => c.classList.remove('is-active'));
  const t = chips[index];
  if(!t) return;
  t.classList.add('is-active');

  // geser strip (RTL) agar kata aktif terlihat; tidak pernah menggulir halaman
  const box = container.getBoundingClientRect();
  const r = t.getBoundingClientRect();
  if(r.right > box.right - 4 || r.left < box.left + 4){
    container.scrollLeft += (r.left - box.left) - (box.width - r.width) / 2;
  }
}
