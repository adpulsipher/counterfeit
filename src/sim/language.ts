import type { Act } from './protocol';

export interface Persona {
  chatty: number; brave: number; sharp: number; skeptic: number; social: number; goofy: number;
  style: 'plain' | 'lower' | 'loud' | 'proper' | 'slang';
}
const R = Math.random, pick = <T>(a: T[]): T => a[Math.floor(R() * a.length)];

const LINES: Record<string, string[]> = {
  found: ['{who} is in pieces in {room}', 'found {who} broken in {room}', 'body in {room}, it was {who}', '{who} got broken, {room}', 'I just tripped over {who} in {room}', 'guys, {who} is broken in {room}', '{who} was on the floor in {room}', 'walked into {room} and there was {who}, in bits', '{room}. it was {who}'],
  foundx: ['body in {room}', 'found one in {room}'],
  kill: ['I watched {who} do it in {room}', '{who} broke someone right in front of me', 'it is {who}, I saw the whole thing in {room}', 'saw {who} pull the key out. {room}. vote now', '{who} did it. no doubt at all'],
  vent: ['{who} went down a mouse hole in {room}', '{who} used a mouse hole, I saw it', 'just saw {who} pop out of a mouse hole in {room}', 'toys do not fit in mouse holes, {who} does'],
  near: ['{who} was right by the body', '{who} was near {room} just before', 'I saw {who} leaving {room}', '{who} was the last one I saw around {room}', '{who} was hanging around {room}', 'I passed {who} by {room} just now'],
  fake: ['{who} stood at a task and the bar never moved', 'pretty sure {who} was faking in {room}', '{who} left that task way too fast', '{who} was at a task but nothing happened after', 'I do not think {who} actually did that task'],
  follow: ['{who} kept following me', '{who} was trailing me around {room}', 'why was {who} following me', '{who} would not leave me alone', 'every time I turned round, {who}'],
  where: ['where were you {who}?', '{who}, where were you?', 'what were you doing {who}?', '{who} you have been quiet. where were you?', '{who}?? where were you', 'what about you {who}', '{who} say something. where were you?'],
  whereall: ['where was everyone?', 'ok locations please', 'where?', 'who was near it?', 'so where is everyone', 'anyone see anything?', 'who was where?'],
  loc: ['I was in {room}', 'doing a task in {room}', '{room} the whole time', 'was in {room}', 'me? {room}', '{room} for me', 'I was over in {room}', 'just {room}, doing my thing', 'I had a task in {room}'],
  locw: ['I was in {room} with {with}', '{room}, {with} can back me up', '{with} and I were in {room}', 'in {room}, saw {with} there', '{room} with {with}', 'me and {with} were in {room}', 'ask {with}, we were in {room}'],
  locsorry: ['wait no, I meant {room}', 'sorry, {room}, not that other one', 'oops, {room}. I mix those up', 'I mean {room}', 'no wait. {room}'],
  lastsorry: ['wait no, it was {room} where I saw {who}', 'sorry, {who} was in {room}, not there', 'actually it was {room}. {who}, I mean', 'hang on, {room}, that is where {who} was'],
  last: ['I last saw {who} in {room}', '{who} was in {room} earlier', 'saw {who} alive in {room}', 'pretty sure {who} was in {room}', '{who}? {room} last time I looked'],
  lastw: ['last I saw, {who} was in {room} with {with}', '{with} was with {who} in {room}', '{who} and {with} were alone in {room} earlier'],
  lastt: ['I saw {who} in {room} about {ago} before the meeting', '{who} was still fine in {room} about {ago} before this', '{room}, {ago} before the meeting. that is the last I saw of {who}'],
  lastwt: ['I saw {who} with {with} in {room}, about {ago} before the meeting', '{who} and {with} were together in {room} about {ago} before this. where did you go, {with}?'],
  with: ['I was with somebody the whole time', 'someone was with me, they can back me up'],
  vouch_witht: ['{who} was with me for about {t}', '{who} is telling the truth, we were together for about {t}', 'I was with {who} for about {t}, nobody got broken', 'yeah I had {who} with me for {t}', 'no, {who} was beside me for {t}'],
  vouch: ['{who} is fine I think', "I don't think it's {who}", 'I trust {who}', 'not {who}', '{who} seems ok to me', 'leave {who} alone', 'I would not vote {who}'],
  vouch_with: ['{who} was with me', "can't be {who}, we were together", 'I was next to {who} the whole time', '{who} and I were together', '{who} was right beside me', 'yeah {who} was with me'],
  vouch_inspect: ['{who} passed inspection, saw the stamp light', '{who} is genuine, I watched the inspection'],
  vouch_task: ['saw the bar go up when {who} finished a task', '{who} did a real task in front of me'],
  sus: ['I have a bad feeling about {who}', '{who} seems off', 'my money is on {who}', '{who} is acting strange', 'leaning {who}', 'idk, {who} gives me the creeps', 'something is up with {who}', '{who} is way too quiet', 'not sure but {who}?', 'I keep coming back to {who}'],
  skip: ['skip, we know nothing', 'I say skip', 'not enough to go on, skipping', "let's not guess", 'skip this one', 'we have nothing. skip', 'I am not voting on nothing', 'skip and stay together'],
  vote: ['voting {who}', 'I am voting {who}', "let's send {who} back", '{who} it is', 'I am going {who}', 'ok, {who}', '{who} for me', 'has to be {who}'],
  deny: ['it is not me', 'nope, wrong toy', 'I did not do anything', 'you are making a mistake', 'why would I do that', 'what? no', 'it was not me, I promise', 'you are wasting a vote', 'me? come on', 'no no no', 'vote me and you will regret it'],
  agree: ['agreed', 'yeah same', 'makes sense', 'I buy that', 'that adds up', 'true', 'ok I can see that', 'fair', 'was thinking the same', 'hm, yes'],
  doubt: ["{who} that's not true, I saw you in {room}", 'hold on {who}, you were in {room}', '{who} said that but I saw them in {room}'],
  doubtx: ["I don't buy that, {who}", 'really, {who}?', '{who} that sounds made up', '{who}, no you were not', 'that is not what happened {who}', '{who} what? no'],
  why: ['why?', 'based on what?', 'any proof?', 'how do you know', 'says who?', 'what makes you say that'],
  whyw: ['why {who}?', 'what did {who} do?', 'proof on {who}?', 'why {who} though?', 'what have you got on {who}?'],
  own: ['it was me', 'ok, it was me', 'fine. I did it'],
  pile: ['someone in the pile did it in {room}: {them}', 'they were all stacked up in {room}, could be {them}', 'I saw it happen but not who. {them} were on top of each other', 'it was one of {them}, I could not tell which'],
  hi: ['ok what happened', 'who called this', 'hm', 'right, talk', 'oh no', 'again?', 'what now', 'ok who was it'],
};
/** Nobody at the table says the same line twice in a row. */
const used: string[] = [];
function fresh(bank: string[]): string { const free = bank.filter((l) => !used.includes(l)), l = pick(free.length ? free : bank); used.push(l); if (used.length > 70) used.shift(); return l; }
/** A slip of the thumbs. Never in a name or a room, so it stays readable. */
function typo(s: string, p: Persona): string {
  if (p.style === 'proper' || R() > 0.05 + (1 - p.sharp) * 0.13) return s; const w = s.split(' '), i = w.map((x, k) => (/^[a-z]{4,}$/.test(x) ? k : -1)).filter((k) => k >= 0); if (!i.length) return s;
  const k = pick(i), x = w[k], j = 1 + Math.floor(R() * (x.length - 2)); w[k] = R() < 0.6 ? x.slice(0, j) + x[j + 1] + x[j] + x.slice(j + 2) : R() < 0.5 ? x.slice(0, j) + x.slice(j + 1) : x.slice(0, j) + x[j] + x.slice(j); return w.join(' ');
}
/** Looking back at the last vote. */
export const AFTER = { wrong: ['my bad about {n}', 'sorry {n}, I really thought it was you', 'ok I was wrong about {n}', 'we threw out a real toy last time. careful'], told: ['I said it was not {n}', 'nobody listened to me about {n}'], right: ['told you it was {n}', 'nice, we got {n}', 'good call on {n}', 'one down'] };
/** A stretch of time the way people say it. */
const spell = (s: number) => s < 8 ? 'a few seconds' : s < 15 ? 'ten seconds' : s < 25 ? 'twenty seconds' : s < 45 ? 'half a minute' : s < 80 ? 'a minute' : 'two minutes';
/** The reason given along with a vote. */
export const BECAUSE: Record<string, string> = { kill: 'I saw it happen', vent: 'I saw the mouse hole', near: 'they were right by the body', victim: 'they were the last one with the victim and nobody can vouch for them', quiet: 'they never said where they were', lie: 'their story does not add up', fake: 'they only pretended to do a task', follow: 'they kept following me', pile: 'they were in the pile', told: 'going by what we heard' };
export function phrase(a: Act, p: Persona | null, nm: (id: string) => string): string {
  let key: string = a.a; const v: any = a;
  if (a.a === 'saw') key = a.what;
  if (a.a === 'found' && !a.who) key = 'foundx';
  if (a.a === 'where' && !a.who) key = 'whereall';
  if ((a.a === 'loc' || a.a === 'last') && a.with) key += 'w';
  if ((a.a === 'loc' || a.a === 'last') && a.sorry) key = a.a + 'sorry'; else if (a.a === 'last' && a.ago !== undefined) key += 't';
  if (a.a === 'vouch' && a.why) key = 'vouch_' + a.why + (a.why === 'with' && a.t ? 't' : '');
  if (a.a === 'doubt' && !a.room) key = 'doubtx';
  if (a.a === 'why' && a.who) key = 'whyw';
  let bank = LINES[key]; if (!bank) return '';
  if (v.room === undefined) { const f = bank.filter((l) => !l.includes('{room}')); if (f.length) bank = f; }
  let s = p ? typo(fresh(bank), p) : bank[0]; if (p && a.a === 'last' && a.hazy) s = pick(['I think ' + s, s + ', I think', s + '. not totally sure', 'not certain but ' + s]).replace(/^(I think|not certain but) (.)/, (_m, x, c) => x + ' ' + (s.startsWith('I ') || c === '{' ? c : c.toLowerCase())); if (a.a === 'vote' && a.for && BECAUSE[a.for]) s += ', ' + BECAUSE[a.for];
  if (a.a === 'pile') { const n = a.them.map(nm); s = s.replace('{them}', n.length > 1 ? n.slice(0, -1).join(', ') + (s.includes('were on top') ? ' and ' : ' or ') + n[n.length - 1] : n[0] || 'anyone'); }
  s = s.replace('{who}', v.who ? nm(v.who) : '').replaceAll('{with}', v.with ? nm(v.with) : '').replace((v.ago || 0) < 8 ? 'about {ago}' : '{ago}', spell(v.ago || 0)).replace('{t}', spell(v.t || 0)).replace('{room}', v.room || 'there');
  return p ? styled(s, p) : s[0].toUpperCase() + s.slice(1);
}
export function styled(s: string, p: Persona): string {
  switch (p.style) {
    case 'proper': s = s[0].toUpperCase() + s.slice(1); if (!/[.?!]$/.test(s)) s += '.'; break;
    case 'lower': s = s.toLowerCase().replace(/['.]/g, ''); break;
    case 'loud': s = s[0].toUpperCase() + s.slice(1) + (/[?!]$/.test(s) ? '' : pick(['!', '!', ''])); break;
    case 'slang': s = s.toLowerCase().replace(/\byou\b/g, 'u').replace(/\bi am\b/g, 'im').replace(/\byou are\b/g, 'ur').replace(/\bbecause\b/g, 'bc') + (s.includes('?') ? '' : pick(['', '', '', ' tbh', ' ngl'])); break;
    default: s = s[0].toUpperCase() + s.slice(1);
  }
  if (p.goofy > 0.75 && R() < 0.1) s += pick([' beep boop', ' (squeaks)', '. my springs hurt', ' oh dear oh dear', '. anyway']);
  return s;
}
export const REASON: Record<string, string[]> = {
  kill: ['I saw {who} do it'], vent: ['{who} came out of a mouse hole'], near: ['{who} was close to the body in {room}'], victim: ['{who} was the last one with the victim'],
  pile: ['{who} was in the pile when it happened, but so were others'],
  fake: ['{who} pretended to do a task in {room}'], quiet: ['{who} never answered when we asked'], lie: ['{who} lied about where they were'], follow: ['{who} kept shadowing me'], told: ['going by what the others said about {who}'], pushed: ['{who} pushed to send back a real toy'], none: ['honestly just a feeling about {who}'],
};

const LOBBY: [RegExp, string[]][] = [
  [/\b(hi|hello|hey|yo|sup)\b/i, ['hey {n}', 'hi {n}!', 'hello', 'oh hey {n}', 'hiya']],
  [/\b(start|go|ready|begin)\b/i, ['ready when you are', 'wound up and ready', 'go go go', "let's play", 'ready']],
  [/\b(gg|good game|wp)\b/i, ['gg', 'gg, that was close', 'good game', 'rematch?']],
  [/\bbots?\b/i, ['rude', 'I prefer "self-winding"', 'who are you calling a bot', 'I have feelings. springs, but feelings']],
  [/\?/, ['good question', 'no idea', 'maybe', 'ask the bear']],
];
export function lobbyReply(text: string, from: string): string | null { for (const [r, a] of LOBBY) if (r.test(text)) return pick(a).replace('{n}', from); return null; }
