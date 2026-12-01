# Gully Cricket

Street cricket between the houses or in the park, shown as an isometric pixel diorama. Chase a target in 5 overs with 3 wickets and hit into the gaps between the fielders. It is plain JavaScript modules with their own software rasteriser, bundled by Vite, with no runtime dependencies. The scene uses no sprites or image assets. The only images are the favicon, the touch icon and the link preview, all made by a script (`npm run art`).

**Play: https://varun.ca/gully-cricket/**

Gully Cricket by [Varun](https://varun.ca), based on the original concept by [abhi](https://x.com/awwbhi2) and games by [AmirMushich](https://x.com/AmirMushich): [Pixel Plays on GitHub](https://github.com/amirmushichge/pixel-plays). Visual reference for the style: shawn.'s [Small plays](https://x.com/zzzzshawn/status/2111546123546661289); no assets or subjects were copied.

## Controls
- Aim with the arrow keys (two for a diagonal), Q W E A D Z X C, or the mouse. The dotted line from the batter shows where. With no direction held you hit straight past the bowler.
- Space, Enter or a click plays a grounded shot, along the ground. Hold Shift for an aerial shot, in the air: Shift+Space, Shift+Enter or Shift+click. Shift on its own does nothing.
- A grounded shot is safer: a clean one can't be caught on the full, and it scores at most 4. An aerial shot can go for 6 but is caught far more often.
- On a touch screen, tap around the batter to aim and swing at once; a tap plays grounded. The **aerial** button above the bottom bar arms the next ball for an aerial shot and resets after it. It shows only while you play by touch.
- **Controls** (top right; a "?" icon on a narrow phone) lists the keys, mouse and touch controls; **Rules** beside it explains scoring and how you get out, and the info icon after them opens About. **change team** goes back to the welcome screen; **sound on/off** mutes the music and effects.

## Welcome screen and difficulty
Before each match the welcome screen asks for your team (nine kits; the fielding side is drawn from the rest, in a kit unlike yours), a location and a difficulty of 1 to 5 stars. Play starts the match. All three choices are remembered in the browser, and the HUD shows the stars in play. Each level adds to the one before it:

| Stars | Name | What changes |
| --- | --- | --- |
| 1 | easy | The game as tuned: a target of 50 to 85, with the timing cue and the movement wedge shown. |
| 2 | steady | A higher target, 60 to 95. |
| 3 | tough | Fielders react quicker and run faster to catches, the bowler can catch a soft hit straight back at him (caught and bowled), and hitting across a ball that moved costs more and edges more often. |
| 4 | hard | As 3, with no timing cue: judge the swing yourself. |
| 5 | expert | As 4, with no movement wedge on the landing ring, and the ball moves 25% more off the pitch. |

All the values are in `src/game/difficulty.js`.

## Location
The welcome screen's **Location** group, between the teams and Difficulty, picks where you play: the **Compound** (the paved space between the houses, the game's original scene) or the **Park** (grass and trees inside railings, with the road beyond). Choosing one shows it behind the screen at once; closing the screen without Play puts back the one in play. A match and chill mode can each be played at either. The choice is remembered: a first visit starts in the Compound, and someone who last played chill mode before there was a choice keeps the park.

- The house rules in the Rules popup are the Compound's: a house wall is 4 or 6, and a ball clear over the houses is out. A scored match in the Park plays with the Compound's field placings and rules for now; its own placings, rules and targets are still to come.
- In code, the location is `src/game/location.js`: `location()` is the one in play and `setLocation(id)` changes it (`'compound'` or `'park'`). It sets the scene (`'lane'` for the Compound, `'park'`) and nothing else. Each location carries chill mode's words for a ball there and, for a match, `fields`, `target` and `rules` (null for the Compound's), the seams for the Park's own. For scripted runs, `window.__cricket.setLocation(id)` plays on there and `location()` returns its id. The mode no longer chooses the scene.

## Chill mode
**chill mode**, after the stars on the welcome screen, is endless batting against one bowler, with nothing to win or lose, at the location chosen. It is its own choice, not a sixth star, and it is remembered like the stars; picking a star level again goes back to a match.

- Only the bowler and the batter are on the field: no fielders and no watching kids (in the Compound the kids on the step are gone, and so is their place in the ball's way).
- Batting is as at 5 stars: no timing cue, no movement wedge, and 25% more movement off the pitch. The bowler alternates fast and spin every over of 6 balls, without end.
- There is no target, score, overs or wickets. The scoreboard shows only *chill mode*, beside the change team and sound buttons.
- A hit ball plays out against the location: off a house wall, a fence or a tree it comes back and plays on. Over the houses in the Compound, or over a fence onto the road in the Park, it is gone; it is never out for that. Nobody fetches it. It ends when it stops, leaves, or after 4 seconds, and the bowler starts the next ball with a new one.
- Bowled, or caught and bowled, shows the bricks going down or the catch and says *out*, then the next ball comes as usual. The session never ends or pauses for it, and there is no result screen.

The settings are `CHILL` in `src/game/mode.js`. For scripted runs, `window.__cricket.setMode('chill')` starts it at the location in play and `setMode('match')` goes back.

## Run
Requires [Node.js](https://nodejs.org/) 20.19+ or 22.12+.

```bash
npm install
npm run dev              # the game, with reload on save
npm run build            # bundle the game into dist/, with relative paths
npm run preview          # serve dist/ as it will be deployed
npm run storybook        # parts of the game in Storybook, at http://localhost:6006/
npm run build-storybook  # a static Storybook in storybook-static/
```

Netlify runs `npm run build` and serves `dist/` at https://play-gully-cricket.netlify.app/ (see `netlify.toml`). Old `/cricket/` links redirect to `/`. varun.ca serves the same deploy at https://varun.ca/gully-cricket/, which is the canonical address: the build uses relative asset paths (`vite build --base=./`), so it works at the root and under that prefix alike, and the canonical link and sharing tags in `index.html` point at varun.ca.

## Files
- `index.html` is the page: the canvas, the HUD and the team picker's markup and styles. It loads `src/main.js`.
- `src/main.js` mounts the page chrome (`src/page.js`, using `src/shell.js`: the Controls, Rules and About popups and the music), starts the game, then loads analytics.
- `src/analytics.js` loads Plausible (reporting to varun.ca's site) only when the page is served from varun.ca, never on localhost, the netlify.app address, Storybook or `npm run art`. `track()` sends two events and does nothing when Plausible isn't loaded: `Gully Cricket: Play` (`mode`: match or chill, `location`: compound or park, and `stars` for a match) when Play is pressed, and `Gully Cricket: Result` (`result`: win, lose or tie, `stars` and `location`) when a match ends. A blocked script changes nothing in the game.
- `src/engine.js` is the renderer: camera, depth buffer, colour ramps, shadows, edges, figures, trees and wind. `createTarget(canvas)` gives a canvas its own buffers and `useTarget(target)` draws to it, so several canvases can each show a scene.
- `src/game.js` boots the game: the pause rule, the frame loop and the test controls on `window.__cricket` (freeze, seed, step, advance, swing, setDifficulty, setLocation, setMode, simulate and more).
- `src/game/` holds the game's parts as modules: `constants` (layout, bowling, teams, fields), `scene` (the scene in play, and baking and drawing it), `scenes/` (one module per scene: `lane`, the Compound and the default, and `park`, the Park with its railings, gate, trees, road and houses, plus `common`, the bake steps they share, and `houses`, the house builders they share), `state` (`G`), `rng` (the seeded mulberry32 sequence), `screen` (the page canvas as the render target), `figures`, `bowler`, `delivery`, `ball`, `fielding`, `match`, `celebration`, `batter`, `fx`, `update` (one step of `dt` seconds), `draw`, `hud`, `input` (aim and the grounded and aerial shots), `sound`, `picker` (the welcome screen), `difficulty` (the five levels), `location` (the Compound or the Park), `mode` (a match or chill mode) and `simulate` (headless seeded balls that tally what each shot type does).
- `src/stories/` holds the Storybook stories: Scene/Ground (the empty Compound, and the empty park), Scene/Park (the park, with a lofted ball and a drive into the gate, in chill mode), Batter, Bowler, Fielding, Ball and UI (the HUD and the welcome screen, each also in chill mode, and the welcome screen at each location). Each story has time, play, rate, seed and difficulty controls.
- `src/stories/harness/` drives them: `dom` loads the page markup the game modules expect, `scenario` replays a seeded delivery through the real game modules to any time, and `view` is the story frame and its shared controls.
- `public/cricket.mp3` is the background track, copied into the build as it is.
- `public/favicon.svg` is the favicon, a 16×16 pixel red cricket ball with a stitched seam, copied into the build as it is.
- `public/apple-touch-icon.png` is the same ball as a home-screen icon, and `public/og.png` is the 1200×630 link preview image that the sharing tags in `index.html` point at. The preview is a frame rendered by the game's own engine (a moment staged with the Storybook scenario harness), scaled up by whole pixels, with the title lettered on.
- `scripts/` makes those three images; `npm run art` regenerates them in Node, with no extra dependencies (`scripts/engine-node.js` stands in for the few browser things the engine touches).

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
