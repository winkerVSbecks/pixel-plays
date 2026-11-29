// the page chrome is mounted before the game starts, as it was when they were separate scripts
import './page.js';
import './game.js';
import { loadAnalytics } from './analytics.js';

// Plausible, on varun.ca only (see analytics.js)
loadAnalytics();
