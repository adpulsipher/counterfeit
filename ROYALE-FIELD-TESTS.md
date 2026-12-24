# Toy Royale field tests

The three fields use a suggested 345-second storm cycle. The original 13 maps keep their settings. I inspected the generated SVG plans and ran the simulation and geometry checks. No browser or phone was used.

| Map | Width | Floor area | Places | Chests | Longest distance to tall cover | World load |
|---|---:|---:|---:|---:|---:|---:|
| Backyard Campout | 147 | 8,265 | 10 | 30 | 11.0 | 82 ms |
| Snow Globe Valley | 144 | 9,924 | 10 | 29 | 11.8 outside the lake | 143 ms |
| Cardboard City | 144 | 8,428 | 12 | 33 | 8.4 | 67 ms |

Area uses the outdoor boundary less solid footprints. Cover is measured from each walkable half-unit cell. Chests are from one default loot roll.

## Match sample

Ten nine-bot matches per field. These are randomized runs. All 30 finished, with no stuck or out-of-bounds toys. Average length was 208 seconds. The weapon counts record what the winner held at the end, which can differ from the final elimination method.

| Map | Round range | Earliest final elimination | Winner's gun | Average ms per tick |
|---|---|---|---|---:|
| Backyard | 151–236 s | 50 s | Dart 6, cork 3, pop 1 | 0.037 |
| Snow Globe | 156–245 s | 47 s | Dart 6, pop 2, cork 2 | 0.077 |
| Cardboard | 216–298 s | 57 s | Cork 4, pop 4, dart 2 | 0.069 |

Landings count the initial drop only. Falls are final eliminations. Outdoor locations count toward the nearest named place. Visits count each toy once per place per match and require entering the actual area.

| Field | Place | Landings | Falls | Visits |
|---|---|---:|---:|---:|
| Backyard |Campfire|8|27|79|
| Backyard |Sand Keep|8|12|49|
| Backyard |Splash Pool|10|0|28|
| Backyard |Daisies|8|4|33|
| Backyard |Picnic|10|10|62|
| Backyard |Veg Patch|10|7|41|
| Backyard |Kennel|10|1|24|
| Backyard |Potting Shed|10|1|22|
| Backyard |Windmill|9|3|43|
| Backyard |Fireflies|8|15|55|
| Snow Globe |Ice Palace|10|13|56|
| Snow Globe |Lodge|9|9|46|
| Snow Globe |Polar Express|7|4|20|
| Snow Globe |Snowmen|10|7|41|
| Snow Globe |Bell Hill|9|8|45|
| Snow Globe |Toy Village|10|11|52|
| Snow Globe |Sled Run|9|10|50|
| Snow Globe |North Star|9|2|28|
| Snow Globe |Gondola|9|4|49|
| Snow Globe |Beacon|8|18|60|
| Cardboard |Box Castle|9|1|40|
| Cardboard |Tape Bowl|7|10|66|
| Cardboard |Crayon Lot|9|17|66|
| Cardboard |Robot Works|7|0|24|
| Cardboard |Post Office|7|0|15|
| Cardboard |Milk Street|9|1|18|
| Cardboard |Shipyard|7|8|36|
| Cardboard |Tumble Tower|8|12|65|
| Cardboard |Diner|8|0|37|
| Cardboard |Newsstand|8|5|45|
| Cardboard |Sky Plaza|6|19|83|
| Cardboard |Arcade|5|7|65|

## Regression checks

- Original 13-map baseline at `6944182` passed type and map checks. One game per map averaged 114 s (96–186), first elimination 36 s, worst game 0.17 ms/tick. Final rerun averaged 120 s (96–155), first elimination 38 s, worst game 0.10 ms/tick. Neither sample had stuck or outside toys. An intermediate randomized run recorded one stuck observation on an original map. The original bot logic was left alone.
- Compared all 13 navigation grids and 1,300 seeded routes with the original World implementation. All matched. The indexed visibility test agreed with the exhaustive test on 64,000 lines across 16 maps.
- A separate nine-game run with ten bots finished in 155–236 s with no stuck or outside toys. The slowest game averaged 0.06 ms/tick.
- TypeScript, map checks, Royale networking, both 60-second fuzz checks and the release build passed. Vite warned about the main bundle size.
- Unculled high-quality scenery totals ranged from 59,950 to 133,370 triangles in 32–37 batches. Low quality used 24,534–31,478 triangles. These figures exclude other passes, toys, loot and UI. Full-frame draw calls, lighting and phone performance remain unverified.

Regenerate the SVGs in `shots/` with `npx tsx tools/mapcheck.ts`. Repeat the sample with `npx tsx tools/royale.ts 10 9 'backyard,snowglobe,cardboard'`.
