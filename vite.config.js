import { defineConfig } from 'vite';
import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// main.js and i18n/ (plain scripts), the scroll frames, the kitchen model and the kitchen's textures and sounds are loaded
// at run time by path, so the build copies them into dist/ as they are.
const STATIC_DIRS = ['main.js', 'menu.js', 'web-cafeteria/main.js', 'i18n', 'images', 'models', 'kitchen/assets'];

function copyStaticDirs() {
  let outDir = 'dist';
  return {
    name: 'copy-static-dirs',
    apply: 'build',
    configResolved(config) { outDir = config.build.outDir; },
    closeBundle() {
      for (const dir of STATIC_DIRS) {
        if (existsSync(dir)) cpSync(dir, resolve(outDir, dir), { recursive: true });
      }
    },
  };
}

export default defineConfig({
  // Relative paths, so the site works under https://<user>.github.io/<repo>/.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        kitchen: resolve(__dirname, 'kitchen.html'),
        tower: resolve(__dirname, 'tower.html'),
        cafeteria: resolve(__dirname, 'web-cafeteria/index.html'),
      },
    },
  },
  plugins: [copyStaticDirs()],
});
