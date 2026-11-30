import { defineConfig } from 'vite';

// Relative base so the build works when served from a GitHub Pages
// project subpath (e.g. https://<user>.github.io/goose-3js/).
export default defineConfig({
  base: './',
});
