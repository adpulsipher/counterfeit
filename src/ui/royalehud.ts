import './royale.css';
import type { App } from './app';
import type { RoyaleView } from '../client/royale';
import { h, fill, fmt, icon } from './dom';
import { plan } from './plan';
import { gunModel, lootModel } from '../render/arsenal';
import { AMMO, GUNS, MAX_ARMOUR, MAX_HP, MAX_KITS, RARE, SLOTS, type GunId, type How } from '../sim/guns';
import { COLORS } from '../data/items';

export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/** "a Popper", "the storm": how somebody went out. */
export const with_ = (how: How) => (how === 'storm' ? 'the storm' : how === 'break' ? 'a break up close' : 'a ' + GUNS[how].name.toLowerCase());
const svg = (d: string) => h('span.bi', { html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>` });
const P = { toy: 'M12 3a4 4 0 100 8 4 4 0 000-8zM5 21c0-5 3-8 7-8s7 3 7 8z', aim: 'M12 2v5M12 17v5M2 12h5M17 12h5M12 7a5 5 0 100 10 5 5 0 000-10z', storm: 'M13 2L5 13h6l-2 9 10-13h-7z', shield: 'M12 2l8 3v6c0 5.500-3.500 9-8 11-4.500-2-8-5.500-8-11V5z', heart: 'M12 21C5 15.500 2.500 12 2.500 8.500a4.700 4.700 0 019.500-1.500 4.700 4.700 0 019.500 1.500C21.500 12 19 15.500 12 21z', dash: 'M3 7h8M2 12h7M3 17h8M12 5l8 7-8 7z', spring: 'M7 4h10L7 8h10L7 12h10L7 16h10L7 20h10' };

/** The Toy Royale screen: health, guns, storm, minimap, feed and the buttons for thumbs. */
export class RoyaleHud {
  root = h('div.br'); side = h('div.brside'); private E: Record<string, HTMLElement> = {}; private slots: { b: HTMLElement; img: HTMLImageElement; n: HTMLElement; r: HTMLElement; key: string }[] = []; private nums: { e: HTMLElement; x: number; y: number; t: number; dx: number }[] = []; private mini: HTMLElement; private miniKey = ''; private feedKey = ''; private promptKey = ''; private noteAt = -1; private shownHurt = 0;
  constructor(private app: App, private useOther: () => void) {
    const g = app.game, E = this.E, br = () => g.br!, tap = (f: () => void) => ({ onpointerdown: (e: PointerEvent) => { e.preventDefault(); f(); }, onclick: (e: MouseEvent) => { if (e.detail === 0) f(); } });
    for (let i = 0; i < SLOTS; i++) { const img = h('img', { alt: '' }), n = h('b'), r = h('i'), b = h('button.slot.gun', { 'aria-label': `Gun ${i + 1}`, ...tap(() => (i === br().kit?.cur ? br().reload() : br().swap(i))) }, img, n, r, h('kbd', null, i + 1)); this.slots.push({ b, img, n, r, key: '' }); }
    E.kits = h('b'); E.kit = h('button.slot.item', { 'aria-label': 'Repair yourself', ...tap(() => br().heal()) }, h('img', { alt: '', src: app.engine.picture('br-kit', () => lootModel({ i: 0, x: 0, y: 0, k: 'kit', n: 1 }), 0.4) }), E.kits, h('i'), h('kbd', null, 'H')); E.blocks = h('b'); E.block = h('button.slot.item', { 'aria-label': 'Build a block wall', ...tap(() => br().wall()) }, h('img', { alt: '', src: app.engine.picture('br-block', () => lootModel({ i: 0, x: 0, y: 0, k: 'block', n: 1 }), 0.4) }), E.blocks, h('i'), h('kbd', null, 'F'));
    E.ar = h('i'); E.arN = h('b'); E.hp = h('i'); E.hpN = h('b'); E.spare = h('span.spare', { title: 'Spare spring: you get one second chance' }, svg(P.spring), 'Spare spring'); E.gunName = h('span.gname');
    E.bars = h('div.bars', null, h('div.bar2.arm', { title: 'Armour' }, svg(P.shield), h('span', null, E.ar), E.arN), h('div.bar2.hp', { title: 'Health' }, svg(P.heart), h('span', null, E.hp), E.hpN));
    E.prog = h('div.brprog', null, h('span'), h('i')); E.dock = h('div.brdock', null, h('div.brinfo', null, E.gunName, E.spare), E.bars, h('div.slots', null, this.slots.map((s) => s.b), h('u'), E.kit, E.block));
    E.prompt = h('button.brprompt', { ...tap(() => { if (!br().use()) this.useOther(); }) }); E.note = h('div.brnote', { 'aria-live': 'polite' }); E.stack = h('div.brstack', null, E.prompt, E.prog);
    E.brk = h('button.act.red', { 'aria-label': 'Break', ...tap(() => br().smash()) }, icon('key'), h('span', null, 'Break'), h('i'), h('kbd', null, 'Q')); E.dash = h('button.act.plum', { 'aria-label': 'Dodge', ...tap(() => br().dash()) }, svg(P.dash), h('span', null, 'Dodge'), h('i'), h('kbd', null, 'Space')); E.fire = h('button.act.fireb', { 'aria-label': 'Fire', onpointerdown: (e: PointerEvent) => { e.preventDefault(); app.input.grab(e); } }, svg(P.aim), h('span', null, 'Fire')); E.acts = h('div.bracts', null, E.fire, E.brk, E.dash);
    E.left = h('b'); E.kills = h('b'); E.storm = h('b'); E.stormT = h('small'); E.top = h('div.brtop', null, h('span', { title: 'Toys left' }, svg(P.toy), E.left), h('span', { title: 'Toys you took out' }, svg(P.aim), E.kills), h('span.st', null, svg(P.storm), h('span', null, E.storm, E.stormT)));
    E.feed = h('div.brfeed', { 'aria-live': 'off' }); E.haze = h('div.brhaze'); E.hurt = h('div.brhurt'); E.arcs = h('div.brarcs'); E.mark = h('div.brmark'); E.nums = h('div.brnums');
    this.mini = h('div.brmini', { html: '' }); this.side.append(this.mini); this.root.append(E.haze, E.hurt, E.nums, E.arcs, E.mark, E.top, E.feed, E.note, E.dock, E.stack, E.acts);
    const v = g.br; if (v) { v.onHit = (x, y, n, ar, ko) => this.number(x, y, n, ar, ko); app.input.onTap = () => g.br?.tap(); app.input.onWheel = (d) => g.br?.cycle(d); }
  }
  key(k: string): boolean {
    const b = this.app.game.br; if (!b || this.app.game.dead) return false; if (/^Digit[1-3]$/.test(k)) b.swap(+k[5] - 1); else if (k === 'KeyH' || k === 'Digit4') b.heal(); else if (k === 'KeyR') b.reload(); else if (k === 'KeyQ') b.smash(); else if (k === 'KeyF' || k === 'Mouse2') b.wall(); else if (k === 'Space') b.dash(); else if (k === 'KeyE') { if (!b.use()) this.useOther(); } else return /^Digit/.test(k) || k === 'KeyX'; return true;
  }
  private number(x: number, y: number, n: number, ar: boolean, ko: boolean) { const old = this.nums.find((q) => this.app.game.now - q.t < 0.22 && Math.hypot(q.x - x, q.y - y) < 1.2 && !ko); if (old) { old.e.textContent = String(+old.e.textContent! + n); old.t = this.app.game.now; old.e.classList.toggle('ar', ar); return; } const e = h('b', { class: ko ? 'ko' : ar ? 'ar' : '' }, n); this.E.nums.append(e); this.nums.push({ e, x, y, t: this.app.game.now, dx: (Math.random() - 0.5) * 26 }); if (this.nums.length > 9) this.nums.shift()!.e.remove(); }
  private pic(g: GunId, r: number) { return this.app.engine.picture('gun' + g + r, () => gunModel(g, r), Math.PI / 2 - 0.35); }

  /** Every frame: things that must move smoothly. */
  fast() {
    const g = this.app.game, b = g.br; if (!b) return; const t = g.now, E = this.E;
    this.nums = this.nums.filter((q) => { const u = (t - q.t) / 0.85; if (u >= 1) { q.e.remove(); return false; } const [x, y, z] = this.app.engine.project(q.x, 2.1, q.y); q.e.style.opacity = z < 1 ? String(1 - u * u) : '0'; q.e.style.transform = `translate(-50%,-50%) translate(${(x + q.dx).toFixed(1)}px,${(y - 14 - u * 46).toFixed(1)}px)`; return true; });
    const hm = t - b.hitAt; E.mark.style.opacity = hm < 0.18 ? '1' : '0'; if (hm < 0.18) { E.mark.className = 'brmark' + (b.hitKo ? ' ko' : b.hitAr ? ' ar' : ''); const I = this.app.input, c = g.first || I.touch; E.mark.style.transform = c ? `translate(${innerWidth / 2}px,${innerHeight / 2}px)` : `translate(${I.mx}px,${I.my}px)`; if (!g.first && I.touch) E.mark.style.opacity = '0'; }
    const last = b.hurts[b.hurts.length - 1]; E.hurt.style.opacity = last ? String(Math.max(0, Math.min(0.9, last.n ? 0.35 + last.n / 60 : 0.3) * (1 - (t - last.t) / 0.5))) : '0';
    if (last && last.t !== this.shownHurt) { this.shownHurt = last.t; if (last.n) { const a = h('i'); (a as any).a = last.a; (a as any).t = last.t; E.arcs.append(a); while (E.arcs.children.length > 4) E.arcs.firstChild!.remove(); } } for (const a of [...E.arcs.children] as any[]) { const u = (t - a.t) / 1.3; if (u >= 1) a.remove(); else { a.style.opacity = String(1 - u); a.style.transform = `rotate(${a.a + Math.PI / 2 - (g.first ? g.input.yaw + Math.PI / 2 : 0)}rad)`; } }
    const k = b.kit; if (k) { const p = k.heal || k.rl; E.prog.style.display = p && !g.dead ? '' : 'none'; if (p) { (E.prog.lastChild as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, (t - p[0]) / (p[1] - p[0]))).toFixed(3)})`; const s = k.heal ? 'Patching up' : 'Reloading'; if (E.prog.firstChild!.textContent !== s) E.prog.firstChild!.textContent = s; } }
  }
  /** Ten times a second: everything else. */
  slow() {
    const g = this.app.game, b = g.br; if (!b) return; const E = this.E, k = b.kit, t = g.now, dead = g.dead, set = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; }, live = !!k && !dead && !k.air;
    this.root.classList.toggle('out', dead); this.root.classList.toggle('air', !!k?.air && !dead); set(E.left, String(b.left)); set(E.kills, String(b.kills)); const s = b.stormTime, gone = !!b.zone && b.zone.nr <= 0.5 && !s.moving && b.zone.r <= 0.5; set(E.storm, gone ? '' : fmt(Math.max(0, s.s))); set(E.stormT, gone ? 'Storm everywhere' : s.moving ? 'Storm is moving' : 'until the storm moves'); E.top.classList.toggle('hot', s.moving || b.inStorm); E.haze.style.opacity = b.inStorm ? '1' : '0';
    if (k) {
      const bar = (i: HTMLElement, n: HTMLElement, v: number, m: number) => { i.style.transform = `scaleX(${v / m})`; set(n, String(v)); }; bar(E.ar, E.arN, k.ar, MAX_ARMOUR); const most = g.settings.hp || MAX_HP; bar(E.hp, E.hpN, k.hp, most); E.bars.classList.toggle('low', k.hp <= most * 0.35); E.spare.style.display = k.spare ? '' : 'none';
      this.slots.forEach((q, i) => { const s = k.guns[i], key = s ? s.g + s.r : ''; if (key !== q.key) { q.key = key; if (s) { q.img.src = this.pic(s.g, s.r); q.b.style.setProperty('--r', RARE[s.r].c); q.b.setAttribute('aria-label', `${RARE[s.r].name} ${GUNS[s.g].name}`); } else { q.img.removeAttribute('src'); q.b.setAttribute('aria-label', 'Empty gun slot'); } } q.b.classList.toggle('none', !s); q.b.classList.toggle('on', i === k.cur && !!s); const cur = i === k.cur, m = s ? (cur ? b.mag : s.m) : 0; set(q.n, s ? String(m) : ''); set(q.r, s ? '/' + k.ammo[GUNS[s.g].ammo] : ''); q.b.classList.toggle('dry', !!s && m + k.ammo[GUNS[s.g].ammo] <= 0); });
      const c = k.guns[k.cur]; set(E.gunName, c ? `${RARE[c.r].name} ${GUNS[c.g].name}` : k.guns.some(Boolean) ? '' : 'No gun yet. Open a chest.'); E.gunName.style.color = c ? RARE[c.r].c : ''; set(E.kits, String(k.kits)); E.kit.classList.toggle('none', !k.kits); E.kit.classList.toggle('need', k.kits > 0 && k.hp <= 50 && !k.heal); set(E.blocks, String(k.blocks)); E.block.classList.toggle('none', !k.blocks); void MAX_KITS; void AMMO;
    }
    // prompt
    const u = g.use, p = dead ? null : b.prompt || (u?.t === 'ride' ? { k: 'use' as const, text: 'Ride' } : u?.t === 'off' ? { k: 'use' as const, text: 'Hop off' } : null) as RoyaleView['prompt'], pk = p ? p.text + (p.note || '') : ''; if (pk !== this.promptKey) { this.promptKey = pk; E.prompt.style.display = p ? '' : 'none'; if (p) { E.prompt.style.setProperty('--c', p.c || '#249388'); fill(E.prompt, h('kbd', null, 'E'), h('span', null, p.text, p.note ? h('small', null, p.k === 'land' ? `Landing by itself in ${p.note}` : p.note) : null)); } }
    // buttons
    const cd = (e: HTMLElement, on: boolean, s: number) => { e.classList.toggle('off', !on); const i = e.querySelector('i')!, x = s > 0 ? String(Math.ceil(s)) : ''; if (i.textContent !== x) i.textContent = x; i.style.display = x ? '' : 'none'; }; E.acts.style.display = live ? '' : 'none'; cd(E.brk, !!b.near && g.killLeft <= 0, g.killLeft); cd(E.dash, b.dashLeft <= 0, b.dashLeft); E.fire.style.display = g.first && g.input.touch ? '' : 'none'; E.fire.classList.toggle('off', !b.gun);
    // notices and feed
    const n = b.notice; if (n && n.t !== this.noteAt) { this.noteAt = n.t; fill(E.note, h('span', { class: n.bad ? 'bad' : '' }, n.text)); } if (n && t - n.t > 2.6) fill(E.note);
    const F = b.feed.filter((f) => t - f.t < 7), fk = F.map((f) => f.t).join(); if (fk !== this.feedKey) { this.feedKey = fk; const who = (id: string) => { const p = g.player(id); return h('b', { style: `color:${COLORS[p?.cos.color ?? 0].hex}`, class: id === g.me ? 'me' : '' }, id === g.me ? 'You' : p?.name || 'Someone'); }; fill(E.feed, F.map((f) => h('div', null, f.by ? who(f.by) : null, f.how === 'storm' ? h('span.how', null, svg(P.storm)) : f.how === 'break' ? h('span.how', null, icon('key')) : h('img', { alt: GUNS[f.how].name, src: this.pic(f.how, 1) }), who(f.id), f.back ? h('span.how', { title: 'Used a spare spring' }, svg(P.spring)) : null))); }
    this.map();
  }
  private map() {
    const g = this.app.game, b = g.br!; if (this.miniKey !== g.map.id) { this.miniKey = g.map.id; this.mini.innerHTML = plan(g.map, false, '', g.world) + '<svg></svg>'; const [a, o] = this.mini.children; o.setAttribute('viewBox', a.getAttribute('viewBox')!); }
    const a = (g.a * 180) / Math.PI; let s = b.marks(0.8); const drop = b.air ? b.chests.filter((c) => !c.c.open && !c.c.gold && !c.c.ammo).map((c) => `<rect x="${c.c.x - 0.7}" y="${c.c.y - 0.7}" width="1.4" height="1.4" rx=".3" fill="#ffd45e"/>`).join('') : ''; s += drop + `<path transform="translate(${g.x.toFixed(1)} ${g.y.toFixed(1)}) rotate(${a.toFixed(0)})" d="M3 0L-2 2.200L-1 0L-2-2.200Z" fill="#ffbf5e" stroke="#20122e" stroke-width=".6"/>`; this.mini.children[1].innerHTML = s;
  }
}
