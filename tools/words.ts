// Does the word engine take the right meaning from what people type? npx tsx tools/words.ts
import { lexicon, understand, offers, echo, read } from '../src/sim/words'; import { MAPS } from '../src/maps';
const P = [['me', 'Alex', 0, 'fox'], ['b', 'Biscuit', 1, 'sol'], ['o', 'Olive', 2, 'luna'], ['p', 'Pogo', 3, 'robot'], ['n', 'Noodle', 4, 'diver'], ['z', 'Ziggy', 5, 'dragon'], ['c', 'Captain', 9, 'kappa']].map(([id, name, color, toy]: any) => ({ id, name, color, toy })), L = lexicon(P, 'me', MAPS.workshop, ['p'], 'z'), nm = (i: string) => P.find((p) => p.id === i)!.name;
const s = (a: any) => { const { a: k, who, what, room, with: w, why } = a; return [k, what, why, who && nm(who), room, w && '+' + nm(w)].filter(Boolean).join(' '); };
const T: [string, string][] = `biscuit killed|saw kill Biscuit
biscuit kiled in the kiln|saw kill Biscuit Kiln Room
i saw biscuit kill pogo in kiln|saw kill Biscuit Kiln Room
pogo was killed by biscuit|saw kill Biscuit
pogo is dead in paint shop|found Pogo Paint Shop
pogo got killed|found Pogo
biscut vented|saw vent Biscuit
bisciut vnted in boiler|saw vent Biscuit Boiler Closet
noodle jumped in a hole|saw vent Noodle
olive is sus|sus Olive
olive sussy|sus Olive
olive is sooo susssss|sus Olive
OLIVE IS SO SUSPICOUS|sus Olive
olive is the imposter|sus Olive
i think its olive|sus Olive
its olive|sus Olive
olive|sus Olive
olive?|where Olive
i think olive killed him|sus Olive
i dont trust olive|sus Olive
i trust olive|vouch Olive
olive isnt sus|vouch Olive
olive is not the impostor|vouch Olive
not olive|vouch Olive
i dont think its olive|vouch Olive
olive didn't kill anyone|vouch Olive
olive is safe|vouch Olive
hard clear on noodle|vouch Noodle
noodle was with me|vouch with Noodle
i was with noodle in assembly|loc Assembly +Noodle;vouch with Noodle
me and noodle were in assembly|loc Assembly +Noodle
noodle and i were in assembly together|loc Assembly +Noodle;vouch with Noodle
noodle and olive were in wood shop|last Noodle Wood Shop +Olive
noodle wasnt with me|doubt Noodle
i was in kiln|loc Kiln Room
kiln|loc Kiln Room
im in the paintshop|loc Paint Shop
i was in the hall by kiln|loc the hall by Kiln Room
i was on cams|loc Toymaker's Office
i was doing tasks in quality control|loc Quality Control
where were you biscuit|where Biscuit
biscuit, where were you?|where Biscuit
wheres biscuit|where Biscuit
where was everyone|where
where?|where
why?|why
why olive|why Olive
proof?|why
who is it|why
who was near the body?|where
vote biscuit|sus Biscuit;vote Biscuit
lets vote out biscuit|sus Biscuit;vote Biscuit
dont vote biscuit|vouch Biscuit
skip|skip
we should skip|skip
no one, skip|skip
i didnt do it|deny
it wasnt me|deny
not me|deny
im innocent|deny
it was me|own
i killed pogo|own
i did it|own
im not the imposter|deny
olive was near the body|saw near Olive
olive ran away from the kiln|saw near Olive Kiln Room
i saw olive leaving paint|saw near Olive Paint Shop
olive was faking tasks|saw fake Olive
olive faked in shipping|saw fake Olive Shipping
olive did a task|vouch task Olive
the bar went up when olive finished|vouch task Olive
olive passed inspection|vouch inspect Olive
olive scanned|vouch inspect Olive
olive was following me|saw follow Olive
ziggy is lying|doubt Ziggy
ziggy thats cap|doubt Ziggy
ziggy self reported|sus Ziggy
self report|sus Ziggy
i last saw biscuit in springs|last Biscuit Spring Testing
i saw biscuit in the wood shop|last Biscuit Wood Shop
biscuit was in quality|last Biscuit Quality Control
biscuit killed pogo and vented|saw kill Biscuit;saw vent Biscuit
biscuit is sus because he vented|saw vent Biscuit
biscuit is weird, he was near the body|saw near Biscuit
i was in kiln and biscuit was in paint|loc Kiln Room;last Biscuit Paint Shop
i was in kiln, vote biscuit|loc Kiln Room;sus Biscuit;vote Biscuit
biscuit or olive|sus Biscuit;sus Olive
blue killed|saw kill Biscuit
the bunny vented|saw vent Olive
the phoenix is sus|sus Biscuit
sus red blue|sus Biscuit
agreed|agree
yeah i agree with olive|agree
yes|agree
nah|deny
body in kiln|found Kiln Room
found the body in the kiln room|found Kiln Room
hi everyone|hi
lol what a game|
ok so i was just walking there|agree
there is something under the chair|
will you come here please|
captain is sus|sus Captain
i was at assembly then i went to shipping|loc Assembly
did olive vent?|where Olive
olive murderd pogo|saw kill Olive
sus olive|sus Olive
kick ziggy|sus Ziggy;vote Ziggy
ziggy bad vibes|sus Ziggy
its between olive and noodle|sus Olive;sus Noodle
noodle was standing over the body|saw near Noodle
noodle is a crewmate|vouch Noodle
nooodle ventedd|saw vent Noodle
im with olive|vouch with Olive
i didnt see olive|where Olive
i watched olive do it|saw kill Olive
dont vote yet|skip
where were you, biscuit|where Biscuit
olive said she was in kiln, thats a lie|last Olive Kiln Room;doubt Olive
biscuit why are you so quiet|why Biscuit
maybe skip|skip
im not sure|
i dont know|
it could be ziggy|sus Ziggy
i have no idea|
pogo and biscuit were together in shipping|last Pogo Shipping +Biscuit
biscuit's sus|sus Biscuit
you guys are trolling|
how do you know its olive|why Olive`.split('\n').map((l) => l.split('|') as any);
T.push(['youre lying', 'doubt Ziggy'], ['no u r sus', 'sus Ziggy'], ['you did it', 'sus Ziggy'], ['i trust you', 'vouch Ziggy'], ['thank you', ''], ['why are you accusing me', 'why'], ['where were you', 'where']); let bad = 0; for (const [t, want] of T) { const got = understand(t, L, { to: 'z' }).map(s).join(';'); if (got !== want) { bad++; console.log('FAIL', JSON.stringify(t), '\n   want', want, '\n   got ', got, ' tokens', read(t, L).map((k) => k.label).join(' ')); } }
const O: [string, string][] = [['Biscuit ki', 'killed'], ['bis', 'Biscuit'], ['i was in the pa', 'Paint Shop'], ['olive ve', 'vented'], ['olive is su', 'sus'], ['olive mur', 'murdered'], ['wood', 'Wood Shop'], ['olive went down a mouse h', 'mouse hole'], ['trus', 'trust'], ['olive kile', 'killed'], ['whe', 'where'], ['skp', 'x']]; for (const [t, want] of O) { const o = offers(t, t.length, L); if ((o[0]?.form || 'x') !== want) { bad++; console.log('FAIL offer', t, 'want', want, 'got', o.map((q) => q.form + '=' + q.label).join(', ')); } }
const t0 = performance.now(); for (let i = 0; i < 300; i++) understand('biscut vnted in the klin rom and noodel saw him runing', L); const ms = (performance.now() - t0) / 300, t1 = performance.now(); for (let i = 0; i < 30; i++) lexicon(P, 'me', MAPS.workshop); console.log(bad ? bad + ' wrong of ' : 'all ok ', T.length + O.length, '| one message', ms.toFixed(2), 'ms, lexicon', ((performance.now() - t1) / 30).toFixed(1), 'ms |', echo(understand('i was with noodle in kiln, vote biscuit', L), nm)); process.exit(bad ? 1 : 0);
