// Runs before anything else. Fills in the few newer browser functions the game uses, so that phones and computers a few years
// old can play: Safari 15, Chrome and Edge 87, Firefox 90 and later.
const add = (o: any, k: string, v: any) => { if (o && !(k in o)) Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); };
const at = function (this: ArrayLike<any>, n: number) { n = Math.trunc(n) || 0; return this[n < 0 ? this.length + n : n]; };
for (const t of [Array, String, Object.getPrototypeOf(Int8Array)]) add(t.prototype, 'at', at);
add(Object, 'hasOwn', (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k));
add(Array.prototype, 'findLast', function (this: any[], f: (v: any, i: number, a: any[]) => boolean) { for (let i = this.length - 1; i >= 0; i--) if (f(this[i], i, this)) return this[i]; });
if (window.AbortSignal) add(AbortSignal, 'timeout', (ms: number) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; });
// Canvas rounded boxes: Firefox learned them in 2023 and Safari in 2022.
const box = function (this: Path2D, x: number, y: number, w: number, h: number, r: number | number[] = 0) {
  const q = Array.isArray(r) ? r : [r], [a, b, c, d] = q.length > 3 ? q : q.length === 3 ? [q[0], q[1], q[2], q[1]] : q.length === 2 ? [q[0], q[1], q[0], q[1]] : [q[0], q[0], q[0], q[0]];
  if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; } const k = Math.min(1, w / (a + b || 1), w / (c + d || 1), h / (a + d || 1), h / (b + c || 1)), [tl, tr, br, bl] = [a * k, b * k, c * k, d * k];
  this.moveTo(x + tl, y); this.lineTo(x + w - tr, y); this.arcTo(x + w, y, x + w, y + tr, tr); this.lineTo(x + w, y + h - br); this.arcTo(x + w, y + h, x + w - br, y + h, br); this.lineTo(x + bl, y + h); this.arcTo(x, y + h, x, y + h - bl, bl); this.lineTo(x, y + tl); this.arcTo(x, y, x + tl, y, tl); this.closePath();
};
add(window.CanvasRenderingContext2D?.prototype, 'roundRect', box); add(window.Path2D?.prototype, 'roundRect', box);
add(window, 'AudioContext', (window as any).webkitAudioContext);
// Safari zooms the page on a pinch even when it is asked not to.
for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, (q) => q.preventDefault(), { passive: false });
/** Leaving a page and coming back can bring it back from memory with its connections cut. Start clean instead. */
window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
