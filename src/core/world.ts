import { type Seg, type V2, unionOutline, polyArea, inPoly, closestOnSeg, segHit, dist, clamp, smooth, centroid } from './geom';
import { FOOT } from './propdefs';
import type { MapDef, RoomDef } from '../maps/types';
import { PLAYER_R } from '../config';

export interface Wall extends Seg { solid?:boolean; low?:boolean; owner: number; nx: number; ny: number }
interface Box { x: number; y: number; hw: number; hd: number; c: number; s: number }
interface Circ { x: number; y: number; r: number }
export interface Car { x: number; y: number; a: number; i: number }

const CELL = 0.5, BUCKET = 4;

/** A map compiled for play: walls, collision, sight, rooms, paths and the moving parts. Pure logic, no graphics. */
export const HALL = 'the hall by ';
/** The room a place name points at, with or without the hallway wording. */
export const roomOf = (place: string) => (place.startsWith(HALL) ? place.slice(HALL.length) : place.startsWith('near ')?place.slice(5):place);
/** The water park's lazy river and wave pool: where they run, how wide, and how fast the current is. */
export const RIVER={at:21.25,half:1.65,pool:7,speed:1.81};
export class World {
  walls: Wall[]; tallSegs: Seg[] = []; sight: Seg[];
  doorSegs: Record<string, Seg[]> = {};
  boxes: Box[] = []; circs: Circ[] = [];
  minX = 1e9; minY = 1e9; maxX = -1e9; maxY = -1e9;
  gw: number; gh: number; nav: Uint8Array[] = [];
  private buckets = new Map<number, { s: Seg[]; b: Box[]; c: Circ[] }>();
  private rays=new Map<number,Seg[]>();
  private obstacles=new Map<number,{poly:V2[];tall:boolean}[]>();
  private search?:{gs:Float32Array;from:Int32Array;marks:Int32Array;epoch:number};
  disconnected=0;
  polys: V2[][];
  trackLen = 0; private trackPts: { x: number; y: number; s: number }[] = [];
  private legs: { from: number; len: number; t0: number; move: number; dwell: number }[] = [];
  trainPeriod = 1;

  constructor(public def: MapDef) {
    this.polys = def.rooms.map((r) => (polyArea(r.poly) < 0 ? [...r.poly].reverse() : r.poly));
    for (const p of this.polys) for (const [x, y] of p) {
      this.minX = Math.min(this.minX, x); this.maxX = Math.max(this.maxX, x);
      this.minY = Math.min(this.minY, y); this.maxY = Math.max(this.maxY, y);
    }
    this.minX -= 3; this.minY -= 3; this.maxX += 3; this.maxY += 3;
    const { walls, gaps } = unionOutline(this.polys);
    this.walls = walls;
    for(const solid of def.solids??[]){
      const p=polyArea(solid.poly)>0?solid.poly:[...solid.poly].reverse();
      const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
      this.index(this.obstacles,solid,Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys));
      p.forEach(([ax,ay],i)=>{
        const [bx,by]=p[(i+1)%p.length],len=dist(ax,ay,bx,by);
        this.walls.push({ax,ay,bx,by,owner:0,solid:true,low:!solid.tall,nx:(ay-by)/len,ny:(bx-ax)/len});
      });
    }
    for (const g of gaps) {
      const room = def.rooms[g.owner];
      if (room.hall || room.noDoors || !def.rooms[g.other].hall) continue;
      (this.doorSegs[room.id] ||= []).push(g);
    }
    const add = (k: string, x: number, y: number, r = 0, s = 1) => {
      const f = FOOT[k];
      if (!f) throw new Error('no footprint for ' + k);
      if (f.none) return;
      if (f.r) this.circs.push({ x, y, r: f.r * s });
      else {
        const b = { x, y, hw: (f.w! * s) / 2, hd: (f.d! * s) / 2, c: Math.cos(r), s: Math.sin(r) };
        this.boxes.push(b);
      }
      if (f.tall) {
        const pts: V2[] = [];
        if (f.r) for (let i = 0; i < 8; i++) pts.push([x + Math.cos((i * Math.PI) / 4) * f.r * s * 0.85, y + Math.sin((i * Math.PI) / 4) * f.r * s * 0.85]);
        else for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const lx = (a * f.w! * s * 0.9) / 2, ly = (b * f.d! * s * 0.8) / 2;
          pts.push([x + lx * Math.cos(r) + ly * Math.sin(r), y - lx * Math.sin(r) + ly * Math.cos(r)]);
        }
        pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; this.tallSegs.push({ ax: p[0], ay: p[1], bx: q[0], by: q[1] }); });
      }
    };
    for (const p of def.props) add(p.k, p.x, p.y, p.r, p.s);
    for (const s of def.stations) add(s.prop, s.x, s.y, s.r);
    if(!def.royale)add('musicbox', def.button.x, def.button.y);
    if (def.stations.length) { add('camdesk', def.camDesk.x, def.camDesk.y, def.camDesk.r);
    add('fuse', def.fix.lights.x, def.fix.lights.y, def.fix.lights.r);
    add('radio', def.fix.radio.x, def.fix.radio.y, def.fix.radio.r); }
    this.sight = [...this.walls.filter(s=>!s.low), ...this.tallSegs];
    for(const s of this.sight)this.index(this.rays,s,s.ax,s.ay,s.bx,s.by);
    this.fillBuckets();
    this.gw = Math.ceil((this.maxX - this.minX) / CELL); this.gh = Math.ceil((this.maxY - this.minY) / CELL);
    if (def.train) this.buildTrain();
    this.nav.push(this.buildNav(def.gear ? this.gearSegs(0) : []));
    if (def.gear) this.nav.push(this.buildNav(this.gearSegs(def.gear.period)));
  }

  private index<T>(grid:Map<number,T[]>,item:T,ax:number,ay:number,bx:number,by:number){
    for(let i=Math.floor((Math.min(ax,bx)-this.minX)/BUCKET);i<=Math.floor((Math.max(ax,bx)-this.minX)/BUCKET);i++)
      for(let j=Math.floor((Math.min(ay,by)-this.minY)/BUCKET);j<=Math.floor((Math.max(ay,by)-this.minY)/BUCKET);j++){
        const key=i*1000+j,cell=grid.get(key);
        if(cell)cell.push(item);else grid.set(key,[item]);
      }
  }
  private bucket(x: number, y: number) { return Math.floor((x - this.minX) / BUCKET) * 1000 + Math.floor((y - this.minY) / BUCKET); }
  private fillBuckets() {
    const M = 1.2;
    for (let x = this.minX; x < this.maxX + BUCKET; x += BUCKET) for (let y = this.minY; y < this.maxY + BUCKET; y += BUCKET) {
      const x0 = this.minX + Math.floor((x - this.minX) / BUCKET) * BUCKET, y0 = this.minY + Math.floor((y - this.minY) / BUCKET) * BUCKET;
      const cx = x0 + BUCKET / 2, cy = y0 + BUCKET / 2, R = BUCKET * 0.71 + M;
      this.buckets.set(this.bucket(cx, cy), {
        s: this.walls.filter((s) => { const [a, b] = closestOnSeg(s, cx, cy); return dist(a, b, cx, cy) < R; }),
        b: this.boxes.filter((b) => dist(b.x, b.y, cx, cy) < R + Math.hypot(b.hw, b.hd)),
        c: this.circs.filter((c) => dist(c.x, c.y, cx, cy) < R + c.r),
      });
    }
  }

  private blocked(x:number,y:number,shot=false){
    const set=this.obstacles.get(this.bucket(x,y));
    if(set)for(const s of set)if((!shot||s.tall)&&inPoly(s.poly,x,y))return true;
    return false;
  }
  inside(x: number, y: number,shot=false) { if(this.def.solids&&this.blocked(x,y,shot))return false; for (const p of this.polys) if (inPoly(p, x, y)) return true; return false; }
  roomAt(x: number, y: number): RoomDef | null {
    if(this.def.solids&&this.blocked(x,y))return null;
    let hall: RoomDef | null = null;
    for (let i = 0; i < this.polys.length; i++) if (inPoly(this.polys[i], x, y)) {
      if (!this.def.rooms[i].hall) return this.def.rooms[i];
      hall ||= this.def.rooms[i];
    }
    return hall;
  }
  /** Where a spot is, in words. Corridors go by the closest room, so nobody has to learn hallway names. */
  place(x: number, y: number): string {
    const r = this.roomAt(x, y); if (r && !r.hall) return r.name;
    let best = 1e9, name = '';
    this.def.rooms.forEach((q, i) => {
      if (q.hall) return; const p = this.polys[i];
      for (let k = 0; k < p.length; k++) { const n = p[(k + 1) % p.length], [a, b] = closestOnSeg({ ax: p[k][0], ay: p[k][1], bx: n[0], by: n[1] }, x, y), d = dist(a, b, x, y); if (d < best) { best = d; name = q.name; } }
    });
    return (this.def.royale?'near ':HALL) + name;
  }
  center(id: string): V2 { const i = this.def.rooms.findIndex((r) => r.id === id); return centroid(this.polys[i]); }

  // ---------- moving parts ----------
  gearAngle(t: number) {
    const g = this.def.gear!, n = Math.floor(t / g.period), f = t - n * g.period;
    // turn happens in the last `turn` seconds of each period
    const k = smooth((f - (g.period - g.turn)) / g.turn);
    return Math.PI / 4 + (n + k) * (Math.PI / 2);
  }
  gearTurning(t: number) { const g = this.def.gear; return !!g && (t % g.period) > g.period - g.turn; }
  gearSegs(t: number): Seg[] {
    const g = this.def.gear!, a = this.gearAngle(t), L = g.r - 0.15, c = Math.cos(a) * L, s = Math.sin(a) * L;
    return [{ ax: g.x - c, ay: g.y - s, bx: g.x + c, by: g.y + s }];
  }
  beltSign(t: number) { return Math.floor(t / (this.def.beltPeriod || 40)) % 2 ? -1 : 1; }
  /** Walk-on pads are resolved by the host. Exits are offset from the return pad. */
  transfer(x:number,y:number):{x:number;y:number;dest:{x:number;y:number}}|null {
    const z=this.def.zone;
    if(z) for(const p of z.pads)if(dist(x,y,p.x,p.y)<.93)return p;
    return null;
  }
  platforms() { return (this.def.zone?.roofs||[]).map(([i,dx,dy,r])=>({x:this.def.zone!.centers[i][0]+dx,y:this.def.zone!.centers[i][1]+dy,r})); }
  /** Water park: how far out the river's middle line runs at this angle, plus `off` to one side. */
  static bank(a:number,off=0){ const q=Math.PI/4,f=Math.abs((a%q+q)%q-q/2); return (RIVER.at+off)/(.6*Math.cos(f)+.382); }
  /** Water park: how far this spot is from the nearest edge of the river or the pool. Nothing, or less, is dry land. */
  wet(x:number,y:number){
    if(this.def.zone?.id!=='water')return 0;
    const d=Math.hypot(x,y); if(d<9)return RIVER.pool-d;
    return RIVER.half-Math.abs(d*RIVER.at/World.bank(Math.atan2(y,x))-RIVER.at);
  }
  /** How high the solid floor is here. Things that are not alive stay on it. */
  ground(x:number,y:number){
    if(this.def.zone?.roofs.length)for(const {x:u,y:v,r:R} of this.platforms()){
      const r=Math.max(Math.abs(x-u),Math.abs(y-v));
      if(r<R)return .86*smooth((R-r)/(.37*R));
    }
    return 0;
  }
  /** How high a toy stands: the floor, plus low gravity in space and the swell on the water. */
  lift(x:number,y:number,t:number){
    const z=this.def.zone;
    if(!z)return 0;
    if(z.id==='space')return (.36+.31*Math.sin(t*2.23+x*.19))*smooth((Math.hypot(x,y)-7)/6);
    const g=this.ground(x,y);if(g)return g;
    if(z.id==='water') return Math.max(0, .22*Math.sin(t*2.2+x*.45))*(1-smooth((Math.hypot(x,y)-3)/4));
    return 0;
  }
  /** 0 when the tide is out, 1 when the lower deck is under water. Half a minute dry, then about twenty seconds wet. */
  tide(t:number){ return this.def.id==='pirate'?smooth((Math.sin(t*.12)-.25)/.35):0; }
  flooded(x:number,y:number){ const z=this.def.zone; if(z?.id!=='pirate')return false; return [5,6].some(i=>Math.abs(x-z.centers[i][0])<z.half[i][0]&&Math.abs(y-z.centers[i][1])<z.half[i][1]); }
  /** How fast you can walk here: wading and chocolate slow you down. */
  drag(x:number,y:number,t:number){
    if(this.def.royale?.exposed)return inPoly(this.def.royale.exposed,x,y)?1.22:.94;
    const z=this.def.zone; if(!z)return 1;
    if(z.id==='pirate')return this.flooded(x,y)?1-.42*this.tide(t):1;
    if(z.id==='candy')return dist(x,y,...z.centers[4])<5.4?.68:1;
    return 1;
  }
  /** Lights that cut out now and then. 1 is steady. */
  flicker(t:number){ if(this.def.id!=='haunted')return 1; const u=t%19; return u<16.4?1:.22+.78*(Math.sin(t*31)*Math.sin(t*13.7)>.05?1:0); }
  /** How many things wander about this map on their own. */
  roamers(){ return ({city:4,dinosaur:3,haunted:5} as Record<string,number>)[this.def.id]||0; }
  private shuttle(path:V2[],t:number,speed:number,wait:number):V2 {
    const legs=path.slice(1).map((p,i)=>dist(p[0],p[1],path[i][0],path[i][1])),L=legs.reduce((a,b)=>a+b),T=L/speed+wait,k=t%(2*T);
    let s=k<T?L*smooth(k/(T-wait)):L*(1-smooth((k-T)/(T-wait)));
    for(let i=0;i<legs.length;i++){ if(s<=legs[i]||i===legs.length-1){const f=Math.min(1,s/legs[i]),p=path[i],q=path[i+1];return [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f];} s-=legs[i]; }
    return path[0];
  }
  roaming(t:number,i:number):V2 {
    const z=this.def.zone!,c=z.centers;
    if(z.id==='city'){
      if(i<2){const a=t*.81+i*Math.PI;return [5.5*Math.cos(a),4.9*Math.sin(a)];}
      return i===2?this.shuttle([c[3],c[4],c[5]],t,6,5):this.shuttle([c[7],c[8],c[1]],t+9,6,5);
    }
    if(z.id==='dinosaur'){
      if(i<2){const a=t*.48+i*Math.PI;return [5.9*Math.cos(a),5.1*Math.sin(a)];}
      return this.shuttle([c[1],c[8],c[7]],t,3.4,2); // the big one patrols the west side
    }
    if(i<2){const a=t*.48+i*Math.PI;return [6.2*Math.cos(a),4.4*Math.sin(a)];}
    // a bookcase, a wardrobe and a bed that slide across their rooms
    const r=[4,8,7][i-2],h=z.half[r],k=Math.sin(t*[.31,.27,.36][i-2]+i);
    return i===3?[c[r][0]+k*(h[0]-1.6),c[r][1]+.2]:[c[r][0]+k*(h[0]-2),c[r][1]-.4];
  }
  /** Floor motion at a point: belts and the turning gear carry whoever stands on them. */
  private steady: { x: number; y: number }[] | null = null;
  /** On the maps with moving floors, the ground holds still where people stop to work. */
  private holds(x: number, y: number) {
    if (!this.def.zone) return false; const f = this.def.fix;
    this.steady ||= [...this.def.stations, this.def.camDesk, this.def.button, f.lights, f.radio, ...f.hold, ...f.purge];
    return this.steady.some((p) => dist(p.x, p.y, x, y) < 2.1);
  }
  drift(x: number, y: number, t: number): V2 {
    let vx = 0, vy = 0; if (this.holds(x, y)) return [0, 0];
    if (this.def.belts) for (const b of this.def.belts) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) {
      const s = this.beltSign(t); vx += b.vx * s; vy += b.vy * s;
    }
    const g = this.def.gear;
    if (g && this.gearTurning(t) && dist(x, y, g.x, g.y) < g.r - 0.3) {
      const w = (this.gearAngle(t + 0.05) - this.gearAngle(t)) / 0.05;
      vx += -(y - g.y) * w; vy += (x - g.x) * w;
    }
    const zone=this.def.zone;
    if(zone){
      const {id,centers}=zone,d=Math.hypot(x,y);
      if(id==='pirate'){
        vx+=.91*Math.sin(t*1.3);
        if(this.flooded(x,y))vy+=.9*this.tide(t)*Math.sin(t*.9);
      }
      if(id==='space'||id==='candy'){
        if(d<6.2){const k=(id==='space'?.44:-.51)*Math.min(1,4/Math.max(.01,d));vx-=k*y;vy+=k*x;}
        if(id==='candy'&&dist(x,y,...centers[4])<5.4)vy+=1.97;
      }
      if(id==='water'){
        if(d<RIVER.pool+.3)vx+=2.59*Math.sin(t*2.2+x*.45);
        else if(d>13){const k=RIVER.speed*smooth(this.wet(x,y)/.5);vx-=k*y/d;vy+=k*x/d;}
      }
      if(id==='dinosaur'&&d<8.2&&t%14>11){const p=3.08*Math.sin((t%14-11)*Math.PI/3)/Math.max(1,d);vx+=p*x;vy+=p*y;}
      if(id==='city'||id==='dinosaur'||id==='haunted'){
        for(let j=this.roamers();j--;){
          const [u,v]=this.roaming(t,j),r=dist(x,y,u,v),R=j>1?2.2:1.96;
          if(r<R){const k=(R-r)*(j>1?4.4:2.6)/Math.max(.65,r);vx+=k*(x-u);vy+=k*(y-v);}
        }
      }
    }
    return [vx, vy];
  }
  moonBeams(t: number): V2[] {
    return (this.def.moon || []).map((m) => [m.cx + Math.sin((t / m.px) * Math.PI * 2 + m.ph) * m.ax, m.cy + Math.sin((t / m.py) * Math.PI * 2 + m.ph * 1.7) * m.ay]);
  }
  /** 0..1 how moonlit a point is (attic only). */
  moonAt(x: number, y: number, t: number) {
    let v = 0;
    const m = this.def.moon; if (!m) return 0;
    this.moonBeams(t).forEach(([bx, by], i) => { v = Math.max(v, 1 - smooth((dist(x, y, bx, by) - m[i].r * 0.75) / (m[i].r * 0.25))); });
    return v;
  }

  private buildTrain() {
    const T = this.def.train!, P = T.path, R = 2.4, pts: V2[] = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length];
      const l1 = dist(a[0], a[1], b[0], b[1]), l2 = dist(c[0], c[1], b[0], b[1]);
      const p1: V2 = [b[0] + ((a[0] - b[0]) / l1) * R, b[1] + ((a[1] - b[1]) / l1) * R];
      const p2: V2 = [b[0] + ((c[0] - b[0]) / l2) * R, b[1] + ((c[1] - b[1]) / l2) * R];
      for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; pts.push([u * u * p1[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p1[1] + 2 * u * t * b[1] + t * t * p2[1]]); }
    }
    pts.push(pts[0]);
    let s = 0;
    pts.forEach((p, i) => { if (i) s += dist(p[0], p[1], pts[i - 1][0], pts[i - 1][1]); this.trackPts.push({ x: p[0], y: p[1], s }); });
    this.trackLen = s;
    let t0 = 0;
    T.stops.forEach((f, i) => {
      const from = f * s, to = (i + 1 < T.stops.length ? T.stops[i + 1] : T.stops[0] + 1) * s, len = to - from, move = len / T.speed + 1.2;
      this.legs.push({ from, len, t0, move, dwell: T.dwell }); t0 += move + T.dwell;
    });
    this.trainPeriod = t0;
  }
  trackAt(s: number): { x: number; y: number; a: number } {
    s = ((s % this.trackLen) + this.trackLen) % this.trackLen;
    const P = this.trackPts;
    let lo = 0, hi = P.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; }
    const a = P[lo], b = P[hi], f = (s - a.s) / (b.s - a.s || 1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, a: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  trainHead(t: number) {
    t = ((t % this.trainPeriod) + this.trainPeriod) % this.trainPeriod;
    for (const l of this.legs) if (t < l.t0 + l.dwell + l.move) {
      const m = t - l.t0 - l.dwell;
      if (m <= 0) return { s: l.from, stopped: true, next: -m };
      // trapezoid speed profile
      const r = 1.2, V = l.len / (l.move - r);
      const d = m < r ? (V * m * m) / (2 * r) : m > l.move - r ? l.len - (V * (l.move - m) ** 2) / (2 * r) : V * (m - r / 2);
      return { s: l.from + d, stopped: false, next: 0 };
    }
    return { s: 0, stopped: true, next: 0 };
  }
  trainCars(t: number): Car[] {
    const T = this.def.train; if (!T) return [];
    const h = this.trainHead(t).s, out: Car[] = [];
    for (let i = 0; i < T.cars; i++) out.push({ ...this.trackAt(h - i * 2.5), i });
    return out;
  }
  /** Two seats on each wagon behind the engine. */
  seatPos(seat: number, t: number): { x: number; y: number; a: number } {
    const car = 1 + (seat >> 1), h = this.trainHead(t).s;
    return this.trackAt(h - car * 2.5 + (seat % 2 ? -0.55 : 0.55));
  }
  seatCount() { return this.def.train ? (this.def.train.cars - 1) * 2 : 0; }

  // ---------- collision ----------
  /** Slides a player circle through the world. */
  move(x: number, y: number, dx: number, dy: number, t: number, doors: string[] = [], r = PLAYER_R): V2 {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.18));
    const dyn: Seg[] = [];
    for (const d of doors) if (this.doorSegs[d]) dyn.push(...this.doorSegs[d]);
    if (this.def.gear && dist(x, y, this.def.gear.x, this.def.gear.y) < this.def.gear.r + 1) dyn.push(...this.gearSegs(t));
    const cars = this.def.train ? this.trainCars(t) : [];
    for (let i = 0; i < n; i++) {
      x += dx / n; y += dy / n;
      for (let k = 0; k < 3; k++) {
        const ox = x, oy = y, B = this.buckets.get(this.bucket(x, y));
        const push = (cx: number, cy: number, rad: number) => {
          const ex = x - cx, ey = y - cy, d = Math.hypot(ex, ey);
          if (d < rad && d > 1e-6) { x = cx + (ex / d) * rad; y = cy + (ey / d) * rad; }
        };
        if (B) {
          for (const c of B.c) push(c.x, c.y, c.r + r);
          for (const b of B.b) this.pushBox(b, r, x, y, (a, b2) => { x = a; y = b2; });
        }
        for (const c of cars) this.pushBox({ x: c.x, y: c.y, hw: 1.15, hd: 0.7, c: Math.cos(-c.a), s: Math.sin(-c.a) }, r, x, y, (a, b2) => { x = a; y = b2; });
        for (const s of dyn) { const [a, b] = closestOnSeg(s, x, y); push(a, b, r + 0.12); }
        if (B) for (const s of B.s) { const [a, b] = closestOnSeg(s, x, y); push(a, b, r); }
        if (Math.abs(ox - x) + Math.abs(oy - y) < 1e-4) break;
      }
    }
    return [x, y];
  }
  private pushBox(b: Box, r: number, x: number, y: number, set: (x: number, y: number) => void) {
    const ex = x - b.x, ey = y - b.y;
    let lx = ex * b.c - ey * b.s, ly = ex * b.s + ey * b.c;
    const qx = clamp(lx, -b.hw, b.hw), qy = clamp(ly, -b.hd, b.hd);
    const d = Math.hypot(lx - qx, ly - qy);
    if (d >= r) return;
    if (d < 1e-6) {
      const px = b.hw - Math.abs(lx), py = b.hd - Math.abs(ly);
      if (px < py) lx = Math.sign(lx || 1) * (b.hw + r); else ly = Math.sign(ly || 1) * (b.hd + r);
    } else { lx = qx + ((lx - qx) / d) * r; ly = qy + ((ly - qy) / d) * r; }
    set(b.x + lx * b.c + ly * b.s, b.y - lx * b.s + ly * b.c);
  }

  sightSegs(t: number, doors: string[]): Seg[] {
    if (!doors.length && !this.def.gear) return this.sight;
    const o = [...this.sight];
    for (const d of doors) if (this.doorSegs[d]) o.push(...this.doorSegs[d]);
    if (this.def.gear) o.push(...this.gearSegs(t));
    return o;
  }
  los(ax: number, ay: number, bx: number, by: number, t: number, doors: string[] = []): boolean {
    // For each crossed column, visit only rows spanned by that portion of the ray.
    const left=Math.min(ax,bx),right=Math.max(ax,bx),slope=ax===bx?0:(by-ay)/(bx-ax);
    const end=Math.floor((right-this.minX)/BUCKET);
    for(let i=Math.floor((left-this.minX)/BUCKET);i<=end;i++){
      const x=this.minX+i*BUCKET;
      const a=ax===bx?ay:ay+(Math.max(x,left)-ax)*slope,b=ax===bx?by:ay+(Math.min(x+BUCKET,right)-ax)*slope;
      const max=Math.floor((Math.max(a,b)-this.minY+1e-8)/BUCKET);
      for(let j=Math.floor((Math.min(a,b)-this.minY-1e-8)/BUCKET);j<=max;j++){
        const cell=this.rays.get(i*1000+j);
        if(cell)for(const s of cell)if(segHit(ax,ay,bx,by,s))return false;
      }
    }
    for (const d of doors) if (this.doorSegs[d]) for (const s of this.doorSegs[d]) if (segHit(ax, ay, bx, by, s)) return false;
    if (this.def.gear) for (const s of this.gearSegs(t)) if (segHit(ax, ay, bx, by, s)) return false;
    return true;
  }

  // ---------- paths ----------
  private buildNav(extra: Seg[]): Uint8Array {
    const g = new Uint8Array(this.gw * this.gh), R = PLAYER_R + 0.06;
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) {
      const x = this.minX + (i + 0.5) * CELL, y = this.minY + (j + 0.5) * CELL;
      if (!this.inside(x, y)) continue;
      const B = this.buckets.get(this.bucket(x, y))!;
      let ok = true;
      for (const s of B.s) { const [a, b] = closestOnSeg(s, x, y); if (dist(a, b, x, y) < R) { ok = false; break; } }
      if (ok) for (const c of B.c) if (dist(c.x, c.y, x, y) < c.r + R) { ok = false; break; }
      if (ok) for (const b of B.b) { let hit = false; this.pushBox(b, R, x, y, () => (hit = true)); if (hit) { ok = false; break; } }
      if (ok && this.def.zone) for (const p of this.def.zone.pads) if (dist(p.x, p.y, x, y) < 1.15) { ok = false; break; }
      if (ok) for (const s of extra) { const [a, b] = closestOnSeg(s, x, y); if (dist(a, b, x, y) < R + 0.2) { ok = false; break; } }
      if (ok) g[j * this.gw + i] = 1;
    }
    // keep only the region connected to the meeting point, so nobody is sent into a sealed pocket
    const W = this.gw, q: number[] = [], keep = new Uint8Array(g.length);
    const [bi, bj] = this.cell(this.def.button.x, this.def.button.y + 2.2); q.push(bj * W + bi);
    if (!g[q[0]]) for (let k = 0; k < g.length; k++) if (g[k] && Math.abs((k % W) - bi) < 6 && Math.abs(((k / W) | 0) - bj) < 6) { q[0] = k; break; }
    keep[q[0]] = 1;
    while (q.length) { const c = q.pop()!; for (const d of [1, -1, W, -W]) if (g[c + d] && !keep[c + d]) { keep[c + d] = 1; q.push(c + d); } }
    if(this.def.royale)for(let i=0;i<g.length;i++)if(g[i]&&!keep[i])this.disconnected++;
    return keep;
  }
  navAt(t: number) {
    const g = this.def.gear;
    if (!g) return this.nav[0];
    return this.nav[Math.floor((t + g.turn) / g.period) % 2];
  }
  private cell(x: number, y: number) { return [clamp(Math.floor((x - this.minX) / CELL), 0, this.gw - 1), clamp(Math.floor((y - this.minY) / CELL), 0, this.gh - 1)] as V2; }
  walkable(x: number, y: number, nav = this.nav[0]) { const [i, j] = this.cell(x, y); return !!nav[j * this.gw + i]; }
  /** Nearest walkable spot to a point. */
  nearFree(x: number, y: number, nav = this.nav[0]): V2 {
    const [ci, cj] = this.cell(x, y);
    let best = 1e9, out: V2 = [x, y];
    for (let r = 0; r < Math.max(this.gw,this.gh); r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= this.gw || j >= this.gh || !nav[j * this.gw + i]) continue;
        const px = this.minX + (i + 0.5) * CELL, py = this.minY + (j + 0.5) * CELL, d = dist(px, py, x, y);
        if (d < best) { best = d; out = [px, py]; }
      }
      if (best < 1e9 && r * CELL > best) break;
    }
    return out;
  }
  clear(ax: number, ay: number, bx: number, by: number, nav: Uint8Array) {
    const n = Math.ceil(dist(ax, ay, bx, by) / 0.2);
    for (let i = 0; i <= n; i++) if (!this.walkable(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, nav)) return false;
    return true;
  }
  /** Like path(), but takes a cannon, slide, mirror or cabinet when that is clearly quicker. */
  trip(ax:number,ay:number,bx:number,by:number,t:number):V2[]|null {
    const straight=this.path(ax,ay,bx,by,t),pads=this.def.zone?.pads; if(!straight||!pads?.length)return straight;
    const L=pathLen(ax,ay,straight); if(L<30)return straight;
    const best=pads.map(p=>({p,d:dist(ax,ay,p.x,p.y)+dist(p.dest.x,p.dest.y,bx,by)})).sort((a,b)=>a.d-b.d)[0]; if(best.d>L*.6)return straight;
    const {p}=best,one=this.path(ax,ay,p.x,p.y,t),two=this.path(p.dest.x,p.dest.y,bx,by,t); if(!one||!two)return straight;
    return pathLen(ax,ay,one)+pathLen(p.dest.x,p.dest.y,two)<L*.75?[...one,[p.x,p.y],...two]:straight;
  }
  path(ax: number, ay: number, bx: number, by: number, t: number): V2[] | null {
    const nav = this.navAt(t), W = this.gw;
    if (!this.walkable(ax, ay, nav)) [ax, ay] = this.nearFree(ax, ay, nav);
    if (!this.walkable(bx, by, nav)) [bx, by] = this.nearFree(bx, by, nav);
    const [si, sj] = this.cell(ax, ay), [ei, ej] = this.cell(bx, by), S = sj * W + si, E = ej * W + ei;
    if (this.clear(ax, ay, bx, by, nav)) return [[bx, by]];
    const n=W*this.gh;
    // Positive stamps mark discovered cells, negative stamps mark settled cells.
    const cache=this.search??={gs:new Float32Array(n),from:new Int32Array(n),marks:new Int32Array(n),epoch:0};
    if(cache.epoch===2147483647){cache.marks.fill(0);cache.epoch=0;}
    const {gs,from,marks}=cache,epoch=++cache.epoch;
    from[S]=-1;marks[S]=epoch;
    const hk: number[] = [], hv: number[] = [];
    const up = (k: number, v: number) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hv[p], hv[i]] = [hv[i], hv[p]]; i = p; } };
    const down = () => {
      const v = hv[0], lk = hk.pop()!, lv = hv.pop()!;
      if (hk.length) { hk[0] = lk; hv[0] = lv; for (let i = 0; ;) { let c = i * 2 + 1; if (c >= hk.length) break; if (c + 1 < hk.length && hk[c + 1] < hk[c]) c++; if (hk[i] <= hk[c]) break; [hk[c], hk[i]] = [hk[i], hk[c]]; [hv[c], hv[i]] = [hv[i], hv[c]]; i = c; } }
      return v;
    };
    gs[S] = 0; up(0, S);
    while (hk.length) {
      const c = down();
      if (marks[c]===-epoch) continue; marks[c]=-epoch;
      if (c === E) break;
      const ci = c % W, cj = (c / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= W || j >= this.gh) continue;
        const k = j * W + i;
        if (!nav[k] || marks[k]===-epoch) continue;
        if (di && dj && (!nav[cj * W + i] || !nav[j * W + ci])) continue;
        const g = gs[c] + (di && dj ? 1.414 : 1);
        if (marks[k]!==epoch||g < gs[k]) { marks[k]=epoch;gs[k] = g; from[k] = c; up(g + (this.def.royale?1.18:1)*Math.hypot(i - ei, j - ej), k); }
      }
    }
    if (marks[E]!==-epoch) return null;
    const raw: V2[] = [];
    for (let c = E; c !== -1; c = from[c]) raw.push([this.minX + ((c % W) + 0.5) * CELL, this.minY + (((c / W) | 0) + 0.5) * CELL]);
    raw.reverse(); raw[raw.length - 1] = [bx, by];
    const out: V2[] = [];
    let cx = ax, cy = ay, i = 0;
    while (i < raw.length) {
      let j = Math.min(raw.length - 1, i + 40);
      while (j > i && !this.clear(cx, cy, raw[j][0], raw[j][1], nav)) j--;
      out.push(raw[j]); [cx, cy] = raw[j]; i = j + 1;
    }
    return out;
  }
}
export function pathLen(ax: number, ay: number, p: V2[]) { let d = 0; for (const [x, y] of p) { d += dist(ax, ay, x, y); ax = x; ay = y; } return d; }
