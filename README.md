# নদীর রাজা (Nodir Raja)

বাংলাদেশের আসল নদীপথে সদরঘাটের লঞ্চ চালানোর 3D ব্রাউজার গেম। Three.js + TypeScript + Vite.

```bash
npm install
npm run dev       # খেলুন: http://localhost:5173
npm run build     # dist/ ফোল্ডার যেকোনো স্ট্যাটিক হোস্টে দেওয়া যায়
```

## মানচিত্র
নদী, চর, গাছপালা ও শহর ১:১ মাপে স্যাটেলাইট ডেটা থেকে নেওয়া; নৌপথ সেই পানির ওপর হিসাব করা; সেতু জরিপ করা অবস্থানে।

- নদী ও চর: ডিসেম্বর ২০২৬-এর স্যাটেলাইট ছবি থেকে। Contains modified Copernicus Sentinel data (2026)
- গাছপালা ও জমি: © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021), CC BY 4.0
- সেতু: © OpenStreetMap contributors (ODbL), Overture Maps Foundation (release 2026-12-16.0)
- হাতে করা সংশোধন (`tools/cover.py`): সদরঘাটে নোঙর করা লঞ্চ ও নদীর ওপরের সেতু ডেটায় "দালান" হিসেবে ছিল, সেগুলো পানি করা হয়েছে।
- ঘাটের অবস্থান আনুমানিক এবং নিকটতম পাড়ে বসানো। নদীর গভীরতার ডেটা নেই, তাই ডুবোচর নেই।

- ঘাটের আশপাশের দালান (`public/geo/t/`): OpenStreetMap contributors, Google Open Buildings, Microsoft (Overture Maps হয়ে)। জায়গা ও আকার আসল; যেগুলোর তলার সংখ্যা ডেটায় নেই সেখানে উচ্চতা আন্দাজ।
- টার্মিনালের চেহারা (`src/props.ts`, `terminal`) সংবাদ ও সরকারি পাতার বর্ণনা ধরে আঁকা, মাপা নকশা নয়। মনপুরায় দালানের ডেটা নেই।

ডেটা আবার বানাতে একটি আলাদা কাজের ফোল্ডারে ক্রমানুসারে চালান: `tools/cover.py`, `tools/bridges.py 0 2`, `tools/bridges.py 1 2`, `tools/route.py`, `tools/pack.py . <repo>/public/geo`
ঘাটের দালানের জন্য: `tools/ghats.py`, তারপর `tools/ghatpack.py`।

(প্রয়োজন: `pip install rasterio numpy pillow scipy scikit-image pyarrow shapely`)

## লঞ্চ
`src/data.ts`-এ নাম ও রুট। `src: 'news'` মানে সংবাদে ওই রুটে নাম পাওয়া গেছে, `'known'` মানে প্রচলিত নাম, আলাদা করে যাচাই হয়নি, `'photo'` মানে খেলোয়াড়ের দেওয়া ছবিতে দেখা নাম। রং, মাপ, গতি ও দাম গেমের জন্য ধরা।

চেহারা `src/ship.ts` (গোল খোলা সামনের ডেক, রঙিন নামের পাটি, গোল কোণের জানালা), আর গায়ে লেগে থাকা ফেনা ও প্রপেলারের ঘূর্ণি `src/surf.ts`।

## খেলার ব্যবস্থা
- ক্যামেরা ৯টি (বাইরে, মাস্টার কেবিন, যাত্রী ডেক, ছাদ, ড্রোন, এভাটার ইত্যাদি)। ভেতরের ভিউতে লঞ্চ অটো চলে। `src/main.ts`, `src/walk.ts`, `src/pip.ts`
- যাত্রী ও কর্মী: `src/people.ts`। ধাক্কা: `src/collide.ts`। পর্দার নির্দেশনা: `src/nav.ts`
- দিন-রাত: `src/clock.ts`। দিনের দৈর্ঘ্য সেটিংস থেকে বদলানো যায়, অথবা বাংলাদেশের আসল ঘড়ি।

প্রথম ২০টি ফিচারের নকশা: `docs/features/index.html`, পরের ২০টি আর গ্রাফিক্সের ১০টি উন্নতি: `docs/features2/index.html`

## The twenty features

| Feature | Where |
| --- | --- |
| Tide, current, forecast and warning signals | `src/tide.ts` |
| Channel buoys | `src/aids.ts` |
| Echo sounder, walkie-talkie, replay view, photo mode, tilt steering, online play | `src/main.ts` |
| Engine room | `src/engine.ts` |
| Crew, licences, fares, canteen, logbook, medals, passenger remarks, Eid season | `src/career.ts` |
| Their screens, paint shop, owner's page, friends' room | `src/office.ts` |
| Replay buffer | `src/replay.ts` |
| Live room, weekly table, saving pictures | `src/net.ts` |

## The second twenty, and the picture

| Feature | Where |
| --- | --- |
| Trawler passengers, nets, speed zones and police, man overboard, decision cards, stories, dolphins, comfort, rope throwing | `src/voyage.ts` |
| Cargo, daily tasks, loan and insurance, chartered fleet, ghat building | `src/company.ts` |
| Music and spoken announcements | `src/music.ts` |
| Slalom, patient, mail, ghost time trial, timetable, lesson | `src/main.ts` |
| Bloom, sun shafts, drops on the lens, colour (quality tiers 2 and 3 only) | `src/post.ts` |
| Fireflies | `src/fireflies.ts` |
| Clouds, moon, dawn mist | `src/env.ts` |
| Shallows, glints, rain rings, wet mud | `src/ground.ts` |

Depth, tide height and current are estimates made for the game, not survey data. **Do not navigate by them.**

**Owner's page.** `public/owners.json` is empty on purpose: no departure times or booking numbers have been confirmed. Add what an owner supplies, keyed by the ids in `src/data.ts`:

```json
{ "eagle4": { "depart": "…", "phone": "…", "web": "https://…", "note": "…" } }
```

**Playing online.** On claude.ai the page uses that site's shared store and live room. Hosted elsewhere, two tabs of one browser can play together, but distant players and the weekly table need a server of your own behind `src/net.ts`.

**Photographs looked at for the ghats** (none are included): Barishal terminal by "Lonely Explorer" (CC BY-SA 4.0) and Patuakhali launch ghat by Shahriar Islam Alvi (public domain), both on Wikimedia Commons.

## Shipyard, new vessels, wireless and hybrid speed

- **Shipyard** (`src/yard.ts`): the launch floats in midstream and is turned by dragging. Tabs: launches (new, own, used), upgrades, paint, repair, build your own. Eight parts with five steps each; `fit()` in `src/ship.ts` draws every step. `Own.wear` (0-100) grows with distance and knocks, shows as rust and is scraped off in dock. Test drives are free and last two minutes.
- **Forms** (`Model.form`, `Model.look`): five looks of the double-decked launch, a small launch, a paddle steamer, a catamaran and a sand carrier. Sizes, prices and looks are game values, not surveys of the real vessels.
- **Wireless** (`src/hail.ts`): eight ready messages and free text. Other vessels answer and act (change side, slow down, go ahead). Text from friends online is escaped and cut to 70 characters.
- **Hybrid high speed**: x2, x4 and x8 with the player steering. With the wheel let go the helmsman keeps the channel; `pace()` in `src/main.ts` slows the clock near vessels, banks and bridge piers.
- **Berth mark**: `berthMark()` in `src/props.ts` outlines the slot the game keeps for the player. It is not a real pontoon number.
- **Rangabali and Kalapara**: ghat positions come from the "Korolia Launch Terminal" and Kalapara launch ghat entries in Overture Maps. `tools/route.py` sends the Kalapara launch by Koralia, as the real service is advertised.

## Berthing by hand, working boats, bridges, engine sound

- **Berthing**: no dock button. `approach()` in `src/main.ts` tells the player the way in; inside the marked slot the anchor appears (`moor()` in `src/ui.ts`). Then: anchor, ropes, gangway, passengers (`mooring()`).
- **Other vessels** (`src/traffic.ts`): position is the truth and only the helm changes it (`aim()`, `steer()`). Never shift `off` or `s` to move a vessel aside; set `want` or `sx` and let her steer.
- **Ferries and fishermen** (`src/craft.ts`): ferry boats cross near the ghats; fishermen cast, haul and mend. Limbs move in the vertex shader.
- **Bridges** (`src/span.ts`): traffic, train and walkers also run in the vertex shader, so they cost the game loop nothing.
- **Engine sound** (`src/voice.ts`): synthesised, no recordings. The owner chose voice 6 (`fast`), horn 1 (`deep`) and half strength; the choice is the line of constants at the top of `src/audio.ts`.
- **Sound lab** (`src/voice.ts`, `lab/`): six engine voices and three horns to choose from. `lab/page.html` is the listening page (put the esbuild bundle of `src/voice.ts` in place of `/*VOICE*/`); `node lab/measure.cjs DIR` checks loudness and that nothing flutters at 3 to 18 Hz. The horn lowers the engine, water and rain while it sounds.

## The thirty features

- **Map**: coarse tiles in `public/geo`, finer banks near the routes in `public/geo/f`. Small ghats in `src/halt.ts` and `src/places.ts`, zoomable chart in `src/chart.ts`, seasons in `src/season.ts` (by month, or from Settings).
- **Ferry** (`src/ferry.ts`): four real crossings, loading plan with list and trim, vehicles that drive off over the ramp. Weights and tolls are game figures.
- **Local service** (`src/local.ts`), return trips (`goHome` in `src/main.ts`), career story (`src/story.ts`, invented characters).
- **Bridge**: compass card, rudder bar, drift arrow and radar in `src/bridge.ts`. Wind and stream also push her while berthing. Storms build up in `weather()`; breakdown and tow in `breakdown()` and `towing()`.
- **Ghat life**: porters, hawkers, rickshaws in `src/bustle.ts`; announcements, crowd, birds and a soft wordless call to prayer in `src/ambience.ts`, all synthesised.
- **Replay** with six cameras (`SHOTS`), and cruising together for up to seven (`cruise()`).

## Sea, collisions and the telegraph

- **Waves** (`SWELL`/`SEA` in `src/env.ts`, and the same sum in `wave()`): one surface shared by the water, the foam, the wakes and every hull. Height = weather × width of the river × `rough()` of that river (`src/data.ts`) × season (`src/season.ts`). These are game figures, not measurements.
- **Motion**: the launch answers the waves under her bow, stern and sides as a spring (`ride` in `src/main.ts`), so a big sea rolls her more.
- **Collisions** are always on, also with the helmsman at speed. A hard blow locks the two ships together (`lockUp`); going astern frees them. Traffic is never removed within 1.5 km of the player.
- **Telegraph**: a lever to drag; the gong rings the order and the engine room answers a second later.
- **Radar** (`Ppi` in `src/bridge.ts`) shows only things that exist in the scene, painted as the beam passes; land hides what lies behind it. There is no random clutter.

## The kilometre behind each ghat

`src/town.ts` builds what stands within a kilometre of the nearest ghat from `public/geo/t/<ghat>.json`: about 77,000 footprints in all, roads, ponds, markets, schools, mosques, temples, hospitals, tanks and masts. The "বাজার" button on the dock screen walks from the ghat into the bazaar.

- Surveyed: where buildings, roads and ponds are and their size, and where the listed public places are, with their names. Maps of small places are incomplete, and a listed point can be wrong. Monpura has nothing mapped near its ghat, so only a path is drawn.
- Estimated or ours: most floor counts, which houses are shops, the shop signs (general trades, no real businesses), all facades. A house the survey puts on a road is moved back by up to 6 m. A house between two ghats belongs to the nearer one. Large towns are capped at 3300 buildings a ghat.
- Made with `tools/town.py` (fetch) and `tools/townpack.py` (pack).
- Data: © OpenStreetMap contributors (ODbL), Google Open Buildings (CC BY 4.0), Microsoft building footprints (ODbL), through Overture Maps Foundation.

## Inside the launch

- `src/helm.ts` fits out the master's bridge: a wheel you can take hold of where it stands, telegraph, radar, chart plotter, compass, rudder angle, speed, rpm and depth, all showing live values. It is drawn only while someone stands in it, and the roof ahead of the glass (`ship.veil`) is then left out, so the view is straight ahead. Swipe to look round; the button under the title gives the wheel to the autopilot or takes it back, and turning the wheel takes it back too.
- `src/deck.ts` fits out the passenger decks (tea stall, mats, life jackets, fans, benches, notices) and `settle()` makes sure nobody is set down inside anybody else.
- `dodge()` and `part()` in `src/walk.ts` are how people walk: the avatar and the strollers see a metre and a half ahead, take the smallest turn that is clear, turn a shoulder where it is tight, and stop when there is no way; those standing step aside for the avatar (`makeWay()` in `src/main.ts`).

## Finding the way back

`src/pilot.ts` is what the helmsman uses when he is given the wheel away from the route: a shortest-path search over the loaded water map (35 m cells, up to 6.5 km each way, dearer close to a bank) to the point of the route that leaves the least left to sail. If no water joins the two he hands the wheel back and says so. If she is aground he backs her off first. Dry land stops a keel for everybody (`hard` in `sim()`). That holds while she is still leaving her berth too, and the casting-off stage ends as soon as she is clear of it in any direction. If she is ever on dry land all the same, she is put back where she last floated (`afloat`). High speed by hand (up to ×16) has no helper at all: no steering, slowing or braking.

## Heavy weather

`src/env.ts` holds the sea: `WX` has the wave height of each weather (`gale` is wind and waves without rain), `YEAR.swell` in `src/season.ts` multiplies it by season, the river's own roughness and width scale it, and it dies down in the lee of a ghat. `swell()` in the shader, `vS` in `src/ground.ts` and `wave()` must stay the same formula. `forecast()` in `src/tide.ts` decides how often it blows: about a quarter of the time in winter, a third in spring, half in the rains. `fx.slam()` is the bow meeting a sea, `fx.side()` one bursting along her side. All figures are game values.

## Ghats and liveries

`src/setting.ts` gives every terminal its own landing stage (`LOOK`: hull, roof, posts, covered or stayed gangway, bills, pontoon house) and its own surroundings (`SET`: shops, bazaar, sandbags, concrete blocks, rain trees, palms, hyacinth, dinghies, barges, mosque, mast). They were modelled by hand after looking at the places on Google Maps in January 2027; no image or map data is copied, sizes and the exact position of each shop are estimates. Ghats without an entry share one of five village settings. Surroundings are built a frame after the ghat and hidden when far away. `src/ship.ts` paints the main-deck plating of each launch look (waves, turquoise band, lozenges); these patterns are inspired by real launches, not exact copies of each named vessel.

Koralia (`koralia()`), Banaripara and Bhandaria follow visitors' photographs found under their Bengali names: Koralia has a single raked pontoon with a tin shed, so only one launch lies there.
