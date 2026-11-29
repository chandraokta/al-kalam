/* =========================================================
   tools/render-figcraft.cjs
   Renderer verifikasi: membaca document.json hasil build-figcraft
   lalu menggambar setiap frame ke PNG lewat Chrome headless.
   Tujuannya memastikan geometri dokumen .figcraft benar — bukan
   pengganti renderer resmi FigCraft.
   ========================================================= */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const doc = JSON.parse(fs.readFileSync(path.join(dist, 'document.json'), 'utf8'));

const cssColor = (fill) => {
  if (!fill) return 'transparent';
  const c = fill.color || fill;
  const r = Math.round((c.r ?? 0) * 255), g = Math.round((c.g ?? 0) * 255), b = Math.round((c.b ?? 0) * 255);
  const a = (c.a ?? 1) * (fill.opacity ?? 1);
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
};

function nodeCss(n, ox, oy) {
  const t = n.transform || [1, 0, 0, 1, 0, 0];
  const x = t[4] - ox, y = t[5] - oy;
  const base = `position:absolute;left:${x}px;top:${y}px;width:${n.width}px;height:${n.height}px;box-sizing:border-box;`;

  if (n.type === 'rectangle' || n.type === 'frame') {
    const fill = n.fills && n.fills[0];
    const stroke = n.strokes && n.strokes[0];
    const radius = n.corners?.radii?.[0] ?? 0;
    const border = stroke ? `border:${n.stroke?.weight ?? 1}px solid ${cssColor(stroke)};` : '';
    return base + `background:${cssColor(fill)};border-radius:${radius}px;${border}`;
  }
  if (n.type === 'text') {
    const s = n.style || {};
    const fill = n.fills && n.fills[0];
    const fam = s.font_family === 'Amiri' ? "'Amiri',serif" : "'Inter',system-ui,sans-serif";
    const weight = s.font_style === 'Bold' ? 700 : s.font_style === 'SemiBold' ? 600 : 400;
    const lh = s.line_height?.value ?? 1.35;
    return base +
      `font-family:${fam};font-size:${s.font_size}px;font-weight:${weight};line-height:${lh};` +
      `letter-spacing:${(s.letter_spacing?.value ?? 0) / 100}em;color:${cssColor(fill)};` +
      `white-space:pre-wrap;overflow:visible;`;
  }
  return base;
}

function render(node, ox, oy, isFrame = false) {
  if (node.type === 'text') {
    const esc = String(node.characters || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<div style="${nodeCss(node, ox, oy)}">${esc}</div>`;
  }
  // anak sebuah frame memakai koordinat lokal frame (0..w), bukan koordinat halaman
  const childOx = isFrame ? 0 : ox;
  const childOy = isFrame ? 0 : oy;
  const children = (node.children || []).map(id => render(doc.nodes[id], childOx, childOy)).join('');
  return `<div style="${nodeCss(node, ox, oy)}">${children}</div>`;
}

function html(frame) {
  const body = render(frame, frame.transform[4], frame.transform[5], true);
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>html,body{margin:0;padding:0;background:transparent}*{box-sizing:border-box}</style>
</head><body>${body}</body></html>`;
}

const frames = doc.nodes[doc.current_page].children.map(id => doc.nodes[id]);
let i = 0;
for (const frame of frames) {
  i += 1;
  const file = path.join(dist, `frame-${i}.html`);
  fs.writeFileSync(file, html(frame));
  const png = path.join(dist, `frame-${i}.png`);
  const ud = path.join(dist, `.chrome-${i}`);
  fs.mkdirSync(ud, { recursive: true });
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    `--user-data-dir=${ud}`, `--window-size=${frame.width},${frame.height}`,
    '--virtual-time-budget=8000', `--screenshot=${png}`,
    'file:///' + file.replace(/\\/g, '/'),
  ], { stdio: 'ignore' });
  console.log(`frame ${i} (${frame.name}) → ${path.basename(png)}`);
}
