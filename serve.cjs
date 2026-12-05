/* Server statis minimal untuk Al-Kalam.
   Jalankan: node serve.cjs [port] [host]
     port : default 8787
     host : default 0.0.0.0 (bisa diakses dari HP di Wi-Fi yang sama)
            pakai 127.0.0.1 untuk lokal saja                              */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const root = __dirname;
const port = Number(process.argv[2] || 8787);
const host = process.argv[3] || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css' : 'text/css; charset=utf-8',
  '.js'  : 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png' : 'image/png',
  '.svg' : 'image/svg+xml',
  '.ico' : 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list || []) {
      if (ni.family === 'IPv4' && !ni.internal) out.push(ni.address);
    }
  }
  return out;
}

http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(root)) { res.writeHead(403).end('forbidden'); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found: ' + urlPath); return; }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(buf);
  });
}).listen(port, host, () => {
  console.log(`Al-Kalam siap:`);
  console.log(`  lokal : http://127.0.0.1:${port}/`);
  if (host === '0.0.0.0') {
    for (const ip of lanAddresses()) console.log(`  LAN   : http://${ip}:${port}/`);
  }
});
