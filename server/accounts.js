// Accounts, sessions, friends and verified best times. Stored in one JSON file, written atomically.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomInt, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const kdf = promisify(scrypt), sha = s => createHash('sha256').update(s).digest('hex');
export const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const code = n => Array.from({ length: n }, () => ABC[randomInt(ABC.length)]).join('');
const NAME = /^[\p{L}\p{N}_]{3,14}$/u, MONTH = 30 * 864e5;

export class Accounts {
  constructor(dir) {
    fs.mkdirSync(dir, { recursive: true }); this.file = path.join(dir, 'accounts.json');
    this.db = { users: {}, sessions: {}, best: {} };
    if (fs.existsSync(this.file)) this.db = JSON.parse(fs.readFileSync(this.file, 'utf8')); // a damaged file stops startup instead of being overwritten
    this.byName = new Map(Object.values(this.db.users).map(u => [u.key, u]));
    for (const [k, s] of Object.entries(this.db.sessions)) if (s.exp < Date.now()) delete this.db.sessions[k];
  }
  save() { if (this.t) return; this.t = setTimeout(() => this.flush(), 400); }
  flush() { clearTimeout(this.t); this.t = null; const tmp = this.file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(this.db), { mode: 0o600 }); fs.renameSync(tmp, this.file); }
  session(u) { const token = randomBytes(24).toString('hex'); this.db.sessions[sha(token)] = { uid: u.id, exp: Date.now() + MONTH }; this.save(); return token; }
  async register(name, pass) {
    name = String(name ?? '').normalize('NFKC').trim(); pass = String(pass ?? '');
    if (!NAME.test(name)) return { err: 'bad_name' }; if (pass.length < 8 || pass.length > 72) return { err: 'weak_pass' };
    const key = name.toLowerCase(); if (this.byName.has(key)) return { err: 'name_taken' };
    const salt = randomBytes(16).toString('hex'), hash = (await kdf(pass, salt, 32)).toString('hex');
    if (this.byName.has(key)) return { err: 'name_taken' };
    let id; do id = 'ZK-' + code(6); while (this.db.users[id]);
    const u = this.db.users[id] = { id, name, key, salt, hash, created: Date.now(), stats: { races: 0, wins: 0, points: 0 }, friends: [] };
    this.byName.set(key, u); return { user: u, token: this.session(u) };
  }
  async login(name, pass) {
    const u = this.byName.get(String(name ?? '').normalize('NFKC').trim().toLowerCase());
    const h = await kdf(String(pass ?? '').slice(0, 72), u ? u.salt : 'none', 32);  // same cost whether or not the name exists
    if (!u || !timingSafeEqual(h, Buffer.from(u.hash, 'hex'))) return { err: 'bad_login' };
    return { user: u, token: this.session(u) };
  }
  resume(token) { const s = this.db.sessions[sha(String(token ?? ''))]; return s && s.exp > Date.now() ? this.db.users[s.uid] : null; }
  logout(token) { delete this.db.sessions[sha(String(token ?? ''))]; this.save(); }
  result(id, place, points) { const u = this.db.users[id]; if (!u) return; u.stats.races++; if (place === 1) u.stats.wins++; u.stats.points += points; this.save(); }
  best(key, id, time, char) {
    const u = this.db.users[id]; if (!u) return; const l = this.db.best[key] ||= [], o = l.find(e => e.id === id);
    if (o) { if (time >= o.time) return; o.time = time; o.char = char; } else l.push({ id, time, char });
    l.sort((a, b) => a.time - b.time); l.length = Math.min(l.length, 50); this.save();
  }
  board(key) { return (this.db.best[key] || []).slice(0, 10).map(e => ({ name: this.db.users[e.id]?.name, time: e.time, char: e.char })); }
  top() { return Object.values(this.db.users).filter(u => u.stats.races).sort((a, b) => b.stats.points - a.stats.points).slice(0, 10).map(u => ({ name: u.name, ...u.stats })); }
}
