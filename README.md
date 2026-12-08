# Pixel Plays

Two small games, each one place shown as an isometric pixel diorama: **Gully Cricket**, street cricket between the houses or in the park, and **Veranda Freekicks**, ten freekicks at a goal chalked on a wall. They share one renderer: plain JavaScript modules with their own software rasteriser, bundled by Vite, with no runtime dependencies. The scenes use no sprites or image assets. The only images are each game's favicon, touch icon and link preview, all made by scripts (`npm run art`).

Visual reference for the style: shawn.'s [Small plays](https://x.com/zzzzshawn/status/2111546123546661289); no assets or subjects were copied.

## Gully Cricket

Chase a target in 5 overs with 3 wickets and hit into the gaps between the fielders.

**Play: https://varun.ca/gully-cricket/**

Gully Cricket by [Varun](https://varun.ca), based on the original concept by [abhi](https://x.com/awwbhi2) and games by [AmirMushich](https://x.com/AmirMushich): [Pixel Plays on GitHub](https://github.com/amirmushichge/pixel-plays).

### Controls
- Aim with the arrow keys (two for a diagonal), Q W E A D Z X C, or the mouse. The dotted line from the batter shows where. With no direction held you hit straight past the bowler.
- Space, Enter or a click plays a grounded shot, along the ground. Hold Shift for an aerial shot, in the air: Shift+Space, Shift+Enter or Shift+click. Shift on its own does nothing.
- A grounded shot is safer: a clean one can't be caught on the full, and it scores at most 4. An aerial shot can go for 6 but is caught far more often.
- On a touch screen, tap around the batter to aim and swing at once; a tap plays grounded. The **aerial** button above the bottom bar arms the next ball for an aerial shot and resets after it. It shows only while you play by touch.
- **Controls** (top right; a "?" icon on a narrow phone) lists the keys, mouse and touch controls; **Rules** beside it explains scoring and how you get out, and the info icon after them opens About. **change team** goes back to the welcome screen; **sound on/off** mutes the music and effects.

### Welcome screen and difficulty
Before each match the welcome screen asks for your team (nine kits; the fielding side is drawn from the rest, in a kit unlike yours), a location and a difficulty of 1 to 5 stars. Play starts the match. All three choices are remembered in the browser, and the HUD shows the stars in play. Each level adds to the one before it:

| Stars | Name | What changes |
| --- | --- | --- |
| 1 | easy | The game as tuned: a target of 50 to 85, with the timing cue and the movement wedge shown. |
| 2 | steady | A higher target, 60 to 95. |
| 3 | tough | Fielders react quicker and run faster to catches, the bowler can catch a soft hit straight back at him (caught and bowled), and hitting across a ball that moved costs more and edges more often. |
| 4 | hard | As 3, with no timing cue: judge the swing yourself. |
| 5 | expert | As 4, with no movement wedge on the landing ring, and the ball moves 25% more off the pitch. |

All the values are in `src/game/difficulty.js`. The targets are the Compound's; the Park has its own, a few runs higher (see the Park below).

### Location
The welcome screen's **Location** group, between the teams and Difficulty, picks where you play: the **Compound** (the paved space between the houses, the game's original scene) or the **Park** (grass and trees inside railings, with the road beyond). Choosing one shows it behind the screen at once; closing the screen without Play puts back the one in play. A match and chill mode can each be played at either. The choice is remembered: a first visit starts in the Compound, and someone who last played chill mode before there was a choice keeps the park.

- The Rules popup shows the house rules of the location in play.
- In code, the location is `src/game/location.js`: `location()` is the one in play and `setLocation(id)` changes it (`'compound'` or `'park'`). It sets the scene (`'lane'` for the Compound, `'park'`) and nothing else. Each location carries chill mode's words for a ball there and, for a match, `fields`, `target` and `rules` (null for the Compound's: `constants.js`, `difficulty.js` and `fielding.js`; the Park's are in `src/game/scenes/park-match.js`). For scripted runs, `window.__cricket.setLocation(id)` plays on there and `location()` returns its id. The mode no longer chooses the scene.

#### A match in the Park
The same chase (5 overs, 3 wickets, the same five fielders and the bowler), with the Park's own house rules, field placings and targets:

- A railing or the gate is 4, after a bounce or on the full.
- Over a railing on the full, onto the road, is 6 (4 if it bounced or came off a tree first). Clean over the houses across the road is out, a lost ball, as over the wall is in the Compound. The ball plays on until it comes down short of the roofs (6) or clears them (out). Behind the batter there are no houses across the road, only low garden walls, so a ball over those lands in a front garden and is still 6.
- The open side has a rope, as far out as the Compound's chalk: past it is 4 after a bounce, 6 on the full. The rope is only there in a match (chill mode in the Park is unchanged).
- A tree trunk is in play: the ball comes back off it and can be fielded, but a ball that has touched a tree can't be caught.
- A ground shot is worth 4 at most.
- Two neighbours outside the right-hand railing, by the gate, cheer boundaries and wins.

The field placings are park versions of the Compound's four (ring, leg, off, deep): deeper on the lines a lofted hit takes towards the railings, with every spot inside the railings and the rope, clear of the tree trunks, and out of the batter's view. The fielding side still changes its field between overs.

The Park's targets are tuned by `npm run tune` (`scripts/tune-targets.js`): bots that know each placing's gaps and read the landing ring play whole matches headless in both locations, and the Park's ranges are set so each bot wins about as often there as in the Compound at every level. Three bots differ only in timing (sharp, average, loose). Bots don't use the timing cue, so 3 and 4 stars play the same for them. With 2,000 matches per cell (win %):

| Stars | Compound target | Park target | sharp: Compound / Park | average | loose |
| --- | --- | --- | --- | --- | --- |
| 1 | 50–85 | 53–88 | 66.8 / 67.6 | 37.1 / 37.0 | 19.5 / 17.2 |
| 2 | 60–95 | 62–97 | 51.1 / 51.9 | 20.7 / 21.8 | 6.7 / 7.0 |
| 3, 4 | 60–95 | 64–99 | 22.6 / 24.5 | 9.0 / 9.3 | 1.2 / 1.3 |
| 5 | 60–95 | 66–101 | 21.4 / 23.4 | 7.4 / 4.9 | 1.0 / 0.5 |

### Chill mode
**chill mode**, after the stars on the welcome screen, is endless batting against one bowler, with nothing to win or lose, at the location chosen. It is its own choice, not a sixth star, and it is remembered like the stars; picking a star level again goes back to a match.

- Only the bowler and the batter are on the field: no fielders and no watching kids (in the Compound the kids on the step are gone, and so is their place in the ball's way).
- Batting is as at 5 stars: no timing cue, no movement wedge, and 25% more movement off the pitch. The bowler alternates fast and spin every over of 6 balls, without end.
- There is no target, score, overs or wickets. The scoreboard shows only *chill mode*, beside the change team and sound buttons.
- A hit ball plays out against the location: off a house wall, a fence or a tree it comes back and plays on. Over the houses in the Compound, or over a fence onto the road in the Park, it is gone; it is never out for that. Nobody fetches it. It ends when it stops, leaves, or after 4 seconds, and the bowler starts the next ball with a new one.
- Bowled, or caught and bowled, shows the bricks going down or the catch and says *out*, then the next ball comes as usual. The session never ends or pauses for it, and there is no result screen.

The settings are `CHILL` in `src/game/mode.js`. For scripted runs, `window.__cricket.setMode('chill')` starts it at the location in play and `setMode('match')` goes back.

## Veranda Freekicks

The front veranda of a Delhi house in the 1990s: a light terrazzo floor, a goal chalked on the boundary wall with a square in each top corner (the top bins), the family's white house along one side, and a scooter and a child's tricycle left near the goal wall, and a bucket and a charpai by the house. Take ten freekicks at the goal, each from a new spot on the floor picked at random: some near and straight on, some further back or out wide. Score by how near a top corner each goes in, and more for bending it. Nothing shows where the ball will hit the wall: only a short arrow at the ball shows which way you are aiming.

**Play: https://varun.ca/veranda-freekicks/**

It is its own page, in `veranda-freekicks/` beside Gully Cricket's, and each game's About links to the other. Veranda Freekicks by [Varun](https://varun.ca), with the same credits as Gully Cricket.

### Controls
A kick is three presses of one button: aim, power, strike.
- **Play:** Space, Enter, a click or a tap on the start card.
- **Aim:** Left and Right (or A and D), or move the mouse, to turn the arrow on the floor at the ball. It points the way the kick sets off and stops a fifth of the way to the wall, so it never shows where the ball will land. Space, Enter or a click locks it. On a touch screen, tap the wall where you want it to go: that aims and locks at once.
- **Power:** press again as the bar fills. The white band reaches the goal, the yellow band the top bins, and the red top clears the wall.
- **Strike:** press again as the marker crosses the ball icon. The middle goes straight; the yellow sides bend it (struck on the right it bends left); the red edges shank it, low and wide.
- **Step back:** Escape or a right-click goes back a stage, before the kick.
- **Skip:** once the ball has hit something, a press moves on to the next kick.
- **Between kicks:** the taker walks to the next spot. A press hurries him.
- **Play again:** Space or Enter once the result card is up, or its button.

The power bar and strike icon sit in the canvas's bottom-right corner. For the first two kicks a line in the bottom-left corner says what to press, in the words of the input in use (`aim: ← → then space`, `power: click`, `strike: tap`, `skip: space`); on the first two walks it says `hurry: space` (or click, or tap). The **Controls**, **Rules** and About popups and the music work as Gully Cricket's do, and the game stops while one is open or the tab is hidden. **sound on/off** mutes the music and the effects.

### Scoring
- A goal scores 10 to 70, more the nearer a top corner it goes in. A ball in either top-bin square scores 70.
- A goal bent in scores up to 30 more, by how much it bent. A miss scores nothing, bent or not. So a kick is worth 100 at most, and a session 1000.
- Short, wide, over the bar, shanked, over the wall into the neighbours' yard, or off anything in the way (the scooter, the tricycle, the bucket, the charpai, the planter along the street, or the front wall, its gates, gateposts and canopy): all misses.
- The scooter and the tricycle stand near the goal wall, out to each side of the goal's middle: by the time a well-struck ball gets there it is high, so a kick with the power for a top bin clears them, straight or bent, from every spot. Only a low or under-hit kick from out wide on their side, at the near post, hits one. From near the middle every line at the goal is open all the way down to the ground, and from anywhere its middle and far half are. Bending it in is a bonus, never a must.

After each kick a callout under the veranda says what it did: `+70 top bins` (or just `+34` for a goal elsewhere) with `+21 bend` under it when it bent in; or `shanked`, `off the scooter` (or the bike, the bucket, the charpai, the planter, the front wall, the gate, the gatepost, the canopy), `over the wall` (with `gone to the neighbours` the first time), `short`, `over the bar` or `wide`. The scores in the top-left corner keep the total, the kick (`kick 4 of 10`) and the best.

After the tenth kick the result card shows the total out of 1000, a verdict for it (from "No goals. The wall wins this one." up to "Eight or more in. Time to chalk a smaller goal.") and the best. The best is kept in the browser (`localStorage`, key `veranda-freekicks.best`).

### How it works
- The physics is headless and runs in Node. `kick.js` works out a kick's whole flight at the moment of the strike from the three presses: a steady pace at the wall, gravity, a steady sideways push from the spin, and how it ends (`wall`, `obstacle`, `short`, `over` or `wide`). `ball.js` carries it on in fixed steps, off the wall, the floor and everything solid, until it rests or is out of sight. `score.js` and `session.js` count it; `session.js` also picks a session's ten spots at random in the kick area (`pickSpots`), from the seeded sequence, each at least 1.5 from the one before and 0.9 from every earlier one.
- `geometry.js` is the layout in world units: the wall, the goal and bins, the kick area (`KICK_AREA`, the patch of floor the spots are picked in), the obstacles and the gate wall. The scene draws from it and the physics checks against it, so the two cannot disagree.
- The page draws a frame with `draw.js` over the veranda that `scene.js` bakes once, and shows the scores, callout and cards as page text (`hud.js`) around the canvas. Sounds are made with Web Audio (`sound.js`), with no files; the music is Gully Cricket's track.

### Test controls
`window.__freekicks` drives the game from a script or the console:
- `freeze(on = true)` stops the frame loop moving the clock; `step(dt)`, `advance(dt)` (in 60 fps steps) and `until(want, max = 10)` move it by hand. `want` is a phase (`'runup'`, `'flight'`, `'loose'`, `'done'`), `'strike'` or `'hit'`, or a function `(F, clock) => bool`.
- `seed(n)` restarts the seeded sequence; `random()` draws from it. A session's spots come from it, so `seed(n)` before `newSession()` plays the same spots every time.
- `kick({ spot, aim, power, strike })` starts a kick now, without the presses, and returns how it ends. `spot` is `{ x, y }` on the floor (left out, it is where the taker waits). `resetKick()` clears the ball and the marks.
- The player's turn: `aim(y)`, `press()` (returns `'play'`, `'aim'`, `'power'`, `'strike'`, `'skip'`, `'hurry'` or null), `back()`, `spot({ x, y })` (a spot inside the kick area, aim stage only) and `stage()`.
- The session: `newSession()`, and `session()` for its stage, kick number, total, best, callout, kicks and spots.
- `state()` says where the kick and the ball are; `F` is the game state itself.

To play a kick the way the player does, with `const f = window.__freekicks`: `f.freeze(); f.newSession(); f.until(() => f.stage().stage === 'aim'); f.aim(1.5); f.press(); f.advance(.33); f.press(); f.advance(.26); f.press(); f.until('hit')`. The meters run on the game clock, so the advances set the power and the strike; the run-up starts once the taker stands still.

## Run
Requires [Node.js](https://nodejs.org/) 20.19+ or 22.12+.

```bash
npm install
npm run dev              # both games, with reload on save: Gully Cricket at /, Veranda Freekicks at /veranda-freekicks/
npm run build            # bundle both pages into dist/, with relative paths
npm run preview          # serve dist/ as it will be deployed
npm test                 # Veranda Freekicks' headless tests (node --test, test/freekicks/)
npm run storybook        # parts of both games in Storybook, at http://localhost:6006/
npm run build-storybook  # a static Storybook in storybook-static/
npm run tune             # bots play whole matches in both locations: the win-rate table behind the Park's targets
```

Netlify runs `npm run build` and serves `dist/` at https://play-gully-cricket.netlify.app/ (see `netlify.toml`). Old `/cricket/` links redirect to `/`. varun.ca serves the same deploy at https://varun.ca/gully-cricket/, which is the canonical address: the build uses relative asset paths (`vite build --base=./`), so it works at the root and under that prefix alike, and the canonical link and sharing tags in `index.html` point at varun.ca.

The build has two pages (`vite.config.js` lists both): `dist/index.html`, Gully Cricket, and `dist/veranda-freekicks/index.html`, Veranda Freekicks. Everything Veranda Freekicks' page loads is inside `dist/veranda-freekicks/`, referenced relatively, so the folder also works served on its own: a plugin in `vite.config.js` moves its script into `dist/veranda-freekicks/assets/`, copies there the chunk of common code it shares with Gully Cricket (Gully Cricket keeps its copy in `dist/assets/`), and copies `cricket.mp3` beside the page. Its favicon, touch icon and link preview are its own, in `public/veranda-freekicks/`, which the build copies into that folder too. Each page adds its own missing trailing slash.

So the same deploy serves Veranda Freekicks at https://play-gully-cricket.netlify.app/veranda-freekicks/ (and on deploy previews), and varun.ca serves it at https://varun.ca/veranda-freekicks/, its canonical address, which takes a pass-through rule in varun.ca's own `netlify.toml` like the one for `/gully-cricket/` (to this deploy's `/veranda-freekicks/`); this repository needs no Netlify rule for it. It still works under `/gully-cricket/veranda-freekicks/` too. Its canonical link, `og:url` and the preview's address are `https://varun.ca/veranda-freekicks/` (and `og.png` there). On varun.ca each About popup links to the other game by its varun.ca address (`https://varun.ca/veranda-freekicks/`, `https://varun.ca/gully-cricket/`), using the host check in `src/analytics.js`; anywhere else the links are relative (`./veranda-freekicks/` one way, `../` the other), so they work on localhost, the netlify.app address and deploy previews.

## Files
- `index.html` is Gully Cricket's page: the canvas, the HUD and the team picker's markup and styles. It loads `src/main.js`.
- `veranda-freekicks/index.html` is Veranda Freekicks' page: the canvas, the scores and the styles for the callout and the cards. It loads `src/freekicks/main.js`, and takes its own favicon, touch icon and music from its folder.
- `vite.config.js` builds the two pages together, then makes `dist/veranda-freekicks/` self-contained.
- `src/main.js` mounts the page chrome (`src/page.js`, using `src/shell.js`: the Controls, Rules and About popups and the music), starts the game, then loads analytics. Both games use `src/shell.js`, each with its own Controls, Rules and About.
- `src/random.js` is the seeded mulberry32 sequence both games use, each through its own `rng` module.
- `src/analytics.js` loads Plausible (reporting to varun.ca's site) only when the page is served from varun.ca (`onVarunCa()`, which the About links use too), never on localhost, the netlify.app address, Storybook or `npm run art`. `track()` sends two events and does nothing when Plausible isn't loaded: `Gully Cricket: Play` (`mode`: match or chill, `location`: compound or park, and `stars` for a match) when Play is pressed, and `Gully Cricket: Result` (`result`: win, lose or tie, `stars` and `location`) when a match ends. Veranda Freekicks sends `Veranda Freekicks: Play` when a session begins and `Veranda Freekicks: Result` (`total`) when it ends. A blocked script changes nothing in either game.
- `src/engine.js` is the renderer: camera, depth buffer, colour ramps, shadows, edges, figures, trees and wind. `createTarget(canvas)` gives a canvas its own buffers and `useTarget(target)` draws to it, so several canvases can each show a scene.
- `src/game.js` boots the game: the pause rule, the frame loop and the test controls on `window.__cricket` (freeze, seed, step, advance, swing, setDifficulty, setLocation, setMode, simulate and more).
- `src/game/` holds the game's parts as modules: `constants` (layout, bowling, teams, fields), `scene` (the scene in play, and baking and drawing it), `scenes/` (one module per scene: `lane`, the Compound and the default, and `park`, the Park with its railings, gate, trees, road and houses, and its match rope and spectators; `park-match`, the Park's field placings, targets and house rules; plus `common`, the bake steps they share, and `houses`, the house builders they share), `state` (`G`), `rng` (the seeded mulberry32 sequence), `screen` (the page canvas as the render target), `figures`, `bowler`, `delivery`, `ball`, `fielding`, `match`, `celebration`, `batter`, `fx`, `update` (one step of `dt` seconds), `draw`, `hud`, `input` (aim and the grounded and aerial shots), `sound`, `picker` (the welcome screen), `difficulty` (the five levels), `location` (the Compound or the Park), `mode` (a match or chill mode) and `simulate` (headless seeded balls that tally what each shot type does).
- `src/freekicks/` is Veranda Freekicks:
  - Boot and page: `main` (the pause rule, the frame loop and `window.__freekicks`), `screen` (the page canvas as the render target), `page` (Controls, Rules and About), `hud` (the scores, the callout and the cards), `prompt` (the line in the corner), `input` (keys, mouse and touch), `sound`, `clock` (how much time a frame counts), `rng`.
  - The game, headless (each runs in Node): `geometry` (the layout), `kick` (the flight), `ball` (the ball's whole path after it), `view` (what the camera sees of the ball), `score`, `session` (the ten kicks, the callouts, the verdicts and the best), `turn` (what each press does), `meters` (the power and strike meters and every timing), `walker` (where the taker stands and how he steps between kicks), `state` (`F`) and `update`.
  - Drawing: `scene` (the veranda and the houses, baked once), `props` (the scooter, the tricycle, the bucket, the charpai, the planter's plants and the yard tree), `taker` (the boy who kicks, run-up to follow-through), `draw` (a frame: the taker, the ball, its shadow and the marks on the wall) and `guides` (the aim arrow at the ball, the power bar and the strike icon).
- `test/freekicks/` holds its tests, run by `npm test` with Node's own test runner. They are grouped by what they check, not one file per module: `kick` (the flight, the obstacles and scoring), `ball` (the ball's path after the flight and where it rests), `view`, `draw` and `guides` (pixel checks of the baked scene, the ball and the guides in Node with a stand-in canvas), `session`, `turn`, `meters`, `hud`, `prompt`, `state` and `clock` (the presses, the meters, the session and its copy), and `walker` and `motion` (the taker's steps and every frame of his body). `spots.js` there is not a test: it gives them spots to kick from, a grid over the kick area and seeded random ones in it.
- `src/stories/` holds the Storybook stories: Scene/Ground (the empty Compound, and the empty park), Scene/Park (the park, with a lofted ball and a drive into the gate, in chill mode), Park match (a four off a railing, a six onto the road, over the houses, a six over the rope, a catch, a ball off a tree, and the Park's four placings), Batter, Bowler, Fielding, Ball and UI (the HUD and the welcome screen, each also in chill mode, and the welcome screen at each location). Each of these has time, play, rate, seed and difficulty controls. Veranda Freekicks' are Freekicks/Veranda (the empty veranda), Freekicks/Kick (a straight kick, one bent into a top bin, a shank, one over the wall, and one off the scooter and one off the bike, with time and play controls) and Freekicks/UI (the HUD mid-session, a callout with a bend bonus, the start card and the result card, each a session played to that moment by the game's own code).
- `src/stories/harness/` drives the cricket stories: `dom` loads the page markup the game modules expect, `scenario` replays a seeded delivery through the real game modules to any time, and `view` is the story frame and its shared controls.
- `public/cricket.mp3` is the background track for both games, copied into the build as it is, and again into `dist/veranda-freekicks/`.
- `public/favicon.svg` is the favicon, a 16×16 pixel red cricket ball with a stitched seam, copied into the build as it is.
- `public/apple-touch-icon.png` is the same ball as a home-screen icon, and `public/og.png` is the 1200×630 link preview image that the sharing tags in `index.html` point at. The preview is a frame rendered by the game's own engine (a moment staged with the Storybook scenario harness), scaled up by whole pixels, with the title lettered on.
- `public/veranda-freekicks/favicon.svg` is Veranda Freekicks' favicon, a 16×16 pixel football in the game ball's white and dark patches, and `public/veranda-freekicks/apple-touch-icon.png` is the same ball as a home-screen icon. `public/veranda-freekicks/og.png` is its 1200×630 link preview: the boy from close behind, in a red shirt with a white 7 on his back, the ball ahead of him and the goal chalked on the yellow wall in the distance, with the title lettered on as on Gully Cricket's. The game's engine only has its isometric view, so `scripts/make-freekicks-art.js` ray-casts the veranda from that camera, using the game's layout (`src/freekicks/geometry.js`) and colour ramps, scaled up by whole pixels. It makes all three; Vite copies the folder into `dist/veranda-freekicks/`.
- `scripts/` makes those images (`scripts/lettering.js` letters both titles); `npm run art` regenerates them in Node, with no extra dependencies (`scripts/engine-node.js` stands in for the few browser things the engine touches). `scripts/tune-targets.js` (`npm run tune`) plays bot matches the same way, to tune the Park's targets.

## Visual rules
- One small place floating on pure white, with no UI chrome around it.
- Low-resolution canvas (360x280), nearest-neighbour upscale, integer device-pixel scale.
- Fixed 30-degree orthographic camera; a ragged dithered edge dissolving into white.
- Real-time rasteriser with a depth buffer, four shade levels and Bayer dither.
- Long, hard cast shadows falling screen-right. One readable physical action.
- Hue-shifted colour ramps: shadows drift to violet, lights to warm yellow.
- Depth-buffer edges: darker where an object sits in front, a warm rim on upper-left edges.
- Large flat surfaces use closely spaced tones; wide steps make the dither read as a checkerboard.
- Characters stay sharp: flat bands with no dither, a dark silhouette on their own pixels, patterns at least 3px wide.
- Ambient motion only in plants: grass and leaves sway in whole pixels at 8 fps, and stop under `prefers-reduced-motion`.

## License
The code and the music are under the [MIT License](LICENSE). See [MUSIC.md](MUSIC.md) for the track.
