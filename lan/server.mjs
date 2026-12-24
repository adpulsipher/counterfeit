#!/usr/bin/env node
// LAN launcher for Mac, Linux or any machine with Node.js. No packages needed.  Usage: node server.mjs [port]
import {community} from './factory.mjs';
const factory=community();
import http from 'node:http'; import { readFileSync, existsSync, statSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { networkInterfaces } from 'node:os'; import { createSocket } from 'node:dgram'; import { join, normalize, extname, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = [join(here, 'game'), join(here, '../dist'), here].find((d) => existsSync(join(d, 'index.html'))), port = Number(process.argv[2]) || 8420;
if (!root) { console.error('Game files not found. Run "npm run build" first, or keep the "game" folder next to this file.'); process.exit(1); }
const ips = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address).sort((a, b) => rank(a) - rank(b)); function rank(a) { return a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2; }
const best = await new Promise((ok) => { const u = createSocket('udp4'); u.on('error', () => ok('')); u.connect(9, '192.0.2.1', () => { ok(u.address().address); u.close(); }); }); ips.sort((a, b) => (b === best) - (a === best)); // Asks the system which adapter it would use. Nothing is sent.
const urls = ips.map((i) => `http://${i}:${port}/`), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const rooms = new Map(); let seq = 0;
const srv = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent((q.url || '/').split('?')[0]); } catch { r.writeHead(400); return r.end(); } const json = (o) => { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
  if (p === '/factory/v1') return factory(q,r,()=>r.end());
  if (p === '/lan.json') return json({ lan: true, urls, port }); if (p === '/rooms.json') return json([...rooms.values()].map((x) => ({ code: x.code, name: x.name, n: x.n }))); if (p === '/') p = '/index.html';
  const f = normalize(join(root, p)); if (!f.startsWith(normalize(root + '/')) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end('Not found'); } r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(readFileSync(f));
});
srv.on('upgrade', (q, s) => {
  if (!q.headers['sec-websocket-key'] || !sameHost(q)) return s.destroy(); s.setNoDelay(true); s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  const c = { id: 'p' + ++seq, room: null, host: false, send(o) { if (s.writable) s.write(frame(1, Buffer.from(JSON.stringify(o)))); }, end() { s.end(); } }; let buf = Buffer.alloc(0), parts = [], dead = false;
  const bye = () => { if (dead) return; dead = true; if (c.host && c.room) { rooms.delete(c.room.code); for (const g of c.room.guests.values()) g.end(); } else if (c.room) { c.room.guests.delete(c.id); c.room.host.send({ t: 'left', id: c.id }); } };
  s.on('data', (d) => { buf = Buffer.concat([buf, d]); if (buf.length > 4e6) return s.destroy(); for (;;) { if (buf.length < 2) return; const op = buf[0] & 15, fin = buf[0] & 128; let n = buf[1] & 127, o = 2; if (!(buf[1] & 128)) return s.destroy(); if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10; } if (n > 2e6) return s.destroy(); if (buf.length < o + 4 + n) return; const k = buf.subarray(o, o + 4), b = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) b[i] ^= k[i & 3]; buf = buf.subarray(o + 4 + n); if (op === 8) { s.end(); return bye(); } if (op === 9) { s.write(frame(10, b)); continue; } if (op === 10) continue; parts.push(b); if (fin) { const t = Buffer.concat(parts).toString(); parts = []; try { on(c, JSON.parse(t)); } catch { /* ignore bad input */ } } } });
  s.on('close', bye); s.on('error', bye);
});
function sameHost(q) { try { return !q.headers.origin || new URL(q.headers.origin).host === q.headers.host; } catch { return false; } }
function frame(op, b) { const n = b.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : (() => { const x = Buffer.alloc(10); x[0] = 128 | op; x[1] = 127; x.writeBigUInt64BE(BigInt(n), 2); return x; })(); return Buffer.concat([h, b]); }
function on(c, m) {
  if (m.t === 'host' && !c.room) { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let code; do code = Array.from({ length: 4 }, () => A[(Math.random() * A.length) | 0]).join(''); while (rooms.has(code)); c.host = true; c.room = { code, host: c, name: 'Lobby', n: 1, guests: new Map() }; rooms.set(code, c.room); c.send({ t: 'room', code }); }
  else if (m.t === 'join' && !c.room) { const r = rooms.get(String(m.code).toUpperCase()); if (!r) return c.send({ t: 'err' }); c.room = r; r.guests.set(c.id, c); r.host.send({ t: 'join', id: c.id }); c.send({ t: 'ok' }); }
  else if (m.t === 'up' && c.room && !c.host) c.room.host.send({ t: 'up', id: c.id, d: m.d }); else if (m.t === 'to' && c.host) c.room.guests.get(m.id)?.send({ t: 'down', d: m.d }); else if (m.t === 'kick' && c.host) c.room.guests.get(m.id)?.end(); else if (m.t === 'title' && c.host) { c.room.name = String(m.name).slice(0, 24); c.room.n = m.n | 0; }
}
srv.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: node server.mjs ${port + 1}` : e.message); process.exit(1); });
srv.listen(port, () => console.log(`\n  The toybox is open.\n\n  On this computer:  http://localhost:${port}/\n${urls.map((u) => '  Same Wi-Fi:        ' + u).join('\n')}\n\n  Keep this window open while you play. Ctrl+C to stop.\n`));
