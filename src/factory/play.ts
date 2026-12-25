import type { App } from '../ui/app';
import { MODES } from '../sim/modes';
import { sfx } from '../audio/sfx';
import { ITEM } from '../data/items';
import { profile, owns, save } from '../client/profile';
import { coin, confirmBox, fill, fmt, h, icon, sheet, toast } from '../ui/dom';
import { CASH, TRAY, place, spot, yard } from './yard';
import { ARCH_X, GOLD, HALLS, PERKS, Plant, SOLD, SOLD_AFTER, STEPS, money, type Gold, type Pad } from './tycoon';

const mode = (m: Gold['mode']) => (m === 'any' ? 'any game' : MODES[m][0]);
const does = (g: Gold) => (g.kind === 'drop' ? `Drops golden ${HALLS[g.hall].part} worth as much as the whole hall` : g.kind === 'arch' ? `Doubles everything the ${HALLS[g.hall].name} makes` : g.kind === 'truck' ? 'Every delivery pays double cash' : g.id === 'g8' ? 'The button machine makes 10 more an hour' : 'The button tray holds 10 more');

/** Your own factory: the building, what is written over it, and what happens when you step on things. */
export function openPlay(app: App, root: HTMLElement) {
  const w = profile.works, plant = new Plant(w), Y = yard(app.engine, plant, profile.cos);
  const labels = h('div.tyLabels'), cash = h('b'), rate = h('small'), rush = h('span.tyRush'), purse = h('span.purse'), order = h('div.tyOrder.panel'), next = h('button.tyNext.panel', { onclick: () => walk() }), dial = h('i'), wind = h('button.tyWind', { 'aria-label': 'Hold to wind the factory up' }, dial, icon('key'), h('span', null, 'Hold to wind')), guide = h('button.btn.quiet', { onclick: () => book() }, 'Golden machines');
  const view = h('div.tycoon', null, labels, h('div.tyCash', null, cash, rate, rush), h('div.tyTop', null, purse, guide), order, next, wind); root.append(view);
  let winding = false, key = false, slow = 0, saveIn = 5, on = '', stuck = '', list: Pad[] = [], fresh = true, dropped = 0, ticked = 0, stepped = 0, closed = false, said = ''; const tags = new Map<string, HTMLElement>();
  const busy = () => !!document.querySelector('.veil:not(.out),.unboxing');
  const spots = () => { const out = list.map((p) => { const [x, z] = place(p); return { id: p.id, x: spot(p.hall, x), z, look: (p.locked ? 'shut' : p.kind === 'gold' ? (p.cost <= w.cash ? 'gold' : 'no') : p.cost <= w.cash ? 'yes' : 'no') as 'yes' | 'no' | 'gold' | 'shut' | 'tray' }; }); if (plant.press) out.push({ id: 'tray', x: spot(-1, TRAY[0]), z: TRAY[1], look: w.tray >= 1 ? 'tray' : 'no' }); if (!plant.has('perk21')) for (let i = 0; i < plant.halls; i++) if (plant.drops(i).length) out.push({ id: 'cash' + i, x: spot(i, CASH[0]), z: CASH[1], look: w.pile >= 1 ? 'tray' : 'no' }); return out; };
  const pop = (text: string, x: number, y: number, z: number, cls = '') => { const [a, b, ok] = Y.project(x, y, z); if (!ok) return; const e = h('b.tyPop', { class: cls, style: `left:${a}px;top:${b}px` }, text); labels.append(e); setTimeout(() => e.remove(), 1100); };
  const paid = (n: number) => { profile.buttons += n; profile.stats.earned += n; save(); };
  /** Time that went by with nobody here, including while the window was hidden. */
  function catchUp() { const now = Date.now(), gone = w.at ? (now - w.at) / 1000 : 0; w.at = now; if (gone < 20) return; const a = plant.away(gone); if (a.cash >= 1 && gone > 60) toast(`While you were away the factory made ${money(a.cash)}${a.buttons ? ` and ${a.buttons} button${a.buttons > 1 ? 's' : ''}` : ''}. Go and pick it up.`); }
  function tagText(p: Pad): (Node | string)[] {
    if (p.locked) return [h('span', null, p.name), h('b.lock', null, p.locked === 'any' ? 'Win any game' : 'Win ' + mode(p.locked))];
    const item = p.step?.item, sub = p.kind === 'sell' ? 'Start again, earn more' : p.cost ? money(p.cost) : 'Free'; return [h('span', null, p.name + (item ? ', to wear' : '')), h('b', null, sub)];
  }
  function paintTags(all: ReturnType<typeof spots>) {
    const live = new Set<string>(); for (const s of all) { live.add(s.id); let e = tags.get(s.id); if (!e) { e = h('div.tyTag'); tags.set(s.id, e); labels.append(e); } const p = list.find((q) => q.id === s.id), sig = p ? p.cost + p.name + (p.locked || '') : s.id === 'tray' ? 't' + Math.floor(w.tray) + plant.tray : 'c' + money(w.pile); if (e.dataset.s !== sig) { e.dataset.s = sig; fill(e, ...(p ? tagText(p) : s.id === 'tray' ? [h('span', null, w.tray >= plant.tray ? 'Tray is full' : 'Button tray'), h('b', null, `${Math.floor(w.tray + 1e-6)} of ${plant.tray}`)] : [h('span', null, 'Cash'), h('b', null, money(w.pile))])); } e.className = 'tyTag ' + s.look; }
    for (const [id, e] of tags) if (!live.has(id)) { e.remove(); tags.delete(id); }
  }
  function book() {
    const won = GOLD.filter((g) => w.gold.includes(g.id)).length, own = (k: string) => owns(k), makes = [...STEPS.filter((s) => s.item).map((s) => s.item!), ...SOLD];
    const row = (img: Node, a: string, b: string, end: string, cls = '') => h('div.tyRow', { class: cls }, img, h('div', null, h('b', null, a), h('small', null, b)), h('span', null, end));
    sheet('Your factory', h('div.tyBook', null,
      h('p', null, `Finish any match and the factory runs at triple cash for 3 minutes. Win, and it is 10. Winning also opens golden machines. You never need them to keep building, they just make it much faster.`),
      plant.press ? h('p', null, `The button machine makes ${plant.perHour} real buttons an hour. Every delivery adds one more.`) : null,
      h('h3', null, `Golden machines, ${won} of ${GOLD.length}`), GOLD.map((g) => { const got = w.gold.includes(g.id), open = !!w.wins[g.mode]; return row(h('i.tyCog', { class: got ? 'got' : open ? 'open' : '' }), g.name, does(g), got ? 'Built' : open ? 'Ready to build' : g.mode === 'any' ? 'Win any game' : 'Win ' + mode(g.mode), got ? 'got' : open ? 'open' : ''); }),
      h('h3', null, `Only made here, ${makes.filter(own).length} of ${makes.length}`), makes.map((k, i) => row(h('img', { alt: '', src: app.engine.itemThumb(ITEM[k], profile.cos) }), ITEM[k].name, i >= makes.length - SOLD.length ? `Sell your factory ${['once', 'twice', 'three times'][i - (makes.length - SOLD.length)]}` : `From the ${HALLS[STEPS.find((s) => s.item === k)!.hall].name}`, own(k) ? 'Yours' : '', own(k) ? 'got' : ''))));
  }
  /** Walks to the next thing to build, or to the cash if that is what it needs. */
  function walk() { const p = goalPad(); if (!p) return; const cashNow = p.cost > w.cash && w.pile >= 1 && !plant.has('perk21'), at = Math.max(0, Y.hall); const [x, z] = cashNow ? CASH : place(p); Y.go(spot(cashNow ? at : p.hall, x), z); }
  /** What to build next: something you can pay for now, golden ones first, or else the cheapest thing to save for. */
  const goalPad = () => { const can = list.filter((p) => !p.locked && (p.step || p.kind === 'gold')), now = can.filter((p) => p.cost <= w.cash); return now.find((p) => p.kind === 'gold') || now[0] || can.sort((a, b) => a.cost - b.cost)[0] || list.find((p) => p.kind === 'sell') || list[0]; };
  function prize(k: string, line: string) { const it = ITEM[k]; if (!owns(k)) profile.owned.push(k); w.at = Date.now(); save(); app.showcase(it, line, () => { w.at = Date.now(); profile.cos = { ...profile.cos, [it.slot]: it.id }; save(); toast(it.name + ' is on. Change it any time in the wardrobe.'); }); }
  function sell() {
    const n = w.stars + 1; confirmBox('Sell the factory?', `You start again with an empty shed, but from then on every toy earns ${n === 1 ? 'double' : `${n + 1} times what your first factory did`}. Golden machines, the button machine, the truck, upgrades and everything you wear stay yours. Prices go up a little.`, 'Sell it', () => {
      const r = plant.sell(owns); if (!r) return; Y.sync(); Y.go(-1.5, 1.6); Y.at.set(-1.5, 0, 1.6); fresh = true; save(); if (r.item) prize(r.item, 'Your thank you for selling factory number ' + w.stars); else { if (r.buttons) paid(r.buttons); toast(r.buttons ? `Factory sold. ${SOLD_AFTER} buttons are yours.` : 'Factory sold. Selling pays buttons once an hour.'); sfx.win(); }
    });
  }
  function step(id: string) {
    const x = Y.at.x, z = Y.at.z; if (id.startsWith('cash')) { if (w.pile < 1) return; const c = plant.collect(); Y.burst(spot(Math.max(0, Y.hall), CASH[0]), 0.5, CASH[1], 16, ['#3f8f6b', '#f6ead0', '#5fb58c'], true); sfx.cash(); pop('+' + money(c), x, 2.3, z); return; }
    if (id === 'tray') { const n = plant.empty(); if (!n) return; paid(n); Y.burst(spot(-1, TRAY[0]), 1.2, -2.2, Math.min(24, n * 2), ['#f2b33a', '#ffd77e'], true); sfx.buy(); pop(`+${n} button${n > 1 ? 's' : ''}`, x, 2.4, z, 'big'); return; }
    const p = list.find((q) => q.id === id); if (!p) return; if (p.kind === 'sell') { stuck = id; sell(); return; } if (p.locked) { stuck = id; sfx.bad(); toast(`Win ${p.locked === 'any' ? 'any game' : 'a game of ' + mode(p.locked)} to open the ${p.name.toLowerCase()}. ${does(p.gold!)}.`); return; }
    if (p.cost > w.cash) return; if (!plant.buy(id)) return; stuck = id; fresh = true; const [px, pz] = place(p), wx = spot(p.hall, px); Y.sync(); Y.burst(wx, 0.4, pz, 14, ['#3f8f6b', '#f6ead0']); Y.burst(wx, 1.8, -2.2, p.kind === 'gold' ? 60 : 26, p.kind === 'gold' ? ['#ffc23f', '#fff0c0', '#d6412d'] : ['#f2b33a', '#d6412d', '#24938d', '#f6ead0'], false, 1.3); sfx.land(p.kind === 'gold' || p.kind === 'door'); Y.cheer(); save();
    if (p.kind === 'door') { toast(`The ${p.name} is open. It is worth far more than the last hall.`); Y.go(spot(p.step!.n, -5.5), 1.4); } else if (p.kind === 'perk') toast(`${p.name}: ${PERKS[p.step!.n].toLowerCase()}.`); else if (p.kind === 'press') toast(p.step!.n === 1 ? `This machine makes real buttons, ${plant.perHour} an hour. Take them from the tray.` : `Now ${plant.perHour} real buttons an hour.`); else if (p.kind === 'truck') toast('Orders arrive on the ticket. Fill the truck and send it for cash and a button.'); else if (p.kind === 'gold') toast(does(p.gold!) + '.'); else if (p.step?.item) prize(p.step.item, 'Made in your own factory');
  }
  function send() { const c = plant.send(); if (!c) return; paid(1); Y.depart(); sfx.whistle(); sfx.cash(); toast(`Delivered. ${money(c)} and 1 button.`); fresh = true; }
  function grab(id: number) { const p = plant.parts.find((q) => q.id === id); if (!p) return; const [x, y, z] = Y.partAt(p), c = plant.grab(id); if (!c) return; Y.burst(x, y + 0.4, z, 26, p.odd === 'gold' ? ['#ffc23f', '#fff0c0'] : ['#5b2a63', '#ff3a26', '#f6ead0'], p.odd === 'gold', 1.1); p.odd === 'gold' ? sfx.good() : sfx.stamp(); pop((p.odd === 'gold' ? '' : 'Counterfeit caught ') + '+' + money(c), x, y + 1.4, z, p.odd === 'gold' ? 'big' : 'fake'); }
  function paint() {
    cash.textContent = money(w.cash); rate.textContent = money(plant.rate * (1 + 0.6 * plant.wound)) + ' a second'; fill(purse, coin(), String(profile.buttons)); rush.textContent = w.rush > 0 ? `Triple cash for ${fmt(w.rush)}` : plant.drops(0).length > 1 ? 'Win a match for triple cash' : ''; rush.style.display = rush.textContent ? '' : 'none'; rush.classList.toggle('on', w.rush > 0);
    const o = w.order, sig = o ? `${o.hall}/${o.have}/${o.need}` : plant.has('truck00') ? 'wait' + Math.ceil(w.wait) : ''; if (order.dataset.s !== sig) { order.dataset.s = sig; order.style.display = sig ? '' : 'none'; if (o) fill(order, h('b', null, o.have >= o.need ? 'The truck is full' : `Fill the truck`), h('p', null, `${o.have} of ${o.need} ${HALLS[o.hall].part}`), h('progress', { max: o.need, value: o.have }), o.have >= o.need ? h('button.btn.lamp', { onclick: send }, 'Send it') : null); else if (sig) fill(order, h('b', null, 'Truck is out'), h('p', null, `Next order in ${fmt(w.wait)}`)); }
    const p = goalPad(), f = p?.cost ? Math.min(1, w.cash / p.cost) : 1, pile = !plant.has('perk21') && !!p && p.cost > w.cash && w.pile >= 1, line = !p ? '' : p.kind === 'sell' ? 'Everything is built. Sell up in the loading bay' : p.cost > w.cash ? (pile ? 'Collect your cash' : p.name) : plant.w.got.length ? 'Go and build it' : 'Step on the glowing pad', ns = line + p?.id; next.style.setProperty('--f', String(f)); if (next.dataset.s !== ns) { next.dataset.s = ns; next.style.display = p ? '' : 'none'; if (p) fill(next, h('small', null, line === p.name ? 'Saving for' : line), h('b', null, p.name + (p.cost ? ' ' + money(p.cost) : ''))); }
    guide.textContent = `Golden machines ${w.gold.length}/${GOLD.length}`; guide.classList.toggle('lamp', GOLD.some((g) => w.wins[g.mode] && !w.gold.includes(g.id)));
  }
  const windOn = (v: boolean) => { winding = v; wind.classList.toggle('on', v); };
  wind.addEventListener('pointerdown', (ev) => { ev.preventDefault(); wind.setPointerCapture?.(ev.pointerId); windOn(true); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) wind.addEventListener(k, () => windOn(false)); wind.addEventListener('contextmenu', (ev) => ev.preventDefault());
  view.addEventListener('pointerdown', (ev) => { if (ev.target !== view && !(ev.target as Element).closest('.tyLabels')) return; const p = Y.pick(ev.clientX, ev.clientY); if (p) { grab(p.id); return; } view.setPointerCapture?.(ev.pointerId); Y.hold(ev.clientX, ev.clientY); key = true; });
  view.addEventListener('pointermove', (ev) => { if (key) Y.hold(ev.clientX, ev.clientY); }); for (const k of ['pointerup', 'pointercancel']) view.addEventListener(k, () => { key = false; Y.release(); });
  catchUp(); list = plant.pads(); paint();
  return {
    key(code: string, down: boolean) { if (busy()) { Y.keys.clear(); windOn(false); return; } if (code === 'Space' || code === 'KeyE') { windOn(down); return; } if (down) Y.keys.add(code); else Y.keys.delete(code); },
    blur() { Y.keys.clear(); windOn(false); Y.release(); key = false; },
    frame(dt: number) {
      catchUp(); dt = Math.min(dt, 0.1); if (winding && !busy()) { plant.wound = Math.min(1, plant.wound + dt / 1.7); if ((ticked -= dt) <= 0 && plant.wound < 1) { ticked = 0.17; sfx.tick(); } }
      const hall = Math.max(0, Y.hall); plant.tick(dt, hall); dropped -= dt; for (const ev of plant.events) { Y.kick(ev); if (ev.k === 'drop' && ev.hall === Y.hall && dropped <= 0) { dropped = 0.16; sfx.plop(ev.hall); } else if (ev.k === 'button' || ev.k === 'full') { if (Y.hall < 0) sfx.stamp(); else sfx.click(); if (ev.k === 'full' && said !== 'full') { said = 'full'; toast('The button tray is full. Empty it to keep the machine going.'); } } else if (ev.k === 'order') { sfx.good(); fresh = true; } else if (ev.k === 'chute' && ev.odd === 'fake') pop('A counterfeit got through', spot(ev.hall, ARCH_X[2]), 2.6, -2.4, 'fake'); } plant.events.length = 0; if (w.tray < plant.tray) said = '';
      if ((slow -= dt) <= 0 || fresh) { slow = 0.1; if (fresh) order.dataset.s = ''; fresh = false; list = plant.pads(); const all = spots(); Y.pads(all); paintTags(all); paint(); }
      const all = spots(); let now = '', best = 0.86; for (const s of all) { const d = Math.hypot(s.x - Y.at.x, s.z - Y.at.z); if (d < best) { best = d; now = s.id; } } if (now !== on) { on = now; if (!now) stuck = ''; else if (stuck && stuck !== now && !all.some((s) => s.id === stuck)) stuck = now; } if (now && now !== stuck && !busy()) step(now);
      if (Y.at.z < 0.3) for (const p of plant.parts) if (p.odd && Math.abs(Y.partAt(p)[0] - Y.at.x) < 0.7) { grab(p.id); break; }
      if (Y.walking && (stepped -= dt) <= 0) { stepped = plant.has('perk10') ? 0.22 : 0.3; sfx.step(0.5); }
      Y.frame(dt); for (const s of all) { const e = tags.get(s.id); if (!e) continue; const [x, y, ok] = Y.project(s.x, 0.12, s.z > 1 ? s.z : s.z + 0.95); e.style.display = ok ? '' : 'none'; e.style.transform = `translate(-50%,${s.z > 1 ? '-50%' : '0'}) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
      dial.style.setProperty('--w', plant.wound.toFixed(3)); if ((saveIn -= dt) <= 0) { saveIn = 5; save(); }
    },
    /** For checking pictures of it. */ plant, yard: Y, step, book,
    dispose() { if (closed) return; closed = true; w.at = Date.now(); save(); Y.dispose(); view.remove(); },
  };
}
export type Play = ReturnType<typeof openPlay>;
