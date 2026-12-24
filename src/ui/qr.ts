import qrcode from 'qrcode-generator'; import { h } from './dom';
export function qrSvg(t: string) { const q = qrcode(0, 'L'); q.addData(t); q.make(); const e = h('div.qr'); e.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); return e; }
/** Reads QR codes from the camera until `on` accepts one. Returns a stopper. */
export function scan(v: HTMLVideoElement, on: (t: string) => Promise<boolean>, fail: (why: string) => void) {
  let run = true, st: MediaStream | null = null; const stop = () => { run = false; st?.getTracks().forEach((t) => t.stop()); st = null; };
  (async () => {
    if (!navigator.mediaDevices?.getUserMedia) { fail('This page cannot use the camera. Paste the code text instead.'); return; } try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }); } catch { fail('The camera is blocked or missing. Allow it in your browser’s site settings, or paste the code text instead.'); return; } if (!run) { stop(); return; } v.srcObject = st; v.muted = true; await v.play().catch(() => {});
    const BD = (window as any).BarcodeDetector; let bd: any = null; try { if (BD && (await BD.getSupportedFormats()).includes('qr_code')) bd = new BD({ formats: ['qr_code'] }); } catch { bd = null; } const js = bd ? null : (await import('jsqr')).default, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!; let last = '';
    while (run) { await new Promise((r) => setTimeout(r, 110)); if (!v.videoWidth) continue; let t = ''; try { if (bd) t = (await bd.detect(v))[0]?.rawValue || ''; else { const k = Math.min(1, 720 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height); const im = x.getImageData(0, 0, c.width, c.height); t = js!(im.data, c.width, c.height)?.data || ''; } } catch { continue; } if (t && t !== last && run) { last = t; if (await on(t)) stop(); } }
  })(); return stop;
}
