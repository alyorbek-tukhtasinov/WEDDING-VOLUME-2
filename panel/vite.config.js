// Boshqaruv panelini yig'ish (boshqaruv.<domen>): node_modules/.bin/vite build --config panel/vite.config.js
import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export default defineConfig({
  root,
  publicDir: path.join(root, 'public'),
  resolve: {
    alias: {
      '@wedding-config': path.join(root, 'panel', 'preview-config.js'),
      '@brand-config': path.join(root, 'brand.config.js'),
    },
  },
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
    rollupOptions: {
      onwarn(warning, warn) {
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return;
        warn(warning);
      },
      input: {
        panel: path.join(root, 'panel', 'index.html'),
        // Telegram bot Mini App (mijozlar o'zi yaratadi) — boshqaruv.<domen>/app
        app: path.join(root, 'panel', 'app.html'),
        // Bot suhbatida yaratilgan qoralamani ko'rish (imzoli havola) — boshqaruv.<domen>/korinish.html
        korinish: path.join(root, 'panel', 'korinish.html'),
        'preview-v2': path.join(root, 'panel', 'preview-v2.html'),
        'preview-yz': path.join(root, 'panel', 'preview-yz.html'),
        'preview-osmon': path.join(root, 'panel', 'preview-osmon.html'),
        'preview-suzani': path.join(root, 'panel', 'preview-suzani.html'),
        'preview-chimildiq': path.join(root, 'panel', 'preview-chimildiq.html'),
        'preview-saroy': path.join(root, 'panel', 'preview-saroy.html'),
        'preview-kitob': path.join(root, 'panel', 'preview-kitob.html'),
        'preview-bulut': path.join(root, 'panel', 'preview-bulut.html'),
        'preview-volume3': path.join(root, 'panel', 'preview-volume3.html'),
        'preview-volume5': path.join(root, 'panel', 'preview-volume5.html'),
        'preview-tort': path.join(root, 'panel', 'preview-tort.html'),
        'preview-sevgi': path.join(root, 'panel', 'preview-sevgi.html'),
        'preview-klassik': path.join(root, 'panel', 'preview-klassik.html'),
        'preview-yulduz': path.join(root, 'panel', 'preview-yulduz.html'),
        // Yangi yil tabriklari
        'preview-nyosmon': path.join(root, 'panel', 'preview-nyosmon.html'),
        'preview-globus': path.join(root, 'panel', 'preview-globus.html'),
        'preview-sovga': path.join(root, 'panel', 'preview-sovga.html'),
        'preview-milliy': path.join(root, 'panel', 'preview-milliy.html'),
        'preview-tutun': path.join(root, 'panel', 'preview-tutun.html'),
        'preview-qorli': path.join(root, 'panel', 'preview-qorli.html'),
        // Maxfiylik siyosati (Meta ilovasi uchun) — boshqaruv.<domen>/privacy
        privacy: path.join(root, 'panel', 'privacy.html'),
      },
    },
  },
  plugins: [
    (() => {
      let out = path.join(root, 'dist');
      return {
      name: 'panel-html-to-root',
      configResolved(resolved) {
        out = path.resolve(resolved.root, resolved.build.outDir);
      },
      // panel/*.html → natijaning ildiziga (index.html, preview-v2.html, preview-yz.html)
      closeBundle() {
        const dir = path.join(out, 'panel');
        if (!fs.existsSync(dir)) return;
        for (const f of fs.readdirSync(dir)) fs.renameSync(path.join(dir, f), path.join(out, f));
        fs.rmSync(dir, { recursive: true, force: true });
      },
      };
    })(),
  ],
});
