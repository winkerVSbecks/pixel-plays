// Makes Veranda Freekicks' pixel art and writes it into public/veranda-freekicks/ (run with `npm run art`, after
// Gully Cricket's). Vite copies that folder into the build beside the page, so the page names each file by its own
// name, with no ../ (as Gully Cricket's page does at the root).
// The favicon and touch icon are authored on a small grid, like Gully Cricket's ball.
// Every picture is scaled up by a whole number, so each art pixel is a hard-edged block.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Grid, png, svg } from './png.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = 'public/veranda-freekicks/';
const out = (file, data) => { mkdirSync(dirname(join(ROOT, DIR + file)), { recursive: true }); writeFileSync(join(ROOT, DIR + file), data); console.log('wrote', DIR + file); };

/* ---------- the favicon: the game's football on 16×16 ----------
   The ball the game draws (freekicks/draw.js): white leather and dark patches. k ink outline, w the leather, s the
   leather turning away from the light (lower right), h a highlight on its upper left, p the patches: a pentagon in
   the middle and the edges of the five round it, so it reads as a classic panelled ball at 16 px. */
const BALL_16 = [
  '................',
  '.....kkkkkk.....',
  '...kkhppppwkk...',
  '..khwwwppwwwwk..',
  '..khwwwwwwwwsk..',
  '.kpwwwwwwwwwwpk.',
  '.kppwwwppwwwppk.',
  '.kpwwwppppwwwpk.',
  '.kwwwwppppwwwsk.',
  '.kwwwwppppwwssk.',
  '.kwwwwwwwwwwssk.',
  '..kpwwwwwwwspk..',
  '..kppwwwwwsppk..',
  '...kkpwwsspkk...',
  '.....kkkkkk.....',
  '................',
];
/* the game's ball colours: draw.js LEATHER 238,236,226 and PATCH 62,60,72, the engine's next ramp step down for the
   shaded leather, and draw.js RIM for the highlight */
const FOOTBALL = { k: '#1c1b19', w: '#eeece2', s: '#c0beb8', h: '#fffcee', p: '#3e3c48' };
const favicon = new Grid(16, 16);
favicon.sprite(BALL_16, FOOTBALL);
out('favicon.svg', svg(favicon));

/* ---------- the touch icon: the same ball ×9 (144px) centred on 180×180 paper, as Gully Cricket's ---------- */
const TOUCH_PAPER = '#f6f4ec';
const touch = new Grid(20, 20, TOUCH_PAPER);
touch.draw(favicon, 2, 2);
out('apple-touch-icon.png', png(touch, 9));
