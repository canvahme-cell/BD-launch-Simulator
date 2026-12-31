/** The engine as the driver sees it: cooling water, oil and an intake that weed can choke. */
export class Engine {
  t = 55; oil = 4.4; clog = 0; dead = 0; wait = 0; told = false;
  reset() { this.t = 55; this.oil = 4.4; this.clog = this.dead = this.wait = 0; this.told = false; }
  get rpm() { return this.dead > 0 ? 0 : this.r; } private r = 0;
  /** Returns what has just happened, if anything. drv: driver's grade 0-3. */
  tick(dt: number, power: number, kn: number, drv: number, up: number, trouble: boolean, auto: boolean): '' | 'weed' | 'hot' | 'stop' | 'back' | 'fixed' {
    const p = Math.abs(power); this.r += ((this.dead > 0 ? 0 : p ? 140 + p * 270 : 120) - this.r) * Math.min(1, dt * 1.2); let ev: ReturnType<Engine['tick']> = '';
    if (this.dead > 0) { this.dead -= dt; this.t += (62 - this.t) * Math.min(1, dt / 9); if (this.dead <= 0) { this.dead = 0; this.told = false; ev = 'back'; } return ev; }
    this.oil = Math.max(.6, this.oil - p * dt * .0011 * (1 - drv * .2)); const want = 56 + p * 27 - drv * 2 - up * 1.5 + this.clog * 34 + (this.oil < 1.8 ? 14 : 0); this.t += (want - this.t) * Math.min(1, dt / 26);
    if (trouble && !this.clog && kn > 5 && Math.random() < dt / 420) { this.clog = 1; this.wait = drv ? 14 - drv * 3 : 24; ev = 'weed'; }
    if (this.clog && (drv || auto)) { this.wait -= dt; if (this.wait < 0) { this.clog = 0; ev = 'fixed'; } }
    if (this.oil < 1.8 && (drv || auto)) this.oil = 4.4;
    if (this.t > 94 && !this.told) { this.told = true; ev = 'hot'; } if (this.t < 88) this.told = false;
    if (this.t > 103) { this.dead = 14; ev = 'stop'; } return ev;
  }
}
