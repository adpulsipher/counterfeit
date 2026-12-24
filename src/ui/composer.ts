// The typing box for meetings: underlines words the bots know, fills them in, and says back what they heard.
import type { App } from './app';
import { h, fill, sheet, roomIcon } from './dom';
import { COLORS } from '../data/items';
import { lookOf } from '../maps/look';
import { WORDS, lexicon, read, offers, follow, understand, echo, type Lexicon, type Offer, type Talk, type Tag } from '../sim/words';

export function composer(app: App, quick: HTMLElement, submit: (text: string) => void) {
  const g = app.game, bots = g.players.some((p) => p.bot), ink = h('div.ink', { 'aria-hidden': 'true' }), hears = h('div.hears', { 'aria-live': 'polite' }), chips = h('div.quick.fills', { style: 'display:none' });
  const inp = h('input', { type: 'text', placeholder: 'Say something', maxlength: '140', 'aria-label': 'Message', enterkeyhint: 'send', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false' });
  let L: Lexicon | null = null, key = '', list: Offer[] = [], talk: Talk = {};
  const lex = () => { const dead = g.meeting?.dead || [], k = g.players.map((p) => p.id + p.name + p.cos.color + p.cos.toy).join() + dead.join(); if (!L || k !== key) { key = k; L = lexicon(g.players.map((p) => ({ id: p.id, name: p.name, color: p.cos.color, toy: p.cos.toy })), g.me, g.map, dead, g.meeting?.by); } return L; };
  const nm = (id: string) => g.player(id)?.name || 'them', tint = (kind: string, id?: string) => (kind === 'name' ? COLORS[g.player(id!)?.cos.color || 0].hex : kind === 'room' ? lookOf(g.map, id!)?.c || '#ffbf3f' : 'var(--lamp)');
  const put = (text: string, caret = text.length) => { inp.value = text.slice(0, 140); inp.focus({ preventScroll: true }); inp.setSelectionRange(caret, caret); paint(); inp.scrollLeft = 1e6; slide(); };
  const take = (o: Offer) => { const a = inp.value.slice(0, o.from) + o.form + ' ', b = inp.value.slice(o.to).replace(/^\s+/, ''); put(a + b, a.length); };
  const slide = () => { ink.scrollLeft = inp.scrollLeft; };
  const keep = (e: Event) => e.preventDefault(); // tapping a word must not close the keyboard
  function paint() {
    const text = inp.value, l = lex(), toks = read(text, l); let at = 0; const bits: (Node | string)[] = [];
    for (const t of toks) { if (t.soft) continue; bits.push(text.slice(at, t.at), h('u', { style: `--c:${tint(t.kind, t.id)}`, class: t.exact ? '' : 'near' }, text.slice(t.at, t.end))); at = t.end; } bits.push(text.slice(at)); fill(ink, bits); slide();
    const caret = inp.selectionStart ?? text.length; list = offers(text, caret, l);
    const next = list.length || caret !== text.length ? [] : follow(text, l, [...new Set([...[...g.trail].reverse(), ...(g.meeting?.victim ? [g.meeting.room.replace(/^the hall by /, '')] : [])])]);
    chips.style.display = list.length || next.length ? '' : 'none'; quick.style.display = list.length || next.length ? 'none' : ''; chips.scrollLeft = 0;
    fill(chips, list.map((o, i) => h('button', { class: 'fill' + (i ? '' : ' first'), style: `--c:${tint(o.kind, o.id)}`, onpointerdown: keep, onclick: () => take(o) }, o.kind === 'name' ? h('img', { src: app.engine.portrait(g.player(o.id!)!.cos), alt: '' }) : o.kind === 'room' ? roomIcon(lookOf(g.map, o.id!)) : null, h('b', null, o.kind === 'word' ? o.form.toUpperCase() : o.form), o.kind === 'word' && o.form.toUpperCase() !== o.label ? h('small', null, o.label.toLowerCase()) : null, !i && !app.input.touch ? h('kbd', null, 'Tab') : null)), next.map((w) => h('button', { class: 'fill', style: '--c:var(--plum3)', onpointerdown: keep, onclick: () => put(inp.value + w + ' ') }, h('b', null, w))));
    if (!bots) return; const said = text.trim(), acts = said ? understand(text, l, { ...talk, to: g.asker }) : [], sure = toks.filter((t) => !t.exact && !t.soft && t.end < text.length);
    hears.className = 'hears' + (acts.length ? ' ok' : ''); fill(hears, !said ? null : acts.length ? [h('b', null, 'Bots hear: '), echo(acts, nm), sure.length ? h('small', null, ` (read “${text.slice(sure[0].at, sure[0].end)}” as ${sure[0].label.toLowerCase() === sure[0].label ? sure[0].label : sure[0].kind === 'word' ? sure[0].label.toLowerCase() : sure[0].label})`) : null] : said.split(/\s+/).length > 2 && !list.length ? 'Bots will not follow this. Use a name and an underlined word.' : null);
  }
  const send = () => { const t = inp.value.trim(); if (!t) return; talk.to = g.asker; understand(t, lex(), talk); submit(t); inp.value = ''; paint(); };
  inp.addEventListener('input', paint); for (const e of ['scroll', 'keyup', 'click', 'select']) inp.addEventListener(e, slide);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } else if (e.key === 'Tab' && !e.shiftKey && list.length) { e.preventDefault(); take(list[0]); } });
  return { el: h('div.inw', null, ink, inp), inp, hears, chips, send };
}
/** Every word the bots know, grouped by meaning. */
export function wordList() {
  const show = (Object.keys(WORDS) as Tag[]).filter((t) => WORDS[t].about && !WORDS[t].soft);
  sheet('Words the bots know', h('div.dict', null, h('p', null, 'Type normally. These words get underlined, small typos still count, and a name, a colour or a toy tells the bots who you mean. Press Tab to fill in the first word offered.'), show.map((t) => h('section', null, h('h3', null, t), h('small', null, WORDS[t].about), h('p', null, WORDS[t].forms.split(',').filter((f) => !/^(kil|klled|dident|didn|lyin|sussin)$/.test(f)).join(', '))))), { cls: 'wide' });
}
