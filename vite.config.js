import { defineConfig } from 'vite';

// base: './' = chemins relatifs dans le HTML généré
// → fonctionne que le site soit à la racine OU dans un sous-dossier
export default defineConfig({
  root: '.',
  base: './',
  build: {
    outDir: 'dist',
  },
  server: {
    port: 3000,
    open: true,
  },
});
