/** The shared factory for the website: one Durable Object holds the totals, toys and votes. It runs on Cloudflare's free plan. */
import { DurableObject } from 'cloudflare:workers';
import { Journal, week, type Entry } from '../../src/factory/journal';
import { pack, unpack } from '../../src/factory/design';
import { rude } from './words';
import { page } from './admin';

interface Env { FACTORY: DurableObjectNamespace<Factory>; ALLOWED_ORIGINS: string; ADMIN_KEY?: string }
const DAY = 86400000, HEX = /^[a-f0-9]{32}$/;
/** token | version the player has | id of this action | action | position on the floor */
const BODY = /^([a-f0-9]{32})\|(\d{1,10})\|([a-z0-9]{0,24})\|([a-zA-Z0-9._-]{0,240})\|(-?\d{1,4},-?\d{1,4}|)$/;
/** Most of each thing one maker, and one internet connection, can do in a day. Connections are shared by families and schools, so theirs are higher. */
const LIMIT: Record<string, [number, number]> = { game: [80, 300], part: [250, 600], design: [2, 12], vote: [30, 200], report: [15, 60] };
const NEW_MAKERS = 40, NEW_VOTERS = 12, REPORTS_TO_HIDE = 3, ALL_ACTIONS = 15000;
const hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const json = (o: unknown, status = 200, more: Record<string, string> = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...more } });

export default {
  async fetch(q: Request, env: Env): Promise<Response> {
    const u = new URL(q.url), origin = q.headers.get('origin') || '', stub = () => env.FACTORY.get(env.FACTORY.idFromName('main'));
    if (u.pathname === '/admin' && q.method === 'GET') return page();
    if (u.pathname === '/admin/do' && q.method === 'POST') return origin === u.origin && Number(q.headers.get('content-length') || 9999) < 500 ? stub().fetch(q) : json({ error: 'Not allowed' }, 403);
    if (u.pathname !== '/v2') return new Response('The toy factory is running.', { status: u.pathname === '/' ? 200 : 404 });
    if (!env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin)) return json({ error: 'Not allowed' }, 403);
    const cors = { 'access-control-allow-origin': origin, vary: 'origin' };
    if (q.method !== 'POST' || Number(q.headers.get('content-length') || 9999) > 360) return json({ error: 'Bad request' }, 400, cors);
    const r = await stub().fetch(q); return new Response(r.body, { status: r.status, headers: { ...Object.fromEntries(r.headers), ...cors } });
  },
};

export class Factory extends DurableObject<Env> {
  private book = new Journal(); private v = 1; private week = 0; private today = 0; private salt = '';
  private floor = new Map<string, { x: number; z: number; until: number }>(); private busy = new Map<string, number>(); private busyAt = 0; private wrong = new Map<string, number>(); private wrongAt = 0;
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS makers(id TEXT PRIMARY KEY, score INTEGER, blocked INTEGER DEFAULT 0) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS toys(id TEXT PRIMARY KEY, owner TEXT, code TEXT, week INTEGER, votes INTEGER, at INTEGER, hidden INTEGER DEFAULT 0, fine INTEGER DEFAULT 0) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS ballots(k TEXT PRIMARY KEY, toy TEXT, week INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS reports(k TEXT PRIMARY KEY, toy TEXT) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS done(k TEXT PRIMARY KEY, day INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS hits(k TEXT PRIMARY KEY, day INTEGER, n INTEGER) WITHOUT ROWID;`);
    this.load();
  }
  private get(k: string) { return this.sql.exec<{ v: string }>('SELECT v FROM meta WHERE k=?', k).toArray()[0]?.v; }
  private set(k: string, v: string) { this.sql.exec('INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, v); }
  private load() {
    const b = new Journal(), s = JSON.parse(this.get('state') || '{}');
    this.salt = this.get('salt') || ''; if (!this.salt) { this.salt = crypto.randomUUID(); this.set('salt', this.salt); }
    b.total = s.total || 0; b.opened = s.opened || []; b.event = s.event || 0; b.eventIndex = s.eventIndex ?? -1; this.v = s.v || 1; this.week = week(Date.now());
    for (const m of this.sql.exec<{ id: string; score: number }>('SELECT id,score FROM makers WHERE score>0')) b.scores.set(m.id, m.score);
    for (const e of this.sql.exec<Entry & Record<string, any>>('SELECT id,owner,code,votes,week FROM toys WHERE hidden=0 ORDER BY at')) b.entries.set(e.id, { id: e.id, owner: e.owner, code: e.code, votes: e.votes, week: e.week });
    for (const r of this.sql.exec<{ k: string; toy: string }>('SELECT k,toy FROM ballots WHERE week=?', this.week)) b.ballots.set(r.k, r.toy);
    this.book = b;
  }
  private keep() { const b = this.book; this.set('state', JSON.stringify({ v: ++this.v, total: b.total, opened: b.opened, event: b.event, eventIndex: b.eventIndex })); }
  /** Once a day: forget old connection counts, and once a week drop the toys that did not win. */
  private tidy(now: number) {
    const day = Math.floor(now / DAY); if (day === this.today) return; this.today = day;
    this.sql.exec('DELETE FROM hits WHERE day<?', day - 8); this.sql.exec('DELETE FROM done WHERE day<?', day - 60);
    const w = week(now); if (w !== Number(this.get('week') || 0)) {
      const win = new Set(this.book.winners(now).map((e) => e.id)); for (const e of this.sql.exec<{ id: string }>('SELECT id FROM toys WHERE week<?', w).toArray()) if (!win.has(e.id)) this.sql.exec('DELETE FROM toys WHERE id=?', e.id);
      this.sql.exec('DELETE FROM ballots WHERE week<?', w); this.sql.exec('DELETE FROM reports WHERE toy NOT IN (SELECT id FROM toys)'); this.set('week', String(w)); this.keep(); this.load();
    }
  }
  private used(k: string, day: number) { return this.sql.exec<{ n: number }>('SELECT n FROM hits WHERE k=?', day + ':' + k).toArray()[0]?.n || 0; }
  private hit(k: string, day: number) { this.sql.exec('INSERT INTO hits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET n=n+1', day + ':' + k, day); }
  private hide(id: string) { this.sql.exec('UPDATE toys SET hidden=1 WHERE id=?', id); this.book.entries.delete(id); }

  /** Does one action. Returns why not, in words for the player, or '' when it counted. */
  private act(who: string, ip: string, nonce: string, action: string, now: number): string {
    const b = this.book, day = Math.floor(now / DAY), key = who + ' ' + nonce; if (this.sql.exec('SELECT 1 FROM done WHERE k=?', key).toArray().length) return '';
    const kind = action === 'win' || action === 'round' ? 'game' : action === 'part' ? 'part' : /^(design|vote|report)\./.exec(action)?.[1]; if (!kind) return 'The factory did not understand that.';
    const maker = this.sql.exec<{ score: number; blocked: number }>('SELECT score,blocked FROM makers WHERE id=?', who).toArray()[0]; if (maker?.blocked) return 'This browser can no longer add to the shared factory.';
    const [mine, theirs] = LIMIT[kind]; if (this.used(kind + who, day) >= mine || this.used(kind + ip, day) >= theirs) return 'That is the limit for today. Try again tomorrow.';
    if (this.used('all', day) >= ALL_ACTIONS) return 'The factory is full for today. Try again tomorrow.';
    if (!maker) { if (this.used('new' + ip, day) >= NEW_MAKERS) return 'Too many new makers from this connection today.'; }
    const w = week(now), id = action.slice(action.indexOf('.') + 1), toy = kind === 'vote' || kind === 'report' ? b.entries.get(id) : undefined;
    if (kind === 'design') {
      const d = unpack(id); if (!d || pack(d) !== id) return 'That toy could not be read.'; if (rude(d.title)) return 'Please pick a different name for your toy.'; if (d.head > 4 + b.opened.length) return 'That head is not unlocked yet.';
      if ((maker?.score || 0) < 5) return 'Finish a game or stamp 5 gears first, then enter your toy.'; if (this.sql.exec('SELECT 1 FROM toys WHERE owner=? AND week=?', who, w).toArray().length) return 'You already entered a toy this week.';
    }
    if ((kind === 'vote' || kind === 'report') && !toy) return 'That toy is no longer here.';
    if (kind === 'vote') { if (toy!.owner === who) return 'You cannot vote for your own toy.'; if (toy!.week !== w) return 'Voting for that toy has ended.'; if (!b.ballots.has(w + ':' + who)) { if (this.used('voter' + w + ip, 0) >= NEW_VOTERS) return 'Too many votes from this connection this week.'; this.sql.exec('INSERT INTO hits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET n=n+1', '0:voter' + w + ip, day); } }

    if (!maker) { this.sql.exec('INSERT INTO makers VALUES(?,0,0)', who); this.hit('new' + ip, day); }
    this.hit(kind + who, day); this.hit(kind + ip, day); this.hit('all', day); this.sql.exec('INSERT INTO done VALUES(?,?)', key, day);
    if (kind === 'report') {
      this.sql.exec('INSERT OR IGNORE INTO reports VALUES(?,?)', id + ' ' + ip, id); const n = this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM reports WHERE toy=?', id).one().n, fine = this.sql.exec<{ fine: number }>('SELECT fine FROM toys WHERE id=?', id).one().fine;
      if (n >= REPORTS_TO_HIDE && !fine) { this.hide(id); this.keep(); } return '';
    }
    const before = kind === 'vote' ? b.ballots.get(w + ':' + who) : ''; b.ingest([now, who, nonce, action].join(' '));
    if (kind === 'game' || kind === 'part') this.sql.exec('UPDATE makers SET score=? WHERE id=?', b.scores.get(who) || 0, who);
    if (kind === 'design') { const e = b.entries.get(who + '_' + nonce)!; this.sql.exec('INSERT INTO toys(id,owner,code,week,votes,at) VALUES(?,?,?,?,0,?)', e.id, who, id, w, now); }
    if (kind === 'vote') { this.sql.exec('INSERT INTO ballots VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET toy=excluded.toy', w + ':' + who, id, w); for (const t of new Set([before, id])) { const e = t && b.entries.get(t); if (e) this.sql.exec('UPDATE toys SET votes=? WHERE id=?', e.votes, e.id); } }
    this.keep(); return '';
  }

  async fetch(q: Request): Promise<Response> {
    const now = Date.now(), ip = (await hex(this.salt + (q.headers.get('cf-connecting-ip') || 'local'))).slice(0, 20), text = await q.text(); this.tidy(now);
    if (now - this.busyAt > 60000) { this.busyAt = now; this.busy.clear(); } const n = (this.busy.get(ip) || 0) + 1; this.busy.set(ip, n); if (n > 900) return json({ error: 'Slow down' }, 429);
    if (new URL(q.url).pathname === '/admin/do') return this.admin(q, ip, text, now);
    const m = BODY.exec(text); if (!m || !HEX.test(m[1])) return json({ error: 'Bad request' }, 400);
    const [, token, has, nonce, action, pos] = m, who = (await hex(token)).slice(0, 16); const w = week(now); if (w !== this.week) { this.week = w; this.keep(); }
    let drop = ''; if (nonce && action) drop = this.act(who, ip, nonce, action, now);
    if (pos) { const [x, z] = pos.split(',').map(Number); if (this.floor.has(who) || this.floor.size < 500) this.floor.set(who, { x, z, until: now + 11000 }); }
    const live: [string, number, number][] = []; for (const [id, p] of this.floor) if (p.until < now) this.floor.delete(id); else live.push([id, p.x, p.z]);
    return json({ t: now, id: who, v: this.v, live: live.slice(-24), ...(drop ? { drop } : {}), ...(Number(has) !== this.v || (nonce && action) ? { snap: this.book.snapshot(who, now, this.v) } : {}) });
  }

  /** For the owner of the site: see every toy, hide or restore it, and block a maker. */
  private async admin(q: Request, ip: string, text: string, now: number): Promise<Response> {
    if (now - this.wrongAt > 3600000) { this.wrongAt = now; this.wrong.clear(); } const key = this.env.ADMIN_KEY || '', bad = this.wrong.get(ip) || 0;
    if (key.length < 8) return json({ error: 'No password is set yet, or it is shorter than 8 characters. See cloud/README.md.' }, 403); if (bad >= 10) return json({ error: 'Too many wrong passwords. Wait an hour.' }, 429);
    const [a, c] = await Promise.all([hex(q.headers.get('x-key') || ''), hex(key)]); let diff = 0; for (let i = 0; i < 64; i++) diff |= a.charCodeAt(i) ^ c.charCodeAt(i); if (diff) { this.wrong.set(ip, bad + 1); return json({ error: 'Wrong password.' }, 403); }
    let r: any; try { r = JSON.parse(text); } catch { return json({ error: 'Bad request' }, 400); } const id = String(r.id || '');
    if (r.do === 'hide') this.sql.exec('UPDATE toys SET hidden=1,fine=0 WHERE id=?', id);
    else if (r.do === 'show') { this.sql.exec('UPDATE toys SET hidden=0,fine=1 WHERE id=?', id); this.sql.exec('DELETE FROM reports WHERE toy=?', id); }
    else if (r.do === 'block') { this.sql.exec('INSERT INTO makers VALUES(?,0,1) ON CONFLICT(id) DO UPDATE SET blocked=1', id); this.sql.exec('UPDATE toys SET hidden=1,fine=0 WHERE owner=?', id); }
    else if (r.do === 'unblock') this.sql.exec('UPDATE makers SET blocked=0 WHERE id=?', id);
    else if (r.do !== 'list') return json({ error: 'Bad request' }, 400);
    if (r.do !== 'list') { this.keep(); this.load(); }
    return json({ total: this.book.total, makers: this.book.scores.size, toys: this.sql.exec('SELECT t.id,t.owner,t.code,t.votes,t.week,t.hidden,(SELECT COUNT(*) FROM reports r WHERE r.toy=t.id) reports,COALESCE((SELECT blocked FROM makers m WHERE m.id=t.owner),0) blocked FROM toys t ORDER BY t.hidden DESC, reports DESC, t.at DESC LIMIT 200').toArray() });
  }
}
