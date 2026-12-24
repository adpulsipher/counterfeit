/** Names that are not allowed in the shared showroom. Stored shifted by 13 letters so this file is not a list of swear words. */
const turn = (s: string) => s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)).split(' ');
/** Not allowed anywhere in a name, even with spaces or numbers in between. */
const inside = turn('shpx fuvg phag ovgpu juber fyhg cravf intvan qvyqb cbea anmv uvgyre encr encvfg avttre avttn snttbg ergneq genaal xvxr puvax chffl nffubyr wvmm');
/** Only not allowed as a whole word, because they are part of harmless ones. */
const whole = new Set(turn('nff frk phz gvg gvgf snt qvpx pbpx fcvp xxx nahf obbo obbof'));
const plain = (s: string) => s.toLowerCase().replace(/[013457]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' } as any)[c]);
export function rude(name: string): boolean {
  const p = plain(name), run = p.replace(/[^a-z]/g, ''), once = run.replace(/(.)\1+/g, '$1');
  return inside.some((w) => run.includes(w) || once.includes(w.replace(/(.)\1+/g, '$1'))) || p.split(/[^a-z]+/).some((w) => whole.has(w));
}
