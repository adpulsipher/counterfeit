import type { DataConnection, Peer as PeerT } from 'peerjs';
import { Host } from '../sim/host';
import type { FromHost, ToHost } from '../sim/protocol';
import { ROOM_PREFIX } from '../config';
import { packSdp, unpackSdp } from './sdp';

export type Kind = 'online' | 'lan' | 'offline';
export interface LanInfo { lan: true; urls: string[]; port: number }
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => Array.from({ length: 5 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const uid = (() => { let u = ''; try { u = sessionStorage.getItem('cf_uid') || ''; if (!u) { u = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('cf_uid', u); } } catch { u = Math.random().toString(36).slice(2); } return u; })();
export const ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }];

let lanInfo: LanInfo | null | undefined;
/** Set when this page was served by the LAN launcher instead of a website. */
export async function lan(): Promise<LanInfo | null> {
  if (lanInfo !== undefined) return lanInfo;
  if (location.protocol === 'https:') return (lanInfo = null);
  try { const c = new AbortController(); setTimeout(() => c.abort(), 1500); const r = await fetch('./lan.json', { signal: c.signal, cache: 'no-store' }); const j = await r.json(); return (lanInfo = j?.lan ? j : null); } catch { return (lanInfo = null); }
}
/** A ticker that keeps running when the host's tab is in the background. */
function ticker(ms: number, f: () => void) {
  try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))); w.onmessage = f; return () => w.terminate(); } catch { const i = setInterval(f, ms); return () => clearInterval(i); }
}
interface Guest { id: string; send: (m: FromHost) => void; close: () => void; seen: number }

/** One game connection. The host runs the rules in its own browser; everyone else talks to it. */
export class Session {
  host: Host | null = null; code = ''; kind: Kind = 'offline'; me = ''; onMsg: (m: FromHost) => void = () => {}; onClose: (why: string) => void = () => {}; onWarn: (t: string) => void = () => {};
  private guests = new Map<string, Guest>(); private stop: (() => void) | null = null; private peer: PeerT | null = null; private up: ((m: ToHost) => void) | null = null; private ws: WebSocket | null = null; private closed = false; private seq = 0; private pcs: RTCPeerConnection[] = []; private beat = 0; private lastDown = 0;
  get isHost() { return !!this.host; }
  send(m: ToHost) { if (this.closed) return; if (this.host) this.host.onMessage('host', m); else this.up?.(m); }

  // ---------- hosting ----------
  static async create(kind: Kind, onMsg: (m: FromHost) => void): Promise<Session> {
    const s = new Session(); s.kind = kind; s.onMsg = onMsg;
    s.host = new Host((id, m) => { if (id === 'host') queueMicrotask(() => s.onMsg(m)); else s.guests.get(id)?.send(m); });
    if (kind === 'online') await s.openPeer(); else if (kind === 'lan') await s.openLan(); else s.code = '';
    let last = performance.now(); s.stop = ticker(50, () => { const n = performance.now(); let dt = Math.min(0.5, (n - last) / 1000); last = n; while (dt > 0) { const d = Math.min(0.06, dt); s.host!.tick(d); dt -= d; } for (const g of s.guests.values()) if (n - g.seen > 14000) { g.close(); s.drop(g.id); } });
    s.me = 'host'; return s;
  }
  private guest(send: (m: FromHost) => void, close: () => void) { const g: Guest = { id: 'g' + ++this.seq, send, close, seen: performance.now() }; this.guests.set(g.id, g); return g; }
  private recv(g: Guest, m: any) { g.seen = performance.now(); if (m && typeof m.k === 'string' && this.guests.has(g.id)) this.host!.onMessage(g.id, m); }
  private drop(id: string) { if (this.guests.delete(id)) this.host?.removePlayer(id); }
  private async openPeer(tries = 0): Promise<void> {
    const { Peer } = await import('peerjs'); this.code = newCode();
    await new Promise<void>((ok, no) => {
      const p = new Peer(ROOM_PREFIX + this.code, { config: { iceServers: ICE }, debug: 0 }); this.peer = p; let open = false;
      const t = setTimeout(() => { if (!open) { p.destroy(); no(new Error('The matchmaking server did not answer. Check your internet connection, or play on the same Wi-Fi instead.')); } }, 12000);
      p.on('open', () => { open = true; clearTimeout(t); ok(); });
      p.on('error', (e: any) => { if (open) return; clearTimeout(t); p.destroy(); if (e.type === 'unavailable-id' && tries < 4) this.openPeer(tries + 1).then(ok, no); else no(new Error('Could not open an online lobby. Check your internet connection, or play on the same Wi-Fi instead.')); });
      p.on('disconnected', () => { if (!this.closed && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch { /* retried on next drop */ } }, 1500); });
      p.on('connection', (c: DataConnection) => { c.on('open', () => { const g = this.guest((m) => { if (c.open) c.send(m); }, () => c.close()); c.on('data', (d) => this.recv(g, d)); c.on('close', () => this.drop(g.id)); c.on('error', () => this.drop(g.id)); }); });
    });
  }
  private openWs(): Promise<WebSocket> { return new Promise((ok, no) => { const w = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); this.ws = w; w.onopen = () => ok(w); w.onerror = () => no(new Error('Lost contact with the LAN launcher.')); }); }
  private async openLan() {
    const w = await this.openWs(), by = new Map<string, Guest>();
    await new Promise<void>((ok) => {
      w.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'room') { this.code = m.code; ok(); } else if (m.t === 'join') { const g = this.guest((d) => w.readyState === 1 && w.send(JSON.stringify({ t: 'to', id: m.id, d })), () => w.readyState === 1 && w.send(JSON.stringify({ t: 'kick', id: m.id }))); by.set(m.id, g); } else if (m.t === 'up') { const g = by.get(m.id); if (g) this.recv(g, m.d); } else if (m.t === 'left') { const g = by.get(m.id); if (g) { by.delete(m.id); this.drop(g.id); } } };
      w.onclose = () => { if (!this.closed) this.onClose('Lost contact with the LAN launcher.'); }; w.send(JSON.stringify({ t: 'host' }));
    });
  }
  lanTitle(name: string, n: number) { if (this.kind === 'lan' && this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'title', name, n })); }

  // ---------- joining ----------
  static async join(kind: 'online' | 'lan', code: string, onMsg: (m: FromHost) => void): Promise<Session> {
    const s = new Session(); s.kind = kind; s.code = code.toUpperCase(); s.onMsg = onMsg;
    if (kind === 'online') {
      const { Peer } = await import('peerjs');
      await new Promise<void>((ok, no) => {
        const p = new Peer({ config: { iceServers: ICE }, debug: 0 }); s.peer = p; let open = false; const fail = (t: string) => { if (open) { s.lost('The host left the game.'); return; } clearTimeout(to); p.destroy(); no(new Error(t)); };
        const to = setTimeout(() => fail('Found the lobby but could not connect. One of you may be on a strict network. Try another Wi-Fi or mobile data.'), 16000);
        p.on('error', (e: any) => { if (!open || e.type !== 'network') fail(e.type === 'peer-unavailable' ? `No lobby has the code ${s.code}. Check the letters and try again.` : 'Could not reach the matchmaking server. Check your internet connection.'); });
        p.on('open', () => { const c = p.connect(ROOM_PREFIX + s.code, { reliable: true }); c.on('open', () => { open = true; clearTimeout(to); s.up = (m) => { if (c.open) c.send(m); }; ok(); }); c.on('data', (d) => s.down(d as FromHost)); c.on('close', () => s.lost('The host left the game.')); });
      });
    } else {
      const w = await s.openWs(); await new Promise<void>((ok, no) => { w.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'ok') { s.up = (d) => w.readyState === 1 && w.send(JSON.stringify({ t: 'up', d })); ok(); } else if (m.t === 'err') no(new Error(`No lobby has the code ${s.code}. Check the letters and try again.`)); else if (m.t === 'down') s.down(m.d); }; w.onclose = () => { no(new Error('The lobby closed before you got in. Try again.')); s.lost('The host left the game.'); }; w.send(JSON.stringify({ t: 'join', code: s.code })); });
    }
    s.keepAlive(); return s;
  }
  private down(m: FromHost) { this.lastDown = performance.now(); if (m && typeof m.k === 'string') { if (m.k === 'welcome') this.me = m.id; this.onMsg(m); } }
  private keepAlive() { this.lastDown = performance.now(); this.beat = window.setInterval(() => { this.send({ k: 'ping', n: performance.now() }); if (performance.now() - this.lastDown > 15000) this.lost('The connection to the host timed out.'); }, 2000); }
  private lost(why: string) { if (this.closed) return; this.close(); this.onClose(why); }
  static async lanRooms(): Promise<{ code: string; name: string; n: number }[]> { try { return await (await fetch('./rooms.json', { cache: 'no-store' })).json(); } catch { return []; } }

  // ---------- pairing by QR code, no server at all ----------
  /** Host side: returns an offer to show as a QR code, and a function that takes the scanned reply. */
  async qrOffer(online = navigator.onLine): Promise<{ text: string; accept: (reply: string) => Promise<void>; done: Promise<void>; cancel: () => void }> {
    const pc = new RTCPeerConnection({ iceServers: online ? ICE.slice(0, 1) : [] }); this.pcs.push(pc); const ch = pc.createDataChannel('g', { negotiated: true, id: 0 });
    const done = new Promise<void>((ok) => { ch.onopen = () => { const g = this.guest((m) => { if (ch.readyState === 'open') ch.send(JSON.stringify(m)); }, () => pc.close()); ch.onmessage = (e) => this.recv(g, JSON.parse(e.data)); const end = () => this.drop(g.id); ch.onclose = end; pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) end(); }; ok(); }; });
    await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
    return { text: packSdp(pc.localDescription!.sdp, 'O'), accept: async (r) => { await pc.setRemoteDescription({ type: 'answer', sdp: unpackSdp(r, 'A') }); }, done, cancel: () => { if (ch.readyState !== 'open') pc.close(); } };
  }
  /** Guest side: turns the host's scanned offer into a reply to show back. */
  static async qrJoin(offer: string, onMsg: (m: FromHost) => void): Promise<{ text: string; ready: Promise<Session>; cancel: () => void }> {
    const s = new Session(); s.kind = 'offline'; s.onMsg = onMsg; const pc = new RTCPeerConnection({ iceServers: navigator.onLine ? ICE.slice(0, 1) : [] }); s.pcs.push(pc); const ch = pc.createDataChannel('g', { negotiated: true, id: 0 });
    const ready = new Promise<Session>((ok) => { ch.onopen = () => { s.up = (m) => { if (ch.readyState === 'open') ch.send(JSON.stringify(m)); }; s.keepAlive(); ok(s); }; }); ch.onmessage = (e) => s.down(JSON.parse(e.data)); ch.onclose = () => s.lost('The host left the game.');
    await pc.setRemoteDescription({ type: 'offer', sdp: unpackSdp(offer, 'O') }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
    return { text: packSdp(pc.localDescription!.sdp, 'A'), ready, cancel: () => pc.close() };
  }
  close() {
    if (this.closed) return; if (!this.host) { try { this.up?.({ k: 'bye' }); } catch { /* already gone */ } } else for (const g of this.guests.values()) g.send({ k: 'no', why: 'The host closed the lobby.' });
    this.closed = true; this.stop?.(); clearInterval(this.beat); const p = this.peer, w = this.ws, c = this.pcs; setTimeout(() => { p?.destroy(); w?.close(); c.forEach((q) => q.close()); }, 250);
  }
}
function gathered(pc: RTCPeerConnection): Promise<void> { return new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); }); }
