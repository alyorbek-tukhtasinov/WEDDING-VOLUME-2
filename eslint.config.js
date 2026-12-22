// ESLint (flat config): Yangi yil tabrik shablonlari (TypeScript, strict) va ularning server qismi.
// Eski JS kodi (to'y/tug'ilgan kun) hozircha tekshiruvga kiritilmagan.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/**', 'dist/**', 'sites/**', '.data/**'] },
  {
    files: ['templates/_ny/**/*.ts', 'templates/qorli/**/*.ts', 'templates/tutun/**/*.ts', 'panel/preview-qorli.ts', 'panel/preview-tutun.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      'no-restricted-properties': ['error', { property: 'innerHTML', message: 'Foydalanuvchi matni faqat textContent bilan chiqadi' }],
    },
  },
  {
    files: ['templates/nyosmon/**/*.js', 'panel/preview-nyosmon.js', 'templates/_ny3d/**/*.js', 'templates/{globus,sovga,milliy}/**/*.js', 'panel/preview-{globus,sovga,milliy}.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: Object.fromEntries(['window', 'document', 'globalThis', 'console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'IntersectionObserver', 'ResizeObserver', 'AbortController', 'Audio', 'Path2D', 'location', 'parent', 'performance', 'cancelAnimationFrame', 'navigator', 'URLSearchParams', 'DeviceMotionEvent', 'matchMedia', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'Image', 'fetch', 'URL', 'Event', 'AudioContext', 'addEventListener', 'removeEventListener', 'scrollY', 'queueMicrotask'].map((g) => [g, 'readonly'])),
    },
  },
  {
    files: ['src/lib/newyear.js', 'server/ny-music.js', 'scripts/ny-og.js', 'scripts/ny-bank-generate.js', 'tests/newyear.test.js', 'scripts/e2e-ny.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { process: 'readonly', console: 'readonly', Buffer: 'readonly', URL: 'readonly', setTimeout: 'readonly', document: 'readonly', getComputedStyle: 'readonly', globalThis: 'readonly' } },
  },
);
