/** Squeezes a WebRTC description into a short string that fits comfortably in a QR code. */
export function packSdp(sdp: string, tag: 'O' | 'A'): string {
  const g = (r: RegExp) => (sdp.match(r) || [])[1] || '';
  const fp = g(/a=fingerprint:sha-256 ([0-9A-F:]+)/i).split(':').map((h) => String.fromCharCode(parseInt(h, 16))).join('');
  const seen = new Set<string>(), cands: string[] = [];
  for (const m of sdp.matchAll(/a=candidate:\S+ 1 udp (\d+) (\S+) (\d+) typ (\w+)/gi)) { const k = m[2] + ':' + m[3]; if (seen.has(k)) continue; seen.add(k); cands.push([m[4][0], m[2].replace(/\.local$/, '!'), Number(m[3]).toString(36)].join(',')); }
  return ['CF1' + tag, g(/a=ice-ufrag:(\S+)/), g(/a=ice-pwd:(\S+)/), btoa(fp), cands.slice(0, 5).join(';')].join('|');
}
export function unpackSdp(s: string, tag: 'O' | 'A'): string {
  const [head, uf, pw, fp, cs] = s.trim().split('|'); if (head !== 'CF1' + tag || !uf || !pw || !fp) throw new Error(head?.startsWith('CF1') ? 'That is the wrong code. Scan the one on the other device.' : 'That is not a game code.');
  const hex = [...atob(fp)].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':');
  const cand = (cs || '').split(';').filter(Boolean).map((c, i) => { const [t, ip, port] = c.split(','); const typ = t === 'h' ? 'host' : t === 's' ? 'srflx' : t === 'r' ? 'relay' : 'prflx'; return `a=candidate:${i + 1} 1 udp ${2122260223 - i * 256 - (t === 'h' ? 0 : 5e8)} ${ip.replace('!', '.local')} ${parseInt(port, 36)} typ ${typ}${t === 'h' ? '' : ' raddr 0.0.0.0 rport 0'}`; });
  return ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...cand, 'a=ice-ufrag:' + uf, 'a=ice-pwd:' + pw, 'a=fingerprint:sha-256 ' + hex, 'a=setup:' + (tag === 'O' ? 'actpass' : 'active'), 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n');
}
