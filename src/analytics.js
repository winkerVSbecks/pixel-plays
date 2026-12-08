// Plausible analytics, reporting to varun.ca's site. The script loads only when the page is served from varun.ca
// (Gully Cricket at /gully-cricket/, Veranda Freekicks at /veranda-freekicks/), never on localhost, the netlify.app
// address, deploy previews, Storybook or npm run art.
// Everything here is fire-and-forget: a blocked or failed script changes nothing in the game.
const SCRIPT = 'https://plausible.io/js/pa-9KtsCOqqLGojiX_qyo3FM.js';
const HOSTS = ['varun.ca', 'www.varun.ca'];
let loaded = false;

// whether the page is served from varun.ca (the About popups link the games by their varun.ca addresses there)
export function onVarunCa() {
  try { return HOSTS.includes(location.hostname); } catch { return false; }
}

// the same loader varun.ca uses: a queue stub so events sent before the script arrives are kept, then the script
export function loadAnalytics() {
  try {
    if (loaded || !onVarunCa()) return;
    loaded = true;
    window.plausible = window.plausible || function () { (plausible.q = plausible.q || []).push(arguments); };
    plausible.init = plausible.init || function (i) { plausible.o = i || {}; };
    plausible.init();
    const s = document.createElement('script');
    s.async = true;
    s.src = SCRIPT;
    document.head.append(s);
  } catch { /* analytics never gets in the way */ }
}

// send a custom event with props; does nothing unless the loader ran
export function track(name, props) {
  if (!loaded) return;
  try { window.plausible(name, { props }); } catch { /* ignored */ }
}
