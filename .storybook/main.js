import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// each game's page as a string, for the stories that need the page markup and styles the game modules look up:
// Gully Cricket's index.html, and Veranda Freekicks' (Storybook's dev server answers /index.html itself, so a plain
// `?raw` import of it gets the wrong page)
const PAGES = { 'virtual:game-page': '../index.html', 'virtual:freekicks-page': '../veranda-freekicks/index.html' };
const pageHtml = {
  name: 'game-page-html',
  resolveId: id => (Object.hasOwn(PAGES, id) ? '\0' + id : null),
  load(id) {
    const page = id.startsWith('\0') && Object.hasOwn(PAGES, id.slice(1)) && PAGES[id.slice(1)];
    if (!page) return null;
    const file = fileURLToPath(new URL(page, import.meta.url));
    this.addWatchFile(file);
    return 'export default ' + JSON.stringify(readFileSync(file, 'utf8'));
  },
};

/** @type { import('@storybook/html-vite').StorybookConfig } */
export default {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.js'],
  addons: ['@storybook/addon-docs'],
  framework: { name: '@storybook/html-vite', options: {} },
  staticDirs: ['../public'],
  viteFinal: config => ({ ...config, plugins: [...(config.plugins || []), pageHtml] }),
};
