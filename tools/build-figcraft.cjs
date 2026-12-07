/* =========================================================
   tools/build-figcraft.cjs
   Menyusun dokumen FigCraft (.figcraft) untuk Al-Kalam Player
   versi gelap: sidebar · now playing + cover · antrean.
   Skema mengikuti format "figcraft" v1.
   ========================================================= */
const fs = require('node:fs');
const path = require('node:path');

const hex = h => {
  const n = parseInt(h.replace('#', ''), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a: 1 };
};
const rgba = (h, a) => ({ ...hex(h), a });

const C = {
  bg: hex('#0B0F0C'),
  sidebar: hex('#090D0A'),
  panel: hex('#121A15'),
  panel2: hex('#16211A'),
  panel3: hex('#1B2A20'),
  line: hex('#223026'),
  lineSoft: hex('#1A2620'),
  ink: hex('#E9F2EA'),
  ink2: hex('#C6D8CB'),
  muted: hex('#8FA596'),
  muted2: hex('#6E8478'),
  green: hex('#4FB477'),
  greenSoft: hex('#7FB08A'),
  gold: hex('#D8B25E'),
  dark: hex('#060A07'),
  white: hex('#FFFFFF'),
  coverA: hex('#14453C'),
  coverB: hex('#0A2A24'),
};

class Doc {
  constructor(name) { this.name = name; this.nodes = {}; this.next = 1; this.pageId = null; }
  page(name = 'Page 1', bg = C.bg) {
    const id = this.next++;
    this.nodes[id] = {
      id, name, type: 'page', background: bg, flows: [],
      prototype: { device: 'None', background: hex('#1E1E1E'), rotation: 'portrait' },
      children: [], width: 0, height: 0,
    };
    this.pageId = id;
    return id;
  }
  frame(parent, name, x, y, w, h, fill, opts = {}) {
    const id = this.next++;
    this.nodes[id] = {
      id, name, type: 'frame', parent, children: [],
      transform: [1, 0, 0, 1, x, y], width: w, height: h,
      fills: fill ? [{ type: 'solid', color: fill, opacity: 1, visible: true, blend: 'normal' }] : [],
      strokes: opts.stroke ? [{ type: 'solid', color: opts.stroke, opacity: 1, visible: true, blend: 'normal' }] : [],
      stroke: { weight: opts.strokeWeight ?? 1, align: 'inside', sides: null, cap_start: 'none', cap_end: 'none', join: 'miter', miter_limit: 4, dashes: [] },
      corners: { radii: Array(4).fill(opts.radius ?? 0), smoothing: 0 },
      clip: opts.clip ?? true,
    };
    this.nodes[parent].children.push(id);
    return id;
  }
  rect(parent, name, x, y, w, h, fill, opts = {}) {
    const id = this.next++;
    const node = {
      id, name, type: 'rectangle', parent, blend: 'normal',
      transform: [1, 0, 0, 1, x, y], width: w, height: h,
      fills: [{ type: 'solid', color: fill, opacity: opts.opacity ?? 1, visible: true, blend: 'normal' }],
      corners: { radii: Array(4).fill(opts.radius ?? 0), smoothing: 0 },
    };
    if (opts.stroke) {
      node.strokes = [{ type: 'solid', color: opts.stroke, opacity: 1, visible: true, blend: 'normal' }];
      node.stroke = { weight: opts.strokeWeight ?? 1, align: 'inside', sides: null, cap_start: 'none', cap_end: 'none', join: 'miter', miter_limit: 4, dashes: [] };
    }
    if (opts.rotation) node.rotation = opts.rotation;
    this.nodes[id] = node;
    this.nodes[parent].children.push(id);
    return id;
  }
  text(parent, name, characters, x, y, size, fill, opts = {}) {
    const id = this.next++;
    this.nodes[id] = {
      id, name, type: 'text', characters, parent, blend: 'normal',
      transform: [1, 0, 0, 1, x, y],
      width: opts.width ?? 300,
      height: opts.height ?? Math.round(size * 1.4),
      auto_resize: 'none',
      style: {
        font_family: opts.font ?? 'Inter',
        font_style: opts.weight ?? 'Regular',
        font_size: size,
        line_height: { unit: 'pixels', value: opts.lineHeight ?? 1.4 },
        letter_spacing: { unit: 'percent', value: opts.tracking ?? 0 },
        decoration: 'none', case: opts.case ?? 'original', fills: null, link: null,
      },
      fills: [{ type: 'solid', color: fill, opacity: 1, visible: true, blend: 'normal' }],
    };
    this.nodes[parent].children.push(id);
    return id;
  }
  toJSON() {
    return {
      format: 'figcraft', version: 1, imageIndex: [], name: this.name,
      pages: [this.pageId], nodes: this.nodes, next_id: this.next,
      styles: [], variables: { collections: [], variables: [] },
      current_page: this.pageId, document_colors: [], comments: [],
    };
  }
}

const estWidth = (s, size, arabic) => Math.ceil([...s].length * size * (arabic ? 0.52 : 0.56));

/* =========================================================
   Layout pemutar (dipakai frame 1 dan 3)
   ========================================================= */
function framePlayer(doc, page, ox, opts = {}) {
  const W = 1440, H = 900;
  const mode = opts.mode || 'arab';
  const showWords = mode === 'perkata';
  const f = doc.frame(page, opts.name || 'Pemutar', ox, 0, W, H, C.bg);

  /* ---------- SIDEBAR ---------- */
  doc.rect(f, 'Sidebar', 0, 0, 264, 786, C.sidebar);
  doc.rect(f, 'Sidebar garis', 263, 0, 1, 786, C.line);

  doc.rect(f, 'Brand dot', 24, 24, 11, 11, C.green, { radius: 4 });
  doc.text(f, 'Brand', 'Al-Kalam', 44, 19, 16, C.ink, { weight: 'Bold', width: 150 });
  doc.text(f, 'Brand tag', "QUR'AN PLAYER", 44, 40, 10.5, C.muted2, { tracking: 8, width: 150 });

  doc.text(f, 'Label pustaka', 'PILIHAN MENGHAFAL', 24, 82, 10.5, C.muted2, { weight: 'Bold', tracking: 12, width: 120 });
  const libs = [['⌗', 'Pilih ayat & surat', 108, false, true], ['◍', 'Per ayat', 140, false], ['▤', 'Per halaman', 170, true], ['▦', 'Per juz', 200, false], ['◫', 'Setengah juz', 230, false], ['◩', 'Per rubu\'', 260, false]];
  libs.forEach(([ico, label, y, active, type1]) => {
    if (type1) doc.rect(f, 'Pustaka tipe 1', 16, y - 6, 232, 31, hex('#1D2417'), { radius: 9, stroke: hex('#D8B25E') });
    else if (active) doc.rect(f, 'Pustaka aktif', 16, y - 6, 232, 31, C.panel3, { radius: 9 });
    const icoColor = type1 ? hex('#D8B25E') : (active ? C.green : C.muted2);
    const labelColor = type1 ? hex('#F0E3C2') : (active ? C.white : C.ink2);
    doc.text(f, `Ikon ${label}`, ico, 26, y, 12, icoColor, { width: 20 });
    doc.text(f, `Label ${label}`, label, 48, y - 1, 13.5, labelColor, { weight: (active || type1) ? 'SemiBold' : 'Regular', width: 180 });
  });

  doc.text(f, 'Label qari', 'QARI', 24, 300, 10.5, C.muted2, { weight: 'Bold', tracking: 12, width: 120 });
  doc.rect(f, 'Select qari', 16, 316, 232, 38, C.panel2, { radius: 9, stroke: C.line });
  doc.text(f, 'Qari nilai', 'Mishary Alafasy', 28, 328, 13, C.ink, { width: 190 });

  doc.text(f, 'Label teks', 'TAMPILAN TEKS', 24, 378, 10.5, C.muted2, { weight: 'Bold', tracking: 12, width: 160 });
  const modes = [['Arab', 16, 394, true], ['Terjemahan', 129, 394, false], ['Transliterasi', 16, 427, false], ['Arti perkata', 129, 427, false]];
  modes.forEach(([label, x, y, active]) => {
    const isActive = showWords ? label === 'Arti perkata' : active;
    doc.rect(f, `Mode ${label}`, x, y, 113, 30, isActive ? C.green : C.panel2, { radius: 8, stroke: isActive ? C.green : C.line });
    doc.text(f, `Mode ${label} label`, label, x + 11, y + 8, 12, isActive ? hex('#06210F') : C.muted, { weight: 'SemiBold', width: 100 });
  });

  doc.rect(f, 'Tombol lirik', 16, 704, 232, 44, C.panel2, { radius: 10, stroke: C.line });
  doc.text(f, 'Tombol lirik label', '⛶  Lirik layar penuh', 36, 717, 13, C.ink, { weight: 'SemiBold', width: 200 });
  doc.text(f, 'Hint mini', 'F  lirik   ·   Spasi  putar', 24, 760, 11, C.muted2, { width: 220 });

  /* ---------- TOPBAR ---------- */
  doc.rect(f, 'Topbar', 264, 0, W - 264, 56, C.bg);
  doc.rect(f, 'Topbar garis', 264, 55, W - 264, 1, C.line);
  doc.text(f, 'Surah select', '2. Al-Baqarah', 288, 20, 13, C.ink, { weight: 'SemiBold', width: 170 });
  doc.text(f, 'Pemisah', '/', 452, 20, 13, C.muted2, { width: 12 });
  doc.text(f, 'Unit kind', 'HALAMAN', 474, 21, 10.5, C.muted2, { weight: 'Bold', tracking: 10, width: 80 });
  doc.text(f, 'Unit value', '2', 552, 19, 13, C.ink, { weight: 'SemiBold', width: 24 });
  doc.text(f, 'Unit total', 'dari 604', 580, 21, 12, C.muted2, { width: 80 });
  doc.rect(f, 'Topbar hafalan', 872, 12, 180, 34, hex('#14301F'), { radius: 10, stroke: hex('#4FB477') });
  doc.text(f, 'Topbar hafalan label', '◎  Hafal Halaman Ini', 884, 21, 11.5, C.ink, { weight: 'Bold', width: 168 });

  doc.rect(f, 'Nav prev btn', 1064, 13, 172, 32, C.panel2, { radius: 9, stroke: C.line });
  doc.text(f, 'Nav prev text', '‹ Halaman sebelumnya', 1075, 22, 11.5, C.ink2, { weight: 'SemiBold', width: 156 });
  doc.rect(f, 'Nav next btn', 1244, 13, 172, 32, C.panel2, { radius: 9, stroke: C.line });
  doc.text(f, 'Nav next text', 'Halaman berikutnya ›', 1255, 22, 11.5, C.ink2, { weight: 'SemiBold', width: 156 });

  /* ---------- COVER ---------- */
  const cx = 490, cy = 200, cs = 310;
  doc.frame(f, 'Cover', cx, cy, cs, cs, C.coverB, { radius: 16 });
  doc.rect(f, 'Cover glow', cx + 150, cy - 60, 220, 220, rgba('#D8B25E', 0.07), { radius: 999 });
  doc.rect(f, 'Cover glow 2', cx - 90, cy + 170, 240, 240, rgba('#4FB477', 0.08), { radius: 999 });
  doc.rect(f, 'Cover nomor box', cx + 14, cy + 14, 44, 22, rgba('#000000', 0.22), { radius: 6, stroke: rgba('#FFFFFF', 0.22) });
  doc.text(f, 'Cover nomor', '2:1', cx + 21, cy + 19, 11, rgba('#FFFFFF', 0.75), { weight: 'SemiBold', tracking: 6, width: 40 });
  const cAr = 'البقرة';
  const cArW = estWidth(cAr, 62, true);
  doc.text(f, 'Cover arab', cAr, cx + (cs - cArW) / 2, cy + 118, 62, hex('#F3F8F2'), { font: 'Amiri', width: cArW + 12 });
  doc.text(f, 'Cover caption', 'Al-Baqarah · Juz 1', cx + 16, cy + cs - 30, 11.5, rgba('#FFFFFF', 0.62), { width: 240 });

  /* ---------- NOW PLAYING ---------- */
  doc.text(f, 'Kicker', 'SEDANG DIPUTAR', 540, 528, 10.5, C.muted2, { weight: 'Bold', tracking: 14, width: 220 });
  doc.text(f, 'Judul', 'Al-Baqarah · Ayat 1', 486, 550, 22, C.ink, { weight: 'Bold', width: 400 });
  doc.text(f, 'Sub', 'Mishary Alafasy · Juz 1 · Hal. 2', 486, 588, 13, C.muted, { width: 400 });

  if (showWords) {
    const words = [['الٓمٓ', 'Alif lām mīm'], ['ذَٰلِكَ', 'itu'], ['ٱلْكِتَٰبُ', 'Kitab'], ['لَا', 'tidak'], ['رَيْبَ', 'keraguan']];
    let wx = 486;
    words.forEach(([ar, id], i) => {
      const w = Math.max(74, estWidth(ar, 18, true) + 22);
      doc.rect(f, `Kata ${i + 1}`, wx, 614, w, 52, i === 1 ? rgba('#4FB477', 0.16) : C.panel2, { radius: 9, stroke: i === 1 ? C.green : C.line });
      doc.text(f, `Kata ${i + 1} arab`, ar, wx + 10, 620, 18, C.ink, { font: 'Amiri', width: w - 16 });
      doc.text(f, `Kata ${i + 1} arti`, id, wx + 8, 646, 10, C.muted, { width: w - 12 });
      wx += w + 7;
    });
  }

  /* ---------- BAR PEMUTAR TETAP ---------- */
  doc.rect(f, 'Playerbar', 0, 786, W, 114, hex('#090E0B'));
  doc.rect(f, 'Playerbar garis', 0, 786, W, 1, C.line);
  doc.text(f, 'PB judul', 'Al-Baqarah · Ayat 1', 22, 804, 13.5, C.ink, { weight: 'Bold', width: 280 });
  doc.text(f, 'PB sub', 'Mishary Alafasy · Juz 1 · Hal. 2', 22, 826, 11.5, C.muted2, { width: 280 });

  doc.text(f, 'Repeat', '⟲ 1×', 556, 800, 12, C.ink2, { weight: 'SemiBold', width: 58 });
  doc.text(f, 'Prev', '⏮', 642, 797, 16, C.ink2, { width: 24 });
  doc.rect(f, 'Play', 686, 790, 48, 48, C.green, { radius: 999 });
  doc.text(f, 'Play icon', '▶', 703, 803, 15, hex('#04150B'), { width: 24 });
  doc.text(f, 'Next', '⏭', 748, 797, 16, C.ink2, { width: 24 });
  doc.text(f, 'Speed', '1×', 800, 800, 12, C.ink2, { weight: 'SemiBold', width: 26 });
  doc.text(f, 'AB', 'A–B', 842, 800, 12, C.ink2, { weight: 'SemiBold', width: 36 });

  doc.text(f, 'Waktu kini', '00:00', 372, 843, 11, C.muted, { width: 46 });
  doc.rect(f, 'Seek track', 420, 849, 620, 4, C.panel3, { radius: 999 });
  doc.rect(f, 'Seek isi', 420, 849, 10, 4, C.green, { radius: 999 });
  doc.text(f, 'Waktu total', '00:07', 1046, 843, 11, C.muted, { width: 50 });

  doc.text(f, 'Vol ikon kiri', '🔈', 1276, 843, 11, C.muted2, { width: 16 });
  doc.rect(f, 'Vol track', 1300, 849, 100, 4, C.panel3, { radius: 999 });
  doc.text(f, 'Vol ikon kanan', '🔊', 1408, 843, 11, C.muted2, { width: 16 });


  /* ---------- ANTREAN ---------- */
  const qx = 1010;
  doc.rect(f, 'Panel antrean', qx, 56, W - qx, 730, C.panel);
  doc.rect(f, 'Antrean garis', qx, 56, 1, 730, C.line);
  doc.text(f, 'Judul antrean', 'Antrean', qx + 20, 72, 14, C.ink, { weight: 'Bold', width: 120 });
  doc.text(f, 'Meta antrean', '5 ayat · Halaman 2 / 604', qx + 200, 75, 11.5, C.muted2, { width: 210 });
  doc.rect(f, 'Antrean header garis', qx, 100, W - qx, 1, C.lineSoft);

  const tracks = [
    { n: '1', ar: 'الٓمٓ', sub: 'Alif Lām Mīm.', dur: '00:07', cur: true },
    { n: '2', ar: 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ فِيهِ هُدًى', sub: 'Kitab (Al-Qur’an) ini tidak ada keraguan padanya; petun…', dur: '00:08' },
    { n: '3', ar: 'ٱلَّذِينَ يُؤْمِنُونَ بِٱلْغَيْبِ وَيُقِيمُونَ', sub: '(Yaitu) mereka yang beriman kepada yang gaib, mela…', dur: '00:11' },
    { n: '4', ar: 'وَٱلَّذِينَ يُؤْمِنُونَ بِمَا أُنزِلَ إِلَيْكَ', sub: 'dan mereka beriman kepada (Alquran) yang diturunk…', dur: '00:15' },
    { n: '5', ar: 'أُو۟لَٰٓئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ', sub: 'Merekalah yang mendapat petunjuk dari Tuhannya, d…', dur: '00:11' },
  ];
  tracks.forEach((t, i) => {
    const y = 116 + i * 58;
    if (t.cur) doc.rect(f, `Trek ${i + 1} aktif`, qx + 8, y - 8, W - qx - 19, 50, rgba('#4FB477', 0.12), { radius: 9, stroke: rgba('#4FB477', 0.35) });
    doc.text(f, `Trek ${i + 1} nomor`, t.n, qx + 18, y + 8, 11.5, t.cur ? C.green : C.muted2, { width: 18 });
    const arW = Math.min(300, estWidth(t.ar, 17, true));
    doc.text(f, `Trek ${i + 1} arab`, t.ar, qx + 400 - arW, y, 17, C.ink, { font: 'Amiri', width: arW + 8 });
    doc.text(f, `Trek ${i + 1} arti`, t.sub, qx + 44, y + 26, 11.5, C.muted, { width: 320 });
    doc.text(f, `Trek ${i + 1} durasi`, t.dur, qx + 374, y + 8, 11, C.muted2, { width: 40 });
  });

  /* ---------- LIRIK OTOMATIS (kaca transparan di area panggung) ---------- */
  const dx = 264, dy = 64, dw = W - dx - 430, dh = 300;
  doc.rect(f, 'Dock kaca', dx, dy, dw, dh, rgba('#070B08', 0.80), { radius: 16, stroke: rgba('#7AA484', 0.18) });
  doc.text(f, 'Dock label', 'SURAH 2 · AYAT 1 · JUZ 1', dx + 18, dy + 16, 10.5, hex('#9DBBA7'), { weight: 'Bold', tracking: 10, width: 320 });
  doc.rect(f, 'Dock mode', dx + dw - 250, dy + 10, 52, 24, rgba('#FFFFFF', 0.06), { radius: 8, stroke: rgba('#FFFFFF', 0.14) });
  doc.text(f, 'Dock mode teks', 'Arab', dx + dw - 240, dy + 16, 10.5, hex('#DCEAE0'), { weight: 'SemiBold', width: 44 });
  doc.rect(f, 'Dock ikuti', dx + dw - 192, dy + 10, 54, 24, C.green, { radius: 8 });
  doc.text(f, 'Dock ikuti teks', 'Ikuti', dx + dw - 182, dy + 16, 10.5, hex('#06210F'), { weight: 'SemiBold', width: 44 });
  doc.text(f, 'Dock full', '⛶', dx + dw - 128, dy + 14, 12, C.muted, { width: 20 });
  doc.text(f, 'Dock tutup', '✕', dx + dw - 96, dy + 14, 12, C.muted, { width: 20 });

  const dockVerses = [
    ['2:1 · hal. 2', 'الٓمٓ', true],
    ['2:2 · hal. 2', 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ فِيهِ هُدًى لِّلْمُتَّقِينَ', false],
    ['2:3 · hal. 2', 'ٱلَّذِينَ يُؤْمِنُونَ بِٱلْغَيْبِ وَيُقِيمُونَ ٱلصَّلَوٰةَ', false],
  ];
  dockVerses.forEach(([meta, ar, cur], i) => {
    const y = dy + 46 + i * 74;
    doc.text(f, `Dock meta ${i + 1}`, meta, dx + 18, y, 9.5, hex('#7E9A87'), { width: 160 });
    const arW = Math.min(dw - 60, estWidth(ar, cur ? 25 : 21, true));
    doc.text(f, `Dock ayat ${i + 1}`, ar, dx + dw - 22 - arW, y + 14, cur ? 25 : 21,
      cur ? C.white : rgba('#FFFFFF', 0.55), { font: 'Amiri', width: arW + 8 });
  });

  return f;
}

/* =========================================================
   Frame 2 — Lirik layar penuh
   ========================================================= */
function frameLyric(doc, page, ox) {
  const W = 1440, H = 900;
  const f = doc.frame(page, 'Lirik · Layar penuh', ox, 0, W, H, C.dark);

  doc.rect(f, 'Glow atas', 0, 0, W, 420, rgba('#4FB477', 0.12));
  doc.rect(f, 'Glow bawah', 880, 540, 560, 360, rgba('#D8B25E', 0.08));

  doc.text(f, 'Label', 'AL-BAQARAH · AYAT 1 · JUZ 1', 38, 32, 12.5, hex('#9DBBA7'), { weight: 'SemiBold', tracking: 12, width: 420 });

  doc.rect(f, 'Chip mode', 1224, 26, 96, 30, rgba('#FFFFFF', 0.06), { radius: 9, stroke: rgba('#FFFFFF', 0.14) });
  doc.text(f, 'Chip mode label', 'Terjemahan', 1234, 34, 12, hex('#DCEAE0'), { weight: 'SemiBold', width: 84 });
  doc.rect(f, 'Chip tutup', 1330, 26, 72, 30, rgba('#FFFFFF', 0.06), { radius: 9, stroke: rgba('#FFFFFF', 0.14) });
  doc.text(f, 'Chip tutup label', 'Tutup ✕', 1339, 34, 12, hex('#DCEAE0'), { weight: 'SemiBold', width: 64 });

  const prevAr = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
  const nextAr = 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ فِيهِ هُدًى لِّلْمُتَّقِينَ';
  const pw = estWidth(prevAr, 30, true), nw = estWidth(nextAr, 30, true);
  doc.text(f, 'Ayat sebelumnya', prevAr, W / 2 - pw / 2, 210, 30, rgba('#E2F0E5', 0.32), { font: 'Amiri', width: pw + 10 });
  doc.text(f, 'Ayat berikutnya', nextAr, W / 2 - nw / 2, 620, 30, rgba('#E2F0E5', 0.32), { font: 'Amiri', width: nw + 10 });

  const curAr = 'الٓمٓ';
  const cw = estWidth(curAr, 92, true);
  doc.text(f, 'Ayat aktif', curAr, W / 2 - cw / 2, 340, 92, C.white, { font: 'Amiri', width: cw + 20 });

  const tr = 'Alif Lām Mīm.';
  const tw = estWidth(tr, 22, false);
  doc.text(f, 'Terjemahan', tr, W / 2 - tw / 2, 500, 22, hex('#C9DCCF'), { width: tw + 10 });

  doc.rect(f, 'Progress track', 38, 836, 1364, 5, rgba('#FFFFFF', 0.10), { radius: 999 });
  doc.rect(f, 'Progress fill', 38, 836, 420, 5, C.greenSoft, { radius: 999 });

  const hints = 'Spasi putar/jeda      ← → ayat      T mode teks      Esc keluar';
  const hw = estWidth(hints, 12, false);
  doc.text(f, 'Hints', hints, W / 2 - hw / 2, 858, 12, hex('#8AA694'), { width: hw + 20 });

  return f;
}

/* =========================================================
   Frame 4 — Panel metode hafalan
   ========================================================= */
function frameHafalan(doc, page, ox) {
  const W = 1440, H = 900;
  const f = doc.frame(page, 'Panel · Metode hafalan', ox, 0, W, H, C.bg);

  // latar player disuramkan
  doc.rect(f, 'Sidebar bayangan', 0, 0, 264, H, '#0A0E0B' ? hex('#0A0E0B') : C.sidebar);
  doc.rect(f, 'Cover bayangan', 490, 200, 310, 310, C.coverB, { radius: 16, opacity: 0.35 });
  doc.rect(f, 'Antrean bayangan', 1010, 56, W - 1010, H - 56, C.panel);
  doc.rect(f, 'Overlay gelap', 0, 0, W, H, rgba('#040805', 0.72));

  const cx = 380, cy = 100, cw = 680, ch = 700;
  doc.frame(f, 'Kartu panel', cx, cy, cw, ch, hex('#111915'), { radius: 16, stroke: C.line });

  doc.text(f, 'Kicker', 'METODE HAFALAN', cx + 20, cy + 16, 10.5, C.muted2, { weight: 'Bold', tracking: 14, width: 240 });
  doc.text(f, 'Judul', 'Susun program ulangan', cx + 20, cy + 34, 18, C.ink, { weight: 'Bold', width: 420 });
  doc.text(f, 'Tutup', '✕', cx + cw - 40, cy + 26, 15, C.muted, { width: 20 });

  doc.text(f, 'Target', `Halaman 2 · 5 ayat (2:1 – 2:5)`, cx + 20, cy + 72, 12.5, C.muted, { width: 560 });

  const chips = [['Per ayat', 62], ['Per halaman', 88], ['Per juz', 60], ["Per rubu'", 76], ['Pilih ayat & surat', 118]];
  let chx = cx + 20;
  chips.forEach(([label, w], i) => {
    const active = i === 1;
    doc.rect(f, `Chip ${label}`, chx, cy + 92, w, 26, active ? C.green : C.panel2, { radius: 999, stroke: active ? C.green : C.line });
    doc.text(f, `Chip ${label} teks`, label, chx + 9, cy + 99, 10.5, active ? hex('#06210F') : C.muted, { weight: 'SemiBold', width: w - 12 });
    chx += w + 6;
  });

  doc.text(f, 'Label halaman', 'HALAMAN', cx + 20, cy + 132, 10, C.muted2, { weight: 'Bold', tracking: 12, width: 160 });
  doc.rect(f, 'Select halaman', cx + 20, cy + 148, 110, 34, C.panel2, { radius: 9, stroke: C.line });
  doc.text(f, 'Nilai halaman', '2', cx + 32, cy + 157, 12.5, C.ink, { width: 60 });
  doc.text(f, 'Total halaman', 'dari 604', cx + 140, cy + 158, 11.5, C.muted2, { width: 90 });

  doc.text(f, 'Label kelompok', 'KELOMPOK', cx + 230, cy + 132, 10, C.muted2, { weight: 'Bold', tracking: 12, width: 160 });
  doc.rect(f, 'Select kelompok', cx + 230, cy + 148, 150, 34, C.panel2, { radius: 9, stroke: C.line });
  doc.text(f, 'Nilai kelompok', '2 ayat', cx + 242, cy + 157, 12.5, C.ink, { width: 120 });

  doc.text(f, 'Label ulangan', 'ULANGAN', cx + 400, cy + 132, 10, C.muted2, { weight: 'Bold', tracking: 12, width: 140 });
  doc.rect(f, 'Select ulangan', cx + 400, cy + 148, 120, 34, C.panel2, { radius: 9, stroke: C.line });
  doc.text(f, 'Nilai ulangan', '20×', cx + 412, cy + 157, 12.5, C.ink, { width: 90 });

  doc.rect(f, 'Garis pemisah', cx, cy + 196, cw, 1, C.lineSoft);
  doc.text(f, 'Jumlah langkah', '8 langkah', cx + 20, cy + 208, 11.5, C.muted2, { width: 140 });
  doc.text(f, 'Estimasi', '≈ 49 m 00 s', cx + cw - 150, cy + 208, 11.5, C.muted2, { width: 130 });

  const steps = [
    ['1', '2:1', '', '×20'],
    ['2', '2:2', '', '×20'],
    ['3', '2:1–2:2 · gabungan', 'gabungan', '×20'],
    ['4', '2:3', '', '×20'],
    ['5', '2:4', '', '×20'],
    ['6', '2:3–2:4 · gabungan', 'gabungan', '×20'],
    ['7', '2:5', '', '×20'],
    ['8', '2:1–2:5 · seluruh', 'seluruh', '×20'],
  ];
  steps.forEach(([n, label, kind, rep], i) => {
    const y = cy + 230 + i * 36;
    if(i === 2) doc.rect(f, 'Langkah aktif', cx + 8, y - 6, cw - 16, 34, rgba('#4FB477', 0.12), { radius: 8, stroke: rgba('#4FB477', 0.35) });
    doc.text(f, `Langkah ${n} nomor`, n, cx + 20, y + 4, 11.5, i === 2 ? C.green : C.muted2, { width: 20 });
    doc.text(f, `Langkah ${n} label`, label, cx + 50, y + 4, 12.5, i === 2 ? C.ink : C.ink2, { width: 380 });
    if(kind) doc.text(f, `Langkah ${n} jenis`, kind, cx + 400, y + 5, 10, C.gold, { width: 120 });
    doc.text(f, `Langkah ${n} ulangan`, rep, cx + cw - 56, y + 4, 11.5, C.muted, { width: 40 });
  });

  doc.rect(f, 'Garis footer', cx, cy + ch - 64, cw, 1, C.lineSoft);
  doc.rect(f, 'Tombol mulai', cx + cw - 156, cy + ch - 50, 136, 36, C.green, { radius: 10 });
  doc.text(f, 'Tombol mulai label', 'Mulai hafalan', cx + cw - 142, cy + ch - 40, 13, hex('#06210F'), { weight: 'Bold', width: 120 });

  return f;
}


/* =========================================================
   Frame 5 — Ponsel 390 x 844 (nuansa MP3 player)
   ========================================================= */
function framePhone(doc, page, ox) {
  const PW = 390, PH = 844;
  const f = doc.frame(page, 'Ponsel · Pemutar', ox, 0, PW, PH, C.bg);

  /* topbar */
  doc.rect(f, 'Phone topbar', 0, 0, PW, 118, hex('#0B1410'));
  doc.rect(f, 'Menu', 12, 14, 40, 34, hex('#1A2620'), { radius: 12 });
  doc.text(f, 'Menu ico', '☰', 26, 22, 14, C.ink, { width: 22 });
  doc.rect(f, 'Surah pill', 60, 14, 150, 34, hex('#1A2620'), { radius: 10 });
  doc.text(f, 'Surah label', '2. Al-Baqarah', 72, 23, 12.5, C.ink, { weight: 'SemiBold', width: 128 });
  doc.rect(f, 'Unit pill', 218, 14, 56, 34, hex('#1A2620'), { radius: 10 });
  doc.text(f, 'Unit label', '2', 236, 23, 12.5, C.ink, { weight: 'SemiBold', width: 22 });

  doc.rect(f, 'Hafal pill', 12, 58, 300, 38, C.green, { radius: 999 });
  doc.text(f, 'Hafal label', '◎  Hafal Halaman Ini', 76, 68, 12, hex('#04150B'), { weight: 'Bold', width: 220 });
  doc.rect(f, 'Nav prev', 320, 58, 30, 38, hex('#1A2620'), { radius: 999 });
  doc.text(f, 'Nav prev ico', '‹', 331, 66, 16, C.ink2, { width: 14 });
  doc.rect(f, 'Nav next', 356, 58, 30, 38, hex('#1A2620'), { radius: 999 });
  doc.text(f, 'Nav next ico', '›', 366, 66, 16, C.ink2, { width: 14 });

  /* now playing + cover */
  doc.rect(f, 'Cover art', 14, 132, 66, 66, C.coverB, { radius: 18 });
  doc.text(f, 'Cover arabic', 'البقرة', 22, 152, 20, hex('#EAF6EE'), { width: 52 });
  doc.text(f, 'Now title', 'Al-Baqarah · Ayat 1', 92, 142, 15, C.ink, { weight: 'Bold', width: 260 });
  doc.text(f, 'Now sub', 'Mishary Alafasy · Juz 1 · Hal. 2', 92, 166, 11, C.muted2, { width: 280 });

  /* kartu perulangan */
  doc.rect(f, 'Haf card', 12, 210, 366, 74, hex('#13251B'), { radius: 16 });
  doc.text(f, 'Haf kicker', 'PERULANGAN', 26, 222, 9.5, C.green, { weight: 'Bold', width: 120 });
  doc.rect(f, 'Haf badge', 322, 218, 44, 20, hex('#1E4A31'), { radius: 999 });
  doc.text(f, 'Haf badge label', 'siap', 333, 222, 10, C.ink, { weight: 'SemiBold', width: 30 });
  doc.text(f, 'Haf plan', '8 langkah · tiap langkah 20× · 5 ayat + 2 grup + 1 penuh', 26, 242, 11.5, C.ink, { width: 336 });
  doc.text(f, 'Haf meta', '≈ 39 menit 40 detik total', 26, 262, 10.5, C.muted2, { width: 300 });

  /* antrean kartu */
  doc.text(f, 'Panel kicker', '●  LIRIK BERJALAN', 16, 300, 9.5, C.green, { weight: 'Bold', width: 160 });
  doc.text(f, 'Panel meta', 'mengikuti ayat aktif', 236, 300, 9.5, C.muted2, { width: 140 });

  const rows = [
    ['1', 'الٓمٓ', '00:07', true],
    ['2', 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ', '', false],
    ['3', 'ٱلَّذِينَ يُؤْمِنُونَ بِٱلْغَيْبِ', '00:11', false],
    ['4', 'وَٱلَّذِينَ يُؤْمِنُونَ بِمَا أُنزِلَ', '', false],
  ];
  let ry = 318;
  rows.forEach(([num, text, dur, active]) => {
    doc.rect(f, 'Card ' + num, 12, ry, 366, 54, active ? hex('#17301F') : hex('#111A15'), { radius: 14 });
    doc.text(f, 'Num ' + num, num, 26, ry + 18, 12, C.muted2, { width: 16 });
    doc.text(f, 'Ayat ' + num, text, 60, ry + 10, 15, C.ink, { width: 240 });
    if (dur) {
      doc.rect(f, 'Dur bg ' + num, 330, ry + 18, 40, 18, hex('#0B120E'), { radius: 999 });
      doc.text(f, 'Dur ' + num, dur, 336, ry + 21, 9.5, C.muted2, { width: 36 });
    }
    ry += 60;
  });

  /* antrean terlipat */
  doc.rect(f, 'Queue bar', 12, 560, 366, 40, hex('#111A15'), { radius: 14 });
  doc.text(f, 'Queue judul', 'ANTREAN AYAT', 26, 574, 9.5, C.muted2, { weight: 'Bold', width: 120 });
  doc.text(f, 'Queue meta', '5 ayat · Halaman 2 / 604', 200, 574, 9.5, C.muted2, { width: 140 });
  doc.text(f, 'Queue caret', '›', 358, 570, 13, C.muted2, { width: 12 });

  /* bar pemutar mengapung */
  doc.rect(f, 'Player bar', 8, 700, 374, 136, hex('#101A14'), { radius: 22, stroke: hex('#1E2A22') });
  doc.text(f, 'Repeat', '⟲ 1×', 26, 720, 12, C.ink2, { weight: 'SemiBold', width: 54 });
  doc.text(f, 'Prev ico', '⏮', 110, 716, 15, C.ink2, { width: 22 });
  doc.rect(f, 'Play', 166, 706, 58, 58, C.green, { radius: 999 });
  doc.text(f, 'Play ico', '▶', 187, 722, 16, hex('#06210F'), { width: 22 });
  doc.text(f, 'Next ico', '⏭', 250, 716, 15, C.ink2, { width: 22 });
  doc.text(f, 'Speed', '1×', 288, 720, 12, C.ink2, { weight: 'SemiBold', width: 24 });
  doc.text(f, 'AB', 'A–B', 322, 720, 12, C.ink2, { weight: 'SemiBold', width: 32 });

  doc.text(f, 'Waktu kini', '00:00', 26, 784, 10, C.muted, { width: 40 });
  doc.rect(f, 'Seek track', 72, 790, 250, 4, hex('#1E2A22'), { radius: 999 });
  doc.rect(f, 'Seek isi', 72, 790, 12, 4, C.green, { radius: 999 });
  doc.text(f, 'Waktu total', '00:07', 330, 784, 10, C.muted, { width: 44 });

  return f;
}


/* =========================================================
   Frame 6 — Skin: vinyl & kaset
   ========================================================= */
function frameSkins(doc, page, ox) {
  const W2 = 1000, H2 = 620;
  const f = doc.frame(page, 'Skin · Vinyl & Kaset', ox, 0, W2, H2, C.bg);

  doc.text(f, 'Judul', 'Skin tampilan', 40, 40, 26, C.ink, { weight: 'Bold', width: 400 });
  doc.text(f, 'Sub', 'Dua contoh: piringan hitam berputar & kaset tape berputar', 40, 76, 13, C.muted2, { width: 620 });

  /* --- kartu vinyl --- */
  doc.rect(f, 'Kartu vinyl', 40, 120, 440, 440, hex('#0E0B07'), { radius: 24, stroke: hex('#3A2C16') });
  doc.text(f, 'Vinyl label', 'VINYL', 64, 140, 11, hex('#E8B45A'), { weight: 'Bold', tracking: 14, width: 120 });

  const cx = 260, cy = 350, R = 168;
  doc.rect(f, 'Piringan', cx - R, cy - R, R * 2, R * 2, hex('#0B0B0B'), { radius: 999 });
  for (let i = 1; i <= 7; i++) {
    const r = R * (0.45 + i * 0.07);
    doc.rect(f, 'Alur ' + i, cx - r, cy - r, r * 2, r * 2, hex(i % 2 ? '#111111' : '#0A0A0A'), { radius: 999 });
  }
  doc.rect(f, 'Label tengah', cx - 58, cy - 58, 116, 116, hex('#E8B45A'), { radius: 999 });
  doc.text(f, 'Label arab', 'البقرة', cx - 34, cy - 22, 24, hex('#2A1B08'), { width: 70 });
  doc.rect(f, 'Lubang', cx - 10, cy - 10, 20, 20, hex('#0A0A0A'), { radius: 999 });

  doc.rect(f, 'Lengan', cx + 96, cy - 176, 150, 5, hex('#B9B9B9'), { radius: 3 });
  doc.rect(f, 'Pivot', cx + 232, cy - 184, 20, 20, hex('#D8D8D8'), { radius: 999 });
  doc.text(f, 'Vinyl caption', 'Berputar 6 detik/rotasi — berhenti saat jeda', 64, 520, 11.5, C.muted2, { width: 380 });

  /* --- kartu kaset --- */
  doc.rect(f, 'Kartu kaset', 520, 120, 440, 440, hex('#08110F'), { radius: 24, stroke: hex('#1E3A36') });
  doc.text(f, 'Kaset label', 'KASET', 544, 140, 11, hex('#5FD0C6'), { weight: 'Bold', tracking: 14, width: 120 });

  const kx = 560, ky = 200, kw = 360, kh = 250;
  doc.rect(f, 'Badan kaset', kx, ky, kw, kh, hex('#22322F'), { radius: 18, stroke: hex('#3A5751') });
  doc.rect(f, 'Label kaset', kx + 30, ky + 20, kw - 60, 58, hex('#F2E9D2'), { radius: 8 });
  doc.text(f, 'Nama surah', 'Al-Baqarah', kx + 30, ky + 38, 14, hex('#3A2C16'), { weight: 'Bold', width: kw - 60 });
  doc.rect(f, 'Jendela', kx + 34, ky + 118, kw - 68, 100, hex('#0A1211'), { radius: 12 });

  const reelY = ky + 168;
  [kx + 96, kx + kw - 96].forEach((x, i) => {
    doc.rect(f, 'Reel ' + i, x - 34, reelY - 34, 68, 68, hex('#CBBFA6'), { radius: 999 });
    doc.rect(f, 'Reel inti ' + i, x - 14, reelY - 14, 28, 28, hex('#1B2523'), { radius: 999 });
    doc.rect(f, 'Spoke ' + i, x - 34, reelY - 3, 68, 6, hex('#8E7F63'));
  });
  doc.rect(f, 'Pita', kx + 130, reelY - 3, kw - 260, 7, hex('#6B5233'), { radius: 3 });
  doc.text(f, 'Kaset caption', 'Gulungan berputar 2,6 detik/rotasi, arah berlawanan', 544, 520, 11.5, C.muted2, { width: 400 });

  return f;
}

/* ========================================================= */
function main() {
  const doc = new Doc('Al-Kalam Player');
  const page = doc.page('Desain', C.bg);
  framePlayer(doc, page, 0, { name: 'Pemutar · Gelap', mode: 'arab' });
  frameLyric(doc, page, 1500);
  framePlayer(doc, page, 3000, { name: 'Pemutar · Arti perkata', mode: 'perkata' });
  frameHafalan(doc, page, 4500);
  framePhone(doc, page, 6000);
  frameSkins(doc, page, 7500);

  const outDir = path.resolve(__dirname, '..', 'dist');
  fs.mkdirSync(outDir, { recursive: true });
  const json = JSON.stringify(doc.toJSON());
  fs.writeFileSync(path.join(outDir, 'document.json'), json);
  console.log(`document.json: ${json.length} byte, ${Object.keys(doc.nodes).length} node`);
}

main();
