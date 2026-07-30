import { defineConfig } from 'vite';

// base is '/openbutt/' for GitHub Pages (repo subpath), '/' otherwise.
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/openbutt/' : '/',
  root: '.',
  publicDir: 'public',
  server: { port: 3333, host: '0.0.0.0', open: true, allowedHosts: true },
  build: { outDir: 'dist' },
});
