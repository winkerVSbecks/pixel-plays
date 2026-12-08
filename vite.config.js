import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Two pages, built together: Gully Cricket at / and Veranda Freekicks at /veranda-freekicks/.
// npm run build keeps --base=./, so each page loads its assets relative to itself.
const page = path => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        cricket: page('index.html'),
        freekicks: page('veranda-freekicks/index.html'),
      },
    },
  },
});
