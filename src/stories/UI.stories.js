// The page UI over the game: the HUD (score, overs, difficulty stars, target, this over, the status line and the
// touch aerial toggle) and the welcome screen (team, location, difficulty, Play). These are the page's own nodes and
// styles from index.html, driven by the game's own functions (renderHud, endMatch, openPicker), over a frame of the
// location in play: the Compound (the lane), the Park, the Garden or the Backyard.
import { TEAMS } from './harness/scenario.js';
import { pageCss } from './harness/dom.js';
import { stage, timeArgs, timeArgTypes } from './harness/view.js';
import { G, setTeams } from '../game/state.js';
import { nodes, setAerial, setStatus, setTouchInput, showHint } from '../game/hud.js';
import { endMatch, renderHud } from '../game/match.js';
import { openPicker } from '../game/picker.js';
import { setDifficulty } from '../game/difficulty.js';
import { LOCATION_IDS, LOCATIONS } from '../game/location.js';

// the page's stylesheet, less the rules for the whole page (height, overflow), so it styles the HUD and the dialog
// without taking over Storybook's frame
if (!document.getElementById('game-page-css')) {
  const style = document.createElement('style');
  style.id = 'game-page-css';
  style.textContent = pageCss.replace(/html, body \{[^}]*\}/, '').replace(/\n\s*body \{[^}]*\}/, '');
  document.head.append(style);
}
const hud = ['scores', 'bottom', 'loft'].map(id => document.getElementById(id));
const picker = document.getElementById('picker');
const teamIds = TEAMS.map(t => t.id);

/* the stage's canvas, wrapped in a frame of the same size that holds the HUD. The frame is transformed, so the HUD's
   position: fixed is taken from it rather than from the window */
function framed(root, scale, extra = []) {
  const canvas = root.querySelector('canvas'), frame = document.createElement('div');
  frame.style.cssText = `position: relative; transform: translateZ(0); overflow: hidden; width: ${canvas.style.width}; height: ${canvas.style.height};
    font: 13px/1.35 ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace; color: var(--ink);`;
  canvas.replaceWith(frame);
  frame.append(canvas, ...extra);
  return frame;
}

export default {
  title: 'UI',
  parameters: { layout: 'centered' },
};

const hudArgTypes = {
  ...timeArgTypes(6),
  you: { control: 'select', options: teamIds, description: 'Your team (the batter\'s kit)', table: { category: 'Match' } },
  rival: { control: 'select', options: teamIds, description: 'The fielding side', table: { category: 'Match' } },
  runs: { control: { type: 'number', min: 0 }, table: { category: 'Match' } },
  wkts: { control: { type: 'range', min: 0, max: 3, step: 1 }, table: { category: 'Match' } },
  balls: { control: { type: 'range', min: 0, max: 30, step: 1 }, description: 'Balls bowled', table: { category: 'Match' } },
  target: { control: { type: 'number', min: 1 }, table: { category: 'Match' } },
  thisOver: { control: 'text', description: 'This over, one mark per ball: · 1 2 3 4 6 W', table: { category: 'Match' } },
  result: { control: 'select', options: ['none', 'win', 'lose', 'tie'], description: 'A decided match shows its result', table: { category: 'Match' } },
  status: { control: 'text', description: 'The status line (empty: what the game says)', table: { category: 'Match' } },
  touch: { control: 'boolean', description: 'Touch input: shows the aerial toggle and the touch hint', table: { category: 'Input' } },
  armed: { control: 'boolean', description: 'The aerial toggle armed', table: { category: 'Input' } },
};
const HUD_DEFAULTS = {
  ...timeArgs, time: 0.6, you: TEAMS[0].id, rival: TEAMS[1].id, runs: 23, wkts: 1, balls: 14, target: 61,
  thisOver: '1 · 4 W', result: 'none', status: '', touch: false, armed: false,
};
function renderHudStory(a) {
  const sc = { seed: a.seed, difficulty: a.difficulty, you: a.you, rival: a.rival, target: a.target, type: 'fast', swing: null };
  const after = () => {
    setTouchInput(a.touch);
    showHint(true);
    setAerial(a.touch && a.armed);
    const marks = a.thisOver.trim() ? a.thisOver.trim().split(/\s+/) : [];
    Object.assign(G.match, { runs: a.runs, wkts: a.wkts, balls: a.balls, target: a.target, thisOver: marks, result: a.result === 'none' ? null : a.result });
    G.match.how = a.result === 'none' ? null : a.wkts >= 3 ? 'all out' : a.result === 'win' ? 'target' : 'overs';
    nodes.match.textContent = G.you.name + ' v ' + G.rival.name;
    if (a.result !== 'none') endMatch();
    else renderHud();
    if (a.status) setStatus(a.status);
  };
  const root = stage(sc, a, { after, label: 'The game with its HUD: the score, the target, this over and the status line' });
  framed(root, a.scale, hud);
  return root;
}

export const Hud = { name: 'HUD', args: { ...HUD_DEFAULTS, status: 'four' }, argTypes: hudArgTypes, render: renderHudStory };
export const HudFirstBall = {
  name: 'HUD, how-to hint',
  args: { ...HUD_DEFAULTS, runs: 0, wkts: 0, balls: 0, thisOver: '' },
  argTypes: hudArgTypes, render: renderHudStory,
};
export const HudTouch = { name: 'HUD, touch with aerial armed', args: { ...HUD_DEFAULTS, touch: true, armed: true, difficulty: 3 }, argTypes: hudArgTypes, render: renderHudStory };
export const HudHard = { name: 'HUD, 5 stars', args: { ...HUD_DEFAULTS, difficulty: 5 }, argTypes: hudArgTypes, render: renderHudStory };
export const HudWin = {
  name: 'HUD, won',
  args: { ...HUD_DEFAULTS, runs: 62, wkts: 1, balls: 27, thisOver: '1 6 · 4 2 6', result: 'win', time: 3 },
  argTypes: hudArgTypes, render: renderHudStory,
};
/* chill mode's scoreboard: only the mode's name, with the status line and the buttons, over the park */
const chillHudArgTypes = {
  ...timeArgTypes(6),
  you: hudArgTypes.you,
  status: hudArgTypes.status,
  touch: hudArgTypes.touch,
};
function renderChillHud(a) {
  const sc = { seed: a.seed, mode: 'chill', difficulty: 5, you: a.you, type: 'spin', swing: null };
  const after = () => {
    setTouchInput(a.touch);
    showHint(true);
    renderHud();
    if (a.status) setStatus(a.status);
  };
  const root = stage(sc, a, { after, label: 'Chill mode with its HUD: only the mode\'s name, the status line and the buttons' });
  framed(root, a.scale, hud);
  return root;
}
export const HudChill = {
  name: 'HUD, chill mode',
  args: { ...timeArgs, time: 0.6, you: TEAMS[0].id, status: 'off the fence', touch: false },
  argTypes: chillHudArgTypes, render: renderChillHud,
};
export const HudChillOut = {
  name: 'HUD, chill mode, out',
  args: { ...timeArgs, time: 0.6, you: TEAMS[5].id, status: 'caught and bowled, out', touch: false },
  argTypes: chillHudArgTypes, render: renderChillHud,
};
export const HudLose = {
  name: 'HUD, all out',
  args: { ...HUD_DEFAULTS, runs: 40, wkts: 3, balls: 22, thisOver: '1 W · W', result: 'lose', time: 3 },
  argTypes: hudArgTypes, render: renderHudStory,
};

/* the welcome screen, opened by the game's openPicker over a frame of the location chosen (it opens on the one in
   play). first: the first visit (focus on the teams); otherwise a match has been played (your team picked, focus on
   Play), and midMatch adds the warning that Play starts a new match, and the way back */
const welcomeArgTypes = {
  ...timeArgTypes(4),
  difficulty: { control: { type: 'range', min: 1, max: 5, step: 1 }, description: 'The level the screen opens on', table: { category: 'Game' } },
  you: { control: 'select', options: teamIds, description: 'Your team, once one has been picked', table: { category: 'Match' } },
  visit: { control: 'inline-radio', options: ['first', 'after a match', 'mid-match'], table: { category: 'Match' } },
  location: { control: 'inline-radio', options: LOCATION_IDS, description: 'The location chosen (and in play, so its scene is behind the screen)', table: { category: 'Game' } },
  chill: { control: 'boolean', description: 'Chill mode chosen (and in play)', table: { category: 'Game' } },
};
function renderWelcome(a) {
  if (picker.open) picker.close();
  // (time and play move the lane behind it: the wind in the trees and the batter's tap)
  const where = LOCATIONS[a.location].name;
  const root = stage({ seed: a.seed, difficulty: a.chill ? 5 : a.difficulty, mode: a.chill ? 'chill' : 'match', location: a.location, bowl: false, you: a.you }, a,
    { label: 'The ' + where + ' behind the welcome screen' + (a.chill ? ', chill mode chosen' : '') });
  if (!a.chill) setDifficulty(a.difficulty);
  setTeams(a.you, TEAMS.find(t => t.id !== a.you).id);
  if (a.visit === 'first') delete picker.dataset.picked;
  else picker.dataset.picked = '1';
  G.phase = a.visit === 'mid-match' ? 'idle' : a.visit === 'first' ? 'pick' : 'over';
  if (G.match) Object.assign(G.match, { result: a.visit === 'after a match' ? 'win' : null });
  // the dialog goes into the story, so it is drawn (the page markup it came from is hidden)
  framed(root, a.scale, [picker]);
  queueMicrotask(() => { if (root.isConnected) openPicker(); else requestAnimationFrame(() => openPicker()); });
  return root;
}
const WELCOME_DEFAULTS = { ...timeArgs, difficulty: 1, you: TEAMS[0].id, visit: 'first', location: 'compound', chill: false };
export const Welcome = { name: 'Welcome screen', args: WELCOME_DEFAULTS, argTypes: welcomeArgTypes, render: renderWelcome };
export const WelcomeAgain = { name: 'Welcome screen, after a match', args: { ...WELCOME_DEFAULTS, visit: 'after a match', difficulty: 3, you: TEAMS[4].id }, argTypes: welcomeArgTypes, render: renderWelcome };
export const WelcomeMidMatch = { name: 'Welcome screen, mid-match', args: { ...WELCOME_DEFAULTS, visit: 'mid-match', difficulty: 5, you: TEAMS[2].id }, argTypes: welcomeArgTypes, render: renderWelcome };
export const WelcomePark = { name: 'Welcome screen, the Park', args: { ...WELCOME_DEFAULTS, visit: 'after a match', location: 'park', difficulty: 2, you: TEAMS[1].id }, argTypes: welcomeArgTypes, render: renderWelcome };
export const WelcomeChill = { name: 'Welcome screen, chill mode', args: { ...WELCOME_DEFAULTS, visit: 'mid-match', location: 'park', chill: true, you: TEAMS[6].id }, argTypes: welcomeArgTypes, render: renderWelcome };
export const WelcomeChillCompound = { name: 'Welcome screen, chill mode in the Compound', args: { ...WELCOME_DEFAULTS, visit: 'mid-match', location: 'compound', chill: true, you: TEAMS[3].id }, argTypes: welcomeArgTypes, render: renderWelcome };
