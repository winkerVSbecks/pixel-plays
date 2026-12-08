// The welcome screen: the title, your team (nine kits in a 3 x 3 grid), the location (two to a row), the
// difficulty (1 to 5 stars, or chill mode) and Play.
import { canvas } from '../engine.js';
import { TEAMS } from './constants.js';
import { G, setTeams } from './state.js';
import { nodes } from './hud.js';
import { newMatch } from './match.js';
import { difficulty, LEVELS, setDifficulty } from './difficulty.js';
import { CHILL, chill, setMode } from './mode.js';
import { location, LOCATIONS, locationId, setLocation } from './location.js';
import { track } from '../analytics.js';
import { bake } from './scene.js';

/* ---------- welcome screen ----------
   Shown before every match. Pick a team: click or tap one, or move with the arrow keys and press Enter or Space.
   Pick a location (a radio group, two to a row: the arrow keys move through them all, or a tap); its scene shows
   behind the screen at once. Pick a difficulty from the stars, or chill mode after them (one radio group too). Play
   starts the match, or chill mode, at that location. The rival is drawn at random from the other eight, less any kit
   too close to yours (KIT_CLASH). The team, the location, the stars and chill mode are remembered in localStorage; all take effect
   only on Play, so looking mid-match changes nothing: closed without Play, the screen puts back the location in play */
const STORE = { level: 'gully-cricket.difficulty', team: 'gully-cricket.team', mode: 'gully-cricket.mode', location: 'gully-cricket.location' };
const load = key => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key, value) => { try { localStorage.setItem(key, String(value)); } catch { /* private mode: not kept */ } };

const picker = document.getElementById('picker'), teamGrid = document.getElementById('teams');
const locationRow = document.getElementById('locations');
const starRow = document.getElementById('stars'), chillInput = document.getElementById('chill'), levelAbout = document.getElementById('level-about');
const playButton = document.getElementById('play');
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
// what the screen shows as chosen; it becomes the match's on Play. chosenChill: chill mode is chosen (chosenLevel is
// then the stars last chosen, kept for when you go back to them)
let chosenTeam = TEAMS.find(t => t.id === load(STORE.team)) || TEAMS[0], chosenLevel = difficulty().stars, chosenChill = false;
// the saved difficulty is in play from the first match, and so is a saved chill mode
const savedLevel = Number(load(STORE.level));
if (LEVELS[savedLevel - 1]) chosenLevel = setDifficulty(savedLevel).stars;
if (load(STORE.mode) === 'chill') { chosenChill = true; setMode('chill'); }
/* and the saved location, behind the screen from the start (game.js bakes it). The Compound on a first visit; a
   visit from before there was a choice of location keeps the park if it last played chill mode, which was only ever
   played there. ('lane', the Compound's scene, is read as the Compound) */
let chosenLocation = locationId(load(STORE.location)) || (chosenChill ? 'park' : 'compound');
setLocation(chosenLocation);
// the location in play when the screen opened, put back if it closes without Play
let locationBefore = chosenLocation;

const teamButtons = TEAMS.map(t => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.team = t.id;
  b.setAttribute('aria-pressed', 'false');
  b.innerHTML = '<span class="swatch" aria-hidden="true"></span><span></span>';
  b.firstChild.style.setProperty('--body', hex(t.body));
  b.lastChild.textContent = t.name;
  b.addEventListener('click', () => showTeam(t));
  teamGrid.append(b);
  return b;
});
function showTeam(t) {
  chosenTeam = t;
  teamButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.team === t.id)));
}
// one tab stop for the grid; the arrow keys move between teams
function focusTeam(k, focus = true) {
  teamButtons.forEach((b, i) => { b.tabIndex = i === k ? 0 : -1; });
  if (focus) teamButtons[k].focus();
}
teamGrid.addEventListener('keydown', e => {
  const k = teamButtons.indexOf(document.activeElement);
  if (k < 0) return;
  const cols = 3, n = teamButtons.length;
  const next = { ArrowRight: (k + 1) % n, ArrowLeft: (k + n - 1) % n, ArrowDown: (k + cols) % n, ArrowUp: (k + n - cols) % n, Home: 0, End: n - 1 }[e.key];
  if (next == null) return;
  e.preventDefault();
  focusTeam(next);
});

// the locations: native radios, so the arrow keys and a screen reader treat them as one choice of all the
// locations. Each is a name, with a mark that fills when chosen, and a line about it
const locationInputs = Object.values(LOCATIONS).map(loc => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'location';
  input.value = loc.id;
  input.setAttribute('aria-label', loc.name + ': ' + loc.about);
  input.addEventListener('change', () => { showLocation(loc.id); preview(loc.id); });
  const name = document.createElement('span'), about = document.createElement('span');
  name.className = 'name'; about.className = 'about';
  name.setAttribute('aria-hidden', 'true'); about.setAttribute('aria-hidden', 'true');
  about.textContent = loc.about;
  label.append(input, name, about);
  locationRow.append(label);
  return input;
});
function showLocation(id) {
  chosenLocation = id;
  locationInputs.forEach(input => {
    const on = input.value === id;
    input.checked = on;
    input.parentElement.classList.toggle('on', on);
    input.nextSibling.textContent = (on ? '● ' : '○ ') + LOCATIONS[input.value].name;
  });
}
// the chosen location's scene behind the screen now (the game's frame loop draws it, paused)
function preview(id) { if (setLocation(id)) bake(); }

// the stars: native radios, so the arrow keys and a screen reader treat them as one choice of five
const starInputs = LEVELS.map(lv => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'difficulty';
  input.value = String(lv.stars);
  input.setAttribute('aria-label', lv.stars + (lv.stars === 1 ? ' star, ' : ' stars, ') + lv.name);
  input.addEventListener('change', () => showLevel(lv.stars));
  const star = document.createElement('span');
  star.setAttribute('aria-hidden', 'true');
  star.textContent = '★';
  label.append(input, star);
  starRow.append(label);
  return input;
});
// show stars (1 to 5) as chosen, or chill mode (with no stars filled)
function showLevel(stars, isChill = false) {
  if (!isChill) chosenLevel = stars;
  chosenChill = isChill;
  starInputs.forEach((input, i) => {
    const on = !isChill && i < stars;
    input.checked = !isChill && i + 1 === stars;
    input.parentElement.classList.toggle('on', on);
    input.nextSibling.textContent = on ? '★' : '☆';
  });
  chillInput.checked = isChill;
  chillInput.parentElement.classList.toggle('on', isChill);
  if (isChill) { levelAbout.textContent = 'Chill mode: ' + CHILL.about; return; }
  const lv = LEVELS[stars - 1];
  levelAbout.textContent = lv.stars + (lv.stars === 1 ? ' star' : ' stars') + ', ' + lv.name + ': ' + lv.about;
}
chillInput.addEventListener('change', () => showLevel(chosenLevel, true));

// before the first match there is nothing to go back to, so Escape cannot close the screen
picker.addEventListener('cancel', e => { if (!picker.dataset.picked) e.preventDefault(); });
// once a match has been played there is something to go back to: Escape, a tap outside the box or the back button
const pickerBack = document.getElementById('picker-back');
pickerBack.addEventListener('click', () => picker.close());
// (only a tap that also started outside: the tap after a result opens the screen on its way down, and its click must
// not land on the new backdrop and close it again)
const outsidePicker = e => {
  const r = picker.getBoundingClientRect();
  return e.target === picker && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
};
let downOutside = false;
picker.addEventListener('pointerdown', e => { downOutside = outsidePicker(e); });
picker.addEventListener('click', e => {
  if (downOutside && outsidePicker(e) && picker.dataset.picked) picker.close();
  downOutside = false;
});
picker.addEventListener('close', () => {
  // closed without Play: go back to where it was opened from. After the result is up that starts the next match in
  // the same shirts and at the same difficulty; before then (the deciding ball still playing out) the match carries
  // on and shows its result
  if (G.phase === 'pick') {
    preview(locationBefore);
    if (picker.dataset.from === 'over') newMatch(); else G.phase = 'idle';
  }
  canvas.focus({ preventScroll: true });
});
playButton.addEventListener('click', () => {
  // the mode first (it brings the fielders back for a match, or takes them off), the location, then the stars for a
  // match
  setMode(chosenChill ? 'chill' : 'match');
  preview(chosenLocation);
  locationBefore = chosenLocation;
  if (!chosenChill) setDifficulty(chosenLevel);
  save(STORE.level, chosenLevel);
  save(STORE.mode, chosenChill ? 'chill' : 'match');
  save(STORE.location, chosenLocation);
  save(STORE.team, chosenTeam.id);
  chooseTeam(chosenTeam.id);
  track('Gully Cricket: Play', chosenChill ? { mode: 'chill', location: chosenLocation } : { mode: 'match', stars: chosenLevel, location: chosenLocation });
});
export function openPicker() {
  // (not while the deciding ball plays out: the result and celebration are always seen first; see renderHud)
  if (G.match && G.match.result && G.phase !== 'over' && G.phase !== 'pick') return;
  // mid-match, Play throws the score away, so say so, and offer the way back to the match as it was. In chill mode
  // there is no score to lose, but there is still the way back
  const mid = !!(G.match && !G.match.result && G.phase !== 'pick');
  const midChill = chill() && !!picker.dataset.picked && G.phase !== 'pick';
  picker.dataset.from = G.phase;
  document.getElementById('picker-new').hidden = !mid;
  pickerBack.hidden = !mid && !midChill;
  pickerBack.textContent = midChill ? 'back to chill mode' : 'back to the match';
  G.phase = 'pick';
  // it opens on what is in play (or, the first time, what was saved), not on a choice left unplayed last time
  showTeam(picker.dataset.picked ? G.you : chosenTeam);
  locationBefore = location().id;
  showLocation(locationBefore);
  showLevel(chill() ? chosenLevel : difficulty().stars, chill());
  picker.showModal();
  // the first time, focus starts on the teams; after a match it starts on Play, so Enter plays again as you were
  const k = TEAMS.indexOf(chosenTeam);
  focusTeam(k, !picker.dataset.picked);
  if (picker.dataset.picked) playButton.focus();
}
// start a match now as team id, at the difficulty in play (the welcome screen's Play, and window.__cricket)
export function chooseTeam(id) {
  setTeams(id);
  picker.dataset.picked = '1';
  nodes.match.textContent = G.you.name + ' v ' + G.rival.name;
  newMatch();
  picker.close();
  canvas.focus();
}
document.getElementById('team').addEventListener('click', openPicker);
