// HTTP + WebSocket entry point: serves the web build and hosts online play.
import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Accounts } from './accounts.js';
import { Rooms, send, str } from './rooms.js';
import { RULES } from '../public/js/world.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), PORT = +process.env.PORT || 8090, ROOT = path.join(HERE, '..', 'public');
const TRUST_PROXY = process.env.TRUST_PROXY === '1', ONLINE_ONLY = process.env.ONLINE_ONLY === '1', MAX_CLIENTS = +process.env.MAX_CLIENTS || 1000;   // ONLINE_ONLY: a public server that hosts rooms without handing out the game files
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
const accounts = new Accounts(process.env.DATA_DIR || path.join(HERE, 'data')), rooms = new Rooms(accounts);
const lanUrls = () => Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${PORT}`);

const server = http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/health') { res.end('ok'); return; }
  if (ONLINE_ONLY) { res.writeHead(p === '/' ? 200 : 404, { 'content-type': 'text/plain; charset=utf-8' }).end(p === '/' ? 'Zawbaa Kart online server' : ''); return; }
  const file = path.normalize(path.join(ROOT, p === '/' ? 'index.html' : p));
  if (!file.startsWith(ROOT + path.sep) || !MIME[path.extname(file)]) { res.writeHead(404).end(); return; }
  fs.stat(file, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404).end(); return; }
    const tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`, zip = !process.env.NO_ZIP && /gzip/.test(req.headers['accept-encoding'] || '') && /\.(js|css|html)$/.test(file);
    const head = { 'content-type': MIME[path.extname(file)], 'cache-control': p.startsWith('/vendor/') ? 'max-age=86400' : 'no-cache', etag: tag, vary: 'accept-encoding', 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head).end(); return; }
    const send = d => res.writeHead(200, zip ? { ...head, 'content-encoding': 'gzip' } : head).end(d), key = file + tag; if (zip && zipped.has(key)) return send(zipped.get(key));
    fs.readFile(file, (e2, d) => { if (e2) { res.writeHead(404).end(); return; } if (!zip) return send(d); zlib.gzip(d, { level: 6 }, (e3, z) => { if (e3) { res.writeHead(500).end(); return; } if (zipped.size > 60) zipped.clear(); zipped.set(key, z); send(z); }); });
  });
});
const zipped = new Map();                          // compressed copies of the game files

const attempts = new Map();                       // sign-in attempts per address and per name, per minute
const limited = (key, max) => { const n = (attempts.get(key) || 0) + 1; attempts.set(key, n); return n > max; };
setInterval(() => attempts.clear(), 60000);
const online = id => [...wss.clients].filter(w => w.user?.id === id);
const me = u => ({ id: u.id, name: u.name, stats: u.stats });
const signIn = (ws, r) => { if (r.err) return send(ws, { t: 'err', c: r.err }); ws.user = r.user; send(ws, { t: 'auth', user: me(r.user), token: r.token }); };
const friends = u => u.friends.map(id => accounts.db.users[id]).filter(Boolean).map(f => { const mutual = f.friends.includes(u.id); return { id: f.id, name: f.name, mutual, on: mutual && online(f.id).length > 0 }; });

const current = ws => ws.ver === RULES || (send(ws, { t: 'err', c: 'old_game' }), false);
const open = {
  async register(ws, m) { if (ws.room || limited('r' + ws.ip, 8)) return send(ws, { t: 'err', c: 'slow_down' }); signIn(ws, await accounts.register(m.name, m.pass)); },
  async login(ws, m) { if (ws.room || limited('l' + ws.ip, 15) | limited('n' + str(m.name, 14).toLowerCase(), 8)) return send(ws, { t: 'err', c: 'slow_down' }); signIn(ws, await accounts.login(m.name, m.pass)); },
  resume(ws, m) { const u = accounts.resume(m.token); if (u) { ws.user = u; send(ws, { t: 'auth', user: me(u) }); } else send(ws, { t: 'noauth' }); },
  logout(ws, m) { accounts.logout(m.token); ws.user = null; send(ws, { t: 'noauth' }); },
  ver(ws, m) { ws.ver = m.v; send(ws, { t: 'ver', v: RULES }); },
  list(ws) { send(ws, { t: 'rooms', list: rooms.list() }); },
  create(ws, m) { if (!current(ws)) return; if (limited('c' + ws.ip, 20)) return send(ws, { t: 'err', c: 'slow_down' }); rooms.create(ws, m); },
  join(ws, m) { if (!current(ws)) return; if (!m.seat && limited('j' + ws.ip, 40)) return send(ws, { t: 'err', c: 'slow_down' }); rooms.join(ws, m); },   // room numbers are listed, so guessing passwords has to be slow
  quick(ws, m) { if (current(ws)) rooms.quick(ws, m); }, link(ws, m) { rooms.link(ws, m); },
  boards(ws, m) { send(ws, { t: 'boards', key: str(m.key, 20), best: accounts.board(str(m.key, 20)), top: accounts.top() }); },
  ping(ws, m) { send(ws, { t: 'pong', n: +m.n || 0 }); },
  friends(ws) { if (ws.user) send(ws, { t: 'friends', list: friends(ws.user), me: me(ws.user) }); },
  friend(ws, m) {
    const u = ws.user, id = str(m.id, 9).toUpperCase(); if (!u) return;
    if (m.del) u.friends = u.friends.filter(f => f !== id);
    else { if (limited('f' + u.id, 20)) return send(ws, { t: 'err', c: 'slow_down' }); if (!Object.hasOwn(accounts.db.users, id) || id === u.id) return send(ws, { t: 'err', c: 'no_player' }); if (!u.friends.includes(id) && u.friends.length < 100) u.friends.push(id); }
    accounts.save(); send(ws, { t: 'friends', list: friends(u), me: me(u) });
  },
};
const inRoom = {
  set: (ws, m) => rooms.set(ws, m), opts: (ws, m) => rooms.opts(ws, m), start: ws => rooms.startBy(ws), loaded: ws => rooms.loaded(ws), in: (ws, m) => rooms.input(ws, m), leave: ws => rooms.drop(ws, true), kick: (ws, m) => rooms.kick(ws, m),
  chat(ws, m) { const s = str(m.s, 120); if (s) rooms.cast(ws.room, { t: 'chat', name: ws.p.name, s }); },
  invite(ws, m) {                                  // only friends who added each other can invite
    const u = ws.user, f = u && u.friends.includes(m.id) && accounts.db.users[m.id]; if (!f || !f.friends.includes(u.id) || limited('i' + u.id, 20)) return;
    ws.room.invited.add(f.id); for (const w of online(f.id)) send(w, { t: 'invite', from: u.name, id: ws.room.id });
  },
};

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
wss.on('connection', (ws, req) => {
  ws.ip = (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress;
  ws.on('error', () => {}); if (wss.clients.size > MAX_CLIENTS) { ws.close(1013, 'busy'); return; }
  ws.alive = true; ws.fails = 0; ws.count = 0; ws.room = ws.p = ws.user = ws.spare = null; ws._socket.setNoDelay(true);
  ws.on('pong', () => { ws.alive = true; }); ws.on('close', () => rooms.drop(ws));
  ws.on('message', async raw => {
    if (++ws.count > 150) { if (ws.count > 1000) ws.terminate(); return; }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (ws.spare) { if (m.t === 'in') rooms.input(ws.spare, m); else if (m.t === 'ping') open.ping(ws, m); return; }
    const h = Object.hasOwn(open, m.t) ? open[m.t] : ws.room && Object.hasOwn(inRoom, m.t) ? inRoom[m.t] : null;
    try { if (h) await h(ws, m); } catch (e) { console.error('handler', m.t, e); }
  });
});
setInterval(() => { for (const ws of wss.clients) ws.count = 0; }, 1000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 10000);
setInterval(() => rooms.update(), 8);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { accounts.flush(); process.exit(0); });

server.on('error', e => { console.log(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use - the server is probably running already.` : e.message); process.exit(1); });
server.listen(PORT, process.env.HOST || '0.0.0.0', () => {
  console.log(`ZAWBAA KART server ready\n  This PC:       http://localhost:${PORT}`);
  for (const u of lanUrls()) console.log('  Same network:  ' + u);
});
