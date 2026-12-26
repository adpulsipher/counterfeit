import { CREWS, MODES, grace, combat } from '../sim/modes';
import { recordRound, rank } from './rewards';
import { wheel, replay, podium, finale } from './theater';
import { elimination } from '../render/show';
import type { App } from './app';
import { h, fill, icon, ib, sheet, toast, fmt, coin, roomIcon } from './dom';
import { lookOf } from '../maps/look'; import { roomOf } from '../core/world';
import { plan } from './plan';
import { RoyaleHud, nth, with_ } from './royalehud';
import { recordScars } from '../data/scars';
import { GAMES, TITLES } from '../tasks/games';
import { small } from './wide'; import { keepSaves } from '../client/keep';
import { W as TW, H as TH } from '../tasks/kit';
import { EMOTES, type FromHost, type SabKind, type Meeting, type Act } from '../sim/protocol';
import { COLORS, ITEM, itemKey } from '../data/items';
import { sfx, setMusic } from '../audio/sfx';
import { brokenToy } from '../render/toy';
import { dist } from '../core/geom';
import { profile } from '../client/profile';
import type { Role } from '../sim/protocol';

const SAB: Record<SabKind, string> = { lights: 'bolt', radio: 'wifi', hold: 'hand', purge: 'gear' };
/** Everything drawn over the world while a game is running. */
import {watching} from '../sim/awake';
import {WatchOverlay} from './nightwatch';
export class Hud {
  private watch?:WatchOverlay;
  root = h('div.hud', { class: 'hud' }); private A: Record<string, HTMLElement> = {}; private els: any = {}; private open: { close: () => void } | null = null; private map: { close: () => void; upd: () => void } | null = null; private cam: HTMLElement | null = null; private meet: HTMLElement | null = null; private story: HTMLElement | null = null; private edges: HTMLElement[] = []; private insp: { at: number; x: number; y: number; task: string; st: string } | null = null; private sel = ''; private tick = 0; private listKey = ''; private voteKey = ''; private emo: HTMLElement | null = null; private timers: number[] = []; private tab = 'vote'; private unread = 0; private lastSec = 0; private taskAt: [number, number] | null = null;
  constructor(private app: App) {
    const g = app.game, act = (id: string, ic: string, label: string, key: string, cls: string, f: () => void) => { const n = h('span', null, label), cd = h('i'), b = h('button.act', { class: cls, onpointerdown: (e: PointerEvent) => { e.preventDefault(); f(); }, onclick: (e: MouseEvent) => { if (e.detail === 0) f(); }, 'aria-label': label }, icon(ic), n, cd, h('kbd', null, key)); (b as any).n = n; (b as any).cd = cd; this.A[id] = b; return b; };
    const E = this.els; E.bar = h('i'); E.barT = h('span', null, 'Tasks'); E.prog = h('div.prog', null, E.bar, E.barT); E.list = h('button.list', { 'aria-label': 'Show or hide your task list', onclick: () => E.tl.classList.toggle('min') }); E.here = h('div.here', { 'aria-live': 'polite' }); E.tl = h('div.tl', null, E.here, E.prog, E.list); E.mid = h('div.mid', { 'aria-live': 'polite' }); E.low = h('div.low'); if (small()) E.tl.classList.add('min');
    E.mic = ib('micoff', 'Voice chat', () => app.toggleMic()); E.chat = ib('chat', 'Chat', () => app.openChat()); E.view = ib('view', 'Switch camera (V)', () => app.flipView()); E.emoB = ib('smile', 'Emotes', () => this.emotes());
    E.tr = h('div.tr', null, E.chat, E.mic, E.emoB, E.view, ib('map', 'Map (M)', () => this.openMap(false)), ib('exit', 'Leave or settings', () => app.openPause()));
    const acts = h('div.acts', null, act('use', 'hand', 'Use', 'E', 'lamp', () => this.doUse()), act('report', 'horn', 'Report', 'R', 'red', () => this.doReport()), act('kill', 'key', 'Break', 'Q', 'red', () => this.doKill()), act('hole', 'hole', 'Hole', 'F', 'plum', () => this.doHole()), act('smoke', 'smoke', 'Smoke', 'Q', 'plum', () => this.doSmoke()), act('sab', 'bolt', 'Sabotage', 'X', 'plum', () => this.openMap(true)));
    if(g.settings.mode==='awake')this.watch=new WatchOverlay(this.root);
    this.root.append(E.tl, E.tr, E.mid, E.low, acts, h('div.cross')); if (g.settings.mode === 'prop') this.root.prepend(E.haze = h('div.haze', { 'aria-hidden': 'true' })); if (g.br) { this.br = new RoyaleHud(app, () => this.doUse()); this.root.classList.add('royale'); this.root.insertBefore(this.br.root, this.root.firstChild); E.tl.append(this.br.side); }
  }
  private br?: RoyaleHud; private hadSab = false; private hazed = false;
  /** Sabotage arrives with a jolt: a red banner sweeps past, the room shakes and sparks fly where it broke. */
  private sabotaged(kind: SabKind) {
    const g = this.g, e = h('div.sabflash', null, icon(SAB[kind]), g.map.sabNames[kind]); this.root.append(e); window.setTimeout(() => e.remove(), 1950); sfx.reveal(true); if (profile.prefs.shake) this.app.engine.shake = 1.1;
    for (const p of g.fixPoints()) if (p) { this.app.engine.fx.burst('fireworks', p.x, p.y, '#ff5a4a'); this.app.engine.fx.burst('springs', p.x, p.y, '#fff'); }
  }
  private later(ms: number, f: () => void) { this.timers.push(window.setTimeout(f, ms)); }
  private clearStory() { this.timers.forEach(clearTimeout); this.timers = []; this.story?.remove(); this.story = null; }
  closeAll() { this.open?.close(); this.open = null; this.map?.close(); this.map = null; this.closeCams(); this.insp = null; this.emo?.remove(); this.emo = null; }
  dispose() { this.closeAll(); this.clearStory(); this.meet?.remove(); this.root.remove(); }
  private get g() { return this.app.game; }

  // ---------- keys ----------
  key(k: string): boolean {
    const g = this.g; if (this.cam && (k === 'Escape' || k === 'KeyE' || k === 'Space')) { this.closeCams(); return true; } if (this.map && (k === 'KeyM' || k === 'Tab' || k === 'KeyX')) { this.map.close(); return true; } if (g.phase !== 'play' || this.app.sheetOpen()) return false;
    if(k==='KeyG'){this.emotes();return true;}
    if (this.br?.key(k)) return true;
    if (k === 'KeyE' || k === 'Space') this.doUse(); else if (k === 'KeyQ') { if (g.settings.mode === 'prop' && g.role === 'toy') this.doSmoke(); else this.doKill(); } else if (k === 'KeyR') this.doReport(); else if (k === 'KeyF') this.doHole(); else if (k === 'KeyX') { if (g.role === 'fake' && g.settings.mode === 'classic') this.openMap(true); } else if (k === 'KeyM' || k === 'Tab') this.openMap(false); else return false; return true;
  }
  private doUse() {
    const g = this.g, u = g.use; if (!u || g.busy || g.phase !== 'play') return;
    if (u.t === 'task') { if (u.st.game === 'inspect') { this.insp = { at: performance.now(), x: g.x, y: g.y, task: u.task, st: u.st.id }; g.send({ k: 'inspect', on: true }); sfx.wind(); } else this.openGame(u.st.game, [u.st.x, u.st.y], () => ({}), () => {}, () => { if (g.role === 'toy') g.send({ k: 'task', id: u.task, st: u.st.id }); }); }
    else if (u.t === 'cams') this.openCams(); else if (u.t === 'ride') { g.send({ k: 'ride', seat: u.seat }); sfx.click(); } else if (u.t === 'off') { g.send({ k: 'ride', seat: -1 }); g.seat = -1; }
    else if (u.t === 'button') this.askMeeting(); else if (u.t === 'fix') { const i = u.i, kind = u.kind, p = g.fixPoints()[i]; if (p) this.openGame(kind, [p.x, p.y], () => ({ ...(g.st?.sab?.kind === kind ? g.st!.sab : { sw: [true, true, true, true, true], held: [true, true] }), i }), (k, on) => g.send({ k: 'fix', i: k, on }), () => {}, () => g.st?.sab?.kind === kind); }
  }
  private doKill() { const g = this.g; if (g.role !== 'fake' || g.dead || !g.target || g.killLeft > 0 || g.frozen || g.blindFor) return; g.send({ k: 'kill', id: g.target }); }
  private doSmoke() { const g = this.g; if (g.settings.mode !== 'prop' || g.role !== 'toy' || g.dead || g.phase !== 'play' || g.smokeRun || g.stuckFor || g.vent >= 0) return; g.send({ k: 'smoke' }); sfx.click(); }
  private doReport() { const g = this.g; if (g.body && !g.dead) g.send({ k: 'report', id: g.body.id }); }
  private doHole() { const g = this.g; if ((g.settings.mode==='awake'&&g.role==='fake')||g.settings.mode === 'midnight' || (g.settings.mode === 'prop' && g.role === 'toy' && g.hole < 0 && g.vent < 0)) { if (!g.dead) { g.send({ k: 'alt' }); sfx.click(); } return; } if (g.vent >= 0) { g.send({ k: 'unvent' }); g.vent = -1; } else if (g.hole >= 0 && !g.dead) g.enterVent(g.hole); }
  private ask: (() => void) | null = null;
  private askMeeting() {
    const g = this.g, line = h('p'), go = h('button.btn.red', { onclick: () => { s.close(); g.send({ k: 'button' }); } }, icon('horn'), 'Call meeting') as HTMLButtonElement;
    const upd = () => {
      const st = g.st; if (!st) return; const wait = st.meetAt - g.now, crit = !!st.sab?.end; go.disabled = st.meetings <= 0 || crit || wait > 0;
      const t = st.meetings <= 0 ? 'You have used all your meetings.' : crit ? 'The music box is jammed until the emergency is fixed.' : wait > 0 ? `The music box is still rewinding. Ready in ${Math.ceil(wait)} second${Math.ceil(wait) === 1 ? '' : 's'}.` : `Everyone gathers to talk and vote. You can do this ${st.meetings === 1 ? 'one more time' : st.meetings + ' more times'} this game.`; if (line.textContent !== t) line.textContent = t;
    };
    const s = sheet('Call a meeting?', [line, h('div.row.end', null, h('button.btn.quiet', { onclick: () => s.close() }, 'Not now'), go)], { cls: 'small', onclose: () => { g.busy = false; this.app.block(false); this.open = this.ask = null; } }); this.open = s; this.ask = upd; upd(); g.busy = true; this.app.block(true);
  }

  // ---------- minigames ----------
  private openGame(kind: string, at: [number, number], live: () => any, fix: (i: number, on?: boolean) => void, done: () => void, still?: () => boolean) {
    const g = this.g, [title, hint] = TITLES[kind], c = h('canvas', { 'aria-label': title }), dpr = Math.min(2, devicePixelRatio || 1); c.width = TW * dpr; c.height = TH * dpr; const x = c.getContext('2d')!, p = h('p', null, hint), wrap = h('div.cw', null, c); let run = true, won = false, last = performance.now();
    const win = () => { if (won) return; won = true; sfx.task(); wrap.append(h('div.ok', null, 'Done')); done(); setTimeout(() => s.close(), 620); };
    const game = GAMES[kind]({ win, hint: (t) => { p.textContent = t; }, r: Math.random, live, fix }), pos = (e: PointerEvent): [number, number] => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * TW, ((e.clientY - r.top) / r.height) * TH]; }; let pid = -1;
    c.addEventListener('pointerdown', (e) => { if (won || pid >= 0) return; pid = e.pointerId; try { c.setPointerCapture(pid); } catch { /* fine */ } game.down?.(...pos(e)); e.preventDefault(); }); c.addEventListener('pointermove', (e) => { if (e.pointerId === pid && !won) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) game.move?.(...pos(q)); }); const up = (e: PointerEvent) => { if (e.pointerId === pid) { pid = -1; if (!won) game.up?.(...pos(e)); } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    const loop = (n: number) => { if (!run) return; const dt = Math.min(0.05, (n - last) / 1000); last = n; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.save(); game.draw(x, dt, n / 1000); x.restore(); if (still && !still() && !won) win(); requestAnimationFrame(loop); };
    const s = sheet(title, [p, wrap], { cls: 'taskw', onclose: () => { run = false; if (pid >= 0) game.up?.(0, 0); g.busy = false; this.app.block(false); this.open = null; this.taskAt = null; } }); this.open = s; this.taskAt = at; g.busy = true; this.app.block(true); requestAnimationFrame(loop);
  }

  // ---------- cameras ----------
  private openCams() { const g = this.g; if (this.cam) return; const f = g.map.cams.map((c) => h('div', null, h('span', null, c.name))); this.cam = h('div.camw', null, f, h('button.btn.quiet', { onclick: () => this.closeCams() }, 'Stop watching')); this.root.append(this.cam); g.cams = true; g.busy = true; this.app.block(true); g.send({ k: 'cams', on: true }); this.root.classList.add('watching'); this.measure(); }
  private measure() { if (this.cam) this.g.camRects = [...this.cam.children].slice(0, this.g.map.cams.length).map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }); }
  private closeCams() { if (!this.cam) return; const g = this.g; this.cam.remove(); this.cam = null; g.cams = false; g.busy = false; this.app.block(false); g.send({ k: 'cams', on: false }); this.root.classList.remove('watching'); }

  // ---------- map and sabotage ----------
  openMap(sab: boolean) {
    const g = this.g; if (this.map) { this.map.close(); return; } if (sab && (g.role !== 'fake' || g.settings.mode !== 'classic')) return; const cv = h('div.cv'), foot = h('div.sabs'), d = g.map; let key = '';
    const upd = () => {
      let s = ''; const T = g.now, st = g.st; for (const t of g.tasks) { if (t.done || sab) continue; const q = g.station(g.def(t.id).steps[t.step]); s += `<circle cx="${q.x}" cy="${q.y}" r="1.5" fill="#ffbf5e" stroke="#2b1806" stroke-width=".4"/><text x="${q.x}" y="${q.y + 0.1}" style="fill:#2b1806;stroke:none;font-size:2px">!</text>`; }
      if (st?.sab) for (const p of g.fixPoints()) if (p) s += `<circle cx="${p.x}" cy="${p.y}" r="1.700" fill="#d9433b" stroke="#fff4e2" stroke-width=".4"/>`;
      if (g.dead) for (const e of g.ents.values()) if (e.id !== g.me && e.buf.length) s += `<circle cx="${e.x}" cy="${e.y}" r=".8" fill="${COLORS[g.player(e.id)?.cos.color || 0].hex}"/>`;
      if (sab) for (const id in g.world.doorSegs) { const [x, y] = g.world.center(id), cd = (st?.doorCd[id] || 0) - T, off = cd > 0 || !!(st?.sab?.end); s += `<g class="dr${off ? ' off' : ''}" data-room="${id}" role="button" tabindex="0" aria-label="Shut the doors of ${g.map.rooms.find((r) => r.id === id)!.name}"><rect x="${x - 2.3}" y="${y + 1.900}" width="4.600" height="3" rx=".9" fill="${off ? '#8d8468' : '#d43d2a'}" stroke="#fff4e2" stroke-width=".3"/><text x="${x}" y="${y + 3.500}">${cd > 0 ? Math.ceil(cd) : 'Shut'}</text></g>`; }
      if (g.br) s += g.br.marks(); const c = COLORS[g.player(g.me)?.cos.color || 0].hex; s += `<circle cx="${g.x.toFixed(1)}" cy="${g.y.toFixed(1)}" r="1.200" fill="${c}" stroke="#fff" stroke-width=".5"/>`; if (s !== key) { key = s; cv.innerHTML = plan(d, true, s, g.world); }
      if (sab) { const cd = Math.max(0, (st?.sabCd || 0) - T); (foot.children.length ? [...foot.children] : (['lights', 'radio', 'hold', 'purge'] as SabKind[]).map((k) => foot.appendChild(h('button.btn', { class: k === 'hold' || k === 'purge' ? 'red' : 'quiet', onclick: () => { g.send({ k: 'sab', kind: k }); m.close(); } }, icon(SAB[k]), h('span', { 'data-n': d.sabNames[k] }))))).forEach((b) => { const o = b as HTMLButtonElement, n = o.querySelector('[data-n]') as HTMLElement; o.disabled = cd > 0 || !!st?.sab; n.textContent = n.dataset.n + (cd > 0 ? ` (${Math.ceil(cd)})` : ''); }); }
    };
    cv.addEventListener('click', (e) => { const r = (e.target as Element).closest('.dr'); if (r && !r.classList.contains('off')) { sfx.tap(); g.send({ k: 'door', room: (r as any).dataset.room }); } });
    const m = sheet(sab ? 'Cause trouble' : d.name, [cv, sab ? foot : null], { cls: 'wide mapw' + (sab ? ' trouble' : ''), onclose: () => { this.map = null; this.app.block(!!this.cam); } }); m.el.style.background = 'rgba(5,10,20,.3)'; this.map = { close: m.close, upd }; this.app.block(false); upd();
  }
  private emotes() {
    if(this.emo){this.emo.remove();this.emo=null;return;}
    this.emo=wheel(this.g,()=>{this.emo?.remove();this.emo=null;});
    this.root.append(this.emo);
  }

  // ---------- where am I ----------
  private at = ''; private atT = 0; private banner: HTMLElement | null = null; private bannered = '';
  private whereAmI() {
    const g = this.g, p = g.world.place(g.x, g.y), room = roomOf(p), inside = room === p;
    if (p !== this.at) {
      this.at = p; this.atT = g.now; const k = lookOf(g.map, room); this.els.here.classList.toggle('hall', !inside); fill(this.els.here, roomIcon(k), h('span', null, inside ? null : h('small', null, g.map.royale?'Near':'Hall by'), h('b', null, room)));
      if (inside && g.first && room !== this.bannered && g.vent < 0) { this.banner?.remove(); const b = (this.banner = h('div.banner', { style: `--c:${k?.c}` }, roomIcon(k), h('b', null, room))); this.root.append(b); this.later2(2300, () => b.remove()); }
      this.bannered = inside ? room : '';
    }
    if (inside && !g.dead && g.now - this.atT > 0.7 && g.trail[g.trail.length - 1] !== room) { g.trail = [...g.trail.filter((r) => r !== room), room].slice(-4); }
  }
  private later2(ms: number, f: () => void) { window.setTimeout(f, ms); }

  // ---------- per frame ----------
  frame(dt: number) {
    const g = this.g; this.edge(); this.watch?.update(g);this.br?.fast(); this.tick -= dt; if (this.tick > 0) return; this.tick = 0.1; const S = g.settings, st = g.st, play = g.phase === 'play', fake = g.role === 'fake', E = this.els, now = g.now; const vis = play && !this.cam && this.app.mode === 'world'; this.root.style.visibility = vis ? '' : 'hidden'; if (!vis && !this.cam) return; if (this.cam) { this.cam.style.visibility = 'visible'; this.measure(); }
    this.whereAmI(); this.ask?.(); if (this.br) { this.br.slow(); this.root.classList.toggle('dead', g.dead); }
    // buttons
    const set = (id: string, show: boolean, on: boolean, label?: string, cd = 0) => { const b = this.A[id] as any; b.style.display = show ? '' : 'none'; if (!show) return; b.classList.toggle('off', !on); if (label && b.n.textContent !== label) { b.n.textContent = label; b.setAttribute('aria-label', label); } const t = cd > 0 ? String(Math.ceil(cd)) : ''; if (b.cd.textContent !== t) b.cd.textContent = t; b.cd.style.display = t ? '' : 'none'; };
    const u = g.use; set('use', !(fake && S.mode !== 'classic'), !!u, !u ? 'Use' : { task: 'Use', cams: 'Watch', button: 'Meeting', fix: 'Fix', ride: 'Ride', off: 'Hop off', hide: 'Hide' }[u.t]); set('report', S.mode === 'classic' && !g.dead, !!g.body); set('kill', fake && !g.dead, !!g.target && g.killLeft <= 0 && !(st?.arena?.watch&&watching(st.arena.watch,now)), S.mode==='potato'?'Pass':S.mode==='infection'?'Infect':S.mode === 'recall' ? 'Recall' : S.mode === 'hide' ? 'Catch' : 'Break', g.killLeft);
    const box = !!g.map.vents[g.vent >= 0 ? g.vent : g.hole]?.box, alt = S.mode==='awake'&&fake?'Distract':S.mode === 'midnight' ? (g.beam ? 'Light off' : 'Light on') : S.mode === 'prop' && !fake && !box ? 'New shape' : ''; set('hole', !g.dead && (!!alt || box || (fake && S.mode === 'classic') || (S.mode === 'hide' && !fake)), S.mode==='awake'&&fake?!!st?.arena?.watch&&now>=st.arena.watch.enter&&now<st.arena.watch.leave&&now>=st.arena.watch.ready:!!alt || g.hole >= 0 || g.vent >= 0, alt || (g.vent >= 0 ? 'Climb out' : box || S.mode === 'hide' ? 'Hide' : 'Hole')); set('sab', fake && S.mode === 'classic', true, 'Sabotage', Math.max(0, st?.sab ? 0 : (st?.sabCd || 0) - now)); (this.A.sab as any).classList.toggle('off', !!st?.sab);
    const prop = S.mode === 'prop', run = prop ? g.smokeRun : 0, held = prop ? g.stuckFor : 0, haze = prop ? g.blindFor : 0; set('smoke', prop && !fake && !g.dead && S.smokes > 0, g.smoke[0] > 0 && !run && !held && g.vent < 0, 'Smoke: ' + g.smoke[0], held);
    if (held || run && g.hole >= 0) this.A.hole.classList.add('off'); if (E.haze) { E.haze.classList.toggle('on', haze > 0.35); if (haze && !this.hazed) sfx.hurt(); this.hazed = haze > 0; }
    // tasks
    E.prog.style.display = st?.bar === null || !st ? 'none' : ''; if (st && st.bar !== null) E.bar.style.width = `calc(${(Math.min(1, st.bar) * 100).toFixed(1)}% - ${st.bar > 0 ? 8 * st.bar : 0}px)`; const lk = JSON.stringify([g.tasks, g.role, g.dead, st?.sab?.kind]); if (lk !== this.listKey) { this.listKey = lk; const left = g.tasks.filter((t) => !t.done).length; fill(E.list, h('ul', null, fake ? h('li.head', null, S.mode === 'classic' ? 'You are a counterfeit. Break the others without being caught.' : MODES[S.mode][1]) : g.dead ? h('li.head', null, 'You are broken, but your tasks still count.') : null, fake && S.mode === 'classic' ? h('li', null, h('small', null, 'Pretend to do these:')) : null, fake && S.mode !== 'classic' ? null : g.tasks.map((t) => { const d = g.def(t.id), r = g.world.roomAt(g.station(d.steps[Math.min(t.step, d.steps.length - 1)]).x, g.station(d.steps[Math.min(t.step, d.steps.length - 1)]).y); return h('li.t', { class: t.done ? 'done' : t.step ? 'part' : '' }, h('span', null, t.done ? '' : (r?.name || '') + ': ', d.name, d.steps.length > 1 ? ` (${t.step}/${d.steps.length})` : '')); })), E.tl.classList.contains('min') ? h('b', null, fake && S.mode !== 'classic' ? 'Goal' : `${left} task${left === 1 ? '' : 's'} left`) : null); }
    if (E.tl.classList.contains('min') !== this.lmin) { this.lmin = !this.lmin; this.listKey = ''; }
    // centre banner
    const sab = st?.sab; if (sab && !this.hadSab) this.sabotaged(sab.kind); this.hadSab = !!sab; let key = '', el: Node[] = []; if (S.mode !== 'classic' && st) { const fz = grace(S.mode,S.hideTime) + g.playAt - now; key = 'c'; el = [h('div.clock', null, fz > 0 ? `${S.mode === 'hide' ? 'Hide' : 'Run'}! ${Math.ceil(fz)}` : fmt(st.end - now))]; if (Math.ceil(st.end - now) !== this.lastSec && st.end - now < 11 && fz < 0) { this.lastSec = Math.ceil(st.end - now); sfx.tick(); } }
    const arena=st?.arena;
    this.root.classList.toggle('critical',!!sab?.end||S.mode==='potato'&&fake&&!g.dead);
    if(arena&&el.length){
      const tag=S.mode==='potato'?(fake?'Pass it! ':g.player(arena.holder)?.name+' has it: ')+fmt(Math.max(0,arena.fuse-now)):
        S.mode==='double'?(CREWS[arena.crew[g.me]]||CREWS[0])[0]+' crew':
        S.mode==='boss'?(S.bosses>1?'Giants’ power ':'Giant power ')+Math.ceil(arena.power*100)+'%':
        S.mode==='midnight'&&!g.dead?(g.battery<=0?'Battery flat! Find a new one':'Battery '+Math.ceil(g.battery*100)+'%'):
        S.mode==='prop'&&!fake&&!g.dead?((g.ents.get(g.me)?.sp??1)<.1?'Disguised':run?'Run!':'Stop to disguise'): '';
      if(tag)fill(el[0] as Element,h('small',null,tag),el[0].textContent);
    }
    if (sab) { const t = g.map.sabNames[sab.kind], rm = [...new Set(g.fixPoints().filter(Boolean).map((p) => g.world.roomAt(p!.x, p!.y)?.name))].join(' and '); el.push(h('div.alarm', null, h('b', null, t + (sab.end ? ` ${fmt(sab.end - now)}` : '')), h('small', null, sab.kind === 'hold' ? `Two toys must hold the plates: ${rm}` : `Fix it in ${rm}`))); } this.root.classList.toggle('al', el.length > 0); const lo: Node[] = [];
    E.list.style.display=(combat(S.mode)||S.mode==='potato')?'none':'';
    if (run) lo.push(h('div.hint', null, `Run! You freeze as your shape in ${Math.ceil(run)}.`)); else if (held) lo.push(h('div.hint', null, `Frozen as your shape for ${Math.ceil(held)}. Stay calm.`)); else if (haze) lo.push(h('div.hint', null, `Smoke! You can see again in ${Math.ceil(haze)}.`));
    if (g.frozen) lo.push(h('div.hint', null, 'You are wound down while they hide.')); if (this.insp) { const k = (performance.now() - this.insp.at) / 8000; if (dist(g.x, g.y, this.insp.x, this.insp.y) > 0.9 || !play) { this.insp = null; g.send({ k: 'inspect', on: false }); toast('Inspection stopped. Stand still on the turntable.'); } else if (k >= 1) { if (g.role === 'toy') g.send({ k: 'task', id: this.insp.task, st: this.insp.st }); g.send({ k: 'inspect', on: false }); this.insp = null; sfx.task(); } else lo.push(h('div.hint', null, `Being inspected. Stand still for ${Math.ceil(8 - k * 8)}.`)); } else if (u?.t === 'task' && !g.busy) lo.push(h('div.hint', null, u.name)); else if (g.vent >= 0) lo.push(h('div.hint', null, g.map.vents[g.vent].box ? 'Nobody can see you in here. The box opens by itself after a few seconds.' : 'Tap an arrow to crawl to another hole.')); if (g.first && !g.input.locked && !g.input.touch && !g.busy && !this.app.sheetOpen()) lo.push(h('div.hint', null, 'Click the view to look around.')); fill(E.mid, el); this.root.style.setProperty('--al', el.length ? `${E.mid.offsetHeight + 8}px` : '0px'); fill(E.low, lo); void key;
    if (this.taskAt && (dist(g.x, g.y, ...this.taskAt) > 3.3 || g.vent >= 0)) this.open?.close(); this.map?.upd(); const V = this.app; E.mic.style.display = S.voice === 'off' ? 'none' : ''; V.paintMic(E.mic); E.chat.style.display = g.dead ? '' : 'none'; E.view.style.display = S.camera === 'choice' || g.dead ? '' : 'none';
  }
  private lmin = false;
  private edge() {
    const g = this.g, pts = g.phase === 'play' && !g.dead && !this.cam && g.st?.sab ? g.fixPoints().filter(Boolean) as { x: number; y: number }[] : []; while (this.edges.length < pts.length) { const e = h('div.edge', { html: '<svg viewBox="0 0 24 24"><path d="M5 12h13M12 5l7 7-7 7"/></svg>' }); this.root.append(e); this.edges.push(e); } const W = innerWidth, H = innerHeight, m = 74;
    this.edges.forEach((e, i) => { const p = pts[i]; if (!p) { e.style.display = 'none'; return; } let a = 0, x = 0, y = 0, show = true; if (g.first) { a = Math.atan2(p.y - g.y, p.x - g.x) - g.input.yaw - Math.PI / 2; const R = Math.min(W, H) * 0.3; x = W / 2 + Math.cos(a) * R; y = H / 2 + Math.sin(a) * R; show = dist(p.x, p.y, g.x, g.y) > 4; } else { const [sx, sy] = this.app.engine.project(p.x, 0, p.y); a = Math.atan2(sy - H / 2, sx - W / 2); x = Math.max(m, Math.min(W - m, sx)); y = Math.max(m, Math.min(H - m, sy)); show = x !== sx || y !== sy; if (show && x > W - 250 && y > H - 240) { if (sx > sy * (W / H)) y = H - 240; else x = W - 250; } } e.style.display = show ? '' : 'none'; e.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) rotate(${a}rad)`; });
  }

  // ---------- meetings ----------
  onMsg(m: FromHost) {
    const g = this.g, A = this.app;
    if (m.k === 'begin') { this.dispMeet(); if (!m.ghost && m.playAt - m.t > 1.5) this.intro(m.role, m.fakes); else A.mode = 'world'; }
    else if (m.k === 'state') { if (m.phase === 'play' && A.mode === 'stage' && !this.dying) { this.clearStory(); A.mode = 'world'; setMusic(m.sab?.end ? 'tense' : 'calm'); } if (m.phase === 'play') { this.dispMeet(); setMusic(m.sab?.end || (g.settings.mode !== 'classic') ? 'tense' : 'calm'); } }
    else if (m.k === 'meet') this.showMeeting(m.m); else if (m.k === 'killed') { this.closeAll(); this.death(m.by); } else if (m.k === 'eject') this.ejected(m); else if (m.k === 'over') this.results(m);
    else if (m.k === 'mytasks') sfx.good(); else if (m.k === 'role') toast(this.g.settings.mode==='potato'?(m.role==='fake'?'You have the fuse! Get close and pass it.':'Run from the fuse!'):m.role==='fake'?'Join the hunt!':'A toy joined the hunt.', 'bad');
    else if (m.k === 'claim') this.voteKey = ''; else if (m.k === 'typing') A.chat.typing(m.id); else if (m.k === 'chat' && this.meet && this.tab === 'vote' && m.id !== g.me) { this.unread++; this.voteKey = ''; }
  }
  private dying = false; private dispMeet() { this.meet?.remove(); this.meet = null; this.sel = ''; this.voteKey = ''; }
  private card(cls = '') { this.clearStory(); this.story = h('div.over', { class: cls }); document.getElementById('ui')!.append(this.story); return this.story; }
  private intro(role: Role, fakes: string[]) {
    const g = this.g, A = this.app, S = g.settings, bad = role === 'fake', me = g.player(g.me), rest = g.players.filter((p) => p.id !== g.me && (!bad || fakes.includes(p.id))), n = g.players.length, nf = S.mode === 'classic' ? Math.min(S.fakes, Math.max(1, Math.floor((n - 1) / 2))) : fakes.length; this.closeAll(); const L = rest.map((p) => p.cos), k = Math.floor(L.length / 2); if (me) L.splice(k, 0, me.cos); A.engine.stage.set('line', L); A.engine.stage.tint.set(bad ? '#ff5b4a' : '#ffcf8f'); if (bad) { (A.engine.stage as any).key.color.set('#ff6a52'); } A.mode = 'stage'; setMusic('off'); sfx.reveal(bad); const c = this.card(); const mode = S.mode;
    c.classList.add('revealRole');
    const title=mode==='classic'?(bad?'You are a counterfeit':'You are a real toy'):
      mode==='boss'?(fakes.length>1?'Stop the '+fakes.length+' giants':'Stop the giant'):combat(mode)?MODES[mode][0]:
      mode==='potato'?(bad?'You have the fuse':'Dodge the fuse'):
      mode==='awake'?(bad?'You are a counterfeit':'The human is awake'):bad?'You are a hunter':mode==='prop'?'Blend in':'Stay alive';
    const goal=mode==='awake'?(bad?'Catch every toy. Freeze when watched. Tap Distract or press F to move and strike.':'Survive until morning. Finish tasks to shorten the night. When the eyes open, stop moving or you get picked up.'):mode==='classic'?(bad?'Break the real toys and avoid getting caught.':'Finish your tasks and find the '+nf+' counterfeit'+(nf===1?'':'s')+'.'):MODES[mode][1];
    fill(c,h('div',null,h('h1',{class:bad?'bad':'good'},title),h('p',null,goal)),h('p',null,g.map.name+'. '+g.map.feature));
    A.engine.stage.script=t=>A.engine.stage.toys.forEach((q,i)=>{
      const u=Math.max(0,Math.min(1,(t-i*.06)*1.6));
      q.t.root.position.y=(1-u)**2*2.6;
      q.sp=t<1.25?3:0;
      q.a=Math.PI/2+.27*Math.sin(t*2+i);
    });
  }
  private death(by: string) {
    const g = this.g, A = this.app, me = g.player(g.me), k = g.player(by); if (!me || !k) return;
    if (g.br) { sfx.lose(); this.later(120, () => { const e = g.br?.end, w = e && g.player(e.by), c = this.card(); c.style.pointerEvents = 'none'; fill(c, h('div'), h('div', null, h('h1.bad', null, `You came ${nth(g.br?.place || 2)}`), h('p', null, !e || !w ? 'The storm got you.' : `${w.name} took you out with ${with_(e.how)}.`), h('p', null, 'Fly around and watch the rest.'))); this.later(3600, () => this.clearStory()); }); return; } this.dying = true; const s = A.engine.stage; s.set('kill', [me.cos, k.cos]); A.mode = 'stage'; const [v, kk] = s.toys; v.a = Math.PI; v.x = -0.45; kk.x = 4.4; kk.a = Math.PI; let done = false; (s as any).key.color.set('#ff7a5c');
    s.script = (t, dt) => { elimination(s,k.cos.finisher,t); kk.sp = t < 0.75 ? 6 : 0; if (t < 0.75) kk.x = 4.4 - t * 4.8; v.a = t > 0.5 && t < 1.1 ? Math.PI + Math.sin(t * 40) * 0.25 : Math.PI; kk.t.hold = t > 0.7 && t < 1.3; if (t > 1.15 && !done) { done = true; v.t.root.visible = false; const b = brokenToy(me.cos, true); b.position.set(-0.6, 0, 0.1); b.rotation.y = 1; s.scene.add(b); s.extra.push(b); s.fx.burst(me.cos.brk, -0.5, 0, COLORS[me.cos.color].hex); sfx.kill(); kk.a = Math.PI / 2 + 0.3; } void dt; }; sfx.reveal(true);
    const c = this.card(); fill(c, h('div'), h('div', null, h('h1.bad', null, 'You were broken'), h('p', null, by===g.me?'You are out this round. Watch the remaining toys.':k.name+' broke your toy.'+(g.tasks.length?' Finish your tasks as a spirit.':'')))); c.style.opacity = '0'; this.later(1250, () => { c.style.opacity = '1'; }); this.later(3300, () => { this.dying = false; if (this.g.phase === 'play') { this.clearStory(); A.mode = 'world'; } });
  }
  private showMeeting(m: Meeting) {
    const g = this.g, A = this.app; const fresh = !this.meet; if (fresh) { this.dying = false; this.closeAll(); this.clearStory(); A.mode = 'world'; setMusic('off'); m.victim ? sfx.body() : sfx.meeting(); A.chat.sys(m.victim ? `${g.player(m.by)?.name} found ${g.player(m.victim)?.name} in ${m.room}.` : `${g.player(m.by)?.name} called a meeting.`); this.buildMeeting(m); if (g.now < m.start - 0.4) { const c = this.card(); c.style.background = 'rgba(11,20,37,.86)'; const im = (id: string, st = '') => { const p = g.player(id); return p ? h('img', { src: A.engine.portrait(p.cos), alt: p.name, style: 'width:min(38vw,190px);' + st }) : null; }; fill(c, h('div'), h('div', null, h('div.row', { style: 'justify-content:center' }, im(m.by), m.victim ? im(m.victim, 'transform:rotate(100deg);filter:saturate(.4) brightness(.8)') : null), h('h1', { class: m.victim ? 'bad' : '' }, m.victim ? 'Broken toy found' : 'Emergency meeting'), h('p', null, m.victim ? `${g.player(m.by)?.name} found ${g.player(m.victim)?.name} in ${m.room}.` : `${g.player(m.by)?.name} pressed the music box.`)), h('div')); this.later((m.start - g.now) * 1000, () => this.clearStory()); } } this.voteKey = ''; if (!fresh && m.voted.length) sfx.vote();
  }
  private buildMeeting(m: Meeting) {
    void m; const g = this.g, A = this.app, L = h('div.left.panel'), C = A.chat.pane((a) => this.quick(a)); this.tab = innerWidth < 760 && innerHeight > innerWidth ? 'vote' : 'both'; this.unread = 0; const tabs = h('div.mtabs', { role: 'tablist' }), root = h('div.meet', { 'data-tab': this.tab }, tabs, L, C); const paint = () => { root.dataset.tab = this.tab; fill(tabs, (['vote', 'chat'] as const).map((t) => h('button', { role: 'tab', 'aria-selected': String(this.tab === t), onclick: () => { this.tab = t; if (t === 'chat') { this.unread = 0; A.chat.bottom(); } paint(); } }, t === 'vote' ? 'Vote' : 'Chat', t === 'chat' && this.unread ? ` (${this.unread})` : ''))); }; paint(); (root as any).L = L; (root as any).paint = paint; this.meet = root; document.getElementById('ui')!.append(root); void g; this.drawMeeting(); A.chat.bottom();
  }
  drawMeeting() {
    const g = this.g, m = g.meeting, R = this.meet as any; if (!R || !m) return; const t = g.now, open = t >= m.voteAt, mine = m.voted.includes(g.me), can = !g.dead && !mine && open, left = Math.ceil((open ? m.end : m.voteAt) - t); if (R.clock) R.clock.textContent = fmt(left); if (open && left <= 5 && left !== this.lastSec && left > 0) { this.lastSec = left; sfx.tick(); }
    R.querySelectorAll('[data-pid]').forEach((e: HTMLElement) => e.classList.toggle('talk', this.app.talking(e.dataset.pid!))); if (this.sel && !g.player(this.sel)) this.sel = ''; const key = JSON.stringify([open, m.voted, this.sel, this.unread, g.dead, g.players.length]); if (key === this.voteKey) return; this.voteKey = key; R.paint(); const L = R.L as HTMLElement, me = g.me, order = [...g.players].filter((p) => g.ents.has(p.id) || m.dead.includes(p.id) || p.id === me).sort((a, b) => +m.dead.includes(a.id) - +m.dead.includes(b.id)); R.clock = h('b', null, fmt(left));
    const top = L.querySelector('.votes')?.scrollTop || 0; fill(L, h('h2', null, 'Who gets sent back?'), h('div.sub', null, h('span', null, g.dead ? 'You are broken, so you cannot vote.' : mine ? 'Vote sent. Waiting for the others.' : open ? 'Pick a toy, or skip.' : 'Talk first. Voting opens soon.'), R.clock), g.trail.length && !g.dead ? h('div.been', null, h('small', null, 'You were in'), [...g.trail].reverse().slice(0, 3).map((r, i) => h('span', null, i ? h('small', null, i === 1 ? 'before that' : 'and') : null, roomIcon(lookOf(g.map, r)), r))) : null, h('div.votes.scroll', null, order.map((p) => { const d = m.dead.includes(p.id); return h('button.vt', { 'data-pid': p.id, class: (d ? 'dead' : '') + (this.sel === p.id ? ' sel' : ''), disabled: d || !can, onclick: () => { this.sel = this.sel === p.id ? '' : p.id; this.drawMeeting(); } }, h('img', { src: this.app.engine.portrait(p.cos), alt: '' }), h('span', { style: 'min-width:0' }, h('b', { style: g.fakes.includes(p.id) && g.role === 'fake' ? 'color:#ff8d7e' : '' }, p.name + (p.id === me ? ' (you)' : '')), h('small', { style: `--c:${COLORS[p.cos.color].hex}`, class: 'dot' }, d ? (m.newDead.includes(p.id) ? 'Just broken' : 'Broken') : ITEM[itemKey('toy', p.cos.toy)]?.name || COLORS[p.cos.color].name), d ? null : this.noted(p.id)), m.voted.includes(p.id) ? h('span.vd', { title: 'Voted' }, icon('check')) : null); })), h('div.fbar', null, h('button.btn.quiet', { disabled: !can, onclick: () => g.send({ k: 'vote', who: 'skip' }) }, 'Skip vote'), h('button.btn.red', { disabled: !can || !this.sel, onclick: () => g.send({ k: 'vote', who: this.sel }) }, this.sel ? `Send back ${g.player(this.sel)?.name}` : 'Send back')));
    L.querySelector('.votes')!.scrollTop = top;
  }
  /** What the table has heard about someone, kept on their card so the chat does not have to repeat it. */
  private noted(id: string) {
    const g = this.g, n = g.notes[id]; if (!n) return null; const room = n.room ? roomOf(n.room) : '', live = (s: Set<string>) => [...s].filter((q) => g.player(q)).length, by = live(n.by), ok = live(n.ok);
    return h('span.note', null, room ? h('span', { title: 'Says they were here' }, roomIcon(lookOf(g.map, room)), (n.room !== room ? 'Hall by ' : '') + room) : null, by ? h('span.by', null, `Suspected by ${by}`) : null, ok ? h('span.ok', null, `Trusted by ${ok}`) : null);
  }
  private quick(a: Act) { this.g.send({ k: 'chat', act: a }); }
  private ejected(m: Extract<FromHost, { k: 'eject' }>) {
    const g = this.g, A = this.app, show = 2400, conf = g.settings.confirmEject; if (this.meet) { const R = this.meet; (this.meet.querySelectorAll('button.vt') as any).forEach((e: HTMLElement) => { const ids = m.votes[e.dataset.pid!] || []; e.querySelector('span')!.append(h('div.who', null, ids.map((v) => h('i', { style: `background:${v === '?' ? '#b9b3d6' : COLORS[g.player(v)?.cos.color || 0].hex}` })))); }); const sk = m.votes.skip?.length || 0; R.querySelector('.sub b')?.replaceChildren(); const s = R.querySelector('.sub span'); if (s) s.textContent = m.tie ? 'It is a tie.' : m.out ? `${g.player(m.out)?.name} got the most votes.` : sk ? `${sk} skipped.` : 'Nobody voted.'; R.querySelectorAll('.fbar button').forEach((b) => ((b as any).disabled = true)); sfx.vote(); } g.meeting = null;
    this.timers.forEach(clearTimeout); this.timers = []; this.later(show, () => {
      this.dispMeet(); const s = A.engine.stage, p = m.out ? g.player(m.out) : null; s.set('eject', p ? [p.cos] : []); A.mode = 'stage'; const c = this.card(); c.style.pointerEvents = 'none'; const q = s.toys[0]; let ph = 0; s.boxLid(0);
      s.script = (t) => { if (q) { const k = Math.min(1, t / 1.1), y = Math.sin(k * Math.PI) * 2.6 + (1 - k) * 0 + k * 0.1; q.x = -5 + k * 5; q.t.root.position.y = y; q.a = Math.PI / 2; q.sp = t < 1.1 ? 5 : 0; q.wave = t > 1.1 && t < 1.9 ? 1 : 0; if (k >= 1) q.t.root.position.y = Math.max(-0.75, 0.1 - Math.max(0, t - 1.9) * 2.4); if (t > 1.05 && ph === 0) { ph = 1; sfx.knock(); } } if (t > 2.1) s.boxLid(Math.min(1, (t - 2.1) * 3)); if (t > 2.35 && ph < 2) { ph = 2; sfx.tape(); if (q) q.t.root.visible = false; } };
      const who = p?.name || ''; this.later(3000, () => { if (p) { c.append(h('div.stamp', { class: conf && !m.fake ? 'ok' : '' }, conf ? (m.fake ? 'Counterfeit' : 'Genuine') : 'Returned')); sfx.stamp(); } }); this.later(p ? 3500 : 700, () => c.append(h('div', { style: 'margin-top:auto' }, h('h1', null, p ? (conf ? (m.fake ? `${who} was a counterfeit` : `${who} was a real toy`) : `${who} was sent back`) : m.tie ? 'It was a tie' : 'Nobody was sent back'), h('p', null, m.left >= 0 ? (m.left === 0 ? 'No counterfeits are left.' : `${m.left} counterfeit${m.left > 1 ? 's' : ''} still in the toybox.`) : ''))));
    });
  }
  private results(m: Extract<FromHost, { k: 'over' }>) {
    keepSaves(); const g = this.g, A = this.app, r = m.reward, won = m.roles[g.me] === m.win, P = profile;
    const played=g.player(g.me)?.cos??P.cos,stats=m.stats[g.me];
    const repairs=stats?recordScars(played,P.history,won,stats):'';
    this.closeAll(); this.dispMeet(); this.dying = false; P.buttons += r.total; P.stats.games++; if (won) P.stats.wins++; P.stats.tasks += m.stats[g.me]?.tasks || 0; P.stats.breaks += m.stats[g.me]?.kills || 0; P.stats.earned += r.total; recordRound(g.player(g.me)?.cos.toy??P.cos.toy,won,m.stats[g.me]?.tasks??0,m.stats[g.me]?.kills??0,g.settings.mode); A.saveProfile(); const go = () => {
      const br = g.settings.mode === 'royale', team = g.players.filter((p) => (br ? (m.stats[p.id]?.place || 99) <= 3 : m.roles[p.id] === m.win)), s = A.engine.stage; const mvp=podium(s,team,m); if (m.win === 'fake') (s as any).key.color.set('#ff6a52'); A.mode = 'stage'; setMusic('off'); won ? sfx.win() : sfx.lose(); let n = 0; const tot = h('b', null, '0'), line = (l: string, v: number) => (v ? [h('span', null, l), h('b', null, '+' + v)] : []), fk = g.players.filter((p) => m.roles[p.id] === 'fake'); const c = this.card(); c.style.pointerEvents = 'none';
      fill(c, h('div', null, h('h1', { class: won ? 'good' : 'bad' }, g.settings.mode === 'royale' ? (won ? 'Last toy standing' : `You came ${nth(m.stats[g.me]?.place || 2)}`) : won ? 'You won' : 'You lost'), h('p', null, m.why),repairs?h('p',{style:'color:#ffc96c'},'Battle scars: '+repairs.toLowerCase()):null,h('p',null,(br?'':mvp+' played best. ')+'You are '+rank(P.album.xp).replace('Level','level')+'.')), h('div.col', { style: 'align-items:center;margin-top:auto' }, g.settings.mode === 'classic' ? h('div.names', null, fk.length > 1 ? 'The counterfeits were' : 'The counterfeit was', fk.map((p) => h('span.f', null, p.name))) : null, h('div.pay.panel', null, line('Finished a game', r.base), line('Won', r.win), line('Tasks done', r.tasks), line('Toys broken', r.kills), line(g.settings.mode === 'royale' ? 'Placement' : 'Right votes', r.extra), h('span.sum.row', null, coin(), 'Buttons'), h('div.sum', null, tot)), h('div.row.wrap', null, m.replay?.frames.length?h('button.btn.quiet',{onclick:()=>{this.open=replay(g,m.replay!)??null;}},'Replay'):null,A.session?.isHost ? h('button.btn.lamp.big', { onclick: () => g.send({ k: 'lobby' }) }, 'Back to the lobby') : h('p', null, 'Going back to the lobby when the host is ready.'), h('button.btn.quiet', { onclick: () => A.leave() }, 'Leave')))); const iv = window.setInterval(() => { n = Math.min(r.total, n + Math.ceil(r.total / 26)); tot.textContent = String(n); if (n % 3 === 0) sfx.coin(); if (n >= r.total) clearInterval(iv); }, 45); if (won) for (let i = 0; i < 4; i++) this.later(i * 700, () => s.fx.burst('confetti', (i - 1.5) * 1.6, 0.4, '#fff'));
    }; const scene = () => { // a short closing scene, then the podium
      const secs = finale(A.engine.stage, g.players, m, g.settings.mode === 'classic'); if (m.win === 'fake') (A.engine.stage as any).key.color.set('#ff6a52'); A.mode = 'stage'; setMusic('off'); sfx.reveal(!won); const c = this.card('finale'); let gone = false; const next = () => { if (!gone) { gone = true; this.clearStory(); go(); } };
      fill(c, h('h1', { class: won ? 'good' : 'bad' }, g.settings.mode !== 'classic' ? m.why : m.win === 'toy' ? 'Boxed up and sent back' : 'The counterfeits take over'), h('small', null, 'Tap to skip')); c.onclick = next; this.later(secs * 1000, next);
    }; this.clearStory(); this.later(900, scene); A.engine.shake = 0;
  }
}
