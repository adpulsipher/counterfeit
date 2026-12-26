# Counterfeit

A toybox-at-night game of tasks, sabotage and suspicion for 2 to 10 players. Everyone is a wind-up toy, and someone is a fake. Play as a rag-doll captain, a deep-sea diver, a tin robot, a plush fox or a vinyl dragon, or save up for one of the legendary toys. It runs in the browser on computers and phones.

**Play it: https://adpulsipher.github.io/counterfeit/**

## Play

- **Online:** open the site, choose *Host a game*, then *Online*, and share the code or link.
- **Same Wi-Fi, no internet:** run the LAN launcher on one computer. Everyone else opens the address it shows. Download it from *Host a game*, then *How that works*.
- **Phones only, no internet:** open the site once while online and add it to the home screen. Later, host with *No internet* and scan each other's QR codes.
- **Alone:** *Practise with bots*. They remember who they saw where, compare it with what people claim, and vote on it. They can be wrong. No two of them are ever the same toy. When everyone else is a bot, *Play as* in the lobby lets you choose your side.

## Community factory and workshop

Select **Factory** on the main menu. Walk with WASD, arrow keys or a tap. A finished match contributes 5 parts, a win contributes 8, and three well-timed gear stamps add 1. The Gear foundry, Clock tower and Star hangar open at 30, 100 and 250 parts. Each unlock starts an hour of double contributions. Every additional 250 parts triggers another event.

**Workshop** saves up to 40 designs in this browser. Drag the toy to spin it. Paint an 8×8 badge and face, choose a walk and idle animation, then equip it. **Showroom** accepts one permanent submission per anonymous browser identity each week. Each maker can change their vote until Monday at 00:00 UTC. Everyone can equip previous winners.

Vite development and preview servers and both LAN launchers serve `POST /factory/v1`. Players on one host share its journal. Both keep the journal in the `.counterfeit` folder in your user folder. Set `TOY_FACTORY_DIR` to override the directory. Use a single server process per journal. A static site alone has local progress and queued contributions. Shared progress and voting need a persistent server on the same origin.

The host stores timestamps, anonymous IDs, action IDs, match contributions, published designs and votes. Live factory positions expire after seven seconds. This setup is for trusted groups. Scores come from clients and browser identities can be reset. Public competitions would need server-verified rewards, abuse controls and moderation.

Run `node --import tsx --test tools/factorytest.mjs` to check the journal and design format.

## What's in it

- Thirteen maps for every mode, each with its own trick: The Playroom (a train you can ride), The Toy Workshop (conveyors and a turning hub), The Attic (pools of moonlight), Pirate Ship (rolling deck, tides and cannons), Space Station (airlocks and a spinning tunnel), Dinosaur Island (roaming dinosaurs and a volcano), Toy City (traffic, buses and rooftop lifts), Haunted Dollhouse (furniture that moves, mirrors, flickering lights), Candy Factory (belts, a chocolate river, a mixer), Water Park (slides, waves and a lazy river), Arcade World (cabinets that link up), Giant Supermarket (carts, shelves to climb, boxes to hide in), Wild West Town (a train, saloon doors and mine carts).
- Three big open maps just for Toy Royale: Backyard Campout (a lawn split by a stream), Snow Globe Valley (long shots across a frozen lake) and Cardboard City (close fights between box buildings). Every place has a building to fight inside, with rooms, doorways and windows you can shoot through.
- Ammo crates all over every Toy Royale map. Walk up to one and it fills the guns you carry, then fills itself again after 30 seconds.
- Bots play like people. Some steer with keys and some with a thumb, each takes their own route, and they stop to check the map or change their mind. They miss things while busy at a task, mix up rooms and correct themselves, slip away from anyone they do not trust, stick with friends, and remember who broke them last round.
- In chase modes toys hide in corners and hold still, and hunters can walk right past somebody who is not moving.
- Bots need a reason to vote somebody out. They say how long ago they saw something, back up whoever they were with, and wait for the accused to answer. Type "I was with Biscuit" and Biscuit will confirm it, or call it a lie.
- Smoke grenades in Prop Hunt: hunters close by cannot see for 2 seconds while you run, then you stay frozen as your shape for 10.
- Ten modes: Classic, Hide and seek, Recall, Infection, Prop hunt, Toy royale, Hot potato, Double trouble, Midnight, Boss battle.
- The game settings follow the mode: giants and their strength in Boss battle, storm, loot and health in Toy royale, 2 to 4 crews in Double trouble, battery life in Midnight, fuse length in Hot potato and so on. Each mode remembers its own.
- On phones, play sideways for the best view. Android has a full screen button that turns the screen for you; on an iPhone, turn the phone and add the game to the home screen to hide the browser bars.
- Bots only blame someone for a break they could really tell apart. In a pile of toys, everyone in it looks guilty.
- Toy Royale is a full battle royale: umbrella drop, chests, five toy guns in five rarities, ammo, armour, repair kits, block walls, a dodge, special deliveries, a moving storm and one second chance. Close up you can still break a toy; armour takes the first break.
- A lobby to play in: kick the ball at the goals, dance, and wake up the toys around the rug.
- A toy shop you walk around, a bedroom to decorate, eight dances, seven takedowns, eleven auras and pals with moods.
- Levels, daily and weekly challenges, badges, toy mastery, mystery boxes without repeats, and four seasons a year with their own toys.
- A replay of every round, showing where everyone went and who caught whom.
- Top-down or first-person view. The host can force either one.
- Every room has its own colour, floor and symbol. The room you are in is always on screen, and meetings remind you where you have been.
- **Type to the bots in your own words.** Words they know are underlined as you type, small typos still count, and Tab fills in the first suggestion. *Word list* in a meeting shows everything they understand.
- 17 minigames, plus sabotages, mouse holes, doors, security cameras, emergency meetings, chat and proximity voice.
- Buttons earned every game, and a wardrobe to spend them in. The smallest payout for a finished game covers a common item.

## Host your own copy

Fork the repository and run `npm install`, then `npm run site`. In *Settings > Pages*, set the source to the `gh-pages` branch. Run `npm run site` again whenever you want to update the site. It needs Windows, because it also builds the Windows launcher.

The Factory on a website is private to each browser until you connect the free Cloudflare service in [cloud](cloud/README.md). Without it, everything else works the same.

## Work on it

```
npm install
npm run dev
```

`npm run build` type-checks, builds to `dist`, adds the offline cache and packs the LAN launchers. The Windows launcher only builds on Windows.

| Path | What it is |
| --- | --- |
| `src/sim` | The rules and the bots. Runs in the host's browser. |
| `src/maps`, `src/core` | Map layouts, collision, line of sight, path finding |
| `src/render` | Three.js scene, toys, props, lighting |
| `src/client`, `src/ui`, `src/tasks` | Controls, screens, minigames |
| `src/net` | Online (PeerJS), LAN, QR pairing, voice |
| `lan` | The LAN launchers |
| `tools` | Checks: `mapcheck.ts`, `modes.ts`, `settings.ts`, `killer.ts`, `fuzz.ts`, `monkey.mjs`, `net.mjs`, `looks.mjs` and others |

To rename the game, change `GAME_NAME` in `src/config.ts`, the title in `index.html` and the names in `public/manifest.webmanifest`.

## Good to know

- Online play connects browsers directly. A public PeerJS server introduces them, and Google and Cloudflare STUN servers help them find each other. Players in a lobby can therefore see each other's IP address. Very strict networks may block it.
- The host's browser runs the game, so the lobby closes if the host leaves.
- Browsers only allow the microphone on secure pages, so voice works on the website but not for guests on the LAN launcher.
- Progress is saved in the browser. *Settings* has a code to move it to another device.
- It is built for Chrome and Edge 88, Safari and iOS 15, and Firefox 90 or later. The browser needs WebGL 2.
- Toy models live in `src/assets/toys`: `all.bin` loads first with every toy at game size, and each toy has its own close-up file that is fetched when it is needed. `tools/bake/bake.ts` writes them.
