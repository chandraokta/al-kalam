const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const write = (f, s) => fs.writeFileSync(path.join(root, f), s);

/* ================= HTML ================= */
let html = read('index.html');
let missH = [];
const hrep = (from, to, label) => { if (html.includes(from)) html = html.replace(from, to); else missH.push(label || from.slice(0, 40)); };

hrep(`        <button class="lib-item is-active" data-scope="ayah">
          <span class="li-ico">◍</span><span>Per ayat</span>
        </button>
`, '', 'sidebar-ayah');
hrep('        <button class="haf-mode" data-hscope="ayah">Per ayat</button>\n', '', 'haf-chip-ayah');
hrep('Per ayat, halaman, juz, setengah juz, rubu\'.', "Per halaman, juz, setengah juz, rubu'.");
write('index.html', html);
console.log('HTML ' + (missH.length ? 'GAGAL: ' + missH.join(' | ') : 'ok'));

/* ================= app.js ================= */
let app = read('js/app.js');
let miss = [];
const rep = (from, to, label) => { if (app.includes(from)) app = app.replace(from, to); else miss.push(label || from.slice(0, 50)); };

/* -- hapus cakupan per ayat: migrasi state -- */
rep("  scope: saved.scope || 'page',", "  scope: saved.scope === 'ayah' ? 'range' : (saved.scope || 'page'),", 'state-scope');
rep("  ayahTo: saved.ayahTo || 3,", "  ayahTo: Math.max(saved.ayahTo || 3, saved.ayah || 1),", 'state-ayahTo');

/* -- helper rubu' per juz -- */
rep("const halfJuzOf = hizb => Math.ceil((Number(hizb) || 1) / 2);",
`const halfJuzOf = hizb => Math.ceil((Number(hizb) || 1) / 2);

/* 240 rubu' = 30 juz x 8 rubu': ditampilkan per juz, mis. 1.1 … 30.8 */
const rubJuzOf = rub => Math.ceil((Number(rub) || 1) / 8);
const rubPartOf = rub => ((Math.max(1, Number(rub) || 1) - 1) % 8) + 1;
const rubName = rub => \`\${rubJuzOf(rub)}.\${rubPartOf(rub)}\`;`, 'rub-helpers');

rep("    case 'rub' : return `Rubu' ${state.rub} / ${TOTAL_RUB}`;",
"    case 'rub' : return `Juz ${rubJuzOf(state.rub)} · Rubu' ${rubPartOf(state.rub)}/8 — ${state.rub}/${TOTAL_RUB}`;", 'scopeLabel-rub');

rep(`      if(state.scope === 'half'){
        o.textContent = halfName(i);
        o.title = \`Juz \${halfJuzOf(i)} · \${halfPartText(i)}\`;
      }`,
`      if(state.scope === 'half'){
        o.textContent = halfName(i);
        o.title = \`Juz \${halfJuzOf(i)} · \${halfPartText(i)}\`;
      }
      if(state.scope === 'rub'){
        o.textContent = rubName(i);
        o.title = \`Juz \${rubJuzOf(i)} · Rubu' \${rubPartOf(i)}/8\`;
      }`, 'rub-options');

rep(`  }else if(state.scope === 'half'){
    dom.unitLabel.textContent = \`Juz \${halfName(value)} · \${halfPartText(value)} — \${value}/\${total}\`;
  }else{`,
`  }else if(state.scope === 'half'){
    dom.unitLabel.textContent = \`Juz \${halfName(value)} · \${halfPartText(value)} — \${value}/\${total}\`;
  }else if(state.scope === 'rub'){
    dom.unitLabel.textContent = \`Juz \${rubJuzOf(value)} · Rubu' \${rubPartOf(value)}/8 — \${value}/\${total}\`;
  }else{`, 'unitLabel-rub');

rep(`      o.textContent = (max === TOTAL_HIZB) ? halfName(i) : String(i);
      s.append(o);`,
`      o.textContent = (max === TOTAL_HIZB) ? halfName(i) : (max === TOTAL_RUB ? rubName(i) : String(i));
      if(max === TOTAL_RUB) o.title = \`Juz \${rubJuzOf(i)} · Rubu' \${rubPartOf(i)}/8\`;
      s.append(o);`, 'mkNum-rub');

/* -- applyScope: 'ayah' dialihkan ke range -- */
rep(`function applyScope(scope){
  state.scope = scope;`,
`function applyScope(scope){
  if(scope === 'ayah'){ scope = 'range'; state.ayahTo = Math.max(state.ayahTo || state.ayah, state.ayah); }
  state.scope = scope;`, 'applyScope');

/* -- surahSelect: pilih surah -> rentang "Pilih ayat & surat" -- */
rep(`  state.surah = Number(dom.surahSelect.value);
  state.ayah = 1;
  state.scope = 'ayah';
  updateHafLabel();
  document.querySelectorAll('[data-scope]').forEach(b => b.classList.toggle('is-active', b.dataset.scope === 'ayah'));
  persist();
  loadUnit({ autoplay: true });`,
`  state.surah = Number(dom.surahSelect.value);
  state.ayah = 1;
  state.ayahTo = Math.min(3, surahVerseCount(state.surah));
  state.scope = 'range';
  updateHafLabel();
  document.querySelectorAll('[data-scope]').forEach(b => b.classList.toggle('is-active', b.dataset.scope === 'range'));
  persist();
  syncUnitControls();
  loadUnit({ autoplay: true });`, 'surahSelect');

/* -- hash 'a' -> range 1 ayat -- */
rep("  if(k === 'a'){ const [s, a] = String(val).split(':').map(Number); state.scope = 'ayah'; state.surah = s || 1; state.ayah = a || 1; }",
"  if(k === 'a'){ const [s, a] = String(val).split(':').map(Number); state.scope = 'range'; state.surah = s || 1; state.ayah = a || 1; state.ayahTo = state.ayah; }", 'hash-a');

/* -- URL ?scope=ayah -> range -- */
rep("  if(['ayah', 'page', 'juz', 'half', 'rub', 'range'].includes(qp.get('scope'))) state.scope = qp.get('scope');",
"  const qs = qp.get('scope');\n  if(qs === 'ayah') state.scope = 'range';\n  else if(['page', 'juz', 'half', 'rub', 'range'].includes(qs)) state.scope = qs;\n  if(state.scope === 'range') state.ayahTo = Math.max(state.ayahTo || 1, state.ayah);", 'url-scope');

/* -- teks onboarding -- */
rep("      'Per halaman (604) · Per juz (30) · Setengah juz · Per rubu’ (240) · Per ayat · Pilih ayat & surat.',",
"      'Per halaman (604) · Per juz (30) · Setengah juz · Per rubu’ (240) · Pilih ayat & surat.',", 'onboard-text');

write('js/app.js', app);
console.log('app.js ' + (miss.length ? 'GAGAL: ' + miss.join(' | ') : 'ok'));

/* ================= SW ================= */
let sw = read('sw.js');
sw = sw.replace(/alkalam-v\d+/, 'alkalam-v59');
write('sw.js', sw);
console.log('sw v59');
