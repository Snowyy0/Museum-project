import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

// One origin: every asset, font and script is bundled. No CDN, no remote font.
export default defineConfig({
    base: '/',
    plugins: [
        react(),
        {
            // Static hosts serve 404.html for unknown paths: make deep links like /objets/<id> open the app.
            name: 'spa-404-fallback',
            apply: 'build',
            closeBundle () { copyFileSync(resolve(__dirname, 'dist/index.html'), resolve(__dirname, 'dist/404.html')); }
        }
    ],
    server: { port: 8080, fs: { allow: [repoRoot] } },
    preview: { port: 8080 },
    build: {
        target: 'es2020',
        chunkSizeWarningLimit: 1600,
        rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
        minify: 'terser',
        terserOptions: { compress: { passes: 2 }, format: { comments: false } }
    }
});
