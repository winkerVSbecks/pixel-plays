import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Two pages, built together: Gully Cricket at / and Veranda Freekicks at /veranda-freekicks/.
// npm run build keeps --base=./, so each page loads its assets relative to itself.
const page = path => fileURLToPath(new URL(path, import.meta.url));

// Veranda Freekicks is also served on its own, at varun.ca/veranda-freekicks/, where nothing outside its folder is
// there. After the build writes dist/, this moves its script into dist/veranda-freekicks/assets/, copies the chunks it
// shares with Gully Cricket there too (Gully Cricket keeps its own copies in dist/assets/, so its page is unchanged),
// copies the music beside the page, and points the page at them. The chunks import each other as ./name.js, so they
// work in any folder they are copied to together.
const FREEKICKS = 'veranda-freekicks';
const MUSIC = 'cricket.mp3';
function selfContainedFreekicks() {
  let outDir, publicDir;
  return {
    name: 'self-contained-freekicks',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); publicDir = config.publicDir; },
    writeBundle(_options, bundle) {
      const files = new Set(); // the files a chunk loads, with itself: its imports, dynamic imports, css and assets
      const collect = fileName => {
        const chunk = bundle[fileName];
        if (files.has(fileName) || !chunk) return;
        files.add(fileName);
        if (chunk.type !== 'chunk') return;
        [...chunk.imports, ...chunk.dynamicImports].forEach(collect);
        [...(chunk.viteMetadata?.importedCss ?? []), ...(chunk.viteMetadata?.importedAssets ?? [])].forEach(collect);
      };
      const entries = Object.values(bundle).filter(c => c.type === 'chunk' && c.isEntry);
      const freekicks = entries.find(c => c.name === 'freekicks');
      if (!freekicks) {
        // other builds that load this config (Storybook's) have no freekicks page; this one must have its script
        if (bundle[`${FREEKICKS}/index.html`]) throw new Error('self-contained-freekicks: no freekicks entry chunk');
        return;
      }
      collect(freekicks.fileName);
      const mine = new Set(files);
      files.clear();
      entries.filter(c => c !== freekicks).forEach(c => collect(c.fileName));
      const shared = files;

      const out = (...parts) => join(outDir, ...parts);
      for (const file of mine) {
        mkdirSync(dirname(out(FREEKICKS, file)), { recursive: true });
        copyFileSync(out(file), out(FREEKICKS, file));
        if (!shared.has(file)) rmSync(out(file));
      }
      copyFileSync(join(publicDir, MUSIC), out(FREEKICKS, MUSIC));

      const html = out(FREEKICKS, 'index.html');
      let text = readFileSync(html, 'utf8');
      for (const file of mine) text = text.replaceAll(`"../${file}"`, `"${file}"`);
      if (text.includes('"../')) throw new Error(`self-contained-freekicks: ${html} still loads something from ../`);
      writeFileSync(html, text);
    },
    // npm run dev serves the music from the public folder at the root: answer the page's own copy from there too
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === `/${FREEKICKS}/${MUSIC}`) req.url = `/${MUSIC}`;
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [selfContainedFreekicks()],
  build: {
    rolldownOptions: {
      input: {
        cricket: page('index.html'),
        freekicks: page('veranda-freekicks/index.html'),
      },
    },
  },
});
