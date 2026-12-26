import { ICE } from './session'; import { wake } from '../audio/sfx';
/** Direct audio links between players. Loudness is worked out locally from distance and walls. */
const plain = (d: RTCSessionDescription) => ({ type: d.type, sdp: d.sdp }); // the online link cannot carry browser objects
export class Voice {
  private pcs = new Map<string, { pc: RTCPeerConnection; gain: GainNode | null; el: HTMLAudioElement; an: AnalyserNode | null; making: boolean; q: RTCIceCandidateInit[] }>(); private ctx: AudioContext | null = null; private mic: MediaStream | null = null; private myAn: AnalyserNode | null = null; private buf = new Uint8Array(128);
  on = false; muted = false; vol = 1; mutedBy = new Set<string>(); constructor(private me: () => string, private sig: (to: string, d: any) => void, private online: () => boolean) {}
  static supported() { return !!(window.isSecureContext && navigator.mediaDevices && window.RTCPeerConnection); }
  async start() {
    if (this.on) return; this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.ctx = new AudioContext(); wake(this.ctx); this.myAn = this.ctx.createAnalyser(); this.myAn.fftSize = 256; this.ctx.createMediaStreamSource(this.mic).connect(this.myAn); this.on = true; this.setMuted(this.muted);
  }
  stop() { this.on = false; for (const id of [...this.pcs.keys()]) this.drop(id); this.mic?.getTracks().forEach((t) => t.stop()); this.mic = null; this.ctx?.close(); this.ctx = null; }
  /** Phones pause sound when you leave the page. */
  revive() { if (!this.on) return; wake(this.ctx); for (const o of this.pcs.values()) if (o.el.srcObject && o.el.paused) o.el.play().catch(() => {}); }
  setMuted(m: boolean) { this.muted = m; this.mic?.getAudioTracks().forEach((t) => (t.enabled = !m)); }
  /** Keep links to exactly these players who also have voice switched on. */
  peers(ids: string[]) { if (!this.on) return; for (const id of this.pcs.keys()) if (!ids.includes(id)) this.drop(id); for (const id of ids) if (id !== this.me() && !this.pcs.has(id)) this.sig(id, { v: 'hi' }); }
  private link(id: string) {
    const old = this.pcs.get(id); if (old) return old; const pc = new RTCPeerConnection({ iceServers: this.online() ? ICE : [] }), el = new Audio(); el.muted = true; el.autoplay = true; const o = { pc, gain: null as GainNode | null, el, an: null as AnalyserNode | null, making: false, q: [] as RTCIceCandidateInit[] }; this.pcs.set(id, o); this.mic?.getTracks().forEach((t) => pc.addTrack(t, this.mic!));
    pc.onicecandidate = (e) => e.candidate && this.sig(id, { v: 'ice', c: e.candidate.toJSON() });
    pc.ontrack = (e) => { if (!this.ctx) return; el.srcObject = e.streams[0]; el.play().catch(() => {}); const src = this.ctx.createMediaStreamSource(e.streams[0]); o.gain = this.ctx.createGain(); o.gain.gain.value = 0; o.an = this.ctx.createAnalyser(); o.an.fftSize = 256; src.connect(o.an); src.connect(o.gain); o.gain.connect(this.ctx.destination); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.drop(id); }; return o;
  }
  async signal(from: string, d: any) {
    if (!this.on || !d?.v) return; try {
      if (d.v === 'hi') { if (this.me() < from) { if (!this.pcs.has(from)) { const o = this.link(from); await o.pc.setLocalDescription(await o.pc.createOffer()); this.sig(from, { v: 'sdp', s: plain(o.pc.localDescription!) }); } } else if (!d.r) this.sig(from, { v: 'hi', r: 1 }); return; }
      if (d.v === 'sdp') { if (d.s.type === 'offer' && this.pcs.has(from)) this.drop(from); const o = this.link(from); await o.pc.setRemoteDescription(d.s); for (const c of o.q) await o.pc.addIceCandidate(c); o.q = []; if (d.s.type === 'offer') { await o.pc.setLocalDescription(await o.pc.createAnswer()); this.sig(from, { v: 'sdp', s: plain(o.pc.localDescription!) }); } }
      if (d.v === 'ice') { const o = this.pcs.get(from); if (!o) return; if (o.pc.remoteDescription) await o.pc.addIceCandidate(d.c); else o.q.push(d.c); }
    } catch { this.drop(from); }
  }
  private drop(id: string) { const o = this.pcs.get(id); if (!o) return; this.pcs.delete(id); o.pc.close(); o.el.srcObject = null; o.gain?.disconnect(); }
  volume(id: string, v: number) { const o = this.pcs.get(id); if (o?.gain && this.ctx) o.gain.gain.setTargetAtTime(this.mutedBy.has(id) ? 0 : v * this.vol, this.ctx.currentTime, 0.08); }
  private level(a: AnalyserNode | null) { if (!a) return 0; a.getByteTimeDomainData(this.buf); let m = 0; for (const v of this.buf) m = Math.max(m, Math.abs(v - 128)); return m / 128; }
  talking(id: string) { return id === this.me() ? this.on && !this.muted && this.level(this.myAn) > 0.07 : this.level(this.pcs.get(id)?.an || null) > 0.07; }
}
