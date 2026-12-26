import type { App } from './app';
import { h, fill, icon, sheet, roomIcon } from './dom';
import { COLORS } from '../data/items';
import { lookOf } from '../maps/look';
import { composer, wordList } from './composer';
import type { Act, FromHost } from '../sim/protocol';
import { sfx } from '../audio/sfx';
type Need = 'who' | 'room';
const QUICK: { t: string; need: Need[]; mk: (w: string, r: string) => Act; g?: boolean }[] = [
  { t: 'Where?', need: [], mk: () => ({ a: 'where' }) }, { t: 'I was in…', need: ['room'], mk: (_w, room) => ({ a: 'loc', room }) }, { t: 'I suspect…', need: ['who'], mk: (who) => ({ a: 'sus', who }) }, { t: 'I trust…', need: ['who'], mk: (who) => ({ a: 'vouch', who }) },
  { t: 'Where were you…', need: ['who'], mk: (who) => ({ a: 'where', who }) }, { t: 'I was with…', need: ['who'], mk: (who) => ({ a: 'vouch', who, why: 'with' }) }, { t: 'I saw … break someone', need: ['who', 'room'], mk: (who, room) => ({ a: 'saw', who, what: 'kill', room }) }, { t: 'I saw … use a mouse hole', need: ['who', 'room'], mk: (who, room) => ({ a: 'saw', who, what: 'vent', room }) },
  { t: '… was near the body', need: ['who'], mk: (who) => ({ a: 'saw', who, what: 'near' }) }, { t: '… was faking a task', need: ['who'], mk: (who) => ({ a: 'saw', who, what: 'fake' }) }, { t: '… passed inspection', need: ['who'], mk: (who) => ({ a: 'vouch', who, why: 'inspect' }) }, { t: 'It was not me', need: [], mk: () => ({ a: 'deny' }) }, { t: 'I agree', need: [], mk: () => ({ a: 'agree' }) }, { t: 'Why?', need: [], mk: () => ({ a: 'why' }) }, { t: 'Skip this one', need: [], mk: () => ({ a: 'skip' }) },
];
export class Chat {
  log: { id: string; name: string; text: string; ghost: boolean; img: string }[] = []; private box: HTMLElement | null = null; private close: (() => void) | null = null; constructor(private app: App) {}
  clear() { this.log = []; this.box?.replaceChildren(); }
  sys(text: string) { this.push({ id: '', name: '', text, ghost: false, img: '' }); }
  onMsg(m: Extract<FromHost, { k: 'chat' }>) { const p = this.app.game.player(m.id); if (!p) return; this.push({ id: m.id, name: p.name, text: m.text, ghost: m.ghost, img: this.app.engine.portrait(p.cos) }); if (m.id !== this.app.game.me) sfx.chat(); }
  /** Everyone's name stands out in their own colour, so it is clear who is being talked about. */
  private words(text: string): (Node | string)[] {
    const ps = this.app.game.players.filter((p) => p.name), out: (Node | string)[] = []; if (!ps.length) return [text];
    const re = new RegExp(`(^|[^a-z0-9])(${ps.map((p) => p.name.replace(/[^a-zA-Z0-9 ]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|')})(?![a-z0-9])`, 'gi'); let at = 0;
    for (const m of text.matchAll(re)) { const p = ps.find((q) => q.name.toLowerCase() === m[2].toLowerCase()); if (!p) continue; out.push(text.slice(at, m.index! + m[1].length), h('span.men', { style: `--c:${COLORS[p.cos.color].hex}` }, p.name)); at = m.index! + m[0].length; }
    out.push(text.slice(at)); return out;
  }
  private typer: HTMLElement | null = null; private typeT = 0;
  typing(id: string) { const p = this.app.game.player(id); if (!p || !this.box?.isConnected) return; this.typer?.remove(); clearTimeout(this.typeT); const at = this.box.scrollHeight - this.box.scrollTop - this.box.clientHeight < 70; this.typer = h('div.typing', null, h('img', { src: this.app.engine.portrait(p.cos), alt: '' }), `${p.name} is typing`, h('i')); this.box.append(this.typer); if (at) this.bottom(); this.typeT = window.setTimeout(() => this.typer?.remove(), 2600); }
  private push(l: Chat['log'][0]) { this.typer?.remove(); this.log.push(l); if (this.log.length > 160) this.log.shift(); if (this.box?.isConnected) { const at = this.box.scrollHeight - this.box.scrollTop - this.box.clientHeight < 70; this.box.append(this.row(l)); if (at) this.bottom(); } }
  private row(l: Chat['log'][0]) { return l.id ? h('div.msg', { class: (l.id === this.app.game.me ? 'me' : '') + (l.ghost ? ' gh' : '') }, h('img', { src: l.img, alt: '' }), h('b', null, this.words(l.name), l.ghost ? ', broken' : ''), h('p', null, this.words(l.text))) : h('div.msg.sys', null, l.text); }
  bottom() { requestAnimationFrame(() => { if (this.box) this.box.scrollTop = 1e7; }); }
  pane(quick?: (a: Act) => void): HTMLElement {
    const g = this.app.game, box = h('div.log.scroll', { role: 'log' }), smart = !!quick && !g.dead, inp = smart ? null : h('input', { type: 'text', placeholder: g.dead ? 'Only broken toys can read this' : 'Say something', maxlength: '140', 'aria-label': 'Message', enterkeyhint: 'send', autocomplete: 'off' }), say = (t: string) => { if (t) g.send({ k: 'chat', text: t }); }, plain = () => { say(inp!.value.trim()); inp!.value = ''; }; inp?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); plain(); } }); this.box = box; for (const l of this.log) box.append(this.row(l));
    const q = h('div.quick'); if (quick) { const top = () => fill(q, QUICK.map((k) => h('button', { onclick: () => (k.need.length ? step(k, []) : quick(k.mk('', ''))) }, k.t)), g.players.some((p) => p.bot) ? h('button.x', { onclick: wordList }, icon('help'), 'Word list') : null); const step = (k: (typeof QUICK)[0], got: string[]) => { const n = k.need[got.length]; if (!n) { quick(k.mk(got[0], k.need[0] === 'room' ? got[0] : got[1])); top(); return; } const next = (v: string) => step(k, [...got, v]); q.scrollLeft = 0; fill(q, h('button.x', { 'aria-label': 'Back', onclick: top }, icon('back'), k.t), n === 'who' ? g.players.filter((p) => p.id !== g.me).map((p) => h('button', { onclick: () => next(p.id) }, h('img', { src: this.app.engine.portrait(p.cos), alt: '' }), p.name)) : [...new Set([...[...g.trail].reverse(), ...g.map.rooms.filter((r) => !r.hall).map((r) => r.name)])].map((r, i) => h('button', { class: i < g.trail.length ? 'been' : '', onclick: () => next(r) }, roomIcon(lookOf(g.map, r)), r))); }; if (!g.dead) top(); q.addEventListener('wheel', (e) => { q.scrollLeft += e.deltaY; }, { passive: true }); }
    const c = smart ? composer(this.app, q, say) : null, send = c ? c.send : plain;
    return h('div.chat.panel', null, box, c ? [c.hears, c.chips, q] : null, h('div.say', null, c ? c.el : inp, h('button.ib', { 'aria-label': 'Send', onclick: send }, icon('send'))));
  }
  open() { if (this.close) { this.close(); return; } const p = this.pane(); p.style.cssText = 'height:min(56vh,440px);background:none;box-shadow:none;padding:0'; const s = sheet('Chat', p, { onclose: () => { this.close = null; this.app.block(false); } }); this.close = s.close; this.app.block(true); this.bottom(); if (!this.app.input.touch) p.querySelector('input')!.focus(); }
}
