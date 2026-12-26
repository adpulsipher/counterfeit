/** Keyboard, mouse look and a thumb stick that appears wherever the left thumb lands. */
export class Input {
  keys = new Set<string>(); sx = 0; sy = 0; yaw = 0; pitch = -0.05; sens = 1; touch = matchMedia('(pointer: coarse)').matches; blocked = false; first = false; locked = false;
  onKey: (k: string, down: boolean) => boolean | void = () => {}; /** Toy Royale: the mouse, the fire button, and the right thumb's aim stick. */ combat = false; mx = 0; my = 0; fire = false; ax = 0; ay = 0; onTap: () => void = () => {}; onWheel: (d: number) => void = () => {}; private aimId = -1; private aox = 0; private aoy = 0; private aimT = 0; private far = 0; private mouse = false; private noLock = false; private base2: HTMLElement; private nub2: HTMLElement; get aiming() { return this.aimId >= 0; } private stick = -1; private look = -1; private ox = 0; private oy = 0; private lx = 0; private ly = 0; private base: HTMLElement; private nub: HTMLElement;
  constructor(private cv: HTMLElement) {
    this.base = document.createElement('div'); this.base.className = 'stick'; this.nub = document.createElement('i'); this.base.append(this.nub); document.body.append(this.base); this.base2 = this.base.cloneNode(true) as HTMLElement; this.base2.classList.add('aimstick'); this.nub2 = this.base2.firstChild as HTMLElement; document.body.append(this.base2);
    window.addEventListener('mousedown', (e) => { if (!this.mouse || e.target !== cv || !this.combat || this.blocked) return; if (e.button === 2) { this.onKey('Mouse2', true); return; } if (e.button === 0 && (!this.first || this.locked || this.noLock)) this.fire = true; }); window.addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; }); cv.addEventListener('contextmenu', (e) => { if (this.combat) e.preventDefault(); }); cv.addEventListener('wheel', (e) => { if (this.combat && !this.blocked) this.onWheel(Math.sign(e.deltaY)); }, { passive: true }); window.addEventListener('pointerdown', (e) => { this.mouse = e.pointerType === 'mouse'; if (this.mouse && this.touch && matchMedia('(pointer: fine)').matches) { this.touch = false; document.body.classList.remove('touch'); } }, true);
    window.addEventListener('keydown', (e) => { const t = e.target as HTMLElement; if (t.closest?.('input,textarea,select')) { if (e.key === 'Escape') t.blur(); return; } const k = e.code; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) && !(t.closest?.('button,a,[tabindex]') && k !== 'Tab') || (k === 'Tab' && this.first)) e.preventDefault(); if (e.repeat || e.ctrlKey || e.metaKey) return; if (k === 'Slash' || k === 'Quote') e.preventDefault(); /* Firefox opens its search bar */ this.keys.add(k); if (this.onKey(k, true)) e.preventDefault(); });
    window.addEventListener('keyup', (e) => { if (e.key === 'Meta') this.keys.clear(); /* a Mac never says when keys held with Command are let go */ this.keys.delete(e.code); this.onKey(e.code, false); }); window.addEventListener('blur', () => { this.keys.clear(); this.end(); });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === cv; });
    cv.addEventListener('pointerdown', (e) => {
      if (this.blocked) return; if (e.pointerType === 'mouse') { if (this.first && !this.locked) try { (cv.requestPointerLock as any)()?.catch?.(() => { this.noLock = true; }); } catch { /* drag to look instead */ } this.look = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; return; }
      this.touch = true; document.body.classList.add('touch'); try { cv.setPointerCapture(e.pointerId); } catch { /* fine */ }
      if (this.combat && !this.first && e.clientX >= innerWidth * 0.5) { if (this.aimId < 0) { this.aimId = e.pointerId; this.aox = e.clientX; this.aoy = e.clientY; this.aimT = performance.now(); this.far = 0; this.ax = this.ay = 0; this.base2.style.transform = `translate(${this.aox}px,${this.aoy}px)`; this.nub2.style.transform = ''; this.base2.classList.add('on'); } return; }
      if (this.stick < 0 && (!this.first || e.clientX < innerWidth * 0.5)) { this.stick = e.pointerId; this.ox = e.clientX; this.oy = e.clientY; this.base.style.transform = `translate(${this.ox}px,${this.oy}px)`; this.base.classList.add('on'); this.nub.style.transform = ''; } else if (this.first && this.look < 0) { this.look = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; }
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !this.locked) { this.mx = e.clientX; this.my = e.clientY; }
      if (e.pointerId === this.aimId) { let dx = e.clientX - this.aox, dy = e.clientY - this.aoy; const d = Math.hypot(dx, dy), R = 52; if (d > R) { dx *= R / d; dy *= R / d; } this.ax = dx / R; this.ay = dy / R; this.far = Math.max(this.far, d); this.nub2.style.transform = `translate(${dx}px,${dy}px)`; return; }
      if (this.locked) { this.turn(e.movementX, e.movementY, 0.0023); return; }
      if (e.pointerId === this.stick) { let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const d = Math.hypot(dx, dy), R = 52; if (d > R) { const k = R / d; if (d > R * 1.7) { this.ox += dx * (1 - (R * 1.7) / d); this.oy += dy * (1 - (R * 1.7) / d); this.base.style.transform = `translate(${this.ox}px,${this.oy}px)`; } dx *= k; dy *= k; } this.sx = dx / R; this.sy = dy / R; this.nub.style.transform = `translate(${dx}px,${dy}px)`; }
      else if (e.pointerId === this.look && this.first) { this.turn(e.clientX - this.lx, e.clientY - this.ly, e.pointerType === 'mouse' ? 0.004 : 0.0062); this.lx = e.clientX; this.ly = e.clientY; }
    });
    const up = (e: PointerEvent) => { if (e.pointerId === this.stick) this.end(); if (e.pointerId === this.look) { this.look = -1; if (this.held) this.held = this.fire = false; } if (e.pointerId === this.aimId) { const tap = this.far < 14 && performance.now() - this.aimT < 320; this.endAim(); if (tap && e.type === 'pointerup') this.onTap(); } }; window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    if (this.touch) document.body.classList.add('touch');
  }
  private held = false; private endAim() { this.aimId = -1; this.ax = this.ay = 0; this.base2.classList.remove('on'); }
  /** A fire button in first person also turns your head while you hold it. */
  grab(e: PointerEvent) { if (this.blocked) return; this.fire = this.held = true; this.look = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; }
  private turn(dx: number, dy: number, k: number) { if (this.blocked) return; this.yaw += dx * k * this.sens; this.pitch = Math.max(-1.1, Math.min(0.9, this.pitch - dy * k * this.sens)); }
  private end() { this.stick = -1; this.sx = this.sy = 0; this.base.classList.remove('on'); this.endAim(); this.fire = this.held = false; }
  block(on: boolean) { this.blocked = on; if (on) { this.end(); this.look = -1; if (this.locked) document.exitPointerLock(); } }
  /** Wanted direction in world space, length 0 to 1. */
  dir(first: boolean): [number, number] {
    if (this.blocked) return [0, 0]; const K = this.keys, h = (a: string, b: string) => K.has(a) || K.has(b); let x = this.sx + (h('KeyD', 'ArrowRight') ? 1 : 0) - (h('KeyA', 'ArrowLeft') ? 1 : 0), y = this.sy + (h('KeyS', 'ArrowDown') ? 1 : 0) - (h('KeyW', 'ArrowUp') ? 1 : 0); const l = Math.hypot(x, y); if (l < 0.12) return [0, 0]; if (l > 1) { x /= l; y /= l; }
    if (!first) return [x, y]; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [-y * c - x * s, -y * s + x * c];
  }
}
