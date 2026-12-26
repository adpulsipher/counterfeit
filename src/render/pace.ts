/** Keeps the picture smooth: draws fewer pixels when the graphics card cannot keep up, and more again when it can. */
export class Pace {
  private frames: number[] = []; private before = 0; private from = 0; private duds = 0; private hold = 0; private tries = 0; private calm = 0; private roof = Infinity; private roofFor = 0;
  /** at: pixels drawn per point now. max: the sharpest this screen and quality allow. */
  constructor(public at: number, public max: number, public min = 0.6) {}
  /** Feed it the seconds each frame took. Returns true when the picture should change size. */
  frame(dt: number): boolean {
    if (dt > 0.3) { this.frames = []; return false; } this.frames.push(dt); if (this.frames.length < 60) return false;
    // The middle frame, so that one long pause (a map loading) does not count against the card.
    const f = this.frames.sort((a, b) => a - b), mid = f[30], spent = f.reduce((a, b) => a + b, 0), even = f[51] - f[9] < mid * 0.12, old = this.at; this.frames = [];
    if ((this.roofFor -= spent) < 0) this.roof = Infinity; if (this.hold > 0) { this.hold -= spent; return false; }
    if (this.before) { // it was just made smaller: did that help?
      const helped = mid < this.before * 0.93; this.before = 0; if (helped) { this.duds = 0; this.tries = 0; } else if (even || ++this.duds > 1) { this.at = this.from; this.duds = 0; this.hold = 45 * 2 ** Math.min(4, this.tries++); return this.at !== old; }
    }
    if (mid > 1 / 50 && this.at > this.min) {
      if (!this.duds) this.from = this.at; this.before = mid; this.calm = 0; this.roof = this.at * 0.96; this.roofFor = 90;
      // A steady 30 a second is a battery saver or a slow card. One big step tells which: it only helps the card.
      this.at = Math.max(this.min, this.at * (even ? 0.62 : mid < 1 / 40 ? 0.86 : 0.74));
    } else if (mid < 1 / 57 && this.at < Math.min(this.max, this.roof) && ++this.calm > 1) { this.calm = 0; this.at = Math.min(this.max, this.roof, this.at * 1.12); }
    return Math.abs(old - this.at) > 0.01;
  }
}
